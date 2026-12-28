import { stableId } from "./contracts";
import type { AuditItem, Draft } from "../types";

export type CoverageReview = {
  segmentId: string;
  messageId: string;
  start: number;
  end: number;
  quote: string;
  decision: "context" | "clarify";
  category?: "deliverable" | "constraint" | "responsibility" | "other";
};
export type SourceSegment = Omit<CoverageReview, "decision"> & {
  sender: string;
  role: string;
  globalStart: number;
  globalEnd: number;
  state: "linked" | "unreviewed" | "context" | "clarify";
  requirementIds: string[];
};

/** Literal clause coverage, never a semantic completeness or accuracy score. */
export function sourceCoverage(draft: Draft): SourceSegment[] {
  const out: SourceSegment[] = [];
  let offset = 0;
  for (const message of draft.messages || []) {
    const findings = draft.analysis.items.filter(
      (i) =>
        i.sourceMessageId === message.id &&
        i.quote &&
        i.status !== "Missing" &&
        i.sourceStart != null &&
        i.sourceEnd != null &&
        message.text.slice(i.sourceStart, i.sourceEnd) === i.quote,
    );
    for (const match of message.text.matchAll(/[^.!?;\r\n]+(?:[.!?;]+|$)/gu)) {
      const raw = match[0],
        lead = raw.length - raw.trimStart().length;
      const quote = raw.trim();
      if (!/[\p{L}\p{N}]/u.test(quote)) continue;
      const start = match.index + lead,
        end = start + quote.length;
      const segmentId = stableId(
        "passage",
        `${message.id}:${start}:${end}:${quote}`,
      );
      const links = findings.filter(
        (i) => i.sourceStart! < end && i.sourceEnd! > start,
      );
      // Only full literal coverage counts. A noun alone cannot hide the rest of a clause.
      const covered = new Uint8Array(quote.length);
      for (const item of links)
        for (
          let n = Math.max(start, item.sourceStart!);
          n < Math.min(end, item.sourceEnd!);
          n++
        )
          covered[n - start] = 1;
      const linked = Array.from(quote.matchAll(/[\p{L}\p{N}]/gu)).every(
        (m) => covered[m.index],
      );
      const review = draft.coverageReviews?.find(
        (r) =>
          r.segmentId === segmentId &&
          r.quote === quote &&
          r.messageId === message.id &&
          r.start === start &&
          r.end === end,
      );
      out.push({
        segmentId,
        messageId: message.id,
        sender: message.sender,
        role: message.role,
        start,
        end,
        quote,
        globalStart: offset + start,
        globalEnd: offset + end,
        state: review?.decision || (linked ? "linked" : "unreviewed"),
        requirementIds: links.map((i) => i.id),
      });
    }
    offset += message.text.length + 2;
  }
  return out;
}

/** Reconstruct reviewed additions from original message slices on every reanalysis. */
export function applyCoverageReviews(draft: Draft) {
  const segments = sourceCoverage({ ...draft, coverageReviews: [] });
  const reviews = draft.coverageReviews || [];
  for (const review of reviews) {
    const segment = segments.find(
      (s) =>
        s.segmentId === review.segmentId &&
        s.messageId === review.messageId &&
        s.start === review.start &&
        s.end === review.end &&
        s.quote === review.quote,
    );
    if (!segment)
      throw new Error(
        "Source passage changed. Review the current source again.",
      );
    const id = `manual-${segment.segmentId}`;
    draft.analysis.items = draft.analysis.items.filter((i) => i.id !== id);
    draft.analysis.questions = draft.analysis.questions.filter(
      (q) => q.linkedItemId !== id,
    );
    if (review.decision === "context") continue;
    const item: AuditItem = {
      id,
      category:
        segment.role === "client" ? review.category || "other" : "context",
      status: "Unclear",
      label: segment.quote,
      quote: segment.quote,
      start: segment.globalStart,
      end: segment.globalEnd,
      sourceMessageId: segment.messageId,
      sourceStart: segment.start,
      sourceEnd: segment.end,
      sourceRole: segment.role as "client" | "freelancer" | "context",
      contextOnly: segment.role !== "client",
      confidence: "low",
      why: "Flagged by the builder from an unreviewed source passage; not confirmed scope.",
      note: "Needs explicit client clarification. Source coverage does not prove interpretation.",
    };
    draft.analysis.items.push(item);
    if (segment.role === "client")
      draft.analysis.questions.unshift({
        id: `q-${id}`,
        linkedItemId: id,
        decisionKey: id,
        priority: "high",
        weight: 5,
        question: `What should we agree about “${segment.quote}”?`,
        why: "The extraction did not fully cover this passage; the builder requested clarification.",
        relatedQuote: segment.quote,
        options: ["Confirm details", "Not sure yet"],
      });
  }
}
