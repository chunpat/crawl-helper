import { describe, expect, it } from "vitest";
import { buildPrompt } from "./summarizer";
import type { AIConfig } from "../types/config";
import type { CollectionRecord } from "../types/collection";

const record: CollectionRecord = {
  id: "record-1",
  url: "https://example.com/product",
  pageTitle: "Example product discussion",
  timestamp: 1,
  configSnapshot: { mode: "structured", includeMetadata: true },
  result: {
    requestId: "record-1",
    url: "https://example.com/product",
    timestamp: 1,
    config: { mode: "structured", includeMetadata: true },
    mode: "structured",
    results: {
      title: "Example",
      headings: [],
      paragraphs: [],
      links: [],
      images: [],
      tables: [],
      content: [],
    },
    metadata: {
      totalElements: 0,
      extractionTimeMs: 1,
      pageTitle: "Example product discussion",
    },
    aiContext: {
      text: "Users abandon checkout because shipping costs appear too late.",
      generatedFrom: "structured",
      truncated: false,
      charCount: 63,
    },
  },
  sizeBytes: 100,
};

function createConfig(overrides: Partial<AIConfig> = {}): AIConfig {
  return {
    apiKey: "test",
    apiUrl: "https://example.com/v1/messages",
    model: "test-model",
    autoSummarize: false,
    analysisFocus: "general",
    customAnalysisFocus: "",
    outputLanguage: "zh-CN",
    ...overrides,
  };
}

describe("AI analysis prompt", () => {
  it("adds detailed product requirement instructions", () => {
    const prompt = buildPrompt(
      record,
      createConfig({ analysisFocus: "productRequirements" }),
    );
    expect(prompt).toContain("深挖产品需求");
    expect(prompt).toContain("MVP 边界");
    expect(prompt).toContain("不要把缺少证据的推测写成事实");
  });

  it("strictly requests English-only output", () => {
    const prompt = buildPrompt(record, createConfig({ outputLanguage: "en" }));
    expect(prompt).toContain("English only");
    expect(prompt).toContain("Do not provide a Chinese translation");
  });

  it("includes a custom analysis direction", () => {
    const prompt = buildPrompt(
      record,
      createConfig({
        analysisFocus: "custom",
        customAnalysisFocus: "只分析付费转化阻力",
      }),
    );
    expect(prompt).toContain("严格围绕以下自定义方向分析：只分析付费转化阻力");
  });
});
