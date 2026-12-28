import type { RawCandidateItem } from "../engine/verify";
import { applyCoverageReviews } from "./coverage";
import { compileAnalysis } from "../analyze";
import type { Analysis, AuditItem, Draft } from "../types";
import { stableId, type Conflict, type SourceMessage } from "./contracts";
import { isExplicitExclusion } from "../engine/exclusions";

export function parseConversation(text: string): SourceMessage[] {
  if (
    !/^\s*(?:\[[^\]]+\]\s*)?(?:Client|Customer|Freelancer|Developer|Builder|Context)(?:\s*\([^)]+\))?\s*:/im.test(
      text,
    )
  )
    return [
      {
        id: stableId("msg", text),
        role: "client",
        sender: "Client (supplied label)",
        text,
        sentAt: null,
      },
    ];
  const lines = text.split(/\r?\n/);
  const out: SourceMessage[] = [];
  for (const line of lines) {
    const match = line.match(
      /^\s*(?:\[([^\]]+)\]\s*)?(Client|Customer|Freelancer|Developer|Builder|Context)(?:\s*\(([^)]+)\))?\s*:\s*(.*)$/i,
    );
    if (match) {
      const role = /client|customer/i.test(match[2])
        ? "client"
        : /context/i.test(match[2])
          ? "context"
          : "freelancer";
      out.push({
        id: stableId("msg", `${out.length}:${line}`),
        role,
        sender: match[3] || match[2],
        text: match[4],
        sentAt: match[1] || null,
      });
    } else if (out.length) out[out.length - 1].text += "\n" + line;
    else if (line.trim())
      out.push({
        id: stableId("msg", `${out.length}:${line}`),
        role: "client",
        sender: "Client (supplied label)",
        text: line,
        sentAt: null,
      });
  }
  return out.length
    ? out
    : [
        {
          id: "msg-original",
          role: "client",
          sender: "Client (supplied label)",
          text,
          sentAt: null,
        },
      ];
}
export function sourceText(messages: SourceMessage[]) {
  return messages.map((m) => m.text).join("\n\n");
}
function topic(item: AuditItem) {
  const q = item.quote || "";
  if (/\b(?:budget|total fee|project cost)\b/i.test(q)) return "budget";
  if (/\b(?:deadline|launch date|deliver by|due date)\b/i.test(q))
    return "deadline";
  if (/\b(?:payment|payments|checkout)\b/i.test(q)) return "payments";
  if (/\b(?:booking|bookings)\b/i.test(q)) return "booking";
  if (/\b(?:login|sign.in)\b/i.test(q)) return "login";
  return null;
}
export function analyzeConversation(
  messages: SourceMessage[],
  prior: Conflict[] = [],
  providerCandidates?: RawCandidateItem[],
): { analysis: Analysis; conflicts: Conflict[] } {
  const original = sourceText(messages);
  if (original.length > 5000)
    throw new Error("Keep the combined conversation within 5,000 characters.");
  // Builder suggestions may provide context but must not drive client checklists.
  const clientText = messages
    .filter((m) => m.role === "client")
    .map((m) => m.text)
    .join("\n\n");
  const analysis = compileAnalysis(clientText);
  analysis.original = original;
  const sources: AuditItem[] = [];
  let offset = 0;
  for (const message of messages) {
    const part = compileAnalysis(
      message.text,
      messages.length === 1 ? providerCandidates : undefined,
    );
    for (const item of part.items.filter((i) => i.quote)) {
      const duplicate = sources.find(
        (i) => i.sourceRole === message.role && i.quote === item.quote,
      );
      if (duplicate) continue;
      sources.push({
        ...item,
        id: stableId("req", `${message.id}:${item.category}:${item.quote}`),
        start: offset + item.start!,
        end: offset + item.end!,
        sourceStart: item.start!,
        sourceEnd: item.end!,
        sourceMessageId: message.id,
        sourceRole: message.role,
        status: message.role === "freelancer" ? "Unclear" : item.status,
        category: message.role !== "client" ? "context" : item.category,
        contextOnly: message.role !== "client" || item.category === "context",
        note:
          message.role !== "client"
            ? "Supplied sender label: this is not client agreement."
            : item.note,
      });
    }
    offset += message.text.length + 2;
  }
  const conflicts: Conflict[] = [];
  const groups = new Map<string, AuditItem[]>();
  for (const item of sources.filter(
    (i) => i.sourceRole === "client" && !i.contextOnly,
  )) {
    const key = topic(item);
    if (key) {
      const group = groups.get(key) || [];
      group.push(item);
      groups.set(key, group);
    }
  }
  for (const [key, group] of groups) {
    for (let n = 1; n < group.length; n++) {
      const a = group[n - 1],
        b = group[n];
      if (a.sourceMessageId === b.sourceMessageId) continue;
      const numbers = (s: string) =>
        s.match(/\d[\d,.]*/g)?.join(":") ||
        s.toLowerCase().replace(/[^a-z]/g, "");
      const incompatible =
        key === "budget" || key === "deadline"
          ? numbers(a.quote!) !== numbers(b.quote!)
          : isExplicitExclusion(a) !== isExplicitExclusion(b);
      if (!incompatible) continue;
      const id = stableId("conflict", `${key}:${a.id}:${b.id}`);
      const old = prior.find((c) => c.id === id);
      const conflict: Conflict = old
        ? { ...old, itemIds: [a.id, b.id] }
        : {
            id,
            topic: key,
            itemIds: [a.id, b.id],
            resolution: "open",
            selectedId: null,
          };
      conflicts.push(conflict);
      if (
        conflict.resolution === "keep-earlier" ||
        conflict.resolution === "use-later"
      ) {
        const selected = conflict.selectedId === a.id ? a : b,
          other = selected === a ? b : a;
        other.status = "Unclear";
        other.contextOnly = true;
        other.note =
          "Superseded by an explicit builder conflict review; original evidence retained.";
      } else {
        a.status = "Unclear";
        b.status = "Unclear";
        a.note = b.note =
          "Conflicting source messages. Review both; later wording does not automatically win.";
      }
    }
  }
  analysis.items = [...sources, ...analysis.items.filter((i) => !i.quote)];
  // Rebuild direct ambiguity questions with stable item identities and deduplicate source wording.
  const seen = new Set<string>();
  analysis.questions = analysis.questions.map((q) => ({
    ...q,
    linkedItemId: q.relatedQuote
      ? sources.find((i) => i.quote?.includes(q.relatedQuote!))?.id ||
        q.linkedItemId
      : q.linkedItemId,
  }));
  for (const item of sources.filter(
    (i) => i.status === "Unclear" && !i.contextOnly,
  )) {
    if (!analysis.questions.some((q) => q.linkedItemId === item.id))
      analysis.questions.unshift({
        id: `q-${item.id}`,
        decisionKey: `source-${item.id}`,
        linkedItemId: item.id,
        priority: "high",
        weight: 4,
        question: `What exactly should be agreed for “${item.quote}”?`,
        why: "This wording is tentative or conflicts with another message.",
        relatedQuote: item.quote,
        options: ["Confirm details", "Not sure yet"],
      });
  }
  analysis.questions = analysis.questions.filter((q) => {
    const quote = q.relatedQuote || "";
    let key = q.decisionKey;
    if (/content_owner|raw_assets_owner|client_inputs/.test(key))
      key = "assets-owner";
    if (/budget/.test(key) || /budget|total fee/i.test(quote)) key = "budget";
    else if (/deadline/.test(key) || /deadline|launch date/i.test(quote))
      key = "deadline";
    else if (
      /reference|brand_feel/.test(key) ||
      /modern|premium|visual style/i.test(quote)
    )
      key = "design-direction";
    else if (key.startsWith("source-")) key = `source:${quote.toLowerCase()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return { analysis, conflicts };
}
export function migrateDraft(draft: Draft): Draft {
  const messages = draft.messages?.length
    ? draft.messages
    : parseConversation(draft.original);
  const providerCandidates =
    draft.analysis.mode === "gemini"
      ? draft.analysis.items
          .filter((i) => i.quote)
          .map((i) => ({
            category: i.category,
            status:
              i.status === "Confirmed"
                ? ("Confirmed" as const)
                : ("Unclear" as const),
            label: i.quote!,
            quote: i.quote!,
            note: null,
            confidence: i.confidence,
            why: i.why,
            coveredDecisionKey: null,
          }))
      : undefined;
  const result = analyzeConversation(
    messages,
    draft.conflicts,
    providerCandidates,
  );
  if (providerCandidates) result.analysis.mode = "gemini";
  const idMap = new Map(
    draft.analysis.items.map((i) => [
      i.id,
      (i.quote
        ? result.analysis.items.find(
            (n) => n.quote === i.quote && n.category === i.category,
          )?.id
        : undefined) || i.id,
    ]),
  );
  const remap = (record: Record<string, string>) =>
    Object.fromEntries(
      Object.entries(record).map(([id, v]) => [idMap.get(id) || id, v]),
    );
  const migrated: Draft = {
    ...draft,
    original: result.analysis.original,
    messages,
    analysis: result.analysis,
    conflicts: result.conflicts,
    approved: remap(draft.approved),
    answers: remap(draft.answers),
    notes: remap(draft.notes),
    reviewedIds: draft.reviewedIds || [],
  };
  applyCoverageReviews(migrated);
  return migrated;
}
