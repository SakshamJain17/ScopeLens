import { detectProjectType } from "./engine/detectType";
import { analyzeGaps, getApplicableChecklist } from "./engine/gaps";
import { detectVagueWords } from "./engine/vague";
import { runPrescan } from "./engine/prescan";
import { buildQuestions } from "./engine/questions";
import { verifyExtractedItems, type RawCandidateItem } from "./engine/verify";
import { verifyQuote } from "./engine/strictVerifier";
import { extractVerbatimSpans } from "./engine/spans";
import { normalizeWithOffsets } from "./engine/normalizeQuote";
import extendedLexicon from "@/data/vague-terms.json";
import type { Analysis, AuditItem } from "./types";
import { dependencyReason } from "./graph";
import { isExplicitExclusion } from "./engine/exclusions";

const feature =
  /\b(website|web app|mobile app|landing page|pages?|store|shop|portfolio|logo|brand|posts?|screens?|booking|payments?|checkout|cart|search|filters?|dashboard|login|contact form|gallery|blog|notifications?|products?|upload|integration|Android|iOS)\b/i;
const tentative =
  /\b(maybe|perhaps|possibly|ideally|might|could|around|roughly|approximately|optional|or|not sure|if|unless|subject to|depending on|would|consider|later|eventually|potentially|TBD|as needed)\b|\babout\s+(?:\d|a (?:week|month)|one|two|three)/i;

function decisionSettled(key: string, quote: string) {
  if (/content_owner|raw_assets_owner|client_inputs/.test(key))
    return /\b(?:I|we|client|you|our team)\s+(?:will |shall )?(?:provide|supply|write|send|handle)\b/i.test(
      quote,
    );
  if (key === "approval_owner")
    return /\b(?:I|we|client|[A-Z][a-z]+)\s+(?:will |shall )?(?:approve|sign off|review)\b/.test(
      quote,
    );
  if (key === "reference_examples") return /https?:\/\//i.test(quote);
  if (key === "page_list")
    return (
      /\b(?:pages?|sections?)\b/i.test(quote) &&
      /\b(?:Home|About|Contact|Projects|Services|\d+|one|two|three|four|five)\b/i.test(
        quote,
      )
    );
  return true;
}

function offlineCandidates(text: string): RawCandidateItem[] {
  const checklist = getApplicableChecklist(
    detectProjectType(text).projectType,
    text,
  );
  return extractVerbatimSpans(text).flatMap((span) => {
    const budget =
      /\b(?:project budget|budget|project cost|total fee)\b/i.test(span.text) &&
      /\d/.test(span.text);
    const date = /\b(deadline|launch|deliver|due|timeline|go live)\b/i.test(
      span.text,
    );
    const owner =
      /\b(?:I|we|client|you|our team)\s+(?:will |shall )?(?:provide|supply|write|send|approve|handle)\b/i.test(
        span.text,
      );
    const exclusion =
      /^(?:no|without|excluded|out of scope)\b|\bnot (?:included|required)\b/i.test(
        span.text,
      );
    if (!feature.test(span.text) && !budget && !date && !owner && !exclusion)
      return [];
    const vague = detectVagueWords(span.text).length > 0;
    const status =
      vague ||
      tentative.test(span.text) ||
      (date && !runPrescan(span.text).facts.some((f) => f.kind === "date"))
        ? "Unclear"
        : "Confirmed";
    const key =
      checklist.find(
        (c) =>
          c.key !== "budget_range" &&
          c.key !== "deadline" &&
          c.key !== "reference_examples" &&
          decisionSettled(c.key, span.text) &&
          c.keywords.some((k) =>
            new RegExp(
              `\\b${k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`,
              "i",
            ).test(span.text),
          ),
      )?.key ?? null;
    return [
      {
        category:
          budget || exclusion
            ? "constraint"
            : date
              ? "date"
              : owner
                ? "responsibility"
                : "deliverable",
        status,
        label: span.text,
        quote: span.text,
        note:
          status === "Unclear"
            ? "This wording leaves a decision open. Review it with the client."
            : null,
        confidence: "medium",
        why: "Extracted as a literal source statement. Exact wording is preserved for review.",
        coveredDecisionKey: key,
      } satisfies RawCandidateItem,
    ];
  });
}

