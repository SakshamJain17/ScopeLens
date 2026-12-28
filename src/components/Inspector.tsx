"use client";
import {
  Quote,
  ArrowUpRight,
  Fingerprint,
  GitBranch,
  MessageSquare,
  FileText,
} from "lucide-react";
import { Badge } from "./UI";
import { interpretationCheck, questionImpact, shortLabel } from "@/lib/graph";
import type { Analysis, AuditItem } from "@/lib/types";
export default function Inspector({
  item,
  analysis,
  note,
  onNote,
  onQuestion,
}: {
  item: AuditItem | undefined;
  analysis: Analysis;
  note: string;
  onNote: (value: string) => void;
  onQuestion: () => void;
}) {
  if (!item)
    return (
      <aside className="inspector">
        <div className="inspector-head">
          <span className="eyebrow">Source record</span>
          <FileText size={15} />
        </div>
        <div className="inspector-body">
          <h3>Words before assumptions.</h3>
          <p className="muted">
            Select a requirement to see its exact source, interpretation and
            connected decisions.
          </p>
          <blockquote className="source-mini">{analysis.original}</blockquote>
          <span className="meta">
            Original request · {analysis.original.length} characters
          </span>
        </div>
      </aside>
    );
  const readings = item.status === "Unclear" ? interpretationCheck(item) : null;
  const impact = questionImpact(analysis, item.id);
  return (
    <aside className="inspector">
      <div className="inspector-head">
        <span className="eyebrow">Evidence inspector</span>
        <Fingerprint size={16} />
      </div>
      <div className="inspector-body">
        <span className="meta">{item.id.toUpperCase()}</span>
        <h3>{shortLabel(item)}</h3>
        <Badge status={item.status} />
        <div className="section-label">
          <Quote size={13} />{" "}
          {item.answer ? "Recorded client answer" : "Original wording"}
        </div>
        {item.answer || item.quote ? (
          <blockquote>{item.answer || item.quote}</blockquote>
        ) : (
          <p className="empty-quote">
            This decision is not settled in the request.
          </p>
        )}
        {item.start != null && !item.answer && (
          <span className="meta">
            SOURCE · CHAR {item.start}–{item.end}
          </span>
        )}
        <p className="inspector-reason">{item.note || item.why}</p>
        {readings && (
          <details className="interpretations">
            <summary>
              <GitBranch size={13} /> Interpretation check
            </summary>
            <div>
              <span className="eyebrow">Strict reading</span>
              <p>{readings.strict}</p>
              <span className="eyebrow">Broader possibility</span>
              <p>{readings.broad}</p>
              <small>Illustrative readings, not additional requirements.</small>
            </div>
          </details>
        )}
        {impact > 0 && (
          <div className="impact-inline">
            <GitBranch size={14} />
            <span>
              Informs planning for <b>{impact}</b> source items
            </span>
          </div>
        )}
        <label className="section-label" htmlFor="builder-note">
          Builder note <span className="muted">· not client scope</span>
        </label>
        <textarea
          id="builder-note"
          className="note-input"
          placeholder="Add context for your team…"
          value={note}
          onChange={(e) => onNote(e.target.value)}
          rows={3}
          maxLength={2000}
        />
        {!item.status.startsWith("Confirmed") && (
          <button className="button primary full" onClick={onQuestion}>
            <MessageSquare size={14} /> Clarify with client
            <ArrowUpRight size={14} />
          </button>
        )}
      </div>
      <div className="inspector-trust">
        <Fingerprint size={13} /> Quotes checked locally. Interpretation needs
        review.
      </div>
    </aside>
  );
}
