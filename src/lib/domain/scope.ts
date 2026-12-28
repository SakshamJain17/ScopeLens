import type { AuditItem, Draft, Snapshot } from "../types";
import { sourceCoverage } from "./coverage";
import { currentItems } from "../brief";
import { isExplicitExclusion } from "../engine/exclusions";
import { compileAnalysis } from "../analyze";
import { stableId, type ScopeEntry, type ScopeDelta } from "./contracts";
const pageNames = [
  "Home",
  "Menu",
  "Contact",
  "About",
  "Services",
  "Gallery",
  "Products",
  "Pricing",
  "FAQ",
  "Blog",
  "Portfolio",
];
export function scopeEntries(items: AuditItem[]): ScopeEntry[] {
  const result: ScopeEntry[] = [];
  for (const item of items.filter(
    (i) =>
      i.status.startsWith("Confirmed") &&
      !i.contextOnly &&
      i.category !== "context",
  )) {
    const text = item.answer || item.quote || item.label;
    const evidence = {
      messageId: item.sourceMessageId || null,
      quote: item.quote || item.replyQuote || "",
      start: item.sourceStart ?? item.start,
      end: item.sourceEnd ?? item.end,
    };
    const pages = /\bpages?\b/i.test(text)
      ? pageNames.filter((p) => new RegExp(`\\b${p}\\b`, "i").test(text))
      : [];
    if (pages.length > 1 && !isExplicitExclusion(item)) {
      for (const p of pages)
        result.push({
          id: stableId("scope", `page:${p.toLowerCase()}`),
          requirementId: item.id,
          text: `${p} page`,
          kind: "deliverable",
          evidence,
        });
      continue;
    }
    const kind =
      item.scopeKind ||
      (isExplicitExclusion(item)
        ? "exclusion"
        : item.category === "responsibility"
          ? "responsibility"
          : /date|constraint/.test(item.category)
            ? "constraint"
            : "deliverable");
    const field = /\bbudget\b/i.test(text)
      ? "budget"
      : /\bdeadline\b/i.test(text)
        ? "deadline"
        : item.id;
    result.push({
      id: item.id.startsWith("scope-") ? item.id : stableId("scope", field),
      requirementId: item.id,
      text,
      kind,
      evidence,
    });
  }
  return [...new Map(result.map((e) => [e.id, e])).values()];
}
export function entriesOf(snapshot: Snapshot) {
  return snapshot.entries || scopeEntries(snapshot.items);
}
export function versionDiff(before: Snapshot, after: Snapshot): ScopeDelta[] {
  const a = entriesOf(before),
    b = entriesOf(after);
  const ids = [...new Set([...a, ...b].map((e) => e.id))];
  return ids.map((id) => {
    const old = a.find((e) => e.id === id) || null,
      next = b.find((e) => e.id === id) || null;
    const kind = !old
      ? "added"
      : !next
        ? "removed"
        : old.text === next.text && old.kind === next.kind
          ? "unchanged"
          : "changed";
    return {
      id,
      kind,
      before: old,
      after: next,
      quote: next?.evidence.quote || old?.evidence.quote || "",
      reason:
        "Comparison of reviewed version records; absence here is a version difference, not an instruction inferred from a partial message.",
      impacts: [],
    };
  });
}
function subject(text: string) {
  return text
    .toLowerCase()
    .replace(
      /\b(?:please|we|could|you|also|add|include|introduce|build|remove|drop|cancel|no|without|online|a|an|the|in|v1|need|want|payments?)\b/g,
      (m) => (/payments?/.test(m) ? "payment" : " "),
    )
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
export function proposeScope(
  snapshot: Snapshot,
  followup: string,
): ScopeDelta[] {
  const entries = entriesOf(snapshot);
  const deltas: ScopeDelta[] = [];
  const clauses = followup
    .split(/(?<=[.!?])\s+|\n+|\s+and\s+(?=(?:add|remove|drop|include)\b)/i)
    .map((t) => t.trim())
    .filter(Boolean);
  for (const [index, quote] of clauses.entries()) {
    const id = stableId("delta", `${snapshot.id}:${index}:${quote}`);
    const uncertain =
      /\b(?:maybe|perhaps|if|unless|might|could|consider|not sure|later|smoother|better|modern|simple)\b/i.test(
        quote,
      );
    const removes = /\b(?:remove|drop|cancel|no longer|skip)\b/i.test(quote);
    const words = subject(quote)
      .split(" ")
      .filter((w) => w.length > 2);
    const related = entries.filter((e) =>
      words.some((w) =>
        new RegExp(
          `\\b${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`,
          "i",
        ).test(subject(e.text)),
      ),
    );
    const impacts = [...new Set(related.map((e) => e.requirementId))];
    const base = { id, quote, impacts };
    if (uncertain) {
      deltas.push({
        ...base,
        kind: "clarify",
        before: null,
        after: null,
        reason: "Tentative or vague wording cannot change an agreed baseline.",
      });
      continue;
    }
    if (removes) {
      if (related.length !== 1) {
        deltas.push({
          ...base,
          kind: "clarify",
          before: null,
          after: null,
          reason:
            "Removal does not identify exactly one scope item. Select an exact item with the client.",
        });
        continue;
      }
      deltas.push({
        ...base,
        kind: "removed",
        before: related[0],
        after: null,
        reason:
          "Explicit removal of this item only. Every unrelated scope item is retained.",
      });
      continue;
    }
    const analysis = compileAnalysis(quote);
    const supported = analysis.items.find(
      (i) =>
        i.quote &&
        i.status === "Confirmed" &&
        !i.contextOnly &&
        ["feature", "deliverable", "constraint", "date"].includes(i.category),
    );
    if (
      !supported ||
      !/\b(?:add|include|introduce|build|change|revise|budget|deadline)\b/i.test(
        quote,
      )
    ) {
      deltas.push({
        ...base,
        kind: "clarify",
        before: null,
        after: null,
        reason:
          "No definite supported change instruction found. Clarify rather than guessing.",
      });
      continue;
    }
    const exclusion = related.find((e) => e.kind === "exclusion");
    const field = /\bbudget\b/i.test(quote)
      ? "budget"
      : /\bdeadline\b/i.test(quote)
        ? "deadline"
        : null;
    const old =
      exclusion ||
      (field
        ? entries.find((e) => new RegExp(`\\b${field}\\b`, "i").test(e.text))
        : undefined) ||
      null;
    if (
      !old &&
      related.some(
        (e) => e.kind === "deliverable" && subject(e.text) === subject(quote),
      )
    ) {
      deltas.push({
        ...base,
        kind: "unchanged",
        before: related[0],
        after: related[0],
        reason: "This scope item is already present.",
      });
      continue;
    }
    const start = followup.indexOf(quote);
    const after: ScopeEntry = {
      id: old?.id || stableId("scope", `${snapshot.id}:${quote}`),
      requirementId: stableId("change", quote),
      text: quote,
      kind: field ? "constraint" : "deliverable",
      evidence: { messageId: null, quote, start, end: start + quote.length },
    };
    deltas.push({
      ...base,
      kind: old ? "changed" : "added",
      before: old,
      after,
      reason: exclusion
        ? "This explicitly reverses a recorded exclusion. Separate review is required."
        : old
          ? "This changes an existing constraint; earlier evidence remains in history."
          : "New explicitly requested scope; no downstream features are automatically included.",
    });
  }
  return deltas;
}
export function applyDeltas(
  snapshot: Snapshot,
  deltas: ScopeDelta[],
  selected: string[],
): ScopeEntry[] {
  if (
    !selected.length ||
    new Set(selected).size !== selected.length ||
    selected.some(
      (id) =>
        !deltas.some(
          (d) =>
            d.id === id && ["added", "removed", "changed"].includes(d.kind),
        ),
    )
  )
    throw new Error(
      "Select definite changes only; unresolved requests need clarification.",
    );
  const next = new Map(
    entriesOf(snapshot).map((e) => [e.id, structuredClone(e)]),
  );
  for (const change of deltas.filter((d) => selected.includes(d.id))) {
    if (change.before) next.delete(change.before.id);
    if (change.after) next.set(change.after.id, structuredClone(change.after));
  }
  return [...next.values()];
}
export function impactExplanation(delta: ScopeDelta, draft: Draft) {
  const linked = new Set(delta.impacts);
  const text = `${delta.quote} ${delta.before?.text || ""}`;
  const questions = draft.analysis.questions.filter(
    (q) =>
      linked.has(q.linkedItemId || "") ||
      (/payment/i.test(text) && /payment|acceptance/.test(q.decisionKey)),
  );
  return {
    evidence: delta.before
      ? [`Existing ${delta.before.kind}: ${delta.before.text}`]
      : [],
    suggestions: [
      ...(/payment/i.test(text)
        ? [
            "Review successful and failed payment acceptance checks.",
            "Confirm payment-provider ownership and fees with the client.",
          ]
        : []),
      ...(/page|contact/i.test(text)
        ? [
            "Review navigation, links and acceptance checks for the affected page.",
          ]
        : []),
    ],
    questions: questions.map((q) => q.question),
  };
}
export function snapshotFor(
  draft: Draft,
  reason: string,
  entries = scopeEntries(currentItems(draft.analysis, draft.approved)),
): Snapshot {
  return {
    id: crypto.randomUUID(),
    label: `Baseline v${draft.snapshots.length + 1}`,
    createdAt: new Date().toISOString(),
    items: structuredClone(currentItems(draft.analysis, draft.approved)),
    approved: { ...draft.approved },
    brief: draft.brief,
    reason,
    entries,
    sourceRevision: draft.serverRevision,
    sourceReview: {
      total: sourceCoverage(draft).length,
      unreviewed: sourceCoverage(draft).filter((s) => s.state === "unreviewed")
        .length,
      context: sourceCoverage(draft).filter((s) => s.state === "context")
        .length,
      clarify: sourceCoverage(draft).filter((s) => s.state === "clarify")
        .length,
    },
  };
}
