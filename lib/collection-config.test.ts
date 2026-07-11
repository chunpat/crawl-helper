import { describe, expect, it } from "vitest";
import {
  isRedditThreadUrl,
  matchesUrlPattern,
  resolveExtractionConfig,
} from "./collection-config";
import type { GlobalConfig, SiteRule } from "../types/config";

const globalConfig: GlobalConfig = {
  defaultMode: "fullPage",
  autoCollect: false,
  excludeSelectors: ["script"],
  truncateText: 5000,
  maxCollectionSizeBytes: 5_000_000,
};

describe("collection configuration", () => {
  it("matches extension-style URL patterns", () => {
    expect(
      matchesUrlPattern(
        "https://docs.example.com/guides/one",
        "*://*.example.com/*",
      ),
    ).toBe(true);
    expect(
      matchesUrlPattern(
        "https://example.org/guides/one",
        "*://*.example.com/*",
      ),
    ).toBe(false);
  });

  it("uses the first enabled matching rule and preserves global defaults", () => {
    const rules: SiteRule[] = [
      {
        id: "docs",
        name: "Docs",
        urlPattern: "*://docs.example.com/*",
        enabled: true,
        config: { mode: "structured", includeMetadata: false },
      },
    ];

    expect(
      resolveExtractionConfig(
        "https://docs.example.com/start",
        globalConfig,
        rules,
      ),
    ).toEqual({
      mode: "structured",
      includeMetadata: false,
      excludeSelectors: ["script"],
      truncateText: 5000,
      selectors: undefined,
    });
  });

  it("uses Reddit extraction for Reddit threads unless a rule overrides it", () => {
    const url = "https://www.reddit.com/r/typescript/comments/abc123/example/";
    expect(isRedditThreadUrl(url)).toBe(true);
    expect(resolveExtractionConfig(url, globalConfig, []).mode).toBe("reddit");
  });
});
