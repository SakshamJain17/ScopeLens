"use client";
import { useEffect, useState } from "react";
import type { Draft } from "@/lib/types";
import { workspaceRequest } from "@/lib/workspace-client";
import { pendingAnswerCount } from "@/lib/domain/journey";
import { reviewAnswer } from "@/lib/answer-review";
type Action = (payload: Record<string, unknown>) => Promise<any>;
type Inbox = {
  reviews: { submission_id: string; question_id: string; decision: string }[];
  links: {
    id: string;
    expires_at: number;
    revoked: number;
    questions: { text: string }[];
  }[];
  submissions: {
    id: string;
    created_at: string;
    data: {
      answers: { questionId: string; answer: string }[];
      questions: { id: string; itemId: string; text: string }[];
    };
  }[];
};
export default function HostedClarification({
  draft,
  questionIds,
  act,
  busy,
  onPendingChange,
}: {
  draft: Draft;
  questionIds: string[];
  act: Action;
  busy: boolean;
  onPendingChange?: (count: number) => void;
}) {
  const [inbox, setInbox] = useState<Inbox>({
      links: [],
      submissions: [],
      reviews: [],
    }),
    [link, setLink] = useState(""),
    [hours, setHours] = useState("72"),
    [error, setError] = useState(""),
    [checked, setChecked] = useState<Record<string, boolean>>({});
  const refresh = async () => {
    if (!draft.serverRevision) return;
    try {
      const result = await workspaceRequest(`/${draft.id}`);
      setInbox(result);
      onPendingChange?.(pendingAnswerCount(result));
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  };
  useEffect(() => {
    void refresh();
  }, [draft.id, draft.serverRevision]);
  return (
    <section className="panel hosted-inbox">
      <div className="panel-header">
        <div>
          <span className="eyebrow">DIRECT CLIENT HANDOFF</span>
          <h3>Questions out. Answers back.</h3>
        </div>
        <button
          className="button secondary small"
          disabled={busy || !draft.serverRevision}
          onClick={() => void refresh()}
        >
          Refresh replies
        </button>
      </div>
      <p>
        Share only the selected questions. Responses are saved as pending; your
        review decides whether they change the working brief.
      </p>
      <div className="button-row">
        <label>
          Link expiry
          <select value={hours} onChange={(e) => setHours(e.target.value)}>
            <option value="24">24 hours</option>
            <option value="72">3 days</option>
            <option value="168">7 days</option>
          </select>
        </label>
        <button
          className="button primary"
          disabled={busy || !questionIds.length}
          onClick={async () => {
            const result = await act({
              action: "link",
              questionIds,
              hours: Number(hours),
            });
            if (result?.link) {
              setLink(`${location.origin}/client/${result.link.token}`);
              void refresh();
            }
          }}
        >
          Create hosted client link
        </button>
      </div>
      {link && (
        <div className="hosted-link">
          <label>
            Question-only client link
            <input readOnly value={link} onFocus={(e) => e.target.select()} />
          </label>
          <a
            className="button secondary small"
            href={link}
            target="_blank"
            rel="noreferrer"
          >
            Open client form
          </a>
          <p className="muted">
            Localhost links work only on this machine. Another device needs an
            approved reachable host. Anyone with this link can answer; identity
            is not authenticated.
          </p>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      <details>
        <summary>{inbox.links.length} question link(s)</summary>
        {inbox.links.map((l) => (
          <div className="inbox-row" key={l.id}>
            <span>
              {l.questions.length} questions ·{" "}
              {l.revoked
                ? "revoked"
                : l.expires_at < Date.now()
                  ? "expired"
                  : `expires ${new Date(l.expires_at).toLocaleString()}`}
            </span>
            <button
              disabled={busy || !!l.revoked}
              className="text-button"
              onClick={() => act({ action: "revoke", linkId: l.id })}
            >
              Revoke link
            </button>
          </div>
        ))}
      </details>
      {!inbox.submissions.length ? (
        <p className="muted">
          No replies received yet. Open the client form in a second browser to
          try the complete handoff.
        </p>
      ) : (
        inbox.submissions.map((s) => (
          <article className="pending-submission" key={s.id}>
            <span className="eyebrow">
              PENDING RESPONSE · {new Date(s.created_at).toLocaleString()}
            </span>
            {s.data.answers.map((a) => {
              const question = s.data.questions.find(
                (q) => q.id === a.questionId,
              );
              const itemId = question?.itemId || "";
              const key = s.id + ":" + a.questionId;
              const unresolved = reviewAnswer(a.answer).unresolved;
              const review = inbox.reviews?.find(
                (r) =>
                  r.submission_id === s.id && r.question_id === a.questionId,
              );
              const applied = review?.decision === "apply";
              const rejected = review?.decision === "reject";
              return (
                <div key={key}>
                  <b>{question?.text}</b>
                  <blockquote>{a.answer}</blockquote>
                  {draft.approved[itemId] && !applied && (
                    <p>Earlier reviewed answer: {draft.approved[itemId]}</p>
                  )}
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={!!checked[key]}
                      onChange={(e) =>
                        setChecked({ ...checked, [key]: e.target.checked })
                      }
                      disabled={unresolved || applied || rejected}
                    />{" "}
                    I reviewed this answer against the question and earlier
                    evidence.
                  </label>
                  <button
                    className="button secondary small"
                    disabled={
                      busy || unresolved || applied || rejected || !checked[key]
                    }
                    onClick={() =>
                      act({
                        action: "reviewReply",
                        submissionId: s.id,
                        questionId: a.questionId,
                        decision: "apply",
                        reviewed: true,
                      })
                    }
                  >
                    {rejected
                      ? unresolved
                        ? "Reviewed — remains open"
                        : "Rejected — scope unchanged"
                      : applied
                        ? "Applied after review"
                        : unresolved
                          ? "Undecided — remains open"
                          : "Apply reviewed response"}
                  </button>
                  <button
                    className="text-button"
                    disabled={busy || applied || rejected}
                    onClick={() =>
                      act({
                        action: "reviewReply",
                        submissionId: s.id,
                        questionId: a.questionId,
                        decision: "reject",
                        reviewed: true,
                      })
                    }
                  >
                    {unresolved
                      ? "Acknowledge uncertain reply — keep open"
                      : "Reject response — keep scope unchanged"}
                  </button>
                </div>
              );
            })}
          </article>
        ))
      )}
    </section>
  );
}
