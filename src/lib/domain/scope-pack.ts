import type { Draft } from "../types";
import { entriesOf, scopeEntries, versionDiff } from "./scope";
import { currentItems } from "../brief";
export function scopePack(draft: Draft, internal = false) {
  const baseline = draft.snapshots.at(-1);
  const entries = baseline
    ? entriesOf(baseline)
    : scopeEntries(currentItems(draft.analysis, draft.approved));
  const list = (kind: string) =>
    entries
      .filter((e) => e.kind === kind)
      .map((e) => `- ${e.text}`)
      .join("\n") || "To be confirmed";
  const questions = draft.analysis.questions.filter(
    (q) => !draft.approved[q.linkedItemId || ""],
  );
  const diff =
    draft.snapshots.length > 1
      ? versionDiff(draft.snapshots.at(-2)!, baseline!)
      : [];
  return `# ${draft.title}\n\nSCOPELENS · SCOPE PACK\n${baseline?.label || "Working draft — no baseline"}\nBuilder-reviewed record; not an authenticated client signature.${baseline?.sourceReview ? `\n\n## Source review\n${baseline.sourceReview.total} source passages checked: ${baseline.sourceReview.unreviewed} awaiting review, ${baseline.sourceReview.context} marked as background, ${baseline.sourceReview.clarify} flagged for clarification. Literal coverage is not proof of extraction completeness.` : ""}\n\n## Included scope\n${list("deliverable")}\n\n## Exclusions\n${list("exclusion")}\n\n## Constraints\n${list("constraint")}\n\n## Responsibilities\n${list("responsibility")}\n\n## Unresolved decisions\n${questions.map((q) => `- ${q.question}`).join("\n") || "None identified; review for omissions."}\n\n## Acceptance criteria\n${
    Object.entries(draft.approved)
      .filter(([id]) => /acceptance/.test(id))
      .map(([, answer]) => answer)
      .join("\n") ||
    "To be agreed with the client; planning checks are not approved acceptance criteria."
  }\n\n## Reviewed version changes\n${
    diff
      .filter((d) => d.kind !== "unchanged")
      .map(
        (d) =>
          `- ${d.kind}: ${d.before?.text || "—"} → ${d.after?.text || "—"}`,
      )
      .join("\n") || "No earlier reviewed version to compare."
  }\n${baseline?.approvalRecord ? `\n## Supplied approval record\n${baseline.approvalRecord.text}\nFee: ${baseline.approvalRecord.fee || "To be confirmed"}\nTiming: ${baseline.approvalRecord.timing || "To be confirmed"}\n` : ""}\n## Evidence appendix\n${entries.map((e) => `- ${e.id} · ${e.evidence.messageId || "Original/requested source"} · ${e.evidence.start ?? "?"}–${e.evidence.end ?? "?"}\n  “${e.evidence.quote}”`).join("\n")}${internal ? `\n\n## Builder notes — not client commitments\n${Object.values(draft.notes).join("\n") || "None"}\n\n## Source conversation\n${(draft.messages || []).map((m) => `${m.sender} [${m.role}]${m.sentAt ? ` · ${m.sentAt}` : ""}\n${m.text}`).join("\n\n")}` : "\n\nInternal notes and full source messages are omitted from this client scope pack."}\n`;
}
export function scopePackHtml(draft: Draft) {
  const esc = (s: string) =>
    s.replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c]!,
    );
  const body = scopePack(draft)
    .split("\n")
    .map((line) =>
      line.startsWith("# ")
        ? `<h1>${esc(line.slice(2))}</h1>`
        : line.startsWith("## ")
          ? `<h2>${esc(line.slice(3))}</h2>`
          : line.startsWith("- ")
            ? `<p class="entry">${esc(line.slice(2))}</p>`
            : `<p>${esc(line)}</p>`,
    )
    .join("\n");
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(draft.title)} — Scope pack</title><style>body{font:15px/1.65 system-ui,sans-serif;color:#222;max-width:850px;margin:60px auto;padding:0 28px}h1{font-size:42px;letter-spacing:-2px;border-bottom:4px solid #b93030;padding-bottom:24px}h2{font-size:20px;margin-top:36px;break-after:avoid}.entry{border-left:2px solid #bbb;padding-left:16px}p{overflow-wrap:anywhere;white-space:pre-wrap}@media print{body{margin:0;font-size:11pt}h1{font-size:28pt}@page{margin:20mm}}</style>${body}</html>`;
}
