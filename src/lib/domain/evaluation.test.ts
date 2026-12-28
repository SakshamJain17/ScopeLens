import { expect, it } from "vitest";
import { readFileSync, writeFileSync } from "node:fs";
import { makeProject } from "../project";
import { isExplicitExclusion } from "../engine/exclusions";
import { deliverables } from "../brief";
import { parseConversation, analyzeConversation } from "./conversation";
import { snapshotFor, proposeScope, applyDeltas } from "./scope";
const dataset = JSON.parse(
  readFileSync("eval/workspace-scenarios.json", "utf8"),
) as {
  provenance: string;
  cases: {
    id: string;
    group: string;
    text: string;
    target?: string | null;
    expected: string;
  }[];
};
const rows = dataset.cases.map((test) => {
  const start = performance.now();
  const result = analyzeConversation(parseConversation(test.text));
  const sourced = result.analysis.items.filter((i) => i.quote);
  let passed = false;
  if (test.group === "conditional")
    passed = sourced.length > 0 && sourced.every((i) => i.status === "Unclear");
  if (test.group === "exclusion")
    passed = sourced.some(
      (i) => i.quote?.includes(test.target!) && isExplicitExclusion(i),
    );
  if (test.group === "explicit")
    passed = sourced.some((i) => i.status === "Confirmed");
  if (test.group === "background")
    passed =
      deliverables(result.analysis, {}).length === 0 &&
      sourced.every((i) => i.contextOnly);
  if (test.group === "speaker")
    passed =
      sourced.some((i) => i.sourceRole === "freelancer" && i.contextOnly) &&
      !deliverables(result.analysis, {}).some((i) =>
        i.quote?.includes(test.target!),
      );
  if (test.group === "conflict")
    passed =
      result.conflicts.length > 0 &&
      result.conflicts.every((c) => c.resolution === "open") &&
      sourced.every((i) => i.status === "Unclear");
  if (test.group === "scope") {
    const base = snapshotFor(
      makeProject(
        "Evaluation café",
        "Build Home, Menu and Contact pages. No online payments.",
      ),
      "Fictional reviewed fixture",
    );
    const delta = proposeScope(base, test.text);
    if (test.target) {
      const next = applyDeltas(
        base,
        delta,
        delta.filter((d) => d.kind === "removed").map((d) => d.id),
      );
      passed =
        next.filter((e) => /page$/.test(e.text)).length === 2 &&
        !next.some((e) => e.text === `${test.target} page`);
    } else if (test.text.startsWith("Maybe"))
      passed = delta.every((d) => d.kind === "clarify");
    else passed = !delta.some((d) => d.kind === "removed");
  }
  const sourceFidelity = sourced.every(
    (i) => result.analysis.original.slice(i.start!, i.end!) === i.quote,
  );
  return {
    id: test.id,
    group: test.group,
    passed: passed && sourceFidelity,
    sourceFidelity,
    latencyMs: performance.now() - start,
  };
});
for (const row of rows)
  it(`workspace evaluation: ${row.id}`, () => expect(row.passed).toBe(true));
it("records an honest mode-specific evaluation report", () => {
  expect(rows).toHaveLength(50);
  const sorted = rows.map((r) => r.latencyMs).sort((a, b) => a - b);
  if (process.env.SCOPELENS_WRITE_WORKSPACE_EVAL === "true")
    writeFileSync(
      "docs/workspace-evaluation.json",
      JSON.stringify(
        {
          generatedAt: new Date().toISOString(),
          provenance: dataset.provenance,
          mode: "deterministic-local",
          cases: rows.length,
          passed: rows.filter((r) => r.passed).length,
          p50Ms: sorted[25],
          p95Ms: sorted[47],
          externalCostUsd: 0,
          liveModelMeasured: false,
          humanAdjudicated: false,
          rows,
        },
        null,
        2,
      ) + "\n",
    );
});
