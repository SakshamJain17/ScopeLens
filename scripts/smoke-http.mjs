import assert from "node:assert/strict";
const base = process.env.SCOPELENS_SMOKE_URL || "http://127.0.0.1:3000";
const local = /^https?:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?$/.test(base);
const approvedRemote =
  process.env.SCOPELENS_SMOKE_APPROVED_REMOTE === "true" &&
  base === "https://scopelens-app.vercel.app";
if (!local && !approvedRemote)
  throw new Error(
    "Use localhost, or explicitly authorize the existing ScopeLens production origin for fictional release verification.",
  );
const session = await fetch(base + "/api/projects");
assert.equal(session.status, 200);
const cookie = session.headers.get("set-cookie")?.split(";")[0];
assert(cookie, "Fresh private session required");
async function call(path, method = "GET", body, auth = true) {
  const r = await fetch(base + path, {
    method,
    headers: {
      ...(auth ? { cookie } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}),
      Origin: base,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: r.status, data: await r.json() };
}
const text =
  "Build Home, Menu and Contact pages. No online payments. If approved, add login.";
const analysis = (
  await call("/api/analyze", "POST", { text, mode: "local" }, false)
).data.analysis;
assert(
  analysis.items.find((i) => i.quote?.includes("If approved")).status ===
    "Unclear",
);
let project = (
  await call("/api/projects", "POST", {
    version: 1,
    id: crypto.randomUUID(),
    title: "Synthetic HTTP acceptance",
    original: text,
    analysis,
    answers: {},
    approved: {},
    notes: {},
    questionEdits: {},
    brief: "Draft for review",
    checked: [],
    updatedAt: new Date().toISOString(),
    snapshots: [],
    events: [],
  })
).data.project;
assert(project.serverRevision);
async function command(payload, requestId = crypto.randomUUID()) {
  const r = await call(`/api/projects/${project.id}`, "POST", {
    revision: project.serverRevision,
    requestId,
    payload,
  });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  project = r.data.project;
  return r.data;
}
let token;
try {
  const q = project.analysis.questions[0];
  const linkRequestId = crypto.randomUUID();
  const linkPayload = { action: "link", questionIds: [q.id], hours: 1 };
  const revisionBeforeLink = project.serverRevision;
  const link = await command(linkPayload, linkRequestId);
  const replay = await call(`/api/projects/${project.id}`, "POST", {
    revision: revisionBeforeLink,
    requestId: linkRequestId,
    payload: linkPayload,
  });
  assert.equal(replay.status, 200);
  assert.equal(replay.data.link.token, link.link.token);
  const stranger = await fetch(base + "/api/projects");
  const strangerCookie = stranger.headers.get("set-cookie")?.split(";")[0];
  assert(strangerCookie);
  const isolated = await fetch(base + `/api/projects/${project.id}`, {
    headers: { cookie: strangerCookie, Origin: base },
  });
  assert.equal(isolated.status, 404);
  token = link.link.token;
  const view = await call(`/api/client/${token}`, "GET", undefined, false);
  assert.equal(view.status, 200);
  assert(!("original" in view.data));
  assert(!("notes" in view.data));
  const submitted = await call(
    `/api/client/${token}`,
    "POST",
    {
      requestId: crypto.randomUUID(),
      answers: [{ questionId: q.id, answer: "Not sure yet" }],
    },
    false,
  );
  assert.equal(submitted.status, 200);
  const inbox = await call(`/api/projects/${project.id}`);
  assert.equal(inbox.data.submissions.length, 1);
  assert.deepEqual(inbox.data.project.approved, {});
  const saved = await call("/api/projects", "POST", {
    ...project,
    reviewedIds: project.analysis.items.map((i) => i.id),
  });
  assert.equal(saved.status, 200);
  project = saved.data.project;
  await command({ action: "baseline", reviewed: true });
  const first = JSON.stringify(project.snapshots[0]);
  const proposal = await command({
    action: "proposal",
    text: "Remove Contact and add online payments.",
  });
  await command({
    action: "applyProposal",
    proposalId: proposal.proposal.id,
    selected: proposal.proposal.deltas.map((d) => d.id),
    approval: "Client approved these selected changes.",
    reviewed: true,
    fee: "Entered by builder",
    timing: "Entered by builder",
  });
  assert.equal(JSON.stringify(project.snapshots[0]), first);
  assert.equal(project.snapshots.length, 2);
  const entries = project.snapshots[1].entries;
  assert(!entries.some((e) => e.text === "Contact page"));
  assert(entries.some((e) => e.text === "Home page"));
  assert(entries.some((e) => e.text === "Menu page"));
  await command({ action: "revoke", linkId: link.link.id });
  assert.equal(
    (await call(`/api/client/${token}`, "GET", undefined, false)).status,
    404,
  );
  await command({
    action: "messages",
    messages: [
      ...project.messages,
      {
        id: crypto.randomUUID(),
        role: "client",
        sender: "Synthetic client",
        sentAt: null,
        text: "Use compostable packaging.",
      },
    ],
  });
  const coverage = (await call(`/api/projects/${project.id}`)).data.coverage;
  const missed = coverage.find((s) => s.state === "unreviewed");
  assert(missed, "Source blind spot must be visible");
  const blocked = await call(`/api/projects/${project.id}`, "POST", {
    revision: project.serverRevision,
    requestId: crypto.randomUUID(),
    payload: { action: "baseline", reviewed: true },
  });
  assert.equal(blocked.status, 409);
  await command({
    action: "coverage",
    segmentId: missed.segmentId,
    decision: "clarify",
    category: "deliverable",
    reviewed: true,
  });
  const finding = project.analysis.items.find((i) =>
    i.id.startsWith("manual-"),
  );
  assert.equal(finding.status, "Unclear");
  const reviewed = await call("/api/projects", "POST", {
    ...project,
    reviewedIds: project.analysis.items.map((i) => i.id),
  });
  assert.equal(reviewed.status, 200);
  project = reviewed.data.project;
  await command({ action: "baseline", reviewed: true });
  assert.equal(project.snapshots[2].sourceReview.clarify, 1);
  assert(!project.snapshots[2].entries.some((e) => /compostable/.test(e.text)));
  assert.equal(JSON.stringify(project.snapshots[0]), first);
  console.log(
    "PASS: local extraction → private save → question-only link → pending partial response → reviewed baseline → exact partial removal/exclusion reversal → immutable history → revocation → visible source blind spot → blocked baseline → unconfirmed clarification → reviewed source coverage. No provider calls.",
  );
} finally {
  if (project?.serverRevision)
    await call(`/api/projects/${project.id}`, "DELETE", {
      revision: project.serverRevision,
    });
}
