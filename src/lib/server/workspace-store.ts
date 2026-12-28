import { isDeepStrictEqual } from "node:util";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync, chmodSync, readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { randomBytes, createHash, createHmac, randomUUID } from "node:crypto";
import { DraftSchema } from "../storage";
import type { Draft, Snapshot, AuditItem } from "../types";
import {
  migrateDraft,
  analyzeConversation,
  sourceText,
} from "../domain/conversation";
import {
  MessageSchema,
  type SourceMessage,
  type ScopeDelta,
} from "../domain/contracts";
import { snapshotFor, proposeScope, applyDeltas } from "../domain/scope";
import { composeBrief } from "../brief";
import { scopePack } from "../domain/scope-pack";
import { applyCoverageReviews, sourceCoverage } from "../domain/coverage";
import { validateSourceImport } from "../domain/thread-import";
import { reviewAnswer } from "../answer-review";
export class WorkspaceError extends Error {
  constructor(
    message: string,
    public status = 409,
  ) {
    super(message);
  }
}
export const tokenDigest = (token: string) =>
  createHash("sha256").update(token).digest("hex");
export class WorkspaceStore {
  db: DatabaseSync;
  secret: Buffer;
  constructor(path: string) {
    if (path !== ":memory:")
      mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    if (path === ":memory:") this.secret = randomBytes(32);
    else {
      const secretPath = path + ".key";
      try {
        writeFileSync(secretPath, randomBytes(32), { flag: "wx", mode: 0o600 });
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
      }
      this.secret = readFileSync(secretPath);
    }
    this.db = new DatabaseSync(path);
    if (path !== ":memory:") chmodSync(path, 0o600);
    this.db
      .exec(`PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA journal_mode=DELETE;
      CREATE TABLE IF NOT EXISTS projects(id TEXT PRIMARY KEY,owner TEXT NOT NULL,revision INTEGER NOT NULL,data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS messages(id TEXT,project_id TEXT REFERENCES projects(id) ON DELETE CASCADE,position INTEGER,data TEXT NOT NULL,PRIMARY KEY(project_id,id));
      CREATE TABLE IF NOT EXISTS requirements(id TEXT,project_id TEXT REFERENCES projects(id) ON DELETE CASCADE,status TEXT,category TEXT,data TEXT NOT NULL,PRIMARY KEY(project_id,id));
      CREATE TABLE IF NOT EXISTS evidence(project_id TEXT,requirement_id TEXT,message_id TEXT,quote TEXT,start INTEGER,end INTEGER,FOREIGN KEY(project_id,requirement_id) REFERENCES requirements(project_id,id) ON DELETE CASCADE);
      CREATE TABLE IF NOT EXISTS coverage_reviews(project_id TEXT REFERENCES projects(id) ON DELETE CASCADE,segment_id TEXT,data TEXT NOT NULL,PRIMARY KEY(project_id,segment_id));
      CREATE TABLE IF NOT EXISTS snapshots(id TEXT PRIMARY KEY,project_id TEXT REFERENCES projects(id) ON DELETE CASCADE,version INTEGER NOT NULL,data TEXT NOT NULL,UNIQUE(project_id,version));
      CREATE TABLE IF NOT EXISTS events(id TEXT PRIMARY KEY,project_id TEXT REFERENCES projects(id) ON DELETE CASCADE,kind TEXT,data TEXT,created_at TEXT);
      CREATE TABLE IF NOT EXISTS client_links(id TEXT PRIMARY KEY,project_id TEXT REFERENCES projects(id) ON DELETE CASCADE,token_hash TEXT UNIQUE NOT NULL,expires_at INTEGER NOT NULL,revoked INTEGER DEFAULT 0,source_revision INTEGER NOT NULL,questions TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS submissions(id TEXT PRIMARY KEY,link_id TEXT REFERENCES client_links(id) ON DELETE CASCADE,request_id TEXT NOT NULL,data TEXT NOT NULL,created_at TEXT NOT NULL,UNIQUE(link_id,request_id));
      CREATE TABLE IF NOT EXISTS reply_reviews(submission_id TEXT REFERENCES submissions(id) ON DELETE CASCADE,question_id TEXT,project_id TEXT REFERENCES projects(id) ON DELETE CASCADE,decision TEXT NOT NULL,created_at TEXT NOT NULL,PRIMARY KEY(submission_id,question_id));
      CREATE TABLE IF NOT EXISTS proposals(id TEXT PRIMARY KEY,project_id TEXT REFERENCES projects(id) ON DELETE CASCADE,revision INTEGER NOT NULL,baseline_id TEXT NOT NULL,state TEXT NOT NULL,data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS commands(project_id TEXT REFERENCES projects(id) ON DELETE CASCADE,request_id TEXT,result TEXT NOT NULL,payload TEXT NOT NULL,PRIMARY KEY(project_id,request_id));
      CREATE INDEX IF NOT EXISTS projects_owner ON projects(owner);
      CREATE INDEX IF NOT EXISTS links_project ON client_links(project_id);`);
  }
  tx<T>(fn: () => T): T {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const r = fn();
      this.db.exec("COMMIT");
      return r;
    } catch (e) {
      this.db.exec("ROLLBACK");
      throw e;
    }
  }
  get(id: string, owner: string): Draft {
    const row = this.db
      .prepare("SELECT data FROM projects WHERE id=? AND owner=?")
      .get(id, owner) as { data: string } | undefined;
    if (!row) throw new WorkspaceError("Project not found.", 404);
    return JSON.parse(row.data);
  }
  list(owner: string): Draft[] {
    return (
      this.db
        .prepare(
          "SELECT data FROM projects WHERE owner=? ORDER BY rowid DESC LIMIT 100",
        )
        .all(owner) as { data: string }[]
    ).map((r) => JSON.parse(r.data));
  }
  audit(id: string, kind: string, data: unknown) {
    this.db
      .prepare("INSERT INTO events VALUES(?,?,?,?,?)")
      .run(
        randomUUID(),
        id,
        kind,
        JSON.stringify(data),
        new Date().toISOString(),
      );
  }
  write(draft: Draft, owner: string, create = false) {
    Object.assign(draft, DraftSchema.parse(draft));
    draft.updatedAt = new Date().toISOString();
    draft.serverRevision = (draft.serverRevision || 0) + 1;
    if (create)
      this.db
        .prepare("INSERT INTO projects VALUES(?,?,?,?)")
        .run(draft.id, owner, draft.serverRevision, JSON.stringify(draft));
    else
      this.db
        .prepare("UPDATE projects SET revision=?,data=? WHERE id=? AND owner=?")
        .run(draft.serverRevision, JSON.stringify(draft), draft.id, owner);
    this.db.prepare("DELETE FROM evidence WHERE project_id=?").run(draft.id);
    this.db
      .prepare("DELETE FROM requirements WHERE project_id=?")
      .run(draft.id);
    this.db.prepare("DELETE FROM messages WHERE project_id=?").run(draft.id);
    this.db
      .prepare("DELETE FROM coverage_reviews WHERE project_id=?")
      .run(draft.id);
    for (const r of draft.coverageReviews || [])
      this.db
        .prepare("INSERT INTO coverage_reviews VALUES(?,?,?)")
        .run(draft.id, r.segmentId, JSON.stringify(r));
    for (const [n, m] of (draft.messages || []).entries())
      this.db
        .prepare("INSERT INTO messages VALUES(?,?,?,?)")
        .run(m.id, draft.id, n, JSON.stringify(m));
    for (const item of draft.analysis.items) {
      this.db
        .prepare("INSERT INTO requirements VALUES(?,?,?,?,?)")
        .run(
          item.id,
          draft.id,
          item.status,
          item.category,
          JSON.stringify(item),
        );
      if (item.quote)
        this.db
          .prepare("INSERT INTO evidence VALUES(?,?,?,?,?,?)")
          .run(
            draft.id,
            item.id,
            item.sourceMessageId || null,
            item.quote,
            item.sourceStart ?? item.start,
            item.sourceEnd ?? item.end,
          );
    }
    return draft;
  }
  save(owner: string, input: unknown) {
    return this.tx(() => {
      const parsed = DraftSchema.parse(input) as Draft;
      if (parsed.id === "demo-lumina" && !parsed.serverRevision)
        parsed.id = randomUUID();
      if (parsed.original.length < 3)
        throw new WorkspaceError("A source brief is required.", 400);
      const exists = this.db
        .prepare("SELECT owner FROM projects WHERE id=?")
        .get(parsed.id) as { owner: string } | undefined;
      if (!exists) {
        if (
          (
            this.db
              .prepare("SELECT count(*) AS n FROM projects WHERE owner=?")
              .get(owner) as { n: number }
          ).n >= 100
        )
          throw new WorkspaceError(
            "Project limit reached. Export and delete older projects.",
            429,
          );
        let draft: Draft;
        try {
          draft = migrateDraft({ ...parsed, serverRevision: 0 });
          if (draft.sourceImport)
            validateSourceImport(draft.sourceImport, draft.messages!);
        } catch (e) {
          throw new WorkspaceError(
            e instanceof Error ? e.message : "Invalid original source.",
            400,
          );
        }
        // Imported baselines remain supplied historical records; source evidence must still be real.
        for (const snapshot of draft.snapshots) {
          snapshot.id = randomUUID();
          for (const item of snapshot.items)
            if (item.quote && !draft.original.includes(item.quote))
              throw new WorkspaceError(
                "Imported baseline has evidence absent from its source.",
                400,
              );
          snapshot.reason = `Imported builder record: ${snapshot.reason}`;
        }
        this.write(draft, owner, true);
        for (const [n, s] of draft.snapshots.entries())
          this.db
            .prepare("INSERT INTO snapshots VALUES(?,?,?,?)")
            .run(s.id, draft.id, n + 1, JSON.stringify(s));
        this.audit(draft.id, "created", { mode: draft.analysis.mode });
        return draft;
      }
      const old = this.get(parsed.id, owner);
      if (old.serverRevision !== parsed.serverRevision)
        throw new WorkspaceError(
          "Project changed in another tab. Reload the server copy before saving.",
        );
      for (const field of [
        "snapshots",
        "approved",
        "messages",
        "conflicts",
        "coverageReviews",
        "sourceImport",
      ] as const)
        if (!isDeepStrictEqual(parsed[field] || [], old[field] || []))
          throw new WorkspaceError(
            `Use the reviewed ${field} action; generic saves cannot alter protected state.`,
          );
      const draft = {
        ...old,
        title: parsed.title,
        answers: parsed.answers,
        notes: parsed.notes,
        questionEdits: parsed.questionEdits,
        checked: parsed.checked,
        brief: parsed.brief,
        reviewedIds: parsed.reviewedIds || [],
      };
      if (
        draft.reviewedIds.some(
          (id) => !old.analysis.items.some((i) => i.id === id),
        )
      )
        throw new WorkspaceError("Invalid review item.", 400);
      if (!isDeepStrictEqual(parsed.questionEdits, old.questionEdits))
        this.db
          .prepare("UPDATE client_links SET revoked=1 WHERE project_id=?")
          .run(draft.id);
      this.audit(draft.id, "saved", { previousRevision: old.serverRevision });
      return this.write(draft, owner);
    });
  }
  command(
    owner: string,
    id: string,
    revision: number,
    requestId: string,
    payload: Record<string, unknown>,
  ) {
    return this.tx(() => {
      const draft = this.get(id, owner);
      const serialized = JSON.stringify(payload);
      const prior = this.db
        .prepare(
          "SELECT result,payload FROM commands WHERE project_id=? AND request_id=?",
        )
        .get(id, requestId) as { result: string; payload: string } | undefined;
      if (prior) {
        if (prior.payload !== serialized)
          throw new WorkspaceError(
            "Command ID reused with a different action.",
          );
        const replay = JSON.parse(prior.result);
        if (payload.action === "link" && replay.link)
          replay.link.token = createHmac("sha256", this.secret)
            .update(`${owner}:${id}:${requestId}`)
            .digest("hex");
        return replay;
      }
      if (draft.serverRevision !== revision)
        throw new WorkspaceError(
          "This action is stale. Reload the project and review the current version.",
        );
      const action = payload.action;
      let extra: Record<string, unknown> = {};
      if (action === "messages") {
        const incoming = (payload.messages as unknown[]).map((m) =>
          MessageSchema.parse(m),
        );
        if (
          !incoming.length ||
          incoming.length > 50 ||
          new Set(incoming.map((m) => m.id)).size !== incoming.length
        )
          throw new WorkspaceError("Invalid source messages.", 400);
        const original = sourceText(incoming);
        if (original.length > 5000)
          throw new WorkspaceError(
            "Conversation exceeds 5,000 characters.",
            400,
          );
        const result = analyzeConversation(incoming);
        draft.messages = incoming;
        draft.original = original;
        draft.analysis = result.analysis;
        draft.conflicts = result.conflicts;
        draft.approved = {};
        draft.answers = {};
        draft.reviewedIds = [];
        draft.coverageReviews = [];
        // The capture remains a historical raw import when source messages are appended.
        draft.brief = composeBrief(
          draft.title,
          draft.analysis,
          {},
          draft.notes,
        );
        this.db
          .prepare("UPDATE client_links SET revoked=1 WHERE project_id=?")
          .run(id);
      } else if (action === "resolve") {
        const conflict = draft.conflicts?.find(
          (c) => c.id === payload.conflictId,
        );
        if (
          !conflict ||
          !["keep-earlier", "use-later", "ask-again"].includes(
            String(payload.resolution),
          )
        )
          throw new WorkspaceError("Invalid conflict resolution.", 400);
        conflict.resolution = payload.resolution as typeof conflict.resolution;
        conflict.selectedId =
          conflict.resolution === "keep-earlier"
            ? conflict.itemIds[0]
            : conflict.resolution === "use-later"
              ? conflict.itemIds.at(-1)!
              : null;
        const result = analyzeConversation(draft.messages!, draft.conflicts);
        draft.analysis = result.analysis;
        draft.conflicts = result.conflicts;
        applyCoverageReviews(draft);
        draft.reviewedIds = [];
        for (const itemId of conflict.itemIds) delete draft.approved[itemId];
        draft.brief = composeBrief(
          draft.title,
          draft.analysis,
          draft.approved,
          draft.notes,
        );
      } else if (action === "coverage") {
        if (
          payload.reviewed !== true ||
          !["context", "clarify"].includes(String(payload.decision))
        )
          throw new WorkspaceError(
            "Choose a reviewed passage disposition.",
            400,
          );
        const segment = sourceCoverage(draft).find(
          (s) => s.segmentId === payload.segmentId,
        );
        if (!segment || segment.state === "linked")
          throw new WorkspaceError(
            "Review an uncovered passage from the current source.",
            400,
          );
        const category = String(payload.category || "other");
        if (
          !["deliverable", "constraint", "responsibility", "other"].includes(
            category,
          )
        )
          throw new WorkspaceError("Invalid passage category.", 400);
        const manualId = `manual-${segment.segmentId}`;
        draft.analysis.items = draft.analysis.items.filter(
          (i) => i.id !== manualId,
        );
        draft.analysis.questions = draft.analysis.questions.filter(
          (q) => q.linkedItemId !== manualId,
        );
        delete draft.approved[manualId];
        delete draft.answers[manualId];
        draft.reviewedIds = (draft.reviewedIds || []).filter(
          (v) => v !== manualId,
        );
        draft.coverageReviews = [
          ...(draft.coverageReviews || []).filter(
            (r) => r.segmentId !== segment.segmentId,
          ),
          {
            segmentId: segment.segmentId,
            messageId: segment.messageId,
            start: segment.start,
            end: segment.end,
            quote: segment.quote,
            decision: payload.decision as "context" | "clarify",
            category: category as
              "deliverable" | "constraint" | "responsibility" | "other",
          },
        ];
        applyCoverageReviews(draft);
        draft.brief = composeBrief(
          draft.title,
          draft.analysis,
          draft.approved,
          draft.notes,
        );
        this.db
          .prepare("UPDATE client_links SET revoked=1 WHERE project_id=?")
          .run(id);
      } else if (action === "reviewReply") {
        const row = this.db
          .prepare(
            "SELECT submissions.data FROM submissions JOIN client_links ON client_links.id=submissions.link_id WHERE submissions.id=? AND client_links.project_id=?",
          )
          .get(String(payload.submissionId), id) as
          { data: string } | undefined;
        const decision = String(payload.decision);
        if (
          !row ||
          !["apply", "reject"].includes(decision) ||
          payload.reviewed !== true
        )
          throw new WorkspaceError(
            "Review a valid pending response first.",
            400,
          );
        const submission = JSON.parse(row.data);
        const question = submission.questions.find(
          (q: { id: string }) => q.id === payload.questionId,
        );
        const answer = submission.answers.find(
          (a: { questionId: string }) => a.questionId === payload.questionId,
        )?.answer;
        if (!question || !answer)
          throw new WorkspaceError(
            "Response does not match this question.",
            400,
          );
        if (
          this.db
            .prepare(
              "SELECT decision FROM reply_reviews WHERE submission_id=? AND question_id=?",
            )
            .get(String(payload.submissionId), String(payload.questionId))
        )
          throw new WorkspaceError("This response was already reviewed.");
        if (decision === "apply") {
          const item = draft.analysis.items.find(
            (i) => i.id === question.itemId,
          );
          if (!item || item.contextOnly || reviewAnswer(answer).unresolved)
            throw new WorkspaceError(
              "This response remains unresolved or belongs to obsolete source context.",
              400,
            );
          draft.answers[item.id] = answer;
          draft.approved[item.id] = answer;
          draft.reviewedIds = (draft.reviewedIds || []).filter(
            (id) => id !== item.id,
          );
          draft.brief = composeBrief(
            draft.title,
            draft.analysis,
            draft.approved,
            draft.notes,
          );
        }
        this.db
          .prepare("INSERT INTO reply_reviews VALUES(?,?,?,?,?)")
          .run(
            String(payload.submissionId),
            String(payload.questionId),
            id,
            decision,
            new Date().toISOString(),
          );
      } else if (action === "answer") {
        const itemId = String(payload.itemId);
        const item = draft.analysis.items.find((i) => i.id === itemId);
        const answer = String(payload.answer || "").trim();
        if (
          payload.reviewed !== true ||
          !item ||
          answer.length > 5000 ||
          reviewAnswer(answer).unresolved
        )
          throw new WorkspaceError(
            "A concrete answer and explicit builder review are required.",
            400,
          );
        if (item.contextOnly)
          throw new WorkspaceError(
            "Context is not a client decision. Record the client's own message instead.",
            400,
          );
        draft.answers[itemId] = answer;
        draft.approved[itemId] = answer;
        draft.reviewedIds = (draft.reviewedIds || []).filter(
          (id) => id !== itemId,
        );
        draft.brief = composeBrief(
          draft.title,
          draft.analysis,
          draft.approved,
          draft.notes,
        );
      } else if (action === "reopen") {
        delete draft.approved[String(payload.itemId)];
        draft.reviewedIds = (draft.reviewedIds || []).filter(
          (id) => id !== payload.itemId,
        );
        draft.brief = composeBrief(
          draft.title,
          draft.analysis,
          draft.approved,
          draft.notes,
        );
      } else if (action === "baseline") {
        if (sourceCoverage(draft).some((s) => s.state === "unreviewed"))
          throw new WorkspaceError(
            "Review uncovered source passages in Conversation before recording a baseline.",
          );
        if (
          payload.reviewed !== true ||
          draft.analysis.items.some(
            (i) => !(draft.reviewedIds || []).includes(i.id),
          )
        )
          throw new WorkspaceError(
            "Review every evidence item and open decision before recording a baseline.",
          );
        if (draft.conflicts?.some((c) => c.resolution === "open"))
          throw new WorkspaceError(
            "Review open conflicts first; you may explicitly keep them unresolved with Ask again.",
          );
        if (draft.snapshots.length >= 50)
          throw new WorkspaceError(
            "Export and start a new project after 50 baselines.",
            429,
          );
        const snapshot = snapshotFor(
          draft,
          String(
            payload.reason ||
              "Builder-reviewed scope; unresolved decisions stay open.",
          ),
        );
        draft.snapshots.push(snapshot);
        this.db
          .prepare("INSERT INTO snapshots VALUES(?,?,?,?)")
          .run(
            snapshot.id,
            id,
            draft.snapshots.length,
            JSON.stringify(snapshot),
          );
      } else if (action === "link") {
        const ids = payload.questionIds as string[];
        const questions = draft.analysis.questions.filter(
          (q) => ids.includes(q.id) && !draft.approved[q.linkedItemId || ""],
        );
        if (
          !questions.length ||
          questions.length > 30 ||
          questions.length !== new Set(ids).size
        )
          throw new WorkspaceError("Choose valid open questions.", 400);
        const hours = Number(payload.hours || 72);
        if (!Number.isFinite(hours) || hours < 1 || hours > 168)
          throw new WorkspaceError("Link expiry must be 1–168 hours.", 400);
        const count = (
          this.db
            .prepare(
              "SELECT count(*) AS n FROM client_links WHERE project_id=? AND revoked=0 AND expires_at>?",
            )
            .get(id, Date.now()) as { n: number }
        ).n;
        if (count >= 20)
          throw new WorkspaceError("Revoke an older client link first.", 429);
        const token = createHmac("sha256", this.secret)
            .update(`${owner}:${id}:${requestId}`)
            .digest("hex"),
          linkId = randomUUID(),
          expiresAt = Date.now() + hours * 3600000;
        const publicQuestions = questions.map((q) => ({
          id: q.id,
          itemId: q.linkedItemId || q.id,
          text: draft.questionEdits[q.id] || q.question,
        }));
        this.db
          .prepare("INSERT INTO client_links VALUES(?,?,?,?,?,?,?)")
          .run(
            linkId,
            id,
            tokenDigest(token),
            expiresAt,
            0,
            revision,
            JSON.stringify(publicQuestions),
          );
        extra = {
          link: { id: linkId, token, expiresAt, questions: publicQuestions },
        };
      } else if (action === "revoke") {
        this.db
          .prepare(
            "UPDATE client_links SET revoked=1 WHERE id=? AND project_id=?",
          )
          .run(String(payload.linkId), id);
      } else if (action === "proposal") {
        const base = draft.snapshots.at(-1);
        if (!base) throw new WorkspaceError("Save a reviewed baseline first.");
        const followup = String(payload.text || "").trim();
        if (followup.length < 3 || followup.length > 5000)
          throw new WorkspaceError(
            "Enter a change of 3–5,000 characters.",
            400,
          );
        const proposal = {
          id: randomUUID(),
          baselineId: base.id,
          text: followup,
          deltas: proposeScope(base, followup),
          revision: revision + 1,
        };
        this.db
          .prepare("INSERT INTO proposals VALUES(?,?,?,?,?,?)")
          .run(
            proposal.id,
            id,
            revision + 1,
            base.id,
            "open",
            JSON.stringify(proposal),
          );
        extra = { proposal };
      } else if (action === "applyProposal") {
        if (sourceCoverage(draft).some((s) => s.state === "unreviewed"))
          throw new WorkspaceError(
            "Review uncovered source passages before applying a version change.",
          );
        const row = this.db
          .prepare("SELECT * FROM proposals WHERE id=? AND project_id=?")
          .get(String(payload.proposalId), id) as
          | {
              revision: number;
              baseline_id: string;
              state: string;
              data: string;
            }
          | undefined;
        const base = draft.snapshots.at(-1);
        if (
          !row ||
          row.state !== "open" ||
          row.revision !== revision ||
          row.baseline_id !== base?.id
        )
          throw new WorkspaceError(
            "Proposal is stale or closed. Compare against the current baseline again.",
          );
        const approval = String(payload.approval || "").trim();
        if (
          payload.reviewed !== true ||
          approval.length < 8 ||
          approval.length > 2000 ||
          reviewAnswer(approval).unresolved ||
          /\b(?:reject|not approved|do not approve|don't approve|not agreed)\b/i.test(
            approval,
          )
        )
          throw new WorkspaceError(
            "Supply and review a definite approval record; client identity remains unverified.",
            400,
          );
        if (draft.snapshots.length >= 50)
          throw new WorkspaceError("Baseline limit reached.", 429);
        const proposal = JSON.parse(row.data);
        const entries = applyDeltas(
          base!,
          proposal.deltas,
          payload.selected as string[],
        );
        const snapshot = snapshotFor(
          draft,
          "Selected scope changes applied after builder review of supplied approval.",
          entries,
        );
        snapshot.approvalRecord = {
          text: approval,
          fee: String(payload.fee || "").slice(0, 1000),
          timing: String(payload.timing || "").slice(0, 1000),
          proposalId: proposal.id,
        };
        const kept = entries.map((e): AuditItem => ({
          id: e.id,
          category:
            e.kind === "deliverable"
              ? "feature"
              : e.kind === "responsibility"
                ? "responsibility"
                : "constraint",
          status: "Confirmed by client reply",
          scopeKind: e.kind,
          label: e.text,
          quote: null,
          start: null,
          end: null,
          note: "Reviewed scope entry. Original evidence is retained in the baseline evidence appendix.",
          confidence: "medium",
          why: "Explicitly retained or changed in a builder-reviewed version.",
          answer: e.text,
          replyQuote: e.evidence.quote,
        }));
        // The new version is authoritative for current scope; retain original quoted records as context.
        draft.analysis.items = [
          ...draft.analysis.items.map((i) =>
            i.quote
              ? { ...i, category: "context" as const, contextOnly: true }
              : i,
          ),
          ...kept,
        ];
        draft.approved = {};
        snapshot.items = structuredClone(draft.analysis.items);
        snapshot.approved = {};
        draft.snapshots.push(snapshot);
        draft.brief = scopePack(draft);
        snapshot.brief = draft.brief;
        this.db
          .prepare("INSERT INTO snapshots VALUES(?,?,?,?)")
          .run(
            snapshot.id,
            id,
            draft.snapshots.length,
            JSON.stringify(snapshot),
          );
        this.db
          .prepare("UPDATE proposals SET state='applied' WHERE id=?")
          .run(proposal.id);
      } else throw new WorkspaceError("Unknown project action.", 400);
      const event = {
        id: randomUUID(),
        kind: (action === "baseline"
          ? "baseline"
          : action === "answer"
            ? "answer"
            : action === "applyProposal"
              ? "change"
              : "note") as Draft["events"][number]["kind"],
        title: `Reviewed action: ${action}`,
        detail: "Recorded by the application backend.",
        createdAt: new Date().toISOString(),
      };
      draft.events = [...draft.events, event].slice(-500);
      this.write(draft, owner);
      this.audit(id, String(action), payload);
      const result = { project: draft, ...extra };
      const storedResult = structuredClone(result) as any;
      if (storedResult.link) delete storedResult.link.token;
      this.db
        .prepare("INSERT INTO commands VALUES(?,?,?,?)")
        .run(id, requestId, JSON.stringify(storedResult), serialized);
      return result;
    });
  }
  inbox(owner: string, id: string) {
    this.get(id, owner);
    return {
      links: (
        this.db
          .prepare(
            "SELECT id,expires_at,revoked,questions FROM client_links WHERE project_id=? ORDER BY rowid DESC",
          )
          .all(id) as {
          id: string;
          expires_at: number;
          revoked: number;
          questions: string;
        }[]
      ).map((l) => ({ ...l, questions: JSON.parse(l.questions) })),
      reviews: this.db
        .prepare(
          "SELECT submission_id,question_id,decision FROM reply_reviews WHERE project_id=?",
        )
        .all(id) as {
        submission_id: string;
        question_id: string;
        decision: string;
      }[],
      submissions: (
        this.db
          .prepare(
            "SELECT submissions.id,submissions.data,submissions.created_at FROM submissions JOIN client_links ON client_links.id=submissions.link_id WHERE client_links.project_id=? ORDER BY submissions.rowid DESC",
          )
          .all(id) as { id: string; data: string; created_at: string }[]
      ).map((s) => ({ ...s, data: JSON.parse(s.data) })),
    };
  }
  client(token: string) {
    const link = this.db
      .prepare("SELECT * FROM client_links WHERE token_hash=?")
      .get(tokenDigest(token)) as
      | {
          id: string;
          project_id: string;
          expires_at: number;
          revoked: number;
          questions: string;
        }
      | undefined;
    if (!link || link.revoked || link.expires_at < Date.now())
      throw new WorkspaceError(
        "This question link is expired, revoked or unavailable.",
        404,
      );
    const project = this.db
      .prepare("SELECT data FROM projects WHERE id=?")
      .get(link.project_id) as { data: string };
    return {
      link,
      view: {
        title: JSON.parse(project.data).title,
        questions: JSON.parse(link.questions),
        expiresAt: link.expires_at,
      },
    };
  }
  submit(
    token: string,
    requestId: string,
    answers: { questionId: string; answer: string }[],
  ) {
    return this.tx(() => {
      const { link, view } = this.client(token);
      const prior = this.db
        .prepare(
          "SELECT data FROM submissions WHERE link_id=? AND request_id=?",
        )
        .get(link.id, requestId) as { data: string } | undefined;
      const normalized = answers.map((a) => ({
        questionId: a.questionId,
        answer: a.answer.trim(),
      }));
      if (prior) {
        if (
          JSON.stringify(JSON.parse(prior.data).answers) !==
          JSON.stringify(normalized)
        )
          throw new WorkspaceError(
            "Submission ID reused with different answers.",
          );
        return { received: true, duplicate: true };
      }
      if (
        !normalized.length ||
        new Set(normalized.map((a) => a.questionId)).size !==
          normalized.length ||
        normalized.some(
          (a) =>
            !a.answer ||
            a.answer.length > 2000 ||
            !view.questions.some((q: { id: string }) => q.id === a.questionId),
        )
      )
        throw new WorkspaceError(
          "Submit valid answers to the questions on this link.",
          400,
        );
      if (
        (
          this.db
            .prepare("SELECT count(*) AS n FROM submissions WHERE link_id=?")
            .get(link.id) as { n: number }
        ).n >= 30
      )
        throw new WorkspaceError(
          "This link has reached its response limit.",
          429,
        );
      this.db
        .prepare("INSERT INTO submissions VALUES(?,?,?,?,?)")
        .run(
          randomUUID(),
          link.id,
          requestId,
          JSON.stringify({ answers: normalized, questions: view.questions }),
          new Date().toISOString(),
        );
      this.audit(link.project_id, "client-submitted", { linkId: link.id });
      return { received: true, duplicate: false };
    });
  }
  remove(owner: string, id: string, revision: number) {
    return this.tx(() => {
      const draft = this.get(id, owner);
      if (draft.serverRevision !== revision)
        throw new WorkspaceError("Deletion is stale. Reload first.");
      this.db
        .prepare("DELETE FROM projects WHERE id=? AND owner=?")
        .run(id, owner);
    });
  }
}
let singleton: WorkspaceStore | undefined;
export function workspaceStore() {
  if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME)
    throw new WorkspaceError(
      "Shared workspace storage needs a persistent backend. Local analysis and browser backups remain available.",
      503,
    );
  return (singleton ??= new WorkspaceStore(
    resolve(process.env.SCOPELENS_DATA_DIR || ".scopelens", "workspace.sqlite"),
  ));
}
