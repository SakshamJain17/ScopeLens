import { expect, it } from "vitest";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { scoreHoldout } from "./holdout";
import { makeProject } from "../project";
import { previewThread, acceptThread } from "./thread-import";
import { analyzeConversation } from "./conversation";
const raw = readFileSync("eval/holdout-inputs.json", "utf8"),
  sha = createHash("sha256").update(raw).digest("hex");
const dataset = JSON.parse(raw) as {
  cases: {
    id: string;
    text: string;
    roles?: Record<string, "client" | "freelancer" | "context">;
  }[];
};
it("publishes no invented independent score before human annotation", () => {
  const pending = scoreHoldout(dataset.cases, sha, null, () => {
    throw Error("No prediction needed");
  });
  expect(pending.status).toBe("pending-independent-review");
  expect(pending.measuredCases).toBe(0);
  expect(pending.exclusionRecall).toBeNull();
});
it("binds independently supplied annotations to cases and original evidence", () => {
  const cases = [{ id: "test", text: "No login. If approved, add booking." }];
  const labels = {
    datasetSha256: sha,
    reviewerIds: ["synthetic-a", "synthetic-b"],
    independentReviewAttested: true,
    adjudicationNotes: "Synthetic unit test; never independent research.",
    cases: [
      {
        id: "test",
        exclusions: ["No login"],
        tentative: ["If approved, add booking"],
        context: [],
      },
    ],
  };
  const report = scoreHoldout(
    cases,
    sha,
    labels,
    () => makeProject("Test", cases[0].text).analysis,
  );
  expect(report.measuredCases).toBe(1);
  expect(() =>
    scoreHoldout(cases, "x".repeat(64), labels, () => {
      throw Error();
    }),
  ).toThrow("frozen");
  expect(() =>
    scoreHoldout(
      cases,
      sha,
      { ...labels, reviewerIds: ["same", "same"] },
      () => {
        throw Error();
      },
    ),
  ).toThrow("distinct");
  expect(() =>
    scoreHoldout(
      cases,
      sha,
      { ...labels, cases: [{ ...labels.cases[0], exclusions: ["Invented"] }] },
      () => {
        throw Error();
      },
    ),
  ).toThrow("exact source");
});
if (process.env.SCOPELENS_HOLDOUT_PREPARE === "true") {
  const dir = "output/holdout";
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    `${dir}/reviewer-inputs.json`,
    JSON.stringify(
      {
        datasetSha256: sha,
        provenance: "Fictional inputs only. Review without viewing app output.",
        cases: dataset.cases,
      },
      null,
      2,
    ) + "\n",
  );
  writeFileSync(
    `${dir}/annotations.template.json`,
    JSON.stringify(
      {
        datasetSha256: sha,
        reviewerIds: [],
        independentReviewAttested: false,
        adjudicationNotes: "",
        cases: dataset.cases.map((c) => ({
          id: c.id,
          exclusions: [],
          tentative: [],
          context: [],
        })),
      },
      null,
      2,
    ) + "\n",
  );
}
if (process.env.SCOPELENS_HOLDOUT_EVAL === "true") {
  const input = process.env.SCOPELENS_HOLDOUT_ANNOTATIONS;
  const labels = input ? JSON.parse(readFileSync(input, "utf8")) : null;
  const result = scoreHoldout(dataset.cases, sha, labels, (id) => {
    const c = dataset.cases.find((c) => c.id === id)!;
    if (!c.roles) return makeProject(id, c.text).analysis;
    const p = previewThread(c.text);
    p.messages = p.messages.map((m) => ({
      ...m,
      role: c.roles![m.sender] || "",
    }));
    return analyzeConversation(acceptThread(p, true).messages).analysis;
  });
  writeFileSync(
    "docs/holdout-status.json",
    JSON.stringify({ datasetSha256: sha, ...result }, null, 2) + "\n",
  );
}
