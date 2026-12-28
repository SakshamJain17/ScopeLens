import { expect, it } from "vitest";
import { readFileSync, writeFileSync } from "node:fs";
import { compileAnalysis } from "../analyze";
import { validateExtraction, mockExtraction } from "./validate";
import { scoreExtraction, type EvalCase } from "./evaluate";
const dataset = JSON.parse(
  readFileSync("eval/brief-extraction.json", "utf8"),
) as { cases: EvalCase[]; provenance: string };
export function offlineEvaluation() {
  const rows = dataset.cases.map((test) => {
    const raw = test.providerQuotes
      ? {
          candidates: test.providerQuotes.map(
            (quote) =>
              mockExtraction("Synthetic website.").candidates.map((c) => ({
                ...c,
                quote,
                label: quote,
              }))[0],
          ),
        }
      : undefined;
    const measure = (fn: () => ReturnType<typeof compileAnalysis>) => {
      const durations: number[] = [];
      let analysis = fn();
      for (let n = 0; n < 10; n++) {
        const start = performance.now();
        analysis = fn();
        durations.push(performance.now() - start);
      }
      return {
        ...scoreExtraction(test, analysis),
        latencyMs: durations.sort((a, b) => a - b)[5],
        costUsd: 0,
      };
    };
    return {
      id: test.id,
      group: test.group,
      current: measure(() => compileAnalysis(test.text, raw?.candidates)),
      improved: measure(() => validateExtraction(test.text, raw)),
    };
  });
  const summarize = (key: "current" | "improved") => {
    const totals = rows.reduce(
      (sum, row) => {
        const r = row[key];
        for (const k of Object.keys(sum))
          sum[k] += (r as unknown as Record<string, number>)[k];
        return sum;
      },
      {
        expected: 0,
        correct: 0,
        exclusions: 0,
        correctExclusions: 0,
        ambiguous: 0,
        correctAmbiguous: 0,
        unsupportedQuotes: 0,
        duplicateQuestions: 0,
        falseConfirmed: 0,
      } as Record<string, number>,
    );
    const latencies = rows.map((r) => r[key].latencyMs).sort((a, b) => a - b);
    return {
      ...totals,
      unsupportedQuotes: totals.unsupportedQuotes,
      falseConfirmed: totals.falseConfirmed,
      duplicateQuestions: totals.duplicateQuestions,
      labeledFactAccuracy: totals.correct / totals.expected,
      exclusionRecall: totals.correctExclusions / totals.exclusions,
      ambiguityRecall: totals.correctAmbiguous / totals.ambiguous,
      p50Ms: latencies[Math.floor(latencies.length * 0.5)],
      p95Ms: latencies[Math.floor(latencies.length * 0.95)],
      costUsd: 0,
    };
  };
  return {
    generatedAt: new Date().toISOString(),
    provenance: dataset.provenance,
    method:
      "16 local briefs + 4 frozen adversarial provider fixtures; Gold matching ignores only final sentence punctuation; accuracy is labeled-target pass rate, not full semantic precision. Ten warmed passes per case; p50 per case then cross-case p50/p95. Zero network calls. Not live model accuracy or network latency.",
    current: summarize("current"),
    improved: summarize("improved"),
    adaptionLive: {
      status: "not_run_approval_required",
      accuracy: null,
      latencyMs: null,
      costUsd: null,
    },
    rows,
  };
}
it("compares the current engine with conservative validation on fresh synthetic labels", () => {
  const report = offlineEvaluation();
  expect(report.improved.labeledFactAccuracy).toBeGreaterThanOrEqual(0.95);
  expect(report.improved.unsupportedQuotes).toBe(0);
  expect(report.improved.falseConfirmed).toBe(0);
  expect(report.improved.duplicateQuestions).toBe(0);
  expect(report.improved.labeledFactAccuracy).toBeGreaterThanOrEqual(
    report.current.labeledFactAccuracy,
  );
  expect(report.rows.every((row) => row.improved.rejectionPassed)).toBe(true);
  if (process.env.SCOPELENS_WRITE_EVAL_REPORT === "true")
    writeFileSync(
      "docs/extraction-evaluation.json",
      JSON.stringify(report, null, 2) + "\n",
    );
});
