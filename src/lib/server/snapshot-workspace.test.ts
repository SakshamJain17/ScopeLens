import { expect, it } from "vitest";
import { SnapshotWorkspace, type SnapshotIO } from "./snapshot-workspace";
import { WorkspaceError } from "./workspace-store";
import { makeProject } from "../project";
function memoryBlob() {
  let current: { bytes: Uint8Array; etag: string } | null = null;
  let writes = 0;
  const io: SnapshotIO = {
    async read() {
      return current
        ? { bytes: new Uint8Array(current.bytes), etag: current.etag }
        : null;
    },
    async commit(bytes, expected) {
      if ((current?.etag ?? null) !== expected)
        throw new WorkspaceError("Concurrent publication", 409);
      writes++;
      current = { bytes: new Uint8Array(bytes), etag: String(writes) };
    },
  };
  return { io, writes: () => writes, current: () => current };
}
it("persists owner projects, links, pending replies and immutable baselines across fresh instances", async () => {
  const blob = memoryBlob();
  const run = <T>(
    write: boolean,
    fn: Parameters<SnapshotWorkspace["run"]>[1],
  ) => new SnapshotWorkspace(blob.io).run(write, fn) as Promise<T>;
  let p: any = await run(true, (s) =>
    s.save(
      "owner",
      makeProject(
        "Cloud fixture",
        "Build Home and Contact pages. No payments.",
      ),
    ),
  );
  await expect(run(false, (s) => s.get(p.id, "other"))).rejects.toThrow(
    "not found",
  );
  const q = p.analysis.questions[0];
  const requestId = crypto.randomUUID();
  const payload = { action: "link", questionIds: [q.id], hours: 24 };
  const linked: any = await run(true, (s) =>
    s.command("owner", p.id, p.serverRevision, requestId, payload),
  );
  const replay: any = await run(true, (s) =>
    s.command("owner", p.id, p.serverRevision, requestId, payload),
  );
  expect(replay.link.token).toBe(linked.link.token);
  p = linked.project;
  expect(
    (await run<any>(false, (s) => s.client(linked.link.token).view)).questions,
  ).toHaveLength(1);
  await run(true, (s) =>
    s.submit(linked.link.token, crypto.randomUUID(), [
      { questionId: q.id, answer: "Not sure yet" },
    ]),
  );
  expect(
    (await run<any>(false, (s) => s.inbox("owner", p.id))).submissions,
  ).toHaveLength(1);
  p = await run(true, (s) =>
    s.save("owner", {
      ...p,
      reviewedIds: p.analysis.items.map((i: any) => i.id),
    }),
  );
  p = (
    await run<any>(true, (s) =>
      s.command("owner", p.id, p.serverRevision, crypto.randomUUID(), {
        action: "baseline",
        reviewed: true,
      }),
    )
  ).project;
  const first = p.snapshots[0];
  expect(
    (await run<any>(false, (s) => s.get(p.id, "owner"))).snapshots[0],
  ).toEqual(first);
  await run(true, (s) => s.remove("owner", p.id, p.serverRevision));
  await expect(
    run(false, (s) => s.client(linked.link.token)),
  ).rejects.toThrow();
});
it("rejects concurrent first creation and concurrent updates instead of losing acknowledged data", async () => {
  const blob = memoryBlob();
  const a = new SnapshotWorkspace(blob.io),
    b = new SnapshotWorkspace(blob.io);
  const results = await Promise.allSettled([
    a.run(true, (s) => s.save("a", makeProject("A", "Build a gallery."))),
    b.run(true, (s) => s.save("b", makeProject("B", "Build a gallery."))),
  ]);
  expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  expect(results.filter((r) => r.status === "rejected")).toHaveLength(1);
  const winner: any = (
    results.find((r) => r.status === "fulfilled") as PromiseFulfilledResult<any>
  ).value;
  const owner = winner.title.toLowerCase();
  const saved = await a.run(false, (s) => s.get(winner.id, owner));
  const updates = await Promise.allSettled([
    a.run(true, (s) => s.save(owner, { ...saved, title: "One" })),
    b.run(true, (s) => s.save(owner, { ...saved, title: "Two" })),
  ]);
  expect(updates.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  expect(
    (await b.run(false, (s) => s.get(saved.id, owner))).serverRevision,
  ).toBe(saved.serverRevision! + 1);
});
it("does not publish failed commands or read-only operations, and preserves data on transport failure", async () => {
  const blob = memoryBlob();
  const runner = new SnapshotWorkspace(blob.io);
  await runner.run(false, (s) => s.list("owner"));
  expect(blob.writes()).toBe(0);
  const p = await runner.run(true, (s) =>
    s.save("owner", makeProject("A", "Build a gallery.")),
  );
  const n = blob.writes();
  await expect(runner.run(true, (s) => s.save("other", p))).rejects.toThrow();
  expect(blob.writes()).toBe(n);
  await runner.run(false, (s) => s.get(p.id, "owner"));
  expect(blob.writes()).toBe(n);
  const failure = new SnapshotWorkspace({
    ...blob.io,
    commit: async () => {
      throw new WorkspaceError("Unavailable", 503);
    },
  });
  await expect(
    failure.run(true, (s) =>
      s.save("owner", { ...p, title: "Unacknowledged" }),
    ),
  ).rejects.toThrow("Unavailable");
  expect((await runner.run(false, (s) => s.get(p.id, "owner"))).title).toBe(
    "A",
  );
});
it("fails closed on corrupt remote data without overwriting it", async () => {
  let writes = 0;
  const r = new SnapshotWorkspace({
    read: async () => ({ bytes: Buffer.from("corrupt"), etag: "1" }),
    commit: async () => {
      writes++;
    },
  });
  await expect(r.run(true, (s) => s.list("owner"))).rejects.toThrow(
    "not overwritten",
  );
  expect(writes).toBe(0);
});
