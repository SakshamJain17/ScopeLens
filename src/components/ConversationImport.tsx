"use client";
import { useMemo, useState } from "react";
import {
  acceptThread,
  previewThread,
  type SourceImport,
  type ImportMessage,
} from "@/lib/domain/thread-import";
import type { SourceMessage } from "@/lib/domain/contracts";
export type CaptureSource = {
  messages: SourceMessage[];
  sourceImport: SourceImport;
};
export default function ConversationImport({
  text,
  busy,
  onAccept,
}: {
  text: string;
  busy: boolean;
  onAccept: (capture: CaptureSource) => void;
}) {
  const [plain, setPlain] = useState(false);
  const preview = useMemo(() => previewThread(text, plain), [text, plain]);
  const [roles, setRoles] = useState<Record<string, ImportMessage["role"]>>({});
  const [reviewed, setReviewed] = useState(false);
  const [error, setError] = useState("");
  const count =
    preview.messages.reduce((n, m) => n + m.text.length, 0) +
    (preview.messages.length - 1) * 2;
  return (
    <section className="import-preview" aria-labelledby="import-heading">
      <span className="eyebrow">REVIEW BEFORE ANALYSIS</span>
      <h3 id="import-heading">Who said what?</h3>
      <p>
        Detected {preview.format} · {preview.messages.length} message(s) ·{" "}
        {count.toLocaleString()} / 5,000 body characters
      </p>
      <p className="muted">
        Names alone never establish client agreement. Assign roles and check the
        split. The complete pasted original is retained with exact message
        ranges.
      </p>
      <button
        type="button"
        className="text-button"
        disabled={busy}
        onClick={() => {
          setPlain(!plain);
          setReviewed(false);
          setRoles({});
        }}
      >
        {plain
          ? "Detect message boundaries again"
          : "Use the original as one message"}
      </button>
      {preview.messages.map((m, n) => (
        <article className="import-message" key={m.id}>
          <h4>
            {n + 1}. {m.sender}
          </h4>
          <small>{m.sentAt || "No timestamp supplied"}</small>
          <blockquote>
            {m.text ||
              "Empty body — correct the source or use one-message import."}
          </blockquote>
          <label>
            Role for message {n + 1}
            <select
              disabled={busy}
              value={roles[m.id] ?? m.role}
              onChange={(e) => {
                setRoles({
                  ...roles,
                  [m.id]: e.target.value as ImportMessage["role"],
                });
                setReviewed(false);
              }}
            >
              <option value="">Choose a role</option>
              <option value="client">Client statement</option>
              <option value="freelancer">
                Builder / freelancer suggestion
              </option>
              <option value="context">Background / system message</option>
            </select>
          </label>
        </article>
      ))}
      <label className="checkbox-label">
        <input
          type="checkbox"
          checked={reviewed}
          disabled={busy}
          onChange={(e) => setReviewed(e.target.checked)}
        />
        I checked every message boundary and sender role. These labels are
        supplied by me.
      </label>
      {error && (
        <p role="alert" className="error-text">
          {error}
        </p>
      )}
      <button
        type="button"
        className="button primary full"
        disabled={
          busy ||
          !reviewed ||
          count > 5000 ||
          preview.messages.length > 50 ||
          preview.messages.some(
            (m) => !(roles[m.id] ?? m.role) || !m.text.trim(),
          )
        }
        onClick={() => {
          try {
            onAccept(
              acceptThread(
                {
                  ...preview,
                  messages: preview.messages.map((m) => ({
                    ...m,
                    role: roles[m.id] ?? m.role,
                  })),
                },
                reviewed,
              ),
            );
          } catch (e) {
            setError((e as Error).message);
          }
        }}
      >
        Analyze reviewed messages locally
      </button>
    </section>
  );
}
