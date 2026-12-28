import { analyzeScopeDrift } from "./drift/scope-drift";
import { extractVerbatimSpans } from "./engine/spans";
import type { Snapshot } from "./types";
export type Change = {
  id: string;
  quote: string;
  kind:
    | "Potential addition"
    | "Potential removal"
    | "Constraint change"
    | "Needs clarification"
    | "Possibly covered";
  reason: string;
  related: string[];
};
export function compareScope(baseline: Snapshot, followup: string): Change[] {
  const confirmed = baseline.items.filter((i) =>
    i.status.startsWith("Confirmed"),
  );
  const baselineText = confirmed
    .map((i) => i.answer || i.quote || i.label)
    .join("\n");
  const report = analyzeScopeDrift(baselineText, followup);
  return extractVerbatimSpans(followup).map((span, n) => {
    const hits = report.items.filter((i) =>
      span.text.toLowerCase().includes(i.term.toLowerCase()),
    );
    const words =
      span.text
        .toLowerCase()
        .match(/\b[a-z]{4,}\b/g)
        ?.filter(
          (w) =>
            ![
              "could",
              "would",
              "please",
              "also",
              "have",
              "with",
              "this",
              "that",
              "need",
              "want",
              "make",
              "should",
              "website",
              "project",
              "scope",
              "include",
              "online",
              "remove",
              "from",
              "build",
            ].includes(w),
        ) || [];
    const related = confirmed
      .filter((i) =>
        words.some((w) =>
          new RegExp(`\\b${w}\\b`, "i").test(i.answer || i.quote || i.label),
        ),
      )
      .map((i) => i.id);
    const removes =
      /\b(remove|drop|cancel|no longer|don't need|do not need|skip)\b/i.test(
        span.text,
      );
    const exclusionReversal =
      confirmed.some(
        (i) =>
          /\b(no|without|not included|excluded)\b/i.test(i.quote || "") &&
          words.some((w) => new RegExp(`\\b${w}\\b`, "i").test(i.quote || "")),
      ) &&
      !removes &&
      !/\b(no|without|not)\b/i.test(span.text);
    const adds =
      hits.some((i) =>
        ["new_feature", "new_integration", "design_addition"].includes(i.kind),
      ) ||
      exclusionReversal ||
      /\b(add|include|introduce|new|loyalty|rewards|delivery tracking)\b/i.test(
        span.text,
      );
    const constraint = hits.some((i) =>
      ["budget_change", "timeline_shift"].includes(i.kind),
    );
    const vague = /smooth|better|simple|quick|small|minor|modern|ASAP/i.test(
      span.text,
    );
    return {
      id: `change-${n + 1}`,
      quote: span.text,
      kind: removes
        ? "Potential removal"
        : constraint
          ? "Constraint change"
          : adds
            ? "Potential addition"
            : vague
              ? "Needs clarification"
              : related.length
                ? "Possibly covered"
                : "Needs clarification",
      reason: exclusionReversal
        ? "This may reverse an explicit exclusion in the baseline. Ask for a specific change decision."
        : hits.map((i) => i.reason).join(" ") ||
          (removes
            ? "An explicit removal instruction needs review before changing the baseline."
            : related.length
              ? "Related words appear in the baseline. Similar words alone do not establish that the request is covered."
              : "No conclusive match found. Ask what behavior should change."),
      related,
    };
  });
}
