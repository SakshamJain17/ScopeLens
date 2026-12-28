import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
it("keeps the n8n workflow inactive, bounded, credentials-free and job-ID-only", () => {
  const workflow = JSON.parse(
    readFileSync("workflows/scopelens-document-processing.json", "utf8"),
  );
  expect(workflow.active).toBe(false);
  expect(workflow.settings).toMatchObject({
    executionTimeout: 150,
    saveDataErrorExecution: "none",
    saveDataSuccessExecution: "none",
    saveManualExecutions: false,
    saveExecutionProgress: false,
  });
  const webhook = workflow.nodes.find(
    (n: { id: string }) => n.id === "webhook",
  );
  expect(webhook.parameters.authentication).toBe("headerAuth");
  const node = workflow.nodes.find((n: { id: string }) => n.id === "worker");
  expect(node.maxTries).toBe(3);
  expect(node.parameters.options.timeout).toBe(40000);
  const code = workflow.nodes.find((n: { id: string }) => n.id === "validate")
    .parameters.jsCode;
  const run = new Function("$json", code);
  const jobId = crypto.randomUUID();
  expect(
    run({
      body: {
        jobId,
        text: "must not be forwarded",
        approval: "not authorized",
      },
    }),
  ).toEqual([{ json: { jobId } }]);
  expect(() => run({ body: { jobId: "invalid" } })).toThrow();
  expect(workflow.pinData).toEqual({});
  expect(JSON.stringify(workflow)).not.toContain("ADAPTION_API_KEY");
});