export function compileAnalysis(
  original: string,
  aiCandidates?: RawCandidateItem[],
  warning: string | null = null,
): Analysis {
  const start = performance.now();
  const detected = detectProjectType(original);
  const local = offlineCandidates(original);
  const raw = aiCandidates
    ? [
        ...aiCandidates,
        ...local.filter(
          (c) =>
            (/^(?:no|without|excluded)\b|not included/i.test(c.quote) ||
              c.status === "Unclear") &&
            !aiCandidates.some((a) => a.quote === c.quote),
        ),
      ]
    : local;
  const verified = verifyExtractedItems(original, raw);
  // A quote's existence is necessary, but does not prove an AI paraphrase.
  // Literal quotes are the displayed and exported facts; paraphrases are never promoted.
  for (const [index, item] of verified.items.entries()) {
    item.id = `req-${index + 1}`;
    if (aiCandidates && !item.wasDemoted) {
      item.note = null;
      item.why = "Provider candidate matched to original source; human review is still required.";
    }
    if (!item.quote || item.wasDemoted) continue;
    const exact = verifyQuote(
      original,
      { quote: item.quote, start: item.start ?? -1, end: item.end ?? -1 },
      "request",
    );
    if (!exact) {
      item.wasDemoted = true;
      item.status = "Missing";
      verified.rejectedQuoteCount += 1;
      continue;
    }
    Object.assign(item, {
      quote: exact.quote,
      start: exact.start,
      end: exact.end,
      label: exact.quote,
    });
    // A genuine noun quote can still hide a nearby negation. Expand to the
    // original clause, rather than allowing a provider to cherry-pick scope.
    const left =
      original.slice(0, item.start!).match(/[^.!?;\n]*$/u)?.[0] || "";
    const right = original.slice(item.end!).match(/^[^.!?;\n]*/u)?.[0] || "";
    const context = (left + item.quote + right).trim();
    const negative = /\b(?:no|without|not|never|don.t|do not|excluded|out of scope)\b/i;
    const questionEnded = /\?\s*$/.test(item.quote) ||
      (!/[.!?;]\s*$/.test(item.quote) &&
        /^\?/.test(original.slice(item.end! + right.length)));
    const openQuestion = questionEnded &&
      /^(?:can|could|would|should|may|might|is it possible|do you|what if)\b/i.test(context);
    if (
      (negative.test(context) || tentative.test(context) || openQuestion) &&
      !negative.test(item.quote)
    ) {
      const contextStart = original.indexOf(
        context,
        Math.max(0, item.start! - left.length),
      );
      if (contextStart >= 0)
        Object.assign(item, {
          quote: context,
          label: context,
          start: contextStart,
          end: contextStart + context.length,
          status: isExplicitExclusion({ ...item, quote: context, status: "Confirmed" })
            ? "Confirmed" : "Unclear",
          note: "Review the full source clause and its qualifiers before including this item.",
        });
    }
    const background =
      /\b(?:existing|currently|already|reference only|competitor)\b/i.test(
        item.quote,
      ) &&
      !/\b(?:build|create|add|replace|fix|redesign|implement|migrate|needs?|wants?|requires?)\b/i.test(
        item.quote,
      );
    const suggestion = /^(?:freelancer|developer|builder|designer)\s*:/i.test(
      item.quote,
    );
    if (background) {
      item.category = "context";
      item.coveredDecisionKey = null;
      item.note = "Background context, not a new deliverable.";
    }
    if (suggestion) {
      item.status = "Unclear";
      item.category = "context";
      item.coveredDecisionKey = null;
      item.note =
        "Builder suggestion. Client agreement has not been established.";
    }
    const normalized = normalizeWithOffsets(item.quote).text;
    const vague =
      detectVagueWords(item.quote).length > 0 ||
      extendedLexicon.terms.some((t) => {
        if (!/^[a-z ]+$/i.test(t.term)) return false;
        return new RegExp(
          `\\b${t.term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`,
          "i",
        ).test(normalized);
      });
    if (vague || tentative.test(item.quote) || openQuestion) item.status = "Unclear";
    if (
      item.status === "Confirmed" &&
      ["feature", "deliverable"].includes(item.category) &&
      /\b(?:not|never|don.t|do not)\b/i.test(item.quote) &&
      !isExplicitExclusion(item)
    )
      item.status = "Unclear";
    if (
      item.coveredDecisionKey &&
      !decisionSettled(item.coveredDecisionKey, item.quote)
    )
      item.coveredDecisionKey = null;
  }
  const gaps = analyzeGaps({
    cleanText: original,
    projectType: detected.projectType,
    verifiedItems: verified.items.filter((item) => !item.wasDemoted),
    vagueHits: detectVagueWords(original),
    prescan: runPrescan(original),
    isRuleOnly: false,
  });
  // Keep all source offsets auditable, including negation expansions and tension flags.
  const items: AuditItem[] = gaps.items.map((item) => {
    if (!item.quote) return item;
    const start = original.indexOf(item.quote);
    return {
      ...item,
      start: start >= 0 ? start : null,
      end: start >= 0 ? start + item.quote.length : null,
    };
  });
  const seen = new Set<string>();
  const unique = items.filter((i) => {
    const key = i.status + ":" + (i.quote ?? i.id);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const questions = buildQuestions(
    gaps.missingChecklistItems,
    gaps.vagueByDecisionKey,
  );
  if (
    !/\b(acceptance|sign[- ]off|definition of done|acceptance criteria)\b/i.test(
      original,
    )
  ) {
    unique.push({
      id: "missing-acceptance",
      category: "constraint",
      status: "Missing",
      label: "Acceptance criteria",
      quote: null,
      start: null,
      end: null,
      note: null,
      confidence: "high",
      why: "A shared definition of done prevents a finished deliverable from becoming an open-ended commitment.",
    });
    questions.push({
      id: "q-acceptance",
      linkedItemId: "missing-acceptance",
      decisionKey: "acceptance",
      priority: "high",
      weight: 5,
      question:
        "What must work, and who must approve it, for the project to be considered complete?",
      why: "Defines completion and acceptance before work begins.",
      options: [
        "Agree a test checklist",
        "Named reviewer approval",
        "To be decided",
      ],
      relatedQuote: null,
    });
  }
  const impact = (id: string) =>
    unique.filter((i) => i.quote && dependencyReason(id, i)).length;
  const rank = (q: (typeof questions)[number]) =>
    q.weight * (1 + Math.min(impact(q.linkedItemId || ""), 5) / 10);
  return {
    original,
    projectType: detected.projectType,
    mode: aiCandidates ? "gemini" : "local",
    warning,
    items: unique,
    questions: questions.sort((a, b) => rank(b) - rank(a)),
    rejected: verified.rejectedQuoteCount,
    duration: performance.now() - start,
  };
}
