"use client";
import { useState } from "react";
import type { Draft } from "@/lib/types";
import type { SourceMessage } from "@/lib/domain/contracts";
type Action = (payload: Record<string, unknown>) => Promise<any>;
export default function ConversationPanel({
  draft,
  act,
  busy,
}: {
  draft: Draft;
  act: Action;
  busy: boolean;
}) {
  const [text, setText] = useState(""),
    [sender, setSender] = useState("Client"),
    [role, setRole] = useState<SourceMessage["role"]>("client"),
    [sentAt, setSentAt] = useState("");
  return (
    <section className="conversation-grid">
      <div className="panel">
        <span className="eyebrow">MESSAGE-LEVEL PROVENANCE</span>
        <h2>The whole conversation.</h2>
        <p className="muted">
          Sender labels and dates are supplied by you, not independently
          authenticated. Original messages remain available after conflict
          review.
        </p>
        {(draft.messages || []).map((m, n) => (
          <article className="source-message" key={m.id}>
            <header>
              <b>
                {String(n + 1).padStart(2, "0")} · {m.sender}
              </b>
              <span>
                {m.role} {m.sentAt ? `· ${m.sentAt}` : "· date not supplied"}
              </span>
            </header>
            <blockquote>{m.text}</blockquote>
            <span className="meta">
              {m.id} ·{" "}
              {
                draft.analysis.items.filter((i) => i.sourceMessageId === m.id)
                  .length
              }{" "}
              SOURCE-LINKED FINDINGS
            </span>
          </article>
        ))}
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const result = await act({
              action: "messages",
              messages: [
                ...(draft.messages || []),
                {
                  id: crypto.randomUUID(),
                  role,
                  sender: sender.trim() || role,
                  text: text.trim(),
                  sentAt: sentAt || null,
                },
              ],
            });
            if (result) setText("");
          }}
        >
          <h3>Add the next message</h3>
          <label>
            Sender label
            <input
              value={sender}
              maxLength={100}
              onChange={(e) => setSender(e.target.value)}
            />
          </label>
          <label>
            Role
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as SourceMessage["role"])}
            >
              <option value="client">Client statement</option>
              <option value="freelancer">
                Builder / freelancer suggestion
              </option>
              <option value="context">Background context</option>
            </select>
          </label>
          <label>
            Date / time, if supplied
            <input
              type="datetime-local"
              value={sentAt}
              onChange={(e) => setSentAt(e.target.value)}
            />
          </label>
          <label>
            Exact message
            <textarea
              disabled={busy}
              required
              minLength={3}
              maxLength={5000}
              rows={4}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </label>
          <p className="muted">
            Adding a source regenerates findings, resets working review/answers
            and revokes old question links. Earlier baselines remain intact.
          </p>
          <button
            className="button primary"
            disabled={busy || text.trim().length < 3}
          >
            Add message and reconcile
          </button>
        </form>
      </div>
      <aside className="panel">
        <span className="eyebrow">EXPLICIT CONFLICT REVIEW</span>
        <h2>Resolve the difference.</h2>
        {!draft.conflicts?.length && (
          <p>
            No supported contradictions detected. This is a heuristic check;
            review for omissions.
          </p>
        )}
        {draft.conflicts?.map((conflict) => (
          <article key={conflict.id} className="conflict-card">
            <b>
              {conflict.topic} · {conflict.resolution}
            </b>
            {conflict.itemIds.map((id) => {
              const item = draft.analysis.items.find((i) => i.id === id);
              const message = draft.messages?.find(
                (m) => m.id === item?.sourceMessageId,
              );
              return (
                <blockquote key={id}>
                  <small>
                    {message?.sender} · {message?.sentAt || "date not supplied"}
                  </small>
                  {item?.quote}
                </blockquote>
              );
            })}
            <p>
              Choose a reviewed interpretation. Later wording does not
              automatically replace an earlier decision.
            </p>
            <div className="button-row">
              {(
                [
                  ["keep-earlier", "Keep earlier"],
                  ["use-later", "Use later"],
                  ["ask-again", "Ask again"],
                ] as const
              ).map(([resolution, label]) => (
                <button
                  key={resolution}
                  className="button secondary small"
                  disabled={busy}
                  onClick={() =>
                    act({
                      action: "resolve",
                      conflictId: conflict.id,
                      resolution,
                    })
                  }
                >
                  {label}
                </button>
              ))}
            </div>
          </article>
        ))}
      </aside>
    </section>
  );
}
