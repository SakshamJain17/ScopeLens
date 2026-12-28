import { evidenceField, resolveField } from "./engine/briefFields";
import { isExplicitExclusion } from "./engine/exclusions";
import type { Analysis, AuditItem } from "./types";
export function currentItems(
  analysis: Analysis,
  approved: Record<string, string>,
): AuditItem[] {
  return analysis.items
    .filter((i) => !i.note?.startsWith("Superseded by reviewed change:"))
    .map((i) =>
      approved[i.id]?.trim()
        ? {
            ...i,
            status: "Confirmed by client reply",
            answer: approved[i.id],
            replyQuote: approved[i.id],
            note: "Client answer recorded and reviewed by the builder. Client identity is not authenticated.",
          }
        : i,
    );
}
export function deliverables(
  analysis: Analysis,
  approved: Record<string, string>,
) {
  return currentItems(analysis, approved).filter(
    (i) =>
      i.status.startsWith("Confirmed") &&
      ["deliverable", "feature"].includes(i.category) &&
      !i.contextOnly &&
      !isExplicitExclusion(i) &&
      !evidenceField(i),
  );
}
export function composeBrief(
  title: string,
  analysis: Analysis,
  approved: Record<string, string>,
  notes: Record<string, string>,
) {
  const items = currentItems(analysis, approved);
  const facts = items.filter((i) => i.status.startsWith("Confirmed"));
  const open = items.filter((i) => !i.status.startsWith("Confirmed"));
  const scope = deliverables(analysis, approved);
  const field = (kind: "budget" | "timeline") =>
    resolveField(items, kind).value ?? "To be confirmed";
  return `# ${title || "Untitled project"}\n\nSCOPELENS PROJECT BRIEF · BYTECODERS\nDraft for human review. Confirmed means explicitly stated, not a signed agreement.\n\n## Project overview\n${scope.length ? "The request explicitly includes the following scope. All other decisions remain open until reviewed." : "The final scope is to be confirmed with the client."}\n\n## Confirmed deliverables\n${scope.length ? scope.map((i) => `- [ ] ${i.answer || i.quote || i.label}`).join("\n") : "To be confirmed"}\n\n## Timeline\n${field("timeline")}\n\n## Budget\n${field("budget")}\n\n## Responsibilities\n${
    facts
      .filter((i) => i.category === "responsibility")
      .map((i) => `- ${i.answer || i.quote || i.label}`)
      .join("\n") || "To be confirmed"
  }\n\n## Confirmed constraints and exclusions\n${
    facts
      .filter(
        (i) =>
          (i.category === "constraint" && !evidenceField(i)) ||
          isExplicitExclusion(i),
      )
      .map((i) => `- ${i.answer || i.quote || i.label}`)
      .join("\n") || "To be confirmed"
  }\n\n## Unresolved decisions\n${open.length ? open.map((i) => `- ${i.label}: To be confirmed`).join("\n") : "No open decisions identified. Review for omissions."}\n\n## Builder notes — not client commitments\n${
    Object.values(notes)
      .filter(Boolean)
      .map((n) => `- ${n}`)
      .join("\n") || "None"
  }\n\n## Evidence record\n${facts.map((i) => `- ${i.id} · ${i.answer ? "Reviewed client answer" : `Original request, characters ${i.start}–${i.end}`}\n  “${i.answer || i.quote}”`).join("\n") || "No confirmed evidence yet."}\n\n## Original request\n${analysis.original}\n`;
}
