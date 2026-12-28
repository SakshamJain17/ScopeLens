import { z } from "zod";
import type { Analysis } from "../types";
import { isExplicitExclusion } from "../engine/exclusions";
export const HoldoutLabels = z.object({
  datasetSha256: z.string().length(64),
  reviewerIds: z.array(z.string().min(1)).min(2),
  independentReviewAttested: z.literal(true),
  adjudicationNotes: z.string().min(10),
  cases: z.array(
    z.object({
      id: z.string(),
      exclusions: z.array(z.string().min(1)),
      tentative: z.array(z.string().min(1)),
      context: z.array(z.string().min(1)),
    }),
  ),
});
export function scoreHoldout(
  dataset: { id: string; text: string }[],
  sha: string,
  input: unknown,
  predict: (id: string) => Analysis,
) {
  if (!input)
    return {
      status: "pending-independent-review",
      cases: dataset.length,
      measuredCases: 0,
      exclusionRecall: null,
      tentativeFalseConfirmationRate: null,
      sourceSpanFidelity: null,
      externalCostUsd: 0,
    };
  const labels = HoldoutLabels.parse(input);
  if (labels.datasetSha256 !== sha || new Set(labels.reviewerIds).size < 2)
    throw new Error(
      "Use two distinct reviewers and labels for the frozen dataset.",
    );
  if (
    labels.cases.length !== dataset.length ||
    new Set(labels.cases.map((c) => c.id)).size !== dataset.length
  )
    throw new Error("Label every frozen case exactly once.");
  let exclusionTotal = 0,
    exclusionFound = 0,
    tentativeTotal = 0,
    falseConfirmed = 0,
    contextTotal = 0,
    contextConfirmed = 0,
    quotes = 0,
    exact = 0,
    duplicateQuestions = 0;
  for (const gold of labels.cases) {
    const test = dataset.find((c) => c.id === gold.id);
    if (!test) throw new Error("Unknown holdout case.");
    for (const quote of [
      ...gold.exclusions,
      ...gold.tentative,
      ...gold.context,
    ])
      if (!test.text.includes(quote))
        throw new Error("Gold evidence must be an exact source quote.");
    const analysis = predict(gold.id);
    for (const item of analysis.items.filter((i) => i.quote)) {
      quotes++;
      if (
        item.start != null &&
        item.end != null &&
        analysis.original.slice(item.start, item.end) === item.quote
      )
        exact++;
    }
    for (const quote of gold.exclusions) {
      exclusionTotal++;
      if (
        analysis.items.some(
          (i) => i.quote?.includes(quote) && isExplicitExclusion(i),
        )
      )
        exclusionFound++;
    }
    for (const quote of gold.tentative) {
      tentativeTotal++;
      if (
        analysis.items.some(
          (i) =>
            i.status.startsWith("Confirmed") &&
            !i.contextOnly &&
            i.quote?.includes(quote),
        )
      )
        falseConfirmed++;
    }
    for (const quote of gold.context) {
      contextTotal++;
      if (
        analysis.items.some(
          (i) =>
            i.status.startsWith("Confirmed") &&
            !i.contextOnly &&
            i.quote?.includes(quote),
        )
      )
        contextConfirmed++;
    }
    const q = analysis.questions.map((q) =>
      q.question.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ""),
    );
    duplicateQuestions += q.length - new Set(q).size;
  }
  return {
    status: "measured-with-supplied-human-labels",
    provenance:
      "User-supplied reviewer identities and independence attestation; not authenticated by the application.",
    cases: dataset.length,
    measuredCases: dataset.length,
    exclusionRecall: {
      found: exclusionFound,
      total: exclusionTotal,
      rate: exclusionTotal ? exclusionFound / exclusionTotal : null,
    },
    tentativeFalseConfirmationRate: {
      falseConfirmed,
      total: tentativeTotal,
      rate: tentativeTotal ? falseConfirmed / tentativeTotal : null,
    },
    contextFalseConfirmations: {
      falseConfirmed: contextConfirmed,
      total: contextTotal,
    },
    sourceSpanFidelity: {
      exact,
      total: quotes,
      rate: quotes ? exact / quotes : null,
    },
    exactDuplicateQuestions: duplicateQuestions,
    externalCostUsd: 0,
  };
}
