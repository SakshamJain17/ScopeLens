import { afterEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "./route";
const request = (body: unknown, origin = "http://localhost:3017") =>
  new Request("http://localhost:3017/api/analyze", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin,
      "x-forwarded-for": "route-test",
    },
    body: JSON.stringify(body),
  });
afterEach(() => vi.unstubAllEnvs());
describe("analysis API contract", () => {
  it("runs the verified local pipeline without provider credentials", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    const response = await POST(
      request({
        text: "Build a website. No online payments. Make it modern.",
        mode: "local",
      }),
    );
    expect(response.status).toBe(200);
    const { analysis } = await response.json();
    expect(analysis.mode).toBe("local");
    expect(
      analysis.items.some((i: { status: string }) => i.status === "Unclear"),
    ).toBe(true);
    expect(response.headers.get("cache-control")).toBe("no-store");
  });
  it("returns actionable missing-key status for Gemini", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    const response = await POST(
      request({ text: "Build a website.", mode: "gemini" }),
    );
    expect(response.status).toBe(503);
    expect((await response.json()).error).toContain("local scanner");
  });
  it("rejects invalid inputs before invoking any provider", async () => {
    expect((await POST(request({ text: "a", mode: "local" }))).status).toBe(
      400,
    );
    expect(
      (await POST(request({ text: "a".repeat(33000), mode: "local" }))).status,
    ).toBe(413);
  });
  it("rejects a cross-origin browser request", async () => {
    expect(
      (
        await POST(
          request(
            { text: "Build a website.", mode: "local" },
            "https://other.example",
          ),
        )
      ).status,
    ).toBe(403);
  });
  it("reports configuration without exposing credentials", async () => {
    vi.stubEnv("GEMINI_API_KEY", "private-test-value");
    const response = await GET();
    const body = await response.text();
    expect(body).toContain('"configured":true');
    expect(body).not.toContain("private-test-value");
  });
});
