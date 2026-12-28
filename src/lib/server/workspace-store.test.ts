import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { WorkspaceStore } from "./workspace-store";
import { makeProject } from "../project";
import type { Draft } from "../types";
const text =
  "Build Home, Menu and Contact pages. No online payments. If approved, add booking.";
let store: WorkspaceStore;
beforeEach(() => (store = new WorkspaceStore(":memory:")));
afterEach(() => store.db.close());
const cmd = (
  p: Draft,
  payload: Record<string, unknown>,
  id = crypto.randomUUID(),
) => store.command("owner", p.id, p.serverRevision!, id, payload);
const created = () => store.save("owner", makeProject("Synthetic café", text));
function reviewed(p: Draft) {
  return store.save("owner", {
    ...p,
    reviewedIds: p.analysis.items.map((i) => i.id),
  });
}
describe("durable backend state and review boundaries", () => {
  it("isolates owners and rejects stale edits and snapshot tampering", () => {
    const p = created();
    expect(() => store.get(p.id, "other")).toThrow("not found");
    const next = store.save("owner", { ...p, title: "New title" });
    expect(() => store.save("owner", p)).toThrow("another tab");
    expect(() =>
      store.save("owner", { ...next, approved: { fake: "Approved" } }),
    ).toThrow("protected");
    expect(() =>
      store.save("owner", { ...next, snapshots: [{ id: "fake" }] }),
    ).toThrow();
    expect(
      store.db.prepare("SELECT count(*) AS n FROM evidence").get()!.n,
    ).toBeGreaterThan(0);
  });
  it("requires review, preserves uncertainty, records immutable baseline and replays commands", () => {
    let p = created();
    expect(() => cmd(p, { action: "baseline", reviewed: true })).toThrow(
      "Review every",
    );
    p = reviewed(p);
    const id = crypto.randomUUID(),
      payload = { action: "baseline", reviewed: true };
    const result = cmd(p, payload, id);
    expect(result.project.snapshots).toHaveLength(1);
    expect(cmd(p, payload, id).project.snapshots[0].id).toBe(
      result.project.snapshots[0].id,
    );
    expect(() => cmd(p, { action: "baseline", reviewed: false }, id)).toThrow(
      "different action",
    );
    expect(
      result.project.snapshots[0].items.find((i: { quote: string }) =>
        i.quote?.includes("If approved"),
      ).status,
    ).toBe("Unclear");
    expect(() =>
      store.save("owner", { ...result.project, snapshots: [] }),
    ).toThrow("protected");
  });
  it("rekeys supplied historical snapshots on separate imports without certifying approval", () => {
    let p = reviewed(created());
    p = cmd(p, { action: "baseline", reviewed: true }).project;
    const imported = store.save("other-owner", { ...p, id: crypto.randomUUID(), serverRevision: undefined });
    const repeated = store.save("other-owner", { ...p, id: crypto.randomUUID(), serverRevision: undefined });
    expect(imported.snapshots[0].id).not.toBe(p.snapshots[0].id);
    expect(imported.snapshots[0].id).not.toBe(repeated.snapshots[0].id);
    expect(imported.snapshots[0].reason).toContain("Imported builder record");
    expect(imported.snapshots[0].entries).toEqual(p.snapshots[0].entries);
  });
  it("persists projects and baselines across connections", () => {
    const dir = mkdtempSync(join(tmpdir(), "scopelens-workspace-"));
    const path = join(dir, "workspace.sqlite");
    const disk = new WorkspaceStore(path);
    let p = disk.save("owner", makeProject("Persistence", text));
    p = disk.save("owner", {
      ...p,
      reviewedIds: p.analysis.items.map((i) => i.id),
    });
    p = disk.command("owner", p.id, p.serverRevision!, crypto.randomUUID(), {
      action: "baseline",
      reviewed: true,
    }).project;
    disk.db.close();
    const reopened = new WorkspaceStore(path);
    expect(reopened.get(p.id, "owner").snapshots).toHaveLength(1);
    reopened.db.close();
    rmSync(dir, { recursive: true, force: true });
  });
  it("separates pending client replies from facts and allows undecided partial submissions", () => {
    const p = created();
    const q = p.analysis.questions.slice(0, 2);
    const result = cmd(p, {
      action: "link",
      questionIds: q.map((q) => q.id),
      hours: 24,
    });
    const view = store.client(result.link.token).view;
    expect(Object.keys(view).sort()).toEqual([
      "expiresAt",
      "questions",
      "title",
    ]);
    const input = [{ questionId: q[0].id, answer: "Not sure yet" }];
    const requestId = crypto.randomUUID();
    store.submit(result.link.token, requestId, input);
    expect(store.submit(result.link.token, requestId, input).duplicate).toBe(
      true,
    );
    expect(store.get(p.id, "owner").approved).toEqual({});
    expect(store.inbox("owner", p.id).submissions).toHaveLength(1);
    expect(() =>
      cmd(result.project, {
        action: "answer",
        itemId: q[0].linkedItemId,
        answer: "Not sure yet",
        reviewed: true,
      }),
    ).toThrow("concrete");
    expect(() =>
      store.submit(result.link.token, crypto.randomUUID(), [
        { questionId: "another-project-question", answer: "Something" },
      ]),
    ).toThrow("valid answers");
  });
  it("records explicit pending-response rejection without changing scope", () => {
    let p = created();
    const q = p.analysis.questions[0];
    const linked = cmd(p, { action: "link", questionIds: [q.id] });
    p = linked.project;
    store.submit(linked.link.token, crypto.randomUUID(), [
      { questionId: q.id, answer: "Not sure yet" },
    ]);
    const submission = store.inbox("owner", p.id).submissions[0];
    p = cmd(p, {
      action: "reviewReply",
      submissionId: submission.id,
      questionId: q.id,
      decision: "reject",
      reviewed: true,
    }).project;
    expect(p.approved).toEqual({});
    expect(store.inbox("owner", p.id).reviews[0].decision).toBe("reject");
  });
  it("applies only an exact submitted response after explicit review", () => {
    let p = created();
    const q = p.analysis.questions.find((q) => q.decisionKey === "deadline")!;
    const linked = cmd(p, { action: "link", questionIds: [q.id] });
    p = linked.project;
    const answer = "The deadline is 20 January 2027.";
    store.submit(linked.link.token, crypto.randomUUID(), [
      { questionId: q.id, answer },
    ]);
    const submission = store.inbox("owner", p.id).submissions[0];
    p = cmd(p, {
      action: "reviewReply",
      submissionId: submission.id,
      questionId: q.id,
      decision: "apply",
      reviewed: true,
    }).project;
    expect(p.approved[q.linkedItemId!]).toBe(answer);
    expect(p.snapshots).toEqual([]);
    expect(() =>
      cmd(p, {
        action: "reviewReply",
        submissionId: submission.id,
        questionId: q.id,
        decision: "apply",
        reviewed: true,
      }),
    ).toThrow("already reviewed");
  });
  it("revokes links, enforces expiry, and returns the same link for an idempotent create without storing raw tokens", () => {
    let p = created();
    const payload = {
        action: "link",
        questionIds: [p.analysis.questions[0].id],
        hours: 1,
      },
      id = crypto.randomUUID();
    const r = cmd(p, payload, id);
    expect(cmd(p, payload, id).link.token).toBe(r.link.token);
    const stored = store.db
      .prepare("SELECT result FROM commands WHERE request_id=?")
      .get(id) as { result: string };
    expect(stored.result).not.toContain(r.link.token);
    p = cmd(r.project, { action: "revoke", linkId: r.link.id }).project;
    expect(() => store.client(r.link.token)).toThrow("expired");
    const r2 = cmd(p, {
      action: "link",
      questionIds: [p.analysis.questions[0].id],
      hours: 1,
    });
    store.db
      .prepare("UPDATE client_links SET expires_at=0 WHERE id=?")
      .run(r2.link.id);
    expect(() => store.client(r2.link.token)).toThrow("expired");
  });
  it("applies selected exact changes only against their reviewed version", () => {
    let p = reviewed(created());
    p = cmd(p, { action: "baseline", reviewed: true }).project;
    const before = JSON.stringify(p.snapshots[0]);
    let r = cmd(p, {
      action: "proposal",
      text: "Remove Contact and add online payments.",
    });
    p = r.project;
    expect(() =>
      cmd(p, {
        action: "applyProposal",
        proposalId: r.proposal.id,
        selected: r.proposal.deltas.map((d: { id: string }) => d.id),
        approval: "Maybe approve",
        reviewed: true,
      }),
    ).toThrow("definite approval");
    const applied = cmd(p, {
      action: "applyProposal",
      proposalId: r.proposal.id,
      selected: r.proposal.deltas.map((d: { id: string }) => d.id),
      approval: "Client approved the selected changes.",
      reviewed: true,
      fee: "INR 4000",
      timing: "Two days",
    }).project;
    expect(applied.snapshots).toHaveLength(2);
    expect(JSON.stringify(applied.snapshots[0])).toBe(before);
    expect(
      applied.snapshots[1].entries!.some(
        (e: { text: string }) => e.text === "Contact page",
      ),
    ).toBe(false);
    expect(
      applied.snapshots[1].entries!.some(
        (e: { text: string }) => e.text === "Home page",
      ),
    ).toBe(true);
    expect(applied.brief.split("## Exclusions")[0]).not.toContain(
      "Contact page",
    );
    const stale = store.save("owner", {
      ...p,
      serverRevision: applied.serverRevision,
      snapshots: applied.snapshots,
      approved: applied.approved,
      messages: applied.messages,
      conflicts: applied.conflicts,
    });
    expect(() =>
      cmd(stale, {
        action: "applyProposal",
        proposalId: r.proposal.id,
        selected: [],
        approval: "Approved again",
        reviewed: true,
      }),
    ).toThrow("stale or closed");
  });
  it("rejects a proposal after another edit and keeps source history when messages change", () => {
    let p = reviewed(created());
    p = cmd(p, { action: "baseline", reviewed: true }).project;
    const r = cmd(p, { action: "proposal", text: "Add a gallery." });
    p = store.save("owner", { ...r.project, title: "Changed title" });
    expect(() =>
      cmd(p, {
        action: "applyProposal",
        proposalId: r.proposal.id,
        selected: r.proposal.deltas.map((d: { id: string }) => d.id),
        approval: "Approved the gallery",
        reviewed: true,
      }),
    ).toThrow("stale");
    const updated = cmd(p, {
      action: "messages",
      messages: [
        ...p.messages!,
        {
          id: "m2",
          role: "client",
          sender: "Client",
          text: "Project budget is INR 40000.",
          sentAt: null,
        },
      ],
    }).project;
    expect(updated.snapshots).toHaveLength(1);
    expect(updated.reviewedIds).toEqual([]);
  });
  it("removes projects with dependent links while protecting unrelated projects", () => {
    const p = created(),
      other = store.save("other", makeProject("Other", text));
    const r = cmd(p, {
      action: "link",
      questionIds: [p.analysis.questions[0].id],
    });
    expect(() =>
      store.remove("other", p.id, r.project.serverRevision!),
    ).toThrow("not found");
    store.remove("owner", p.id, r.project.serverRevision!);
    expect(() => store.client(r.link.token)).toThrow();
    expect(store.get(other.id, "other").title).toBe("Other");
  });
});
