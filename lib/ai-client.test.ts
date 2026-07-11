import { describe, expect, it } from "vitest";
import { normalizeAIEndpoint, validateAIEndpoint } from "./ai-client";

describe("AI endpoint helpers", () => {
  it("normalizes Anthropic base URLs", () => {
    expect(normalizeAIEndpoint("https://api.anthropic.com")).toBe(
      "https://api.anthropic.com/v1/messages",
    );
  });

  it("preserves OpenAI-compatible URLs", () => {
    expect(normalizeAIEndpoint("https://example.com/v1/chat/completions")).toBe(
      "https://example.com/v1/chat/completions",
    );
  });

  it("rejects invalid and credential-bearing endpoints", () => {
    expect(() => validateAIEndpoint("not a URL")).toThrow();
    expect(() =>
      validateAIEndpoint("https://key@example.com/v1/messages"),
    ).toThrow();
  });
});
