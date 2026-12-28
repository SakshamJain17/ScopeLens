import { z } from "zod";
import { stableId, type SourceMessage } from "./contracts";

export const SourceImportSchema = z.object({
  format: z.enum(["plain", "labels", "whatsapp", "email"]),
  rawText: z.string().min(1).max(15000),
  reviewed: z.literal(true),
  ranges: z
    .array(
      z.object({
        messageId: z.string(),
        start: z.number().int().nonnegative(),
        end: z.number().int().positive(),
      }),
    )
    .min(1)
    .max(50),
});
export type SourceImport = z.infer<typeof SourceImportSchema>;
export type ImportMessage = Omit<SourceMessage, "role"> & {
  role: SourceMessage["role"] | "";
  rawStart: number;
  rawEnd: number;
};
export type ThreadPreview = {
  format: SourceImport["format"];
  rawText: string;
  messages: ImportMessage[];
  warnings: string[];
};
type Boundary = {
  headerStart: number;
  bodyStart: number;
  sender: string;
  sentAt: string | null;
  role: ImportMessage["role"];
};
const date = String.raw`\d{1,4}[./-]\d{1,2}[./-]\d{1,4}`;
const time = String.raw`\d{1,2}:\d{2}(?::\d{2})?(?:\s*[aApP][mM])?`;
const wa = new RegExp(
  String.raw`^[\u200e\u200f]?(?:\[(${date},?\s+${time})\]|(${date},?\s+${time})\s+-)\s+([^:\r\n]{1,100}):\s?`,
);

