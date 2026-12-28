import type { AuditItem, AuditQuestion } from "./engine/schema";
import type { ProjectType } from "./engine/detectType";
export type { AuditItem, AuditQuestion };
export type Analysis = {
  original: string;
  projectType: ProjectType;
  mode: "gemini" | "local";
  warning: string | null;
  items: AuditItem[];
  questions: AuditQuestion[];
  rejected: number;
  duration: number;
};
export type Stage =
  "graph" | "review" | "questions" | "brief" | "scope" | "replay";
export type Snapshot = {
  id: string;
  label: string;
  createdAt: string;
  items: AuditItem[];
  approved: Record<string, string>;
  brief: string;
  reason: string;
};
export type ProjectEvent = {
  id: string;
  kind: "analysis" | "answer" | "baseline" | "change" | "note";
  title: string;
  detail: string;
  createdAt: string;
};
export type Draft = {
  version: 1;
  id: string;
  title: string;
  original: string;
  analysis: Analysis;
  answers: Record<string, string>;
  approved: Record<string, string>;
  notes: Record<string, string>;
  questionEdits: Record<string, string>;
  brief: string;
  checked: string[];
  updatedAt: string;
  snapshots: Snapshot[];
  events: ProjectEvent[];
};
