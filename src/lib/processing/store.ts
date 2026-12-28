import { DatabaseSync } from "node:sqlite";
import { mkdirSync, chmodSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import type { Job } from "./contracts";
import { composeBrief } from "../brief";

export class JobError extends Error {
  constructor(
    message: string,
    public status = 409,
  ) {
    super(message);
  }
}
/** SQLite transaction boundaries own transitions; no provider/network awaits inside a transaction. */
export class JobStore {
  db: DatabaseSync;
  constructor(path: string) {
    if (path !== ":memory:")
      mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    this.db = new DatabaseSync(path);
    if (path !== ":memory:") chmodSync(path, 0o600);
    this.db.exec(`PRAGMA busy_timeout=5000; PRAGMA journal_mode=DELETE;
      CREATE TABLE IF NOT EXISTS jobs (id TEXT PRIMARY KEY, owner TEXT NOT NULL, request_id TEXT NOT NULL,
      data TEXT NOT NULL, UNIQUE(owner, request_id));`);
  }
  transaction<T>(fn: () => T): T {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const result = fn();
      this.db.exec("COMMIT");
      return result;
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }
  get(id: string, owner?: string): Job {
    const row = this.db
      .prepare("SELECT data FROM jobs WHERE id = ?")
      .get(id) as { data: string } | undefined;
    if (!row) throw new JobError("Job not found.", 404);
    const job = JSON.parse(row.data) as Job;
    if (owner !== undefined && job.owner !== owner)
      throw new JobError("Job not found.", 404);
    return job;
  }
  status(id: string, owner: string) {
    return this.transaction(() => this.expire(this.get(id, owner)));
  }
  list(owner: string) {
    return this.transaction(() =>
      (
        this.db
          .prepare(
            "SELECT data FROM jobs WHERE owner = ? ORDER BY rowid DESC LIMIT 50",
          )
          .all(owner) as { data: string }[]
      ).map((row) => this.expire(JSON.parse(row.data))),
    );
  }
  put(job: Job) {
    job.updatedAt = new Date().toISOString();
    this.db
      .prepare("UPDATE jobs SET data = ? WHERE id = ?")
      .run(JSON.stringify(job), job.id);
    return job;
  }
  expire(job: Job) {
    // A dead worker or failed dispatch must become visible, never remain spinning forever.
    if (
      ["queued", "processing", "retrying"].includes(job.status) &&
      Date.now() - Date.parse(job.createdAt) > 300_000
    ) {
      job.status = "failed";
      job.error =
        "Processing expired. Create a new job or continue in the local workspace.";
      this.put(job);
    }
    return job;
  }
  create(
    owner: string,
    input: Pick<
      Job,
      "title" | "text" | "requestId" | "provider" | "externalConsent"
    >,
  ) {
    return this.transaction(() => {
      const existing = this.db
        .prepare("SELECT data FROM jobs WHERE owner = ? AND request_id = ?")
        .get(owner, input.requestId) as { data: string } | undefined;
      if (existing) {
        const job = JSON.parse(existing.data) as Job;
        if (
          job.text !== input.text ||
          job.title !== input.title ||
          job.provider !== input.provider
        )
          throw new JobError("Request ID already used for another brief.");
        return job;
      }
      if (
        (
          this.db
            .prepare("SELECT count(*) AS count FROM jobs WHERE owner = ?")
            .get(owner) as { count: number }
        ).count >= 50
      )
        throw new JobError(
          "Delete an older processing job before creating another.",
          429,
        );
      const now = new Date().toISOString();
      if (input.provider === "adaption") {
        const day = now.slice(0, 10);
        const count = (
          this.db
            .prepare(
              "SELECT count(*) AS count FROM jobs WHERE json_extract(data, '$.provider') = 'adaption' AND substr(json_extract(data, '$.createdAt'), 1, 10) = ?",
            )
            .get(day) as { count: number }
        ).count;
        // Deleted records must not reset this budget: recorded in a separate durable counter.
        this.db.exec(
          "CREATE TABLE IF NOT EXISTS live_budget (day TEXT PRIMARY KEY, used INTEGER NOT NULL)",
        );
        const used =
          (
            this.db
              .prepare("SELECT used FROM live_budget WHERE day = ?")
              .get(day) as { used: number } | undefined
          )?.used ?? count;
        const limit = Number(process.env.SCOPELENS_LIVE_JOBS_PER_DAY || "5");
        if (!Number.isSafeInteger(limit) || limit < 1 || used >= limit)
          throw new JobError("Daily live job limit reached.", 429);
        this.db
          .prepare(
            "INSERT INTO live_budget VALUES (?, ?) ON CONFLICT(day) DO UPDATE SET used = excluded.used",
          )
          .run(day, used + 1);
      }
      const job: Job = {
        ...input,
        id: randomUUID(),
        owner,
        status: "queued",
        attempts: 0,
        version: 1,
        createdAt: now,
        updatedAt: now,
        leaseUntil: 0,
        error: null,
        analysis: null,
        reviewed: [],
        baseline: null,
        metrics: null,
      };
      this.db
        .prepare("INSERT INTO jobs VALUES (?, ?, ?, ?)")
        .run(job.id, owner, input.requestId, JSON.stringify(job));
      return job;
    });
  }
  claim(id: string) {
    return this.transaction(() => {
      const job = this.expire(this.get(id));
      if (["review", "baselined", "failed"].includes(job.status))
        return { job, claimed: false };
      if (job.leaseUntil > Date.now())
        throw new JobError("Job is already processing.", 503);
      if (job.attempts >= 3) {
        job.status = "failed";
        job.error = "Retry limit reached.";
        return { job: this.put(job), claimed: false };
      }
      job.attempts++;
      job.status = "processing";
      job.leaseUntil = Date.now() + 45_000;
      job.error = null;
      return { job: this.put(job), claimed: true };
    });
  }
  complete(
    id: string,
    attempt: number,
    analysis: NonNullable<Job["analysis"]>,
    metrics: NonNullable<Job["metrics"]>,
  ) {
    return this.transaction(() => {
      const job = this.expire(this.get(id));
      if (job.status !== "processing" || job.attempts !== attempt)
        throw new JobError("Stale worker result ignored.");
      job.status = "review";
      job.analysis = analysis;
      job.metrics = metrics;
      job.leaseUntil = 0;
      job.version++;
      return this.put(job);
    });
  }
  fail(id: string, attempt: number, retryable: boolean) {
    return this.transaction(() => {
      const job = this.get(id);
      if (job.status !== "processing" || job.attempts !== attempt) return job;
      job.status = retryable && job.attempts < 3 ? "retrying" : "failed";
      job.error =
        job.status === "retrying"
          ? "Temporary provider failure; waiting for a bounded retry."
          : "Extraction failed. No baseline was created. Continue with local analysis or create a new job.";
      job.leaseUntil = 0;
      return this.put(job);
    });
  }
  review(
    id: string,
    owner: string,
    version: number,
    reviewed: string[],
    saveBaseline: boolean,
  ) {
    return this.transaction(() => {
      const job = this.get(id, owner);
      if (job.version !== version)
        throw new JobError("This review is stale. Reload the job.");
      if (job.status !== "review" || !job.analysis)
        throw new JobError("Only validated results can be reviewed.");
      const required = job.analysis.items.map((i) => i.id);
      if (
        reviewed.some((id) => !required.includes(id)) ||
        new Set(reviewed).size !== reviewed.length
      )
        throw new JobError("Invalid review selection.", 400);
      job.reviewed = reviewed;
      if (saveBaseline) {
        if (required.some((id) => !reviewed.includes(id)))
          throw new JobError(
            "Review every evidence item and open decision first.",
          );
        job.baseline = {
          id: randomUUID(),
          label: "Reviewed baseline v1",
          createdAt: new Date().toISOString(),
          items: structuredClone(job.analysis.items),
          questions: structuredClone(job.analysis.questions),
          approved: {},
          brief: composeBrief(job.title, job.analysis, {}, {}),
          reason:
            "Builder reviewed the evidence and open decisions. This is not client sign-off.",
        };
        job.status = "baselined";
      }
      job.version++;
      return this.put(job);
    });
  }
  delete(id: string, owner: string) {
    this.transaction(() => {
      const job = this.get(id, owner);
      if (job.status === "processing")
        throw new JobError("Wait for processing to finish before deleting.");
      this.db
        .prepare("DELETE FROM jobs WHERE id = ? AND owner = ?")
        .run(id, owner);
    });
  }
}
let singleton: JobStore | undefined;
export function jobStore() {
  if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME)
    throw new JobError(
      "Processing jobs require a persistent backend; ephemeral hosting is disabled.",
      503,
    );
  return (singleton ??= new JobStore(
    resolve(process.env.SCOPELENS_DATA_DIR || ".scopelens", "jobs.sqlite"),
  ));
}