export function previewThread(rawText: string, asPlain = false): ThreadPreview {
  if (rawText.length > 15000)
    throw new Error("Keep the original import within 15,000 characters.");
  const lines = Array.from(
    rawText.matchAll(/[^\r\n]*(?:\r\n|\r|\n|$)/g),
  ).filter((m) => m[0]);
  let format: ThreadPreview["format"] = "plain";
  let boundaries: Boundary[] = [];
  if (!asPlain) {
    for (const line of lines) {
      const match = line[0].match(wa);
      if (match)
        boundaries.push({
          headerStart: line.index,
          bodyStart: line.index + match[0].length,
          sender: match[3].trim(),
          sentAt: match[1] || match[2],
          role: "",
        });
    }
    if (boundaries.length) format = "whatsapp";
    else {
      for (let n = 0; n < lines.length; n++) {
        const line = lines[n];
        const from = line[0].match(/^(?:>\s*)?From:\s*(.+?)\s*(?:\r?\n|\r|$)/i);
        const reply = line[0].match(
          /^(?:>\s*)?On (.{1,250}?) wrote:\s*(?:\r?\n|\r|$)/i,
        );
        if (!from && !reply) continue;
        let bodyStart = line.index + line[0].length;
        let sentAt: string | null = reply ? reply[1] : null;
        if (from) {
          for (let k = n + 1; k < lines.length; k++) {
            if (/^(?:>\s*)?(?:Sent|Date|To|Cc|Subject):/i.test(lines[k][0])) {
              const stamp = lines[k][0].match(
                /^(?:>\s*)?(?:Sent|Date):\s*(.*)/i,
              );
              if (stamp) sentAt = stamp[1].trim();
              bodyStart = lines[k].index + lines[k][0].length;
            } else if (!lines[k][0].trim())
              bodyStart = lines[k].index + lines[k][0].length;
            else break;
          }
        }
        boundaries.push({
          headerStart: line.index,
          bodyStart,
          sender: (from?.[1] || reply![1]).slice(0, 100),
          sentAt: sentAt?.slice(0, 100) || null,
          role: "",
        });
      }
      if (boundaries.length) format = "email";
      else {
        const candidates = lines.flatMap((line) => {
          const match = line[0].match(
            /^([\p{L}][\p{L}\p{N} .()'_-]{0,99}):\s?/u,
          );
          return match ? [{ line, match }] : [];
        });
        const explicit = candidates.some(({ match }) =>
          /^(?:Client|Customer|Freelancer|Developer|Builder|Context)(?:\s*\([^)]+\))?$/i.test(
            match[1],
          ),
        );
        if (
          explicit ||
          new Set(candidates.map(({ match }) => match[1])).size > 1
        ) {
          format = "labels";
          boundaries = candidates.map(({ line, match }) => ({
            headerStart: line.index,
            bodyStart: line.index + match[0].length,
            sender: match[1],
            sentAt: null,
            role: /^(?:client|customer)\b/i.test(match[1])
              ? "client"
              : /^(?:freelancer|developer|builder)\b/i.test(match[1])
                ? "freelancer"
                : /^context\b/i.test(match[1])
                  ? "context"
                  : "",
          }));
        }
      }
    }
  }
  if (!boundaries.length)
    boundaries = [
      {
        headerStart: 0,
        bodyStart: 0,
        sender: "Client",
        sentAt: null,
        role: "",
      },
    ];
  if (
    boundaries[0].headerStart > 0 &&
    rawText.slice(0, boundaries[0].headerStart).trim()
  )
    boundaries.unshift({
      headerStart: 0,
      bodyStart: 0,
      sender: "Unattributed preamble",
      sentAt: null,
      role: "",
    });
  const messages = boundaries.map((b, n): ImportMessage => {
    const rawEnd = boundaries[n + 1]?.headerStart ?? rawText.length;
    return {
      id: stableId(
        "import",
        `${n}:${b.bodyStart}:${rawText.slice(b.bodyStart, rawEnd)}`,
      ),
      role: b.role,
      sender: b.sender,
      sentAt: b.sentAt,
      text: rawText.slice(b.bodyStart, rawEnd),
      rawStart: b.bodyStart,
      rawEnd,
    };
  });
  return {
    format,
    rawText,
    messages,
    warnings: [
      "Sender identities and dates are supplied text, not authenticated. Confirm every role before analysis.",
      "Check message boundaries. If this split is wrong, use the complete original as one message.",
      ...(messages.some((m) => !m.text.trim())
        ? [
            "An empty message was detected. Correct the pasted source or use one-message import.",
          ]
        : []),
    ],
  };
}

export function acceptThread(
  preview: ThreadPreview,
  reviewed: boolean,
): { messages: SourceMessage[]; sourceImport: SourceImport } {
  if (
    !reviewed ||
    !preview.messages.length ||
    preview.messages.length > 50 ||
    preview.messages.some((m) => !m.role || !m.text.trim() || !m.sender.trim())
  )
    throw new Error(
      "Confirm every sender role and the message boundaries first (maximum 50 messages).",
    );
  if (
    preview.messages.reduce((n, m) => n + m.text.length, 0) +
      (preview.messages.length - 1) * 2 >
    5000
  )
    throw new Error("Keep message bodies within 5,000 combined characters.");
  const messages = preview.messages.map(({ rawStart, rawEnd, ...m }) => ({
    ...m,
    role: m.role as SourceMessage["role"],
  }));
  const sourceImport = SourceImportSchema.parse({
    format: preview.format,
    rawText: preview.rawText,
    reviewed: true,
    ranges: preview.messages.map((m) => ({
      messageId: m.id,
      start: m.rawStart,
      end: m.rawEnd,
    })),
  });
  validateSourceImport(sourceImport, messages);
  return { messages, sourceImport };
}
export function validateSourceImport(
  capture: SourceImport,
  messages: SourceMessage[],
) {
  const ranges = capture.ranges;
  if (
    ranges.length > messages.length ||
    new Set(ranges.map((r) => r.messageId)).size !== ranges.length
  )
    throw new Error("Original import must map each message exactly once.");
  for (const range of ranges) {
    const message = messages.find((m) => m.id === range.messageId);
    if (
      !message ||
      range.end <= range.start ||
      range.end > capture.rawText.length ||
      capture.rawText.slice(range.start, range.end) !== message.text
    )
      throw new Error("Message evidence does not match the original import.");
  }
  const ordered = [...ranges].sort((a, b) => a.start - b.start);
  if (ordered.some((r, n) => n > 0 && ordered[n - 1].end > r.start))
    throw new Error("Imported message ranges overlap.");
}
