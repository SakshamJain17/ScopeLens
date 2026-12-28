"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
export default function HostedClientForm({ token }: { token: string }) {
  const [data, setData] = useState<{
    title: string;
    questions: { id: string; text: string }[];
    expiresAt: number;
  } | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({}),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [sent, setSent] = useState(false);
  const requestId = useRef<string | null>(null);
  useEffect(() => {
    let active = true;
    fetch(`/api/client/${token}`, { cache: "no-store" })
      .then(async (r) => {
        const result = await r.json();
        if (!r.ok) throw new Error(result.error);
        if (active) setData(result);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [token]);
  return (
    <main className="client-portal">
      <Link href="/">ScopeLens</Link>
      <span className="eyebrow">CLIENT CLARIFICATION</span>
      <h1>{data?.title || "A clearer project starts here."}</h1>
      <p>
        Answer what you know. Leave other questions blank or choose “Not sure
        yet.” Your answers will wait for the builder’s review.
      </p>
      {error && (
        <div className="notice" role="alert">
          {error}
        </div>
      )}
      {sent ? (
        <section className="panel">
          <h2>Answers received.</h2>
          <p>
            Your responses are pending review. They have not changed the agreed
            scope.
          </p>
          <button
            className="button secondary"
            onClick={() => {
              setSent(false);
              requestId.current = null;
              setAnswers({});
            }}
          >
            Send another partial response
          </button>
        </section>
      ) : data ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError("");
            requestId.current ||= crypto.randomUUID();
            try {
              const response = await fetch(`/api/client/${token}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  requestId: requestId.current,
                  answers: Object.entries(answers)
                    .filter(([, v]) => v.trim())
                    .map(([questionId, answer]) => ({ questionId, answer })),
                }),
              });
              const result = await response.json();
              if (!response.ok) throw new Error(result.error);
              setSent(true);
            } catch (e) {
              setError((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          {data.questions.map((q, n) => (
            <section className="panel client-question" key={q.id}>
              <span className="eyebrow">QUESTION {n + 1}</span>
              <label htmlFor={q.id}>{q.text}</label>
              <textarea
                id={q.id}
                rows={3}
                maxLength={2000}
                value={answers[q.id] || ""}
                onChange={(e) => {
                  requestId.current = null;
                  setAnswers({ ...answers, [q.id]: e.target.value });
                }}
              />
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  requestId.current = null;
                  setAnswers({ ...answers, [q.id]: "Not sure yet" });
                }}
              >
                Not sure yet
              </button>
            </section>
          ))}
          <p className="muted">
            Avoid credentials or sensitive payment details. Link expires{" "}
            {new Date(data.expiresAt).toLocaleString()}. Anyone holding this
            link can submit answers; identity is not authenticated.
          </p>
          <button
            className="button primary"
            disabled={busy || !Object.values(answers).some((v) => v.trim())}
          >
            {busy ? "Sending…" : "Send answers for review"}
          </button>
        </form>
      ) : !error ? (
        <p role="status">Loading your questions…</p>
      ) : null}
    </main>
  );
}
