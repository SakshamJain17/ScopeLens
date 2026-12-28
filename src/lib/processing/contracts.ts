import { z } from "zod";
import type { Analysis, Snapshot } from "../types";
export const CandidateSchema = z.object({
  category: z.enum([
    "deliverable",
    "feature",
    "constraint",
    "date",
    "responsibility",
    "context",
    "other",
  ]),
  status: z.enum(["Confirmed", "Unclear"]),
  label: z.string().max(1000),
  quote: z.string().min(1).max(5000),
  note: z.string().max(1000).nullable(),
  confidence: z.enum(["high", "medium", "low"]),
  why: z.string().max(1000),
  coveredDecisionKey: z.string().max(100).nullable(),
});
export const ExtractionSchema = z.object({
  candidates: z.array(CandidateSchema).max(40),
});
export const CreateJobSchema = z
  .object({
    requestId: z.uuid(),
    title: z.string().trim().min(1).max(160),
    text: z.string().min(3).max(5000),
    provider: z.enum(["mock", "adaption"]),
    externalConsent: z.boolean().default(false),
  })
  .strict();
export type JobStatus =
  "queued" | "processing" | "retrying" | "review" | "baselined" | "failed";
export type Job = {
  id: string;
  owner: string;
  requestId: string;
  title: string;
  text: string;
  provider: "mock" | "adaption";
  externalConsent: boolean;
  status: JobStatus;
  attempts: number;
  version: number;
  createdAt: string;
  updatedAt: string;
  leaseUntil: number;
  error: string | null;
  analysis: Analysis | null;
  reviewed: string[];
  baseline: (Snapshot & { questions: Analysis["questions"] }) | null;
  metrics: {
    latencyMs: number;
    inputTokens: number;
    outputTokens: number;
    costUsd: number | null;
  } | null;
};
export type PublicJob = Omit<Job, "owner" | "leaseUntil" | "externalConsent">;
export function publicJob(job: Job): PublicJob {
  const {
    owner: _owner,
    leaseUntil: _lease,
    externalConsent: _consent,
    ...result
  } = job;
  return result;
}
