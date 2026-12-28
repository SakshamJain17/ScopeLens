import { compileAnalysis } from "../analyze";
import { extractVerbatimSpans } from "../engine/spans";
import { isExplicitExclusion } from "../engine/exclusions";
import { ExtractionSchema } from "./contracts";
import type { RawCandidateItem } from "../engine/verify";

/** Provider claims never supply display prose, checklist coverage or approvals. */
export function validateExtraction(text: string, raw?: unknown) {
  const local = compileAnalysis(text);
  const candidates =
    raw === undefined
      ? undefined
      : ExtractionSchema.parse(raw).candidates.map((c) => {
          // Expand ALL partial quotes to their original clause before interpreting status.
          // This restores qualifiers as well as negation; fabricated quotes still fail verification.
          const at = text.indexOf(c.quote);
          const clause =
            at < 0
              ? undefined
              : extractVerbatimSpans(text).find(
                  (s) =>
                    at >= s.start &&
                    at < s.end &&
                    text.slice(s.end, at + c.quote.length).match(/^[.!?]*$/),
                );
          return {
            ...c,
            quote: clause?.text ?? c.quote,
            label: clause?.text ?? c.quote,
            coveredDecisionKey: null,
            note: null,
            why: "Provider candidate checked against the original source; human review required.",
          };
        });
  // Catch explicit exclusion clauses outside the legacy feature vocabulary.
  const exclusions: RawCandidateItem[] = extractVerbatimSpans(text).flatMap(
    (span) => {
      const probe = {
        id: "probe",
        category: "constraint" as const,
        status: "Confirmed" as const,
        quote: span.text,
        label: span.text,
        start: span.start,
        end: span.end,
        note: null,
        confidence: "medium" as const,
        why: "Explicit source exclusion",
        coveredDecisionKey: null,
      };
      return isExplicitExclusion(probe)
        ? [{ ...probe, category: "constraint" as const }]
        : [];
    },
  );
  const seed =
    candidates ??
    local.items
      .filter((i) => i.quote)
      .map((i) => ({
        ...i,
        status:
          i.status === "Confirmed"
            ? ("Confirmed" as const)
            : ("Unclear" as const),
        quote: i.quote!,
        coveredDecisionKey: null,
      }));
  const analysis = compileAnalysis(text, [...seed, ...exclusions]);
  analysis.mode = raw === undefined ? "local" : "adaption";
  if (raw !== undefined) {
    // Preserve locally detected exclusions and uncertainties even if the model omitted them.
    const supplement = local.items.filter(
      (i) => i.quote && (isExplicitExclusion(i) || i.status === "Unclear"),
    );
    for (const item of supplement) {
      const found = analysis.items.find((i) => i.quote === item.quote);
      if (!found) analysis.items.push({ ...item, id: `guard-${item.id}` });
      else if (item.status === "Unclear") found.status = "Unclear";
    }
  }
  // Additional conditional language absent from the legacy scanner. Only downgrade.
  const conditional =
    /\b(?:if|unless|subject to|depending on|would|consider|later|eventually|potentially)\b/i;
  for (const item of analysis.items) {
    if (
      item.quote &&
      conditional.test(item.quote) &&
      item.status === "Confirmed"
    )
      item.status = "Unclear";
    if (item.quote) {
      const start = text.indexOf(item.quote);
      if (start < 0) throw new Error("Unverified evidence");
      item.label = item.quote;
      item.start = start;
      item.end = start + item.quote.length;
    } else if (item.note?.includes("no matching quote")) {
      item.label = "Unsupported provider candidate — excluded from scope";
      item.why =
        "No matching source quote. Ask the client rather than assuming this requirement.";
    }
  }
  // One question per decision, plus source-linked ambiguities not covered by a checklist.
  for (const item of analysis.items.filter(
    (i) => i.quote && i.status === "Unclear",
  )) {
    if (
      !analysis.questions.some(
        (q) => q.relatedQuote === item.quote || q.linkedItemId === item.id,
      )
    ) {
      analysis.questions.push({
        id: `clarify-${item.id}`,
        linkedItemId: item.id,
        decisionKey: `source-${item.start}`,
        priority: "high",
        weight: 4,
        question: `What exactly should be included or decided for “${item.quote}”?`,
        relatedQuote: item.quote,
        why: "The original wording remains tentative or ambiguous.",
        options: [],
      });
    }
  }
  const keys = new Set<string>();
  analysis.questions = analysis.questions.filter((q) => {
    const key = q.decisionKey || q.question.trim().toLowerCase();
    if (keys.has(key)) return false;
    keys.add(key);
    return true;
  });
  return analysis;
}
export function mockExtraction(text: string): {
  candidates: RawCandidateItem[];
} {
  return {
    candidates: extractVerbatimSpans(text).map((s) => ({
      category: "deliverable",
      status: "Confirmed",
      label: s.text,
      quote: s.text,
      note: null,
      confidence: "low",
      why: "Mock fixture, not model output",
      coveredDecisionKey: null,
    })),
  };
}
