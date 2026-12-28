import { z } from "zod";
export const QuestionSetSchema = z.object({
  v: z.literal(1),
  projectId: z.string().max(100),
  title: z.string().max(160),
  questions: z
    .array(
      z.object({
        id: z.string().max(100),
        itemId: z.string().max(100),
        text: z.string().max(1200),
      }),
    )
    .min(1)
    .max(30),
});
export type QuestionSet = z.infer<typeof QuestionSetSchema>;
export const ReplySchema = z.object({
  v: z.literal(1),
  projectId: z.string(),
  answers: z
    .array(
      z.object({
        itemId: z.string(),
        question: z.string(),
        answer: z.string().max(5000),
      }),
    )
    .max(30),
});
export function encodeQuestions(set: QuestionSet) {
  return btoa(
    String.fromCharCode(...new TextEncoder().encode(JSON.stringify(set))),
  );
}
export function decodeQuestions(encoded: string): QuestionSet | null {
  if (encoded.length > 50_000) return null;
  try {
    return QuestionSetSchema.parse(
      JSON.parse(
        new TextDecoder().decode(
          Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0)),
        ),
      ),
    );
  } catch {
    return null;
  }
}
