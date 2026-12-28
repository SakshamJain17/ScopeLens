import { describe, expect, it } from "vitest";
import { compileAnalysis } from "../analyze";
import { makeProject } from "../project";
import {
  analyzeConversation,
  parseConversation,
  migrateDraft,
} from "./conversation";
import {
  scopeEntries,
  snapshotFor,
  proposeScope,
  applyDeltas,
  versionDiff,
} from "./scope";
import { scopePack, scopePackHtml } from "./scope-pack";
import { deliverables } from "../brief";
const request =
  "Build Home, Menu and Contact pages. No online payments. If approved, add login. No maintenance.";
describe("unified extraction and source truth", () => {
  it.each([
    "If approved, add login.",
    "Add search later.",
    "Consider booking.",
    "Add a gallery subject to approval.",
  ])("keeps conditional source open: %s", (text) => {
    const a = compileAnalysis(text);
    expect(
      a.items.filter((i) => i.quote).every((i) => i.status !== "Confirmed"),
    ).toBe(true);
  });
  it("preserves non-feature exclusions and blocks background deliverables", () => {
    const a = compileAnalysis(
      "Our existing dashboard is broken. No maintenance.",
    );
    expect(a.items.some((i) => i.quote?.includes("No maintenance"))).toBe(true);
    expect(
      deliverables(a, {}).some((i) => i.quote?.includes("existing dashboard")),
    ).toBe(false);
  });
  it("restores qualifiers around a cherry-picked model quote", () => {
    const a = compileAnalysis("If approved, add login.", [
      {
        category: "feature",
        status: "Confirmed",
        label: "login",
        quote: "login",
        note: null,
        confidence: "high",
        why: "model",
        coveredDecisionKey: null,
      },
    ]);
    expect(
      a.items.filter((i) => i.quote).every((i) => i.status !== "Confirmed"),
    ).toBe(true);
  });
  it.each([
    ["Login is excluded.", "Login"],
    ["Online payments are out of scope.", "Online payments"],
    ["Can we add login?", "login"],
  ])("blocks cherry-picked feature confirmation: %s", (source, quote) => {
    const a = compileAnalysis(source, [{
      category: "feature", status: "Confirmed", label: quote, quote,
      note: null, confidence: "high", why: "provider", coveredDecisionKey: null,
    }]);
    expect(deliverables(a, {})).toEqual([]);
    for (const item of a.items.filter((i) => i.quote))
      expect(source.slice(item.start!, item.end!)).toBe(item.quote);
  });
  it("preserves original spans across deterministic Unicode and whitespace variations", () => {
    const decorations = ["", "😀", "café", "مرحبا", "日本語", "\u200b", "e\u0301"];
    const spaces = [" ", "\t", "\r\n", "\u00a0"];
    for (const prefix of decorations) for (const space of spaces) {
      const source = `${prefix}${space}Build a gallery.${space}If approved, add login.`;
      const p = makeProject("Span invariant", source);
      expect(p.original).toBe(source);
      const sourced = p.analysis.items.filter((i) => i.quote);
      expect(sourced.length).toBeGreaterThan(0);
      for (const item of sourced) {
        expect(item.start).toBeGreaterThanOrEqual(0);
        expect(item.end).toBeLessThanOrEqual(source.length);
        expect(source.slice(item.start!, item.end!)).toBe(item.quote);
      }
      expect(deliverables(p.analysis, {}).some((i) => /login/i.test(i.quote!))).toBe(false);
    }
  });
  it("keeps a reviewed negative client reply out of included deliverables", () => {
    const p = makeProject("Reply", "If approved, add login.");
    const item = p.analysis.items.find((i) => i.quote?.includes("login"))!;
    expect(deliverables(p.analysis, { [item.id]: "No login" })).toEqual([]);
  });
  it("retains exact CRLF source and UTF-16 offsets", () => {
    const text = "Build a website.\r\nAdd a café gallery 😀.";
    const p = makeProject("Unicode", text);
    expect(p.original).toBe(text);
    for (const i of p.analysis.items.filter((i) => i.quote))
      expect(p.original.slice(i.start!, i.end!)).toBe(i.quote);
  });
  it("keeps builder suggestions separate, deduplicates quotes and preserves IDs on append", () => {
    const messages = parseConversation(
      "Client (Maya): Build a contact form.\nFreelancer (Alex): Add online payments.\nClient (Maya): Build a contact form.",
    );
    const a = analyzeConversation(messages);
    expect(
      a.analysis.items.filter((i) => i.quote?.includes("contact form")),
    ).toHaveLength(1);
    const suggestion = a.analysis.items.find(
      (i) => i.sourceRole === "freelancer",
    )!;
    expect(suggestion.status).toBe("Unclear");
    expect(suggestion.contextOnly).toBe(true);
    expect(
      deliverables(a.analysis, {}).some((i) => i.quote?.includes("payments")),
    ).toBe(false);
    const b = analyzeConversation([
      ...messages,
      {
        id: "next",
        role: "client",
        sender: "Maya",
        text: "Add a gallery.",
        sentAt: null,
      },
    ]);
    expect(
      b.analysis.items.find((i) => i.quote?.includes("contact form"))!.id,
    ).toBe(a.analysis.items.find((i) => i.quote?.includes("contact form"))!.id);
  });
  it("keeps conflicting budget evidence open until explicit resolution", () => {
    const messages = parseConversation(
      "Client: Project budget is INR 40000.\nClient: Project budget is INR 60000.",
    );
    const a = analyzeConversation(messages);
    expect(a.conflicts).toHaveLength(1);
    expect(
      a.analysis.items
        .filter((i) => i.quote)
        .every((i) => i.status === "Unclear"),
    ).toBe(true);
    const conflict = {
      ...a.conflicts[0],
      resolution: "use-later" as const,
      selectedId: a.conflicts[0].itemIds[1],
    };
    const b = analyzeConversation(messages, [conflict]);
    expect(
      b.analysis.items.find((i) => i.id === conflict.selectedId)?.status,
    ).toBe("Confirmed");
    expect(
      b.analysis.items.find((i) => i.id === conflict.itemIds[0])?.contextOnly,
    ).toBe(true);
  });
  it("migrates missing-decision answer IDs without collapsing unrelated decisions", () => {
    const p = makeProject("Migrate", request);
    p.approved = {
      "missing-deadline": "20 January 2027",
      "missing-budget_range": "INR 50000",
    };
    expect(migrateDraft(p).approved).toEqual(p.approved);
  });
});
describe("precise scope versions", () => {
  it("removes only Contact and explicitly reverses the payment exclusion", () => {
    const p = makeProject("Cafe", request),
      base = snapshotFor(p, "Reviewed");
    expect(base.entries!.filter((e) => /page$/.test(e.text))).toHaveLength(3);
    const before = JSON.stringify(base),
      deltas = proposeScope(base, "Remove Contact and add online payments.");
    expect(deltas.map((d) => d.kind)).toEqual(["removed", "changed"]);
    const next = applyDeltas(
      base,
      deltas,
      deltas.map((d) => d.id),
    );
    expect(next.some((e) => e.text === "Contact page")).toBe(false);
    expect(next.some((e) => e.text === "Home page")).toBe(true);
    expect(next.some((e) => e.text === "Menu page")).toBe(true);
    expect(
      next.some((e) => e.kind === "exclusion" && /payments/.test(e.text)),
    ).toBe(false);
    expect(
      next.some((e) => e.kind === "deliverable" && /payments/.test(e.text)),
    ).toBe(true);
    expect(JSON.stringify(base)).toBe(before);
    const diff = versionDiff(base, { ...base, id: "v2", entries: next });
    expect(diff.filter((d) => d.kind === "removed")).toHaveLength(1);
    expect(diff.filter((d) => d.kind === "unchanged").length).toBeGreaterThan(
      1,
    );
  });
  it("never interprets omissions as removals or vague changes as definite", () => {
    const base = snapshotFor(makeProject("Cafe", request), "Reviewed");
    expect(
      proposeScope(base, "Add a gallery.").some((d) => d.kind === "removed"),
    ).toBe(false);
    const vague = proposeScope(base, "Maybe remove Contact.");
    expect(vague[0].kind).toBe("clarify");
    expect(() => applyDeltas(base, vague, [vague[0].id])).toThrow();
    expect(proposeScope(base, "Remove pages.")[0].kind).toBe("clarify");
  });
  it("exports a safe styled client scope pack without internal notes or executable input", () => {
    const p = makeProject('<script>alert("x")</script>', request);
    p.notes.private = "SECRET_BUILDER_NOTE";
    p.snapshots = [snapshotFor(p, "Reviewed")];
    expect(scopePack(p)).not.toContain("SECRET_BUILDER_NOTE");
    expect(scopePack(p, true)).toContain("SECRET_BUILDER_NOTE");
    const html = scopePackHtml(p);
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain("<script>alert");
    expect(html).toContain("Evidence appendix");
  });
});
