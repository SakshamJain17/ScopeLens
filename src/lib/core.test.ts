import { describe, it, expect } from "vitest";
import { compileAnalysis } from "./analyze";
import { composeBrief } from "./brief";
import { maskPrivateText, restoreText } from "./privacy";
import { buildGraph } from "./graph";
import { compareScope } from "./changes";
import { verifyQuote } from "./engine/strictVerifier";
import { samples } from "./samples";
import { encodeQuestions, decodeQuestions } from "./clarify";
import { isSameOrigin } from "./api-origin";
describe("evidence invariants", () => {
  it("keeps exact source spans for every quoted item", () => {
    for (const sample of samples) {
      const a = compileAnalysis(sample.text);
      for (const item of a.items.filter((i) => i.quote))
        expect(sample.text.slice(item.start!, item.end!)).toBe(item.quote);
    }
  });
  it("rejects fabricated model quotes and keeps assumptions out of the brief", () => {
    const a = compileAnalysis("Build a website.", [
      {
        category: "feature",
        status: "Confirmed",
        label: "Payments",
        quote: "Use Stripe",
        note: null,
        confidence: "high",
        why: "invented",
        coveredDecisionKey: null,
      },
    ]);
    expect(a.rejected).toBe(1);
    expect(composeBrief("Test", a, {}, {})).not.toContain("Use Stripe");
  });
  it("does not interpret the About page as an approximate quantity", () => {
    const a = compileAnalysis(
      "We need Home, About, Projects and Contact pages.",
    );
    expect(
      a.items.some(
        (i) => i.status === "Confirmed" && i.quote?.includes("About"),
      ),
    ).toBe(true);
  });
  it("does not turn an excluded payment feature into a deliverable", () => {
    const a = compileAnalysis("We need a website. No online payments.");
    const brief = composeBrief("Test", a, {}, {});
    expect(brief.split("## Timeline")[0]).not.toContain("No online payments");
    expect(brief).toContain("No online payments");
  });
  it("keeps vague timing unresolved and marks unknown fields", () => {
    const a = compileAnalysis("Build a modern website quickly.");
    expect(a.items.some((i) => i.status === "Unclear")).toBe(true);
    expect(composeBrief("Test", a, {}, {})).toContain(
      "## Timeline\nTo be confirmed",
    );
    expect(a.items.some((i) => i.id === "missing-acceptance")).toBe(true);
  });
  it("does not cover ownership merely because photos are mentioned", () => {
    const a = compileAnalysis("Build a website with a gallery of photos.");
    expect(a.items.some((i) => i.id === "missing-content_owner")).toBe(true);
  });
  it("verifies unicode boundaries and restores exact original text", () => {
    expect(
      verifyQuote(
        "The cartographer is here",
        { quote: "cart", start: 4, end: 8 },
        "request",
      ),
    ).toBeNull();
    expect(
      verifyQuote(
        "😀 café\nwebsite",
        { quote: "café website", start: -1, end: -1 },
        "request",
      )?.quote,
    ).toBe("café\nwebsite");
  });
  it("does not let an exact noun quote discard a nearby negative instruction", () => {
    const a = compileAnalysis("We do not want online payments.", [
      {
        category: "feature",
        status: "Confirmed",
        label: "payments",
        quote: "payments",
        note: null,
        confidence: "high",
        why: "noun only",
        coveredDecisionKey: null,
      },
    ]);
    expect(
      a.items.filter(
        (i) => i.status === "Confirmed" && i.category === "feature",
      ),
    ).toHaveLength(0);
    expect(
      composeBrief("Test", a, {}, {}).split("## Timeline")[0],
    ).not.toContain("- [ ]");
  });
  it("recognizes conflicting project budgets as unresolved", () => {
    const a = compileAnalysis(
      "Build a website. Budget is ₹45,000. Budget is ₹75,000.",
    );
    expect(composeBrief("Test", a, {}, {})).toContain(
      "## Budget\nTo be confirmed",
    );
  });
});
describe("privacy and decision graph", () => {
  it("accepts the browser host when Next reconstructs an internal localhost URL", () => {
    expect(
      isSameOrigin(
        new Request("http://localhost:3017/api/analyze", {
          headers: { host: "127.0.0.1:3017", origin: "http://127.0.0.1:3017" },
        }),
      ),
    ).toBe(true);
    expect(
      isSameOrigin(
        new Request("http://localhost:3017/api/analyze", {
          headers: {
            host: "127.0.0.1:3017",
            origin: "https://untrusted.example",
          },
        }),
      ),
    ).toBe(false);
  });
  it("masks common contact details while preserving project prices", () => {
    const raw =
      "Email sam@example.com or call +91 98765 43210. Budget is ₹45,000. Visit https://example.com";
    const p = maskPrivateText(raw);
    expect(p.masked).not.toContain("sam@example.com");
    expect(p.masked).not.toContain("98765");
    expect(p.masked).toContain("₹45,000");
    expect(restoreText(p.masked, p.entries)).toBe(raw);
  });
  it("connects evidence only to actual source-linked requirements", () => {
    const a = compileAnalysis(samples[0].text);
    const g = buildGraph(a, {}, true);
    for (const edge of g.edges.filter((e) => e.kind === "evidence"))
      expect(a.items.find((i) => i.id === edge.to)?.quote).toBeTruthy();
    expect(g.edges.some((e) => e.kind === "dependency")).toBe(true);
  });
  it("detects reversal of an exclusion against the saved baseline", () => {
    const a = compileAnalysis("We need a website. No online payments.");
    const changes = compareScope(
      {
        id: "1",
        label: "V1",
        createdAt: "",
        items: a.items,
        approved: {},
        brief: "",
        reason: "",
      },
      "Please add online payments.",
    );
    expect(changes[0].kind).toBe("Potential addition");
  });
  it("prioritizes high-impact open decisions without inventing a readiness percentage", () => {
    const a = compileAnalysis(samples[0].text);
    expect(["deadline", "acceptance"]).toContain(a.questions[0].decisionKey);
  });
  it("round-trips unicode question links without including the source request", () => {
    const value = {
      v: 1 as const,
      projectId: "test",
      title: "Café website",
      questions: [
        { id: "q1", itemId: "missing-deadline", text: "कब लॉन्च करना है?" },
      ],
    };
    const encoded = encodeQuestions(value);
    expect(decodeQuestions(encoded)).toEqual(value);
    expect(decodeQuestions("not-valid")).toBeNull();
    expect(Object.keys(decodeQuestions(encoded)!)).toEqual([
      "v",
      "projectId",
      "title",
      "questions",
    ]);
  });
});
