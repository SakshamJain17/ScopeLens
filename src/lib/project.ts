import { migrateDraft } from "./domain/conversation";
import { compileAnalysis } from "./analyze";
import { composeBrief } from "./brief";
import type { Draft, ProjectEvent } from "./types";
export function event(
  kind: ProjectEvent["kind"],
  title: string,
  detail: string,
): ProjectEvent {
  return {
    id: crypto.randomUUID(),
    kind,
    title,
    detail,
    createdAt: new Date().toISOString(),
  };
}
export function makeProject(
  title: string,
  text: string,
  id: string = crypto.randomUUID(),
): Draft {
  const analysis = compileAnalysis(text);
  return migrateDraft({
    version: 1,
    id,
    title,
    original: text,
    analysis,
    answers: {},
    approved: {},
    notes: {},
    questionEdits: {},
    brief: composeBrief(title, analysis, {}, {}),
    checked: [],
    updatedAt: new Date().toISOString(),
    snapshots: [],
    events: [
      {
        id: "initial",
        kind: "analysis",
        title: "Request analyzed",
        detail:
          "Source statements verified; open decisions identified by the local scanner.",
        createdAt: new Date().toISOString(),
      },
    ],
  });
}
export function withEvent(
  draft: Draft,
  change: Partial<Draft>,
  kind: ProjectEvent["kind"],
  title: string,
  detail: string,
): Draft {
  return {
    ...draft,
    ...change,
    updatedAt: new Date().toISOString(),
    events: [...draft.events, event(kind, title, detail)].slice(-500),
  };
}
