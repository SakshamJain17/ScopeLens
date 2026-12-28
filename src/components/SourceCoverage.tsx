"use client";
import { useState } from "react";
import { sourceCoverage } from "@/lib/domain/coverage";
import type { Draft } from "@/lib/types";
export default function SourceCoverage({
  draft,
  act,
  busy,
}: {
  draft: Draft;
  busy: boolean;
  act: (p: Record<string, unknown>) => Promise<unknown>;
}) {
  const segments = sourceCoverage(draft);
  const pending = segments.filter((s) => s.state === "unreviewed");
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [categories, setCategories] = useState<Record<string, string>>({});
  const [showAll, setShowAll] = useState(false);
  return (
    <section
      className="panel coverage-panel"
      id="source-coverage"
      aria-labelledby="coverage-heading"
    >
      <span className="eyebrow">EXTRACTION SAFETY NET</span>
      <h2 id="coverage-heading">What might have been missed?</h2>
      <p>
        {pending.length
          ? `${pending.length} source passage${pending.length === 1 ? " is" : "s are"} not fully represented by extracted findings. Review each one before saving a baseline.`
          : "Every source passage is linked or explicitly reviewed. This does not prove that the extraction or interpretation is complete."}
      </p>
      <p className="muted">
        This is a literal coverage check, not an AI accuracy score. Mark a
        passage as background, or flag it for clarification. A flagged passage
        stays unconfirmed.
      </p>
      <button className="text-button" onClick={() => setShowAll(!showAll)}>
        {showAll
          ? "Show only passages needing review"
          : `Show all ${segments.length} source passages`}
      </button>
      {(showAll ? segments : pending).map((s) => (
        <article className="coverage-passage" key={s.segmentId}>
          <header>
            <b>{s.sender}</b>
            <span className={`coverage-state ${s.state}`}>
              {s.state === "linked"
                ? "Linked to findings"
                : s.state === "context"
                  ? "Reviewed as background"
                  : s.state === "clarify"
                    ? "Flagged — remains open"
                    : "Needs your review"}
            </span>
          </header>
          <blockquote>{s.quote}</blockquote>
          <small>
            Original message characters {s.start}–{s.end} · {s.role}
          </small>
          {s.state !== "linked" && (
            <>
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={!!checked[s.segmentId]}
                  disabled={busy}
                  onChange={(e) =>
                    setChecked({ ...checked, [s.segmentId]: e.target.checked })
                  }
                />
                I checked this passage against the original message.
              </label>
              <label>
                What does this passage concern?
                <select
                  disabled={busy}
                  value={categories[s.segmentId] || "other"}
                  onChange={(e) =>
                    setCategories({
                      ...categories,
                      [s.segmentId]: e.target.value,
                    })
                  }
                >
                  <option value="other">Other open decision</option>
                  <option value="deliverable">Possible deliverable</option>
                  <option value="constraint">Constraint or exclusion</option>
                  <option value="responsibility">Responsibility</option>
                </select>
              </label>
              <div className="button-row">
                <button
                  className="button secondary small"
                  disabled={
                    busy || !checked[s.segmentId] || s.state === "context"
                  }
                  onClick={() =>
                    void act({
                      action: "coverage",
                      segmentId: s.segmentId,
                      decision: "context",
                      reviewed: true,
                    })
                  }
                >
                  Mark as background context
                </button>
                <button
                  className="button secondary small"
                  disabled={
                    busy || !checked[s.segmentId] || s.state === "clarify"
                  }
                  onClick={() =>
                    void act({
                      action: "coverage",
                      segmentId: s.segmentId,
                      decision: "clarify",
                      category: categories[s.segmentId] || "other",
                      reviewed: true,
                    })
                  }
                >
                  Flag for clarification
                </button>
              </div>
            </>
          )}
        </article>
      ))}
    </section>
  );
}
