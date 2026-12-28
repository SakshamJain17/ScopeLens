import type { AuditItem } from "./types";

/** Conservative review aid. It does not establish a reply's semantic correctness. */
export function reviewAnswer(
  answer: string,
  item?: AuditItem,
  previousAnswer?: string,
) {
  const proposed = answer.trim();
  const unresolved =
    !proposed ||
    /\b(?:not sure|not decided|undecided|to be confirmed|tbd|unsure|maybe|perhaps|possibly|we.ll see|decide later|don.t know|do not know)\b/i.test(
      proposed,
    );
  const previous =
    previousAnswer?.trim() || item?.answer?.trim() || item?.quote?.trim() || "";
  const differs = Boolean(
    previous && proposed && previous.toLowerCase() !== proposed.toLowerCase(),
  );
  return { proposed, previous, unresolved, differs };
}
