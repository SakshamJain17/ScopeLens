import { z } from "zod";
import { AuditItemSchema, AuditQuestionSchema } from "./engine/schema";
import type { Draft } from "./types";
const key = "bytecoders.scopelens.projects.v1";
const Strings = z.record(z.string(), z.string());
export const DraftSchema = z.object({
  version: z.literal(1),
  id: z.string(),
  title: z.string().max(160),
  original: z.string().max(5000),
  analysis: z.object({
    original: z.string().max(5000),
    projectType: z.enum([
      "website",
      "mobile_app",
      "logo_branding",
      "social_media",
      "general",
    ]),
    mode: z.enum(["local", "gemini"]),
    warning: z.string().nullable(),
    items: z.array(AuditItemSchema),
    questions: z.array(AuditQuestionSchema),
    rejected: z.number(),
    duration: z.number(),
  }),
  answers: Strings,
  approved: Strings,
  notes: Strings,
  questionEdits: Strings,
  brief: z.string().max(100000),
  checked: z.array(z.string()),
  updatedAt: z.string(),
  snapshots: z
    .array(
      z.object({
        id: z.string(),
        label: z.string(),
        createdAt: z.string(),
        items: z.array(AuditItemSchema),
        approved: Strings,
        brief: z.string(),
        reason: z.string(),
      }),
    )
    .max(50)
    .default([]),
  events: z
    .array(
      z.object({
        id: z.string(),
        kind: z.enum(["analysis", "answer", "baseline", "change", "note"]),
        title: z.string(),
        detail: z.string(),
        createdAt: z.string(),
      }),
    )
    .max(500)
    .default([]),
});
export function readProjects(): Draft[] {
  try {
    return z
      .array(DraftSchema)
      .parse(JSON.parse(localStorage.getItem(key) || "[]"));
  } catch {
    return [];
  }
}
export function writeProjects(projects: Draft[]) {
  localStorage.setItem(key, JSON.stringify(projects));
}
export function downloadFile(name: string, text: string, type = "text/plain") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
