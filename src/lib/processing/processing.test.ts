import { afterEach, describe, expect, it, vi } from "vitest";
import { JobStore } from "./store";
import { runJob, dispatchJob } from "./service";
import { ProviderFailure, extractWithAdaption } from "./adaption";
import { validateExtraction, mockExtraction } from "./validate";
import { workerAccess, browserAccess, readJson } from "./http";
import { publicJob } from "./contracts";
import { isExplicitExclusion } from "../engine/exclusions";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const input = (
  text = "Build a website. No online payments. Maybe add login.",
) => ({
  requestId: crypto.randomUUID(),
  title: "Synthetic job",
  text,
  provider: "mock" as const,
  externalConsent: false,
});
afterEach(() => vi.unstubAllEnvs());
describe("backend processing and baseline invariants", () => {
  it("persists across connections, isolates owners and enforces idempotency", () => {
    const dir = mkdtempSync(join(tmpdir(), "scopelens-"));
    try {
      const path = join(dir, "jobs.sqlite"),
        store = new JobStore(path),
        data = input();
      const a = store.create("alice", data);
      expect(store.create("alice", data).id).toBe(a.id);
      expect(() =>
        store.create("alice", { ...data, text: "Different request" }),
      ).toThrow();
      expect(() => store.get(a.id, "bob")).toThrow("not found");
      store.db.close();
      const reopened = new JobStore(path);
      expect(reopened.get(a.id, "alice").text).toBe(data.text);
      reopened.db.close();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
  it("runs mocked extraction → validation → individual review → immutable baseline", async () => {
    const store = new JobStore(":memory:"),
      job = store.create("owner", input());
    expect(() => store.review(job.id, "owner", 1, [], true)).toThrow();
    const completed = await runJob(store, job.id);
    expect(completed.status).toBe("review");
    expect(completed.analysis!.items.some(isExplicitExclusion)).toBe(true);
    const uncertain = completed.analysis!.items.find((i) =>
      i.quote?.includes("Maybe"),
    )!;
    expect(uncertain.status).toBe("Unclear");
    expect(() => store.review(job.id, "owner", 1, [], false)).toThrow("stale");
    expect(() =>
      store.review(job.id, "owner", completed.version, [], true),
    ).toThrow("every");
    const ids = completed.analysis!.items.map((i) => i.id);
    const baseline = store.review(
      job.id,
      "owner",
      completed.version,
      ids,
      true,
    );
    expect(
      baseline.baseline!.items.find((i) => i.id === uncertain.id)!.status,
    ).toBe("Unclear");
    expect(baseline.baseline!.approved).toEqual({});
    expect(baseline.baseline!.brief.split("## Timeline")[0]).not.toContain(
      "Maybe",
    );
    expect(() =>
      store.review(job.id, "owner", baseline.version, ids, true),
    ).toThrow();
    expect((await runJob(store, job.id)).baseline!.id).toBe(
      baseline.baseline!.id,
    );
    expect(publicJob(baseline)).not.toHaveProperty("owner");
    store.db.close();
  });
  it("bounds retries and does not accept late or concurrent worker writes", async () => {
    const store = new JobStore(":memory:"),
      job = store.create("owner", {
        ...input(),
        provider: "adaption",
        externalConsent: true,
      });
    const fail = vi.fn(async () => {
      throw new ProviderFailure(true);
    });
    expect((await runJob(store, job.id, fail)).status).toBe("retrying");
    expect((await runJob(store, job.id, fail)).status).toBe("retrying");
    expect((await runJob(store, job.id, fail)).status).toBe("failed");
    await runJob(store, job.id, fail);
    expect(fail).toHaveBeenCalledTimes(3);
    const second = store.create("owner", input());
    store.claim(second.id);
    expect(() => store.claim(second.id)).toThrow("already");
    expect(() =>
      store.complete(second.id, 99, validateExtraction(second.text), {
        latencyMs: 0,
        inputTokens: 0,
        outputTokens: 0,
        costUsd: 0,
      }),
    ).toThrow("Stale");
    store.db.close();
  });
  it("persists the daily live-job cap across owner sessions and deletion", () => {
    vi.stubEnv("SCOPELENS_LIVE_JOBS_PER_DAY", "1");
    const store = new JobStore(":memory:");
    const job = store.create("owner", {
      ...input(),
      provider: "adaption",
      externalConsent: true,
    });
    store.delete(job.id, "owner");
    expect(() =>
      store.create("another", {
        ...input(),
        provider: "adaption",
        externalConsent: true,
      }),
    ).toThrow("Daily live job limit");
    store.db.close();
  });
  it("marks expired work failed and permits deletion only by its owner", () => {
    const store = new JobStore(":memory:"),
      job = store.create("owner", input());
    job.createdAt = new Date(Date.now() - 301000).toISOString();
    store.put(job);
    expect(store.expire(store.get(job.id)).status).toBe("failed");
    expect(() => store.delete(job.id, "other")).toThrow();
    store.delete(job.id, "owner");
    expect(() => store.get(job.id)).toThrow();
    store.db.close();
  });
  it("restores qualifiers even when a partial quote includes final punctuation", () => {
    const text = "If approved, add login.";
    const raw = mockExtraction("Build a website.");
    raw.candidates[0].quote = "login.";
    const analysis = validateExtraction(text, raw);
    expect(
      analysis.items
        .filter((i) => i.quote?.includes("login"))
        .every((i) => i.status === "Unclear"),
    ).toBe(true);
  });
  it("rejects invented quotes and restores conditional and excluded context", () => {
    const text = "If approved, add login. No online payments.";
    const data = mockExtraction("login. online payments. Invented analytics.");
    const analysis = validateExtraction(text, data);
    expect(analysis.rejected).toBeGreaterThan(0);
    expect(
      analysis.items
        .filter((i) => i.quote?.includes("login"))
        .every((i) => i.status === "Unclear"),
    ).toBe(true);
    expect(analysis.items.some(isExplicitExclusion)).toBe(true);
    expect(
      analysis.items
        .filter((i) => i.status === "Confirmed")
        .some((i) => i.label.includes("Invented")),
    ).toBe(false);
    for (const i of analysis.items.filter((i) => i.quote))
      expect(text.slice(i.start!, i.end!)).toBe(i.quote);
  });
});
describe("provider and transport boundaries", () => {
  it("never calls a provider before approval and rates", async () => {
    vi.stubEnv("SCOPELENS_PAID_JOBS_APPROVED", "false");
    const fetcher = vi.fn();
    await expect(
      extractWithAdaption("Synthetic brief", fetcher),
    ).rejects.toThrow();
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("sends private inference settings and parses actual Responses output with usage", async () => {
    vi.stubEnv("SCOPELENS_PAID_JOBS_APPROVED", "true");
    vi.stubEnv("ADAPTION_INPUT_USD_PER_MILLION", "1");
    vi.stubEnv("ADAPTION_OUTPUT_USD_PER_MILLION", "2");
    vi.stubEnv("ADAPTION_API_KEY", "test-secret");
    vi.stubEnv("ADAPTION_MODEL", "test-model");
    const fetcher = vi.fn(async () =>
      Response.json({
        status: "completed",
        output: [
          {
            type: "message",
            content: [
              {
                type: "output_text",
                text: JSON.stringify(mockExtraction("Build a website.")),
              },
            ],
          },
        ],
        usage: { input_tokens: 100, output_tokens: 50 },
      }),
    );
    const result = await extractWithAdaption("Build a website.", fetcher);
    expect(result.metrics.costUsd).toBe(0.0002);
    const body = JSON.parse(
      (fetcher.mock.calls as unknown as [string, RequestInit][])[0][1]
        .body as string,
    );
    expect(body).toMatchObject({
      agentic_memory: false,
      self_improvement: false,
      store: false,
      tools: [],
    });
    expect(body).not.toHaveProperty("previous_response_id");
    const invalid = vi.fn(async () =>
      Response.json({ status: "incomplete", output_text: "{}" }),
    );
    await expect(extractWithAdaption("text", invalid)).rejects.toMatchObject({
      retryable: false,
    });
    await expect(
      extractWithAdaption(
        "text",
        vi.fn(
          async () => new Response("private provider detail", { status: 429 }),
        ),
      ),
    ).rejects.toMatchObject({ retryable: true });
  });
  it("dispatches only an opaque ID to configured n8n Cloud, never source text", async () => {
    vi.stubEnv(
      "N8N_WEBHOOK_URL",
      "https://test.app.n8n.cloud/webhook/scopelens",
    );
    vi.stubEnv("N8N_WEBHOOK_SECRET", "test-secret");
    const fetcher = vi.fn(async () => new Response("{}"));
    await dispatchJob("opaque-id", fetcher);
    expect(
      JSON.parse(
        (fetcher.mock.calls as unknown as [string, RequestInit][])[0][1]
          .body as string,
      ),
    ).toEqual({ jobId: "opaque-id" });
    vi.stubEnv("N8N_WEBHOOK_URL", "http://localhost/private");
    await expect(dispatchJob("id", fetcher)).rejects.toThrow();
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it("requires independent worker authentication and same-origin browser sessions", async () => {
    vi.stubEnv("SCOPELENS_WORKER_SECRET", "s".repeat(32));
    expect(() =>
      workerAccess(new Request("http://localhost/api/jobs/worker")),
    ).toThrow();
    expect(() =>
      workerAccess(
        new Request("http://localhost/api/jobs/worker", {
          headers: { authorization: `Bearer ${"s".repeat(32)}` },
        }),
      ),
    ).not.toThrow();
    expect(() =>
      browserAccess(
        new Request("http://localhost/api/jobs", {
          headers: {
            origin: "https://evil.example",
            cookie: `scopelens_owner=${"a".repeat(64)}`,
          },
        }),
      ),
    ).toThrow();
    await expect(
      readJson(
        new Request("http://localhost", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: "x".repeat(40000),
        }),
      ),
    ).rejects.toMatchObject({ status: 413 });
  });
});
