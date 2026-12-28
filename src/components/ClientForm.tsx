"use client";
import { useState } from "react";
import { ArrowUpRight, Check, Download, ShieldCheck } from "lucide-react";
import { Brand } from "./UI";
import { downloadFile } from "@/lib/storage";
import type { QuestionSet } from "@/lib/clarify";
export default function ClientForm({ set }: { set: QuestionSet }) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [done, setDone] = useState(false);
  return (
    <main className="client-page">
      <header>
        <Brand />
        <span className="meta">CLIENT CLARIFICATION</span>
      </header>
      <section className="client-card">
        <span className="eyebrow">A little clarity goes a long way</span>
        <h1>Let’s get on the same page.</h1>
        <p className="muted">
          A few questions about <b>{set.title}</b>. Answer what you know; leave
          uncertain decisions open.
        </p>
        <div className="notice">
          <ShieldCheck size={18} />
          <div>
            This form works in your browser. Nothing is submitted to a server.
            Download your answers and send the file to your project contact.
          </div>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            downloadFile(
              "scopelens-client-answers.json",
              JSON.stringify(
                {
                  v: 1,
                  projectId: set.projectId,
                  answers: set.questions.map((q) => ({
                    itemId: q.itemId,
                    question: q.text,
                    answer: answers[q.itemId] || "",
                  })),
                },
                null,
                2,
              ),
              "application/json",
            );
            setDone(true);
          }}
        >
          {set.questions.map((q, n) => (
            <div className="client-question" key={q.id}>
              <span className="meta">
                QUESTION {String(n + 1).padStart(2, "0")}
              </span>
              <label htmlFor={q.id}>{q.text}</label>
              <textarea
                id={q.id}
                rows={3}
                value={answers[q.itemId] || ""}
                onChange={(e) =>
                  setAnswers({ ...answers, [q.itemId]: e.target.value })
                }
                placeholder="Your answer, or ‘not decided yet’…"
                maxLength={5000}
              />
            </div>
          ))}
          <button className="button primary full">
            <Download size={16} />
            Download answers
            <ArrowUpRight size={16} />
          </button>
          {done && (
            <p role="status" className="success-text">
              <Check size={15} /> Answers downloaded. Send the JSON file to your
              project contact for review.
            </p>
          )}
        </form>
        <small>
          Answers are recorded input, not an authenticated signature or
          contract.
        </small>
      </section>
      <a
        className="text-button"
        href={typeof window !== "undefined" ? window.location.pathname : "/"}
      >
        Create your own ScopeLens project
        <ArrowUpRight size={14} />
      </a>
    </main>
  );
}
