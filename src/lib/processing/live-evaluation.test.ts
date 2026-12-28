import { expect, it } from "vitest";
import { readFileSync, writeFileSync } from "node:fs";
import { extractWithAdaption, estimateCost } from "./adaption";
import { currentExtractionInstructions } from "../extraction-prompt";
import { detectProjectType } from "../engine/detectType";
import { getApplicableChecklist } from "../engine/gaps";
import { compileAnalysis } from "../analyze";
import { validateExtraction } from "./validate";
import { scoreExtraction, type EvalCase } from "./evaluate";

it.skipIf(process.env.SCOPELENS_LIVE_EVAL !== "true")(
  "compares the current prompt with the improved Adaption pipeline on synthetic briefs only",
  async () => {
    if (process.env.SCOPELENS_PAID_EVAL_APPROVED !== "true")
      throw new Error("Paid evaluation approval required.");
    const dataset = JSON.parse(
      readFileSync("eval/brief-extraction.json", "utf8"),
    ) as { cases: EvalCase[] };
    const estimate = estimateCost(5000, dataset.cases.length * 2);
    const budget = Number(process.env.SCOPELENS_EVAL_MAX_USD);
    if (
      estimate.estimatedUsd === null ||
      !Number.isFinite(budget) ||
      budget <= 0 ||
      estimate.estimatedUsd > budget
    )
      throw new Error(
        "Review the estimate and configure a sufficient evaluation budget first.",
      );
    const rows: unknown[] = [];
    let billedUsageUsd = 0;
    try {
      for (const test of dataset.cases) {
        const checklist = getApplicableChecklist(
          detectProjectType(test.text).projectType,
          test.text,
        );
        for (const variant of ["current-prompt", "improved-prompt"] as const) {
          // No automatic retries: 40 calls maximum; reserve a conservative allowance before every call.
          const allowance = estimateCost(5000, 1).estimatedUsd!;
          if (billedUsageUsd + allowance > budget)
            throw new Error("Evaluation budget exhausted.");
          const result = await extractWithAdaption(test.text, fetch, {
            evaluation: true,
            instructions:
              variant === "current-prompt"
                ? currentExtractionInstructions(checklist)
                : undefined,
          });
          billedUsageUsd += result.metrics.costUsd;
          const analysis =
            variant === "current-prompt"
              ? compileAnalysis(test.text, result.extraction.candidates)
              : validateExtraction(test.text, result.extraction);
          rows.push({
            id: test.id,
            variant,
            score: scoreExtraction(test, analysis),
            metrics: result.metrics,
          });
          // Keep a checkpoint after each synthetic result; do not rerun completed paid operations blindly.
          writeFileSync(
            "output/adaption-live-evaluation.json",
            JSON.stringify(
              {
                model: process.env.ADAPTION_MODEL,
                estimate,
                billedUsageUsd,
                rows,
              },
              null,
              2,
            ),
          );
        }
      }
    } finally {
      writeFileSync(
        "output/adaption-live-evaluation.json",
        JSON.stringify(
          { model: process.env.ADAPTION_MODEL, estimate, billedUsageUsd, rows },
          null,
          2,
        ),
      );
    }
    expect(rows).toHaveLength(dataset.cases.length * 2);
  },
  1_300_000,
);
