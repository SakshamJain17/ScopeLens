import { z } from "zod";
export const MessageSchema = z.object({
  id: z.string().min(1).max(100),
  role: z.enum(["client", "freelancer", "context"]),
  sender: z.string().min(1).max(100),
  text: z.string().min(1).max(5000),
  sentAt: z.string().max(100).nullable(),
});
export type SourceMessage = z.infer<typeof MessageSchema>;
export const ConflictSchema = z.object({
  id: z.string(),
  topic: z.string(),
  itemIds: z.array(z.string()),
  resolution: z.enum(["open", "keep-earlier", "use-later", "ask-again"]),
  selectedId: z.string().nullable(),
});
export type Conflict = z.infer<typeof ConflictSchema>;
export const ScopeEntrySchema = z.object({
  id: z.string(),
  requirementId: z.string(),
  text: z.string(),
  kind: z.enum(["deliverable", "exclusion", "constraint", "responsibility"]),
  evidence: z.object({
    messageId: z.string().nullable(),
    quote: z.string(),
    start: z.number().nullable(),
    end: z.number().nullable(),
  }),
});
export type ScopeEntry = z.infer<typeof ScopeEntrySchema>;
export type ScopeDelta = {
  id: string;
  kind: "added" | "removed" | "changed" | "unchanged" | "clarify";
  before: ScopeEntry | null;
  after: ScopeEntry | null;
  quote: string;
  reason: string;
  impacts: string[];
};
/** Deterministic record identity; not a cryptographic integrity mechanism. */
export function stableId(prefix: string, value: string) {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `${prefix}-${(hash >>> 0).toString(36)}`;
}
