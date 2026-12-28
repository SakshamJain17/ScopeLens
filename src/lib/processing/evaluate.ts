import type { Analysis } from "../types";
import { isExplicitExclusion } from "../engine/exclusions";
export type EvalCase = {
  id: string;
  group: string;
  text: string;
  providerQuotes?: string[];
  expected: { quote: string; status: string; exclusion?: boolean }[];
  mustReject?: number;
  uniqueDecisionQuestions?: boolean;
};
export function scoreExtraction(test: EvalCase, analysis: Analysis) {
  let correct = 0,
    exclusions = 0,
    correctExclusions = 0,
    ambiguous = 0,
    correctAmbiguous = 0;
  for (const expected of test.expected) {
    const canonical = (s: string) => s.trim().replace(/[.!?]$/, "");
    const matches = analysis.items.filter(
      (i) => i.quote && canonical(i.quote) === canonical(expected.quote),
    );
    const match = matches.find(
      (i) =>
        i.status === expected.status &&
        (!expected.exclusion || isExplicitExclusion(i)),
    );
    if (match) correct++;
    if (expected.exclusion) {
      exclusions++;
      if (match) correctExclusions++;
    }
    if (expected.status === "Unclear") {
      ambiguous++;
      if (match) correctAmbiguous++;
    }
  }
  const unsupportedQuotes = analysis.items.filter(
    (i) => i.quote && test.text.slice(i.start!, i.end!) !== i.quote,
  ).length;
  const duplicateQuestions =
    analysis.questions.length -
    new Set(
      analysis.questions.map(
        (q) => q.decisionKey || q.question.trim().toLowerCase(),
      ),
    ).size;
  const falseConfirmed = test.expected.filter(
    (e) =>
      e.status === "Unclear" &&
      analysis.items.some(
        (i) => i.status === "Confirmed" && i.quote && e.quote.includes(i.quote),
      ),
  ).length;
  return {
    expected: test.expected.length,
    correct,
    exclusions,
    correctExclusions,
    ambiguous,
    correctAmbiguous,
    unsupportedQuotes,
    duplicateQuestions,
    falseConfirmed,
    rejected: analysis.rejected,
    rejectionPassed: !test.mustReject || analysis.rejected >= test.mustReject,
  };
}
