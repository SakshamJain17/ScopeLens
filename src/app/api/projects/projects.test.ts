import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { WorkspaceStore } from "@/lib/server/workspace-store";
import { makeProject } from "@/lib/project";
import { GET, POST } from "./route";
import { GET as getProject, POST as command, DELETE } from "./[id]/route";
import {
  GET as getClient,
  POST as submitClient,
} from "../client/[token]/route";
let store: WorkspaceStore;
vi.mock("@/lib/server/workspace-store", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/server/workspace-store")>();
  return { ...actual, workspaceStore: () => store };
});
beforeEach(() => (store = new WorkspaceStore(":memory:")));
afterEach(() => store.db.close());
const req = (
  method = "GET",
  body?: unknown,
  owner = "a".repeat(64),
  origin = "http://localhost",
) =>
  new Request("http://localhost/api/projects", {
    method,
    headers: {
      origin,
      "Content-Type": "application/json",
      cookie: `scopelens_workspace=${owner}`,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const context = (id: string) => ({ params: Promise.resolve({ id }) });
it("establishes a private session and supports real client partial submission without changing facts", async () => {
  const response = await GET(new Request("http://localhost/api/projects"));
  expect(response.headers.get("set-cookie")).toContain(
    "HttpOnly; SameSite=Strict",
  );
  expect(response.headers.get("cache-control")).toBe("no-store");
  const created = await POST(
    req(
      "POST",
      makeProject("API fixture", "Build a contact form. No maintenance."),
    ),
  );
  expect(created.status).toBe(200);
  let p = (await created.json()).project;
  const qs = p.analysis.questions.slice(0, 2).map((q: { id: string }) => q.id);
  const linkResponse = await command(
    req("POST", {
      revision: p.serverRevision,
      requestId: crypto.randomUUID(),
      payload: { action: "link", questionIds: qs, hours: 24 },
    }),
    context(p.id),
  );
  expect(linkResponse.status).toBe(200);
  const result = await linkResponse.json();
  p = result.project;
  const token = result.link.token;
  const viewResponse = await getClient(
    new Request("http://localhost/api/client/test"),
    { params: Promise.resolve({ token }) },
  );
  const view = await viewResponse.json();
  expect(view.title).toBe("API fixture");
  expect(view).not.toHaveProperty("original");
  expect(view).not.toHaveProperty("notes");
  expect(view).not.toHaveProperty("owner");
  const submitted = await submitClient(
    req("POST", {
      requestId: crypto.randomUUID(),
      answers: [{ questionId: qs[0], answer: "Not sure yet" }],
    }),
    { params: Promise.resolve({ token }) },
  );
  expect(submitted.status).toBe(200);
  const fetched = await getProject(req(), context(p.id));
  const fetchedData = await fetched.json();
  expect(fetchedData.submissions).toHaveLength(1);
  expect(fetchedData.project.approved).toEqual({});
  expect(
    (await getProject(req("GET", undefined, "b".repeat(64)), context(p.id)))
      .status,
  ).toBe(404);
  expect(
    (await DELETE(req("DELETE", { revision: p.serverRevision }), context(p.id)))
      .status,
  ).toBe(200);
  expect(
    (
      await getClient(new Request("http://localhost/api/client/test"), {
        params: Promise.resolve({ token }),
      })
    ).status,
  ).toBe(404);
});
it("rejects cross-origin saves, absent sessions, invalid JSON and oversized request streams", async () => {
  expect(
    (
      await POST(
        req(
          "POST",
          makeProject("Test", "Build a website."),
          undefined,
          "https://other.example",
        ),
      )
    ).status,
  ).toBe(403);
  expect(
    (
      await POST(
        new Request("http://localhost/api/projects", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: "{}",
        }),
      )
    ).status,
  ).toBe(401);
  const invalid = new Request("http://localhost/api/projects", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      cookie: `scopelens_workspace=${"a".repeat(64)}`,
    },
    body: "{",
  });
  expect((await POST(invalid)).status).toBe(400);
  expect(
    (await POST(req("POST", { text: "x".repeat(1_000_001) }))).status,
  ).toBe(413);
});
it("cannot bypass review or insert a model-supplied baseline with a generic update", async () => {
  const created = await POST(
    req("POST", makeProject("Review", "Build a website.")),
  );
  const p = (await created.json()).project;
  expect(
    (
      await POST(
        req("POST", {
          ...p,
          approved: { [p.analysis.items[0].id]: "Pretend approved" },
        }),
      )
    ).status,
  ).toBe(409);
  const result = await command(
    req("POST", {
      revision: p.serverRevision,
      requestId: crypto.randomUUID(),
      payload: { action: "baseline", reviewed: true },
    }),
    context(p.id),
  );
  expect(result.status).toBe(409);
});
