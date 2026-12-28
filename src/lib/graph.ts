import type { Analysis, AuditItem } from "./types";
import { currentItems } from "./brief";
import { isExplicitExclusion } from "./engine/exclusions";
export type GraphNode = {
  id: string;
  kind: "source" | "requirement" | "decision" | "brief";
  label: string;
  status: string;
  itemId?: string;
  x: number;
  y: number;
};
export type GraphEdge = {
  from: string;
  to: string;
  kind: "evidence" | "dependency" | "includes";
  reason: string;
};
export function shortLabel(item: AuditItem) {
  if (item.status === "Missing") return item.label;
  const t = item.quote || item.label;
  if (/\bHome\b.*\bContact\b/i.test(t)) return "Required website pages";
  if (/\b(gallery|contact form)\b/i.test(t)) return "Gallery & contact form";
  if (/\b(no|without)\b.*\bpayments?\b/i.test(t))
    return "Online payments excluded";
  if (/\bbudget\b/i.test(t)) return "Project budget";
  if (/\b(provide|supply|send)\b.*\b(photos|content|copy|assets)\b/i.test(t))
    return "Client-provided assets";
  if (/\b(ASAP|soon|quickly)\b/i.test(t)) return "Launch timing";
  if (/\b(modern|premium|clean|style)\b/i.test(t)) return "Visual direction";
  return t.replace(/^(we |I |our team )(need |want |will )?/i, "").slice(0, 62);
}
export function dependencyReason(
  decisionId: string,
  item: AuditItem,
): string | null {
  const text = `${item.label} ${item.quote}`;
  if (/deadline/.test(decisionId))
    return "A launch date helps sequence delivery and review. Planning guidance, not a client commitment.";
  if (/budget/.test(decisionId))
    return "Confirming the budget helps prioritize this scope. Planning guidance, not an estimate.";
  if (/acceptance|approval/.test(decisionId))
    return "Acceptance and reviewer decisions determine how this item is signed off.";
  if (
    /content_owner|client_inputs/.test(decisionId) &&
    /page|gallery|photo|content|website|site/i.test(text)
  )
    return "Content ownership can affect readiness of pages and imagery.";
  if (
    /payment/.test(decisionId) &&
    /payment|shop|cart|checkout|order/i.test(text)
  )
    return "Payment decisions can affect the checkout flow.";
  if (
    /reference|brand_feel/.test(decisionId) &&
    /modern|premium|clean|design|style|website|logo/i.test(text)
  )
    return "Specific references help resolve subjective design language.";
  if (/domain|hosting/.test(decisionId) && /site|website|launch/i.test(text))
    return "Hosting responsibility can affect the launch handoff.";
  if (/self_edit/.test(decisionId) && /update|edit|content/i.test(text))
    return "Editing expectations determine the content-management handoff.";
  return null;
}
export function buildGraph(
  analysis: Analysis,
  approved: Record<string, string>,
  showAll = false,
) {
  const items = currentItems(analysis, approved);
  const score = (i: AuditItem) =>
    i.category === "date"
      ? 5
      : isExplicitExclusion(i)
        ? 1
        : i.category === "deliverable" && i.status.startsWith("Confirmed")
          ? 4
          : i.category === "responsibility"
            ? 3
            : i.status === "Unclear"
              ? 2
              : 1;
  const sourcedAll = items
    .filter((i) => i.quote)
    .sort((a, b) => score(b) - score(a));
  const decisionsAll = items
    .filter((i) => !i.quote)
    .sort(
      (a, b) =>
        Number(/deadline|acceptance/.test(b.id)) -
        Number(/deadline|acceptance/.test(a.id)),
    );
  const sourced = sourcedAll.slice(0, showAll ? 40 : 5);
  const decisions = decisionsAll.slice(0, showAll ? 40 : 5);
  const height = Math.max(
    490,
    110 + Math.max(sourced.length, decisions.length) * 88,
  );
  const nodes: GraphNode[] = [
    {
      id: "source",
      kind: "source",
      label: "Original request",
      status: "Source text",
      x: 26,
      y: height / 2 - 42,
    },
    ...sourced.map((i, n) => ({
      id: i.id,
      kind: "requirement" as const,
      label: shortLabel(i),
      status: i.status,
      itemId: i.id,
      x: 258,
      y: 55 + n * 88,
    })),
    ...decisions.map((i, n) => ({
      id: i.id,
      kind: "decision" as const,
      label: shortLabel(i),
      status: i.status,
      itemId: i.id,
      x: 535,
      y: 55 + n * 88,
    })),
    {
      id: "brief",
      kind: "brief",
      label: "Project brief",
      status: "Human review required",
      x: 806,
      y: height / 2 - 42,
    },
  ];
  const edges: GraphEdge[] = [];
  for (const i of sourced) {
    edges.push({
      from: "source",
      to: i.id,
      kind: "evidence",
      reason: `Exact source quote at characters ${i.start}–${i.end}.`,
    });
    if (i.status.startsWith("Confirmed"))
      edges.push({
        from: i.id,
        to: "brief",
        kind: "includes",
        reason:
          "This stated requirement is available to the draft brief. Inclusion still needs human review.",
      });
  }
  for (const d of decisions) {
    for (const r of sourced) {
      const reason = dependencyReason(d.id, r);
      if (reason)
        edges.push({ from: r.id, to: d.id, kind: "dependency", reason });
    }
  }
  return {
    nodes,
    edges,
    height,
    hidden:
      sourcedAll.length +
      decisionsAll.length -
      sourced.length -
      decisions.length,
  };
}
export function questionImpact(analysis: Analysis, itemId: string) {
  return analysis.items.filter((i) => i.quote && dependencyReason(itemId, i))
    .length;
}
export function interpretationCheck(
  item: AuditItem,
): { strict: string; broad: string; question: string } | null {
  const t = item.quote || "";
  if (/modern|premium|clean|professional/i.test(t))
    return {
      strict:
        "A visual preference; no concrete design specification is settled.",
      broad:
        "Could imply a new visual identity, animation or custom art direction. These are possible readings, not agreed scope.",
      question:
        "Which references and specific visual qualities should guide the design?",
    };
  if (/ASAP|soon|quickly|urgent/i.test(t))
    return {
      strict: "The client expresses urgency without a fixed calendar deadline.",
      broad:
        "Could imply an accelerated launch and reduced scope. Neither is agreed.",
      question:
        "What exact launch date and review schedule should we plan around?",
    };
  if (/easy.*update|self.edit|manage.*content/i.test(t))
    return {
      strict:
        "The client wants to make updates; the update workflow is not defined.",
      broad:
        "Could mean a CMS, an admin area or a hosted platform. No specific implementation is agreed.",
      question: "What content needs updating, by whom, and how often?",
    };
  if (/simple|basic/i.test(t))
    return {
      strict: "A simplicity preference without an agreed feature boundary.",
      broad:
        "Could mean a small feature set or merely a minimal appearance. These lead to different scope.",
      question: "Which exact features are essential for the first version?",
    };
  return null;
}
