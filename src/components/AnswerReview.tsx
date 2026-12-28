"use client";
import { useState } from "react";
import { Check, AlertCircle } from "lucide-react";
import { reviewAnswer } from "@/lib/answer-review";
import type { AuditItem } from "@/lib/types";
export default function AnswerReview({
  answer,
  item,
  previousAnswer,
  onApply,
}: {
  answer: string;
  item?: AuditItem;
  previousAnswer?: string;
  onApply: () => void;
}) {
  const [reviewed, setReviewed] = useState("");
  const review = reviewAnswer(answer, item, previousAnswer);
  return (
    <div className="answer-review">
      {review.differs && (
        <div className="answer-comparison">
          <div>
            <span className="eyebrow">Earlier wording</span>
            <p>{review.previous}</p>
          </div>
          <div>
            <span className="eyebrow">Pending client answer</span>
            <p>{review.proposed}</p>
          </div>
        </div>
      )}
      {review.unresolved && answer.trim() && (
        <p className="answer-unresolved">
          <AlertCircle size={14} /> This answer is still uncertain. Keep the
          decision open or ask again.
        </p>
      )}
      {review.differs && !review.unresolved && (
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={reviewed === answer}
            onChange={(e) => setReviewed(e.target.checked ? answer : "")}
          />
          I reviewed the difference and intend to use this answer. Earlier
          snapshots remain available.
        </label>
      )}
      <button
        className="button primary small"
        disabled={review.unresolved || (review.differs && reviewed !== answer)}
        onClick={onApply}
      >
        <Check size={13} />
        Apply reviewed answer
      </button>
    </div>
  );
}
