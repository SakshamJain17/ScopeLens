import { describe, expect, it, afterEach } from "vitest";
import {
  previewThread,
  acceptThread,
  validateSourceImport,
} from "./thread-import";
import { sourceCoverage, applyCoverageReviews } from "./coverage";
import { makeProject } from "../project";
import { analyzeConversation, sourceText, migrateDraft } from "./conversation";
import { nextAction, pendingAnswerCount } from "./journey";
import { WorkspaceStore } from "../server/workspace-store";
import { deliverables } from "../brief";
import type { Draft } from "../types";
const thread =
  "[28/12/2026, 10:20] Maya: Build Home and Contact pages.\r\nNo maintenance.\r\n[28/12/2026, 10:22] Alex: Add payments.\r\n";
function accepted() {
  const p = previewThread(thread);
  p.messages[0].role = "client";
  p.messages[1].role = "freelancer";
  return acceptThread(p, true);
}
describe("reviewed conversation capture", () => {
  it("never guesses WhatsApp roles and keeps multiline CRLF bodies exact", () => {
    const p = previewThread(thread);
    expect(p.format).toBe("whatsapp");
    expect(p.messages).toHaveLength(2);
    expect(p.messages.every((m) => m.role === "")).toBe(true);
    expect(() => acceptThread(p, true)).toThrow("sender role");
    const c = accepted();
    for (const r of c.sourceImport.ranges)
      expect(thread.slice(r.start, r.end)).toBe(
        c.messages.find((m) => m.id === r.messageId)!.text,
      );
    const a = analyzeConversation(c.messages).analysis;
    expect(deliverables(a, {}).some((i) => /payments/i.test(i.quote!))).toBe(
      false,
    );
  });
  it("parses hyphen timestamps and retains an unattributed preamble", () => {
    const p = previewThread(
      "Exported conversation\n28/12/2026, 10:20 - Maya: Build a gallery.\n28/12/2026, 10:22 - Alex: Maybe login.",
    );
    expect(p.messages).toHaveLength(3);
    expect(p.messages[0].text).toBe("Exported conversation\n");
    expect(p.messages[1].sender).toBe("Maya");
  });
  it("keeps email headers in the archive and requires role review", () => {
    const raw =
      "From: Maya <maya@example.test>\r\nDate: Monday\r\nTo: Alex\r\nSubject: Café\r\n\r\nBuild a website.\r\nFrom: Alex <alex@example.test>\r\nDate: Tuesday\r\n\r\nAdd login.";
    const p = previewThread(raw);
    expect(p.format).toBe("email");
    expect(p.messages).toHaveLength(2);
    expect(p.messages[0].text).toBe("Build a website.\r\n");
    p.messages[0].role = "client";
    p.messages[1].role = "freelancer";
    const c = acceptThread(p, true);
    expect(c.sourceImport.rawText).toBe(raw);
    expect(() =>
      validateSourceImport(c.sourceImport, [
        { ...c.messages[0], text: "Invented" },
        c.messages[1],
      ]),
    ).toThrow("original import");
  });
  it("keeps suggested work out of checklist selection and recognizes named website pages", () => {
    const capture = accepted();
    const result = analyzeConversation([
      ...capture.messages,
      {
        id: "proposal",
        sender: "Alex",
        role: "freelancer",
        sentAt: null,
        text: "Create an Android iOS mobile app with login and checkout.",
      },
    ]);
    expect(result.analysis.projectType).toBe("website");
    expect(
      result.analysis.questions.some((q) => /logo|tagline/i.test(q.question)),
    ).toBe(false);
    const p = makeProject(
      "Café",
      "Build Home, Menu and Contact pages. Use compostable packaging.",
    );
    expect(p.analysis.projectType).toBe("website");
  });
  it("allows a safe original-text fallback and blocks empty/oversized imports", () => {
    const p = previewThread(thread, true);
    expect(p.format).toBe("plain");
    expect(p.messages[0].text).toBe(thread);
    p.messages[0].role = "client";
    expect(() => acceptThread(p, false)).toThrow();
    const empty = previewThread("Client:\nFreelancer: Build a gallery.");
    expect(() => acceptThread(empty, true)).toThrow();
    expect(() => previewThread("x".repeat(15001))).toThrow("15,000");
    const big = previewThread("x".repeat(5001));
    big.messages[0].role = "client";
    expect(() => acceptThread(big, true)).toThrow("5,000");
  });
  it("does not silently trust explicit role labels without the acknowledgement", () => {
    const p = previewThread(
      "Client (Maya): Build a gallery.\nBuilder (Alex): Add login.",
    );
    expect(p.format).toBe("labels");
    expect(p.messages.map((m) => m.role)).toEqual(["client", "freelancer"]);
    expect(() => acceptThread(p, false)).toThrow();
    expect(acceptThread(p, true).messages).toHaveLength(2);
  });
});
let db: WorkspaceStore | undefined;
afterEach(() => {
  db?.db.close();
  db = undefined;
});
describe("source-coverage command boundaries", () => {
  it("detects unlinked text without inventing scope or counting a noun as full coverage", () => {
    const p = makeProject(
      "Blind spot",
      "Build a gallery. Use compostable packaging.",
    );
    expect(
      sourceCoverage(p).find((s) => /compostable/.test(s.quote))?.state,
    ).toBe("unreviewed");
    expect(nextAction(p).stage).toBe("conversation");
    const item = p.analysis.items.find((i) => i.quote?.includes("gallery"))!;
    item.quote = "gallery";
    item.sourceStart = p.original.indexOf("gallery");
    item.sourceEnd = item.sourceStart + 7;
    expect(
      sourceCoverage(p).find((s) => s.quote.includes("gallery"))?.state,
    ).toBe("unreviewed");
  });
  it("requires source review on the backend and never confirms a flagged passage", () => {
    db = new WorkspaceStore(":memory:");
    let p = db.save(
      "owner",
      makeProject("Blind spot", "Build a gallery. Use compostable packaging."),
    );
    const command = (
      payload: Record<string, unknown>,
      requestId = crypto.randomUUID(),
    ) => db!.command("owner", p.id, p.serverRevision!, requestId, payload);
    p = db.save("owner", {
      ...p,
      reviewedIds: p.analysis.items.map((i) => i.id),
    });
    expect(() => command({ action: "baseline", reviewed: true })).toThrow(
      "uncovered",
    );
    const segment = sourceCoverage(p).find((s) => s.state === "unreviewed")!;
    expect(() =>
      command({
        action: "coverage",
        segmentId: segment.segmentId,
        decision: "clarify",
      }),
    ).toThrow("reviewed passage");
    const result = command({
      action: "coverage",
      segmentId: segment.segmentId,
      decision: "clarify",
      category: "deliverable",
      reviewed: true,
    });
    p = result.project;
    const manual = p.analysis.items.find((i) => i.id.startsWith("manual-"))!;
    expect(manual.status).toBe("Unclear");
    expect(manual.quote).toBe(segment.quote);
    expect(deliverables(p.analysis, {}).some((i) => i.id === manual.id)).toBe(
      false,
    );
    expect(p.analysis.questions.some((q) => q.linkedItemId === manual.id)).toBe(
      true,
    );
    expect(() => db!.save("owner", { ...p, coverageReviews: [] })).toThrow(
      "protected",
    );
    p = db.save("owner", {
      ...p,
      reviewedIds: p.analysis.items.map((i) => i.id),
    });
    p = command({ action: "baseline", reviewed: true }).project;
    expect(p.snapshots[0].sourceReview?.clarify).toBe(1);
    expect(
      p.snapshots[0].entries?.some((e) => /compostable/.test(e.text)),
    ).toBe(false);
    expect(
      migrateDraft(p).analysis.items.find((i) => i.id === manual.id)?.status,
    ).toBe("Unclear");
    expect(
      db.db.prepare("SELECT count(*) AS n FROM coverage_reviews").get()!.n,
    ).toBe(1);
    const version = JSON.stringify(p.snapshots);
    p = command({
      action: "coverage",
      segmentId: segment.segmentId,
      decision: "context",
      reviewed: true,
    }).project;
    expect(p.analysis.items.some((i) => i.id === manual.id)).toBe(false);
    expect(JSON.stringify(p.snapshots)).toBe(version);
    expect(() =>
      command({
        action: "coverage",
        segmentId: "fake",
        decision: "context",
        reviewed: true,
      }),
    ).toThrow("current source");
  });
  it("rejects forged captured source and persists the reviewed raw original", () => {
    db = new WorkspaceStore(":memory:");
    const c = accepted();
    const draft = { ...makeProject("Import", sourceText(c.messages)), ...c };
    const p = db.save("owner", draft);
    expect(db.get(p.id, "owner").sourceImport?.rawText).toBe(thread);
    const forged = structuredClone(draft);
    forged.id = crypto.randomUUID();
    forged.messages[0].text = "Invented requirement";
    expect(() => db!.save("owner", forged)).toThrow("original import");
  });
  it("rejects fabricated review quotes and ignores unrelated text as confirmation", () => {
    const p = makeProject(
      "Coverage",
      "Build a gallery. Use compostable packaging.",
    );
    const s = sourceCoverage(p).find((s) => s.state === "unreviewed")!;
    p.coverageReviews = [{ ...s, quote: "Invented", decision: "context" }];
    expect(() => applyCoverageReviews(p)).toThrow("changed");
  });
});

it("prioritizes real pending replies without promoting their contents", () => {
  const p = makeProject("Reply", "Build a gallery.");
  const inbox = {
    submissions: [
      {
        id: "s",
        data: { answers: [{ questionId: "a" }, { questionId: "b" }] },
      },
    ],
    reviews: [{ submission_id: "s", question_id: "a" }],
  };
  expect(pendingAnswerCount(inbox)).toBe(1);
  expect(nextAction(p, 1).stage).toBe("questions");
  expect(p.approved).toEqual({});
});
