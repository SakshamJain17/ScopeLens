import type { Draft, Stage } from "../types";
import { sourceCoverage } from "./coverage";
export type NextAction = {
  title: string;
  detail: string;
  label: string;
  stage: Stage | "capture";
};
export function nextAction(draft: Draft, pendingReplies = 0): NextAction {
  if (draft.id === "demo-lumina")
    return {
      title: "Start with a brief. We’ll guide the rest.",
      detail:
        "You are viewing a fictional example. Paste your own request or import a conversation to start a new project.",
      label: "Add your client brief",
      stage: "capture",
    };
  const gaps = sourceCoverage(draft).filter(
    (s) => s.state === "unreviewed",
  ).length;
  if (gaps)
    return {
      title: `Check ${gaps} possibly missed passage${gaps === 1 ? "" : "s"}.`,
      detail:
        "Read the source passages that extraction did not fully cover. Background can be marked as context; possible scope must stay open until clarified.",
      label: "Review uncovered passages",
      stage: "conversation",
    };
  const conflicts =
    draft.conflicts?.filter((c) => c.resolution === "open").length || 0;
  if (conflicts)
    return {
      title: `Resolve ${conflicts} conflicting decision${conflicts === 1 ? "" : "s"}.`,
      detail:
        "Compare both messages. Keep one after review or choose Ask again; later wording does not automatically win.",
      label: "Compare conflicting messages",
      stage: "conversation",
    };
  if (pendingReplies > 0)
    return {
      title: `Review ${pendingReplies} pending client answer${pendingReplies === 1 ? "" : "s"}.`,
      detail:
        "Client replies do not change scope automatically. Compare them with earlier evidence, apply concrete answers or keep uncertain decisions open.",
      label: "Review client replies",
      stage: "questions",
    };
  const unreviewed = draft.analysis.items.filter(
    (i) => !draft.reviewedIds?.includes(i.id),
  ).length;
  if (unreviewed)
    return {
      title: `Review ${unreviewed} finding${unreviewed === 1 ? "" : "s"} against the source.`,
      detail:
        "Check the evidence ledger, including exclusions and unknowns. Reviewing an unknown never turns it into a confirmed requirement.",
      label: "Review the evidence",
      stage: "review",
    };
  if (!draft.snapshots.length)
    return {
      title: "Your review is ready for a baseline.",
      detail:
        "You can clarify open questions first or record the current scope with unresolved decisions explicitly left open.",
      label: "Record reviewed baseline",
      stage: "brief",
    };
  return {
    title: `${draft.snapshots.at(-1)!.label} is recorded.`,
    detail:
      "For a new request, compare exact changes in Scope guard. Otherwise export the scope pack for handoff; earlier versions remain available.",
    label: "Review a new scope change",
    stage: "scope",
  };
}

export function pendingAnswerCount(inbox: {
  submissions?: { id: string; data: { answers: { questionId: string }[] } }[];
  reviews?: { submission_id: string; question_id: string }[];
}) {
  return (inbox.submissions || []).reduce(
    (count, s) =>
      count +
      s.data.answers.filter(
        (a) =>
          !(inbox.reviews || []).some(
            (r) => r.submission_id === s.id && r.question_id === a.questionId,
          ),
      ).length,
    0,
  );
}
