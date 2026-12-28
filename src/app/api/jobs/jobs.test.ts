import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { JobStore } from "@/lib/processing/store";
import { GET, POST } from "./route";
import { GET as status, POST as action, DELETE as remove } from "./[id]/route";
import { POST as worker } from "./worker/route";
let store: JobStore;
vi.mock("@/lib/processing/store", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/processing/store")>();
  return { ...actual, jobStore: () => store };
});
beforeEach(() => {
  store = new JobStore(":memory:");
  vi.stubEnv("SCOPELENS_WORKER_SECRET", "w".repeat(32));
});
afterEach(() => {
  store.db.close();
  vi.unstubAllEnvs();
});
const req = (
  method = "GET",
  body?: unknown,
  owner = "a".repeat(64),
  extra: Record<string, string> = {},
) =>
  new Request("http://localhost/api/jobs", {
    method,
    headers: {
      origin: "http://localhost",
      cookie: `scopelens_owner=${owner}`,
      "content-type": "application/json",
      ...extra,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
it("creates a private cookie and supports the full mock HTTP workflow", async () => {
  const session = await GET(new Request("http://localhost/api/jobs"));
  expect(session.headers.get("set-cookie")).toContain(
    "HttpOnly; SameSite=Strict",
  );
  expect(session.headers.get("cache-control")).toBe("no-store");
  const data = {
    requestId: crypto.randomUUID(),
    title: "HTTP fixture",
    text: "Build a website. If approved, add login. No maintenance.",
    provider: "mock",
  };
  const created = await POST(req("POST", data));
  expect(created.status).toBe(202);
  const id = (await created.json()).job.id,
    ctx = { params: Promise.resolve({ id }) };
  expect(
    (await status(req("GET", undefined, "b".repeat(64)), ctx)).status,
  ).toBe(404);
  const result = await action(req("POST", { action: "dispatch" }), ctx);
  const job = (await result.json()).job;
  expect(job.status).toBe("review");
  expect(job).not.toHaveProperty("owner");
  expect(
    (
      await action(
        req("POST", {
          action: "review",
          version: 1,
          reviewed: [],
          saveBaseline: true,
        }),
        ctx,
      )
    ).status,
  ).toBe(409);
  const review = await action(
    req("POST", {
      action: "review",
      version: job.version,
      reviewed: job.analysis.items.map((i: { id: string }) => i.id),
      saveBaseline: true,
    }),
    ctx,
  );
  expect(review.status).toBe(200);
  const saved = (await review.json()).job;
  expect(saved.status).toBe("baselined");
  expect(saved.baseline.approved).toEqual({});
  expect((await status(req(), ctx)).status).toBe(200);
  expect((await remove(req("DELETE"), ctx)).status).toBe(200);
  expect((await status(req(), ctx)).status).toBe(404);
});
it("rejects paid use without approval, cross-origin creates and unauthenticated workers", async () => {
  vi.stubEnv("SCOPELENS_PAID_JOBS_APPROVED", "false");
  const data = {
    requestId: crypto.randomUUID(),
    title: "Fixture",
    text: "Build a website",
    provider: "adaption",
    externalConsent: true,
  };
  expect((await POST(req("POST", data))).status).toBe(403);
  expect(
    (
      await POST(
        req("POST", { ...data, provider: "mock" }, undefined, {
          origin: "https://other.example",
        }),
      )
    ).status,
  ).toBe(403);
  expect(
    (await worker(req("POST", { jobId: crypto.randomUUID() }))).status,
  ).toBe(401);
});
it("worker returns only status and cannot supply approvals or save a baseline", async () => {
  const job = store.create("owner", {
    requestId: crypto.randomUUID(),
    title: "Private title",
    text: "Build a private website",
    provider: "mock",
    externalConsent: false,
  });
  const response = await worker(
    req("POST", { jobId: job.id }, undefined, {
      authorization: `Bearer ${"w".repeat(32)}`,
    }),
  );
  expect(await response.json()).toEqual({
    jobId: job.id,
    status: "review",
    attempts: 1,
  });
  expect(store.get(job.id).baseline).toBeNull();
  const extra = await worker(
    req("POST", { jobId: job.id, saveBaseline: true }, undefined, {
      authorization: `Bearer ${"w".repeat(32)}`,
    }),
  );
  expect(extra.status).toBe(400);
});
