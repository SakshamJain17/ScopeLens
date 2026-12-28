import { describe, expect, it } from "vitest";
import { compileAnalysis } from "./analyze";
import { composeBrief, currentItems } from "./brief";
import { makeProject } from "./project";
import { reviewAnswer } from "./answer-review";
import { DraftSchema } from "./storage";
import { compareScope } from "./changes";

describe("proposal workflow regression", () => {
  it("completes the café request to brief, reviewed answer, baseline and exclusion reversal", () => {
    const project = makeProject(
      "Café",
      "We need a café website with Home, Menu and Contact pages. Make it modern and ready ASAP. We will provide photos and menu text. No online payments.",
    );
    expect(project.brief).toContain("Home, Menu and Contact pages");
    expect(project.brief).toContain("## Timeline\nTo be confirmed");
    expect(project.brief).toContain("We will provide photos and menu text");
    const q = project.analysis.questions.find(
      (q) => q.decisionKey === "deadline",
    )!;
    expect(q).toBeTruthy();
    project.answers[q.linkedItemId!] =
      "The launch deadline is 20 January 2027.";
    expect(project.brief).not.toContain("20 January 2027");
    project.approved[q.linkedItemId!] = project.answers[q.linkedItemId!];
    project.brief = composeBrief(
      project.title,
      project.analysis,
      project.approved,
      project.notes,
    );
    expect(project.brief).toContain(
      "## Timeline\nThe launch deadline is 20 January 2027.",
    );
    project.snapshots.push({
      id: "v1",
      label: "Baseline v1",
      createdAt: new Date().toISOString(),
      items: currentItems(project.analysis, project.approved),
      approved: { ...project.approved },
      brief: project.brief,
      reason: "Reviewed",
    });
    const before = JSON.stringify(project.snapshots[0]);
    const changes = compareScope(
      project.snapshots[0],
      "Please add online payments.",
    );
    expect(
      changes.some(
        (c) =>
          c.kind === "Potential addition" && c.reason.includes("exclusion"),
      ),
    ).toBe(true);
    expect(JSON.stringify(project.snapshots[0])).toBe(before);
    expect(DraftSchema.safeParse(project).success).toBe(true);
  });
  it("never exposes rejected provider inventions as open client requirements", () => {
    const analysis = compileAnalysis("Build a website.", [
      {
        category: "feature",
        status: "Confirmed",
        label: "Invented blockchain marketplace",
        quote: "Build blockchain",
        note: null,
        confidence: "high",
        why: "Unsupported",
        coveredDecisionKey: null,
      },
    ]);
    expect(analysis.rejected).toBe(1);
    expect(analysis.items.some((i) => i.label.includes("blockchain"))).toBe(
      false,
    );
    expect(composeBrief("Test", analysis, {}, {})).not.toContain("blockchain");
  });
  it.each([
    "Maybe 20 January 2027.",
    "The budget is not decided yet.",
    "We are not sure about hosting.",
    "Perhaps use checkout.",
    "TBD",
  ])("keeps uncertain answer open: %s", (answer) => {
    expect(reviewAnswer(answer).unresolved).toBe(true);
  });
  it("compares an edited reply with earlier evidence without silently replacing it", () => {
    const review = reviewAnswer("INR 75,000", undefined, "INR 45,000");
    expect(review.differs).toBe(true);
    expect(review.previous).toBe("INR 45,000");
    expect(review.proposed).toBe("INR 75,000");
    expect(review.unresolved).toBe(false);
  });
  it("accepts a definite negative answer as an explicit decision", () => {
    expect(reviewAnswer("No online payments are required.").unresolved).toBe(
      false,
    );
  });
});
