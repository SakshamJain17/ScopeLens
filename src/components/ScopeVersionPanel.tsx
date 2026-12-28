"use client";
import { useEffect, useState } from "react";
import type { Draft } from "@/lib/types";
import type { ScopeDelta } from "@/lib/domain/contracts";
import { entriesOf, versionDiff, impactExplanation } from "@/lib/domain/scope";
type Action = (payload: Record<string, unknown>) => Promise<any>;
export default function ScopeVersionPanel({
  draft,
  act,
  busy,
}: {
  draft: Draft;
  act: Action;
  busy: boolean;
}) {
  const [text, setText] = useState(""),
    [proposal, setProposal] = useState<{
      id: string;
      revision: number;
      deltas: ScopeDelta[];
    } | null>(null),
    [selected, setSelected] = useState<string[]>([]),
    [approval, setApproval] = useState(""),
    [fee, setFee] = useState(""),
    [timing, setTiming] = useState(""),
    [reviewed, setReviewed] = useState(false),
    [from, setFrom] = useState(0),
    [to, setTo] = useState(Math.max(0, draft.snapshots.length - 1));
  useEffect(() => {
    setTo(Math.max(0, draft.snapshots.length - 1));
    setFrom(0);
  }, [draft.id, draft.snapshots.length]);
  const baseline = draft.snapshots.at(-1);
  if (!baseline)
    return (
      <section className="panel empty-state">
        <h2>Start with a reviewed baseline.</h2>
        <p>
          Review each evidence item in the ledger, then record a baseline from
          Project brief. Your original evidence and open decisions stay visible.
        </p>
      </section>
    );
  const diff =
    draft.snapshots[from] && draft.snapshots[to]
      ? versionDiff(draft.snapshots[from], draft.snapshots[to])
      : [];
  return (
    <div className="scope-version-grid">
      <section className="panel">
        <span className="eyebrow">EXACT ITEM-LEVEL SCOPE</span>
        <h2>Change with a clear before and after.</h2>
        <p>
          Comparing against {baseline.label}. Omission from a follow-up never
          removes scope.
        </p>
        <details>
          <summary>{entriesOf(baseline).length} recorded scope entries</summary>
          {entriesOf(baseline).map((e) => (
            <p key={e.id}>
              {e.kind} · {e.text}
            </p>
          ))}
        </details>
        <label>
          New client change request
          <textarea
            rows={4}
            maxLength={5000}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setProposal(null);
              setSelected([]);
              setReviewed(false);
            }}
            placeholder="Remove Contact and add online payments."
          />
        </label>
        <div className="button-row">
          <button
            className="button primary"
            disabled={busy || text.trim().length < 3}
            onClick={async () => {
              const r = await act({ action: "proposal", text });
              if (r) {
                setProposal(r.proposal);
                setSelected([]);
                setReviewed(false);
              }
            }}
          >
            Preview exact changes
          </button>
          <button
            className="text-button"
            onClick={() => {
              setText("Remove Contact and add online payments.");
              setProposal(null);
            }}
          >
            Use a fictional example
          </button>
        </div>
        {proposal && (
          <>
            <p className="muted">
              Preview only. Nothing has changed in the baseline.
            </p>
            {proposal.deltas.map((d) => {
              const impact = impactExplanation(d, draft);
              return (
                <article className="delta-card" key={d.id}>
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={selected.includes(d.id)}
                      disabled={
                        busy || d.kind === "clarify" || d.kind === "unchanged"
                      }
                      onChange={(e) =>
                        setSelected((s) =>
                          e.target.checked
                            ? [...s, d.id]
                            : s.filter((id) => id !== d.id),
                        )
                      }
                    />
                    {d.kind.toUpperCase()} · {d.quote}
                  </label>
                  <div className="delta-pair">
                    <div>
                      <small>BEFORE</small>
                      <p>{d.before?.text || "Not included"}</p>
                    </div>
                    <div>
                      <small>AFTER</small>
                      <p>
                        {d.after?.text ||
                          (d.kind === "removed"
                            ? "Explicitly removed"
                            : "Clarification required")}
                      </p>
                    </div>
                  </div>
                  <p>{d.reason}</p>
                  {impact.evidence.map((e) => (
                    <p key={e}>{e}</p>
                  ))}
                  {impact.suggestions.length > 0 && (
                    <details open>
                      <summary>
                        Planning impact — suggestions, not client facts
                      </summary>
                      {impact.suggestions.map((s) => (
                        <p key={s}>{s}</p>
                      ))}
                      {impact.questions.map((q) => (
                        <p key={q}>Open decision: {q}</p>
                      ))}
                    </details>
                  )}
                </article>
              );
            })}
            <button
              className="text-button"
              onClick={() => {
                setProposal(null);
                setSelected([]);
              }}
            >
              Discard preview — keep baseline unchanged
            </button>
          </>
        )}
      </section>
      <aside className="panel">
        <span className="eyebrow">VERSION-BOUND APPROVAL</span>
        <h3>Agree before applying.</h3>
        <label>
          Fee / revised total
          <input
            value={fee}
            maxLength={1000}
            onChange={(e) => setFee(e.target.value)}
            placeholder="To be confirmed"
          />
        </label>
        <label>
          Timeline impact
          <input
            value={timing}
            maxLength={1000}
            onChange={(e) => setTiming(e.target.value)}
            placeholder="To be confirmed"
          />
        </label>
        <label>
          Paste the actual approval record
          <textarea
            rows={4}
            maxLength={2000}
            value={approval}
            onChange={(e) => {
              setApproval(e.target.value);
              setReviewed(false);
            }}
          />
        </label>
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={reviewed}
            onChange={(e) => setReviewed(e.target.checked)}
          />{" "}
          I reviewed the selected changes, terms and supplied approval. Client
          identity is not authenticated.
        </label>
        <button
          className="button primary full"
          disabled={
            busy ||
            !proposal ||
            !selected.length ||
            !reviewed ||
            approval.trim().length < 8 ||
            proposal.revision !== draft.serverRevision
          }
          onClick={async () => {
            const r = await act({
              action: "applyProposal",
              proposalId: proposal!.id,
              selected,
              approval,
              fee,
              timing,
              reviewed,
            });
            if (r) {
              setProposal(null);
              setSelected([]);
              setApproval("");
              setReviewed(false);
            }
          }}
        >
          Apply selected changes as next baseline
        </button>
        {proposal && proposal.revision !== draft.serverRevision && (
          <p role="status">
            The project changed. Preview again before approval.
          </p>
        )}
        <h3>Compare reviewed versions</h3>
        <label>
          Earlier version
          <select
            value={from}
            onChange={(e) => setFrom(Number(e.target.value))}
          >
            {draft.snapshots.map((s, n) => (
              <option value={n} key={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Later version
          <select value={to} onChange={(e) => setTo(Number(e.target.value))}>
            {draft.snapshots.map((s, n) => (
              <option value={n} key={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        {diff.map((d) => (
          <div className={`version-diff ${d.kind}`} key={d.id}>
            <b>{d.kind}</b>
            <p>
              {d.before?.text || "—"} → {d.after?.text || "—"}
            </p>
          </div>
        ))}
      </aside>
    </div>
  );
}
