"use client";
import { nextAction } from "@/lib/domain/journey";
import type { Draft, Stage } from "@/lib/types";
export default function NextAction({
  draft,
  busy,
  onCapture,
  onNavigate,
  pendingReplies,
}: {
  draft: Draft;
  pendingReplies: number;
  busy: boolean;
  onCapture: () => void;
  onNavigate: (s: Stage) => void;
}) {
  const next = nextAction(draft, pendingReplies);
  return (
    <section className="next-action-card" aria-labelledby="next-action-heading">
      <div>
        <span className="eyebrow">YOUR NEXT STEP</span>
        <h2 id="next-action-heading">{next.title}</h2>
        <p>{next.detail}</p>
      </div>
      <div className="next-action-buttons">
        <button
          className="button primary"
          disabled={busy}
          onClick={() =>
            next.stage === "capture"
              ? onCapture()
              : onNavigate(next.stage as Stage)
          }
        >
          {next.label}
        </button>
        <button
          className="text-button"
          disabled={busy}
          onClick={() =>
            onNavigate(
              draft.id === "demo-lumina" ? "conversation" : "questions",
            )
          }
        >
          {draft.id === "demo-lumina"
            ? "Explore the fictional example"
            : "Clarify with the client"}
        </button>
      </div>
    </section>
  );
}
