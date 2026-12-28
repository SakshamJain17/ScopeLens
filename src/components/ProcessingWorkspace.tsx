"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { readDocument } from "@/lib/import";
import { isExplicitExclusion } from "@/lib/engine/exclusions";
import type { PublicJob } from "@/lib/processing/contracts";
import { downloadFile } from "@/lib/storage";

type Config = {
  liveEnabled: boolean;
  estimate: { estimatedUsd: number | null };
};
async function api(path = "", method = "GET", body?: unknown) {
  const response = await fetch(`/api/jobs${path}`, {
    method,
    cache: "no-store",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Request failed.");
  return result;
}
export default function ProcessingWorkspace() {
  const [jobs, setJobs] = useState<PublicJob[]>([]),
    [job, setJob] = useState<PublicJob | null>(null);
  const [config, setConfig] = useState<Config | null>(null),
    [title, setTitle] = useState(""),
    [text, setText] = useState("");
  const [provider, setProvider] = useState<"mock" | "adaption">("mock"),
    [consent, setConsent] = useState(false);
  const [reviewed, setReviewed] = useState<string[]>([]),
    [ack, setAck] = useState(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [source, setSource] = useState<{ start: number; end: number } | null>(null);
  const load = async () => {
    const result = await api();
    setJobs(result.jobs);
    setConfig(result);
  };
  const show = (value: PublicJob) => {
    setJob(value);
    setReviewed(value.reviewed);
    setAck(false);
    setSource(null);
  };
  useEffect(() => {
    void load().catch((e) => setError(e.message));
  }, []);
  useEffect(() => {
    if (!job || !["queued", "processing", "retrying"].includes(job.status))
      return;
    let stopped = false;
    const timer = setInterval(() => {
      void api(`/${job.id}`)
        .then((r) => {
          if (stopped) return;
          setJob(r.job);
          if (r.job.status === "review") setReviewed(r.job.reviewed);
        })
        .catch((e) => setError(e.message));
    }, 2000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [job?.id, job?.status]);
  const act = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const dispatch = async (value: PublicJob) => {
    const result = await api(`/${value.id}`, "POST", { action: "dispatch" });
    show(result.job);
    await load();
  };
  const create = () =>
    act(async () => {
      const result = await api("", "POST", {
        requestId: crypto.randomUUID(),
        title: title.trim() || "Untitled project",
        text,
        provider,
        externalConsent: consent,
      });
      show(result.job);
      await load();
      await dispatch(result.job);
    });
  const save = (baseline: boolean) =>
    act(async () => {
      if (!job) return;
      const result = await api(`/${job.id}`, "POST", {
        action: "review",
        version: job.version,
        reviewed,
        saveBaseline: baseline,
      });
      show(result.job);
      await load();
    });
  return (
    <main className="processing-page">
      <header className="processing-header">
        <Link href="/workspace">ScopeLens / Workspace</Link>
        <span>Brief processing · preview</span>
      </header>
      <h1>Evidence before baseline.</h1>
      <p>
        Import a brief, inspect its source-linked findings, then save a reviewed
        baseline. Open decisions remain open.
      </p>
      <div role="status" aria-live="polite">
        {busy
          ? "Working…"
          : job
            ? `Job status: ${job.status} · attempt ${job.attempts} of 3`
            : "Ready"}
      </div>
      {error && (
        <p role="alert" className="error-text">
          {error}
        </p>
      )}
      <div className="processing-grid">
        <section className="processing-panel">
          <h2>1. Capture</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void create();
            }}
          >
            <label>
              Project name
              <input
                maxLength={160}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>
            <label>
              Original brief
              <textarea
                required
                minLength={3}
                maxLength={5000}
                rows={9}
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
            </label>
            <label>
              Import PDF, TXT, MD or EML
              <input
                type="file"
                accept=".pdf,.txt,.md,.eml"
                disabled={busy}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file)
                    void act(async () => {
                      const content = await readDocument(file);
                      if (content.length > 5000)
                        throw new Error(
                          "Choose an excerpt of at most 5,000 characters in the local workspace.",
                        );
                      setText(content);
                      if (!title) setTitle(file.name.slice(0, 160));
                    });
                }}
              />
            </label>
            <label>
              Processing
              <select
                value={provider}
                onChange={(e) => {
                  setProvider(e.target.value as typeof provider);
                  setConsent(false);
                }}
              >
                <option value="mock">Local integration mock · $0</option>
                <option value="adaption" disabled={!config?.liveEnabled}>
                  Adaption + n8n Cloud{" "}
                  {config?.liveEnabled ? "" : "· setup required"}
                </option>
              </select>
            </label>
            <p className="muted">
              Documents are read locally. Mock jobs store text on this app’s
              server and make no external calls.
            </p>
            {provider === "adaption" && (
              <>
                <p>
                  Planning estimate for this job, including 3 attempts: $
                  {config?.estimate.estimatedUsd?.toFixed(4) ?? "unavailable"}.
                  Actual billing may differ.
                </p>
                <label>
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                  />{" "}
                  I reviewed the estimate and authorize this brief to be sent to
                  Adaption for inference. No training is authorized.
                </label>
              </>
            )}
            <button
              className="primary"
              disabled={
                busy || !config || (provider === "adaption" && !consent)
              }
            >
              Process brief
            </button>
          </form>
          <h2>Saved processing jobs</h2>
          <p className="muted">
            Backend records are tied to this browser’s private session cookie.
            Export a baseline before clearing cookies.
          </p>
          {jobs.map((j) => (
            <div className="processing-job" key={j.id}>
              <button disabled={busy} onClick={() => show(j)}>
                {j.title} · {j.status}
              </button>
              <button
                disabled={busy || j.status === "processing"}
                aria-label={`Delete ${j.title}`}
                onClick={() => {
                  if (
                    window.confirm("Delete this backend job and its baseline?")
                  )
                    void act(async () => {
                      await api(`/${j.id}`, "DELETE");
                      if (job?.id === j.id) setJob(null);
                      await load();
                    });
                }}
              >
                Delete
              </button>
            </div>
          ))}
        </section>
        <section className="processing-panel">
          <h2>2. Validate & review</h2>
          {!job && <p>Your validated findings will appear here.</p>}
          {job && (
            <>
              <h3>{job.title}</h3>
              <p>
                {job.provider === "mock"
                  ? "Mock integration, not an Adaption quality measurement"
                  : "Adaption candidates verified by the application backend"}
              </p>
              {job.error && <p role="status">{job.error}</p>}
              {["queued", "retrying"].includes(job.status) && (
                <button
                  disabled={busy}
                  onClick={() => void act(() => dispatch(job))}
                >
                  Resume / redispatch job
                </button>
              )}
              <details open>
                <summary>Original source · UTF-16 character offsets</summary>
                <pre className="processing-source">
                  {source ? (
                    <>
                      {job.text.slice(0, source.start)}
                      <mark>{job.text.slice(source.start, source.end)}</mark>
                      {job.text.slice(source.end)}
                    </>
                  ) : (
                    job.text
                  )}
                </pre>
              </details>
              {job.analysis?.warning && (
                <p className="muted">{job.analysis.warning}</p>
              )}
              {job.analysis && (
                <>
                  <p>
                    {job.analysis.rejected} unsupported candidate(s) rejected.
                    “Confirmed” means explicitly stated, not client approval.
                  </p>
                  {job.analysis.items.map((item) => (
                    <article className="processing-finding" key={item.id}>
                      <label>
                        <input
                          type="checkbox"
                          checked={reviewed.includes(item.id)}
                          disabled={busy || job.status === "baselined"}
                          onChange={(e) =>
                            setReviewed((r) =>
                              e.target.checked
                                ? [...r, item.id]
                                : r.filter((id) => id !== item.id),
                            )
                          }
                        />{" "}
                        Reviewed · {item.status}{" "}
                        {isExplicitExclusion(item) ? "· Exclusion" : ""}
                      </label>
                      <p>{item.quote || item.label}</p>
                      {item.quote && item.start != null && item.end != null && (
                        <button
                          className="tool-button"
                          onClick={() =>
                            setSource({ start: item.start!, end: item.end! })
                          }
                        >
                          View source [{item.start}–{item.end}]
                        </button>
                      )}
                      <p className="muted">{item.why}</p>
                    </article>
                  ))}
                  <h3>Clarification questions</h3>
                  {job.analysis.questions.map((q) => (
                    <p className="processing-question" key={q.id}>
                      {q.question}
                    </p>
                  ))}
                  <h2>3. Save baseline</h2>
                  <p>
                    Review records acknowledge inspection. They never promote
                    tentative requirements or authenticate client agreement.
                  </p>
                  {job.status === "review" && (
                    <>
                      <button disabled={busy} onClick={() => void save(false)}>
                        Save review progress
                      </button>
                      <label>
                        <input
                          type="checkbox"
                          checked={ack}
                          onChange={(e) => setAck(e.target.checked)}
                        />{" "}
                        I reviewed the findings, exclusions, questions and
                        unresolved decisions.
                      </label>
                      <button
                        className="primary"
                        disabled={
                          busy ||
                          !ack ||
                          reviewed.length !== job.analysis.items.length
                        }
                        onClick={() => void save(true)}
                      >
                        Save reviewed baseline
                      </button>
                    </>
                  )}
                  {job.baseline && (
                    <>
                      <p role="status">
                        Baseline saved on the application backend ·{" "}
                        {new Date(job.baseline.createdAt).toLocaleString()}
                      </p>
                      <button
                        onClick={() =>
                          downloadFile(
                            "scopelens-baseline.md",
                            job.baseline!.brief,
                          )
                        }
                      >
                        Export Markdown
                      </button>
                      <button
                        onClick={() =>
                          downloadFile(
                            "scopelens-baseline.json",
                            JSON.stringify(
                              {
                                title: job.title,
                                original: job.text,
                                baseline: job.baseline,
                              },
                              null,
                              2,
                            ),
                            "application/json",
                          )
                        }
                      >
                        Export JSON
                      </button>
                    </>
                  )}
                </>
              )}
            </>
          )}
        </section>
      </div>
    </main>
  );
}
