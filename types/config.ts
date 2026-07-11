export type ExtractionMode = "fullPage" | "selectors" | "structured" | "reddit";

export interface GlobalConfig {
  defaultMode: ExtractionMode;
  autoCollect: boolean;
  excludeSelectors: string[];
  truncateText: number;
  maxCollectionSizeBytes: number;
}

export interface SelectorRule {
  selector: string;
  type: "css" | "xpath";
  extract: ("innerHTML" | "outerHTML" | "textContent")[];
  attributes?: string[];
  label?: string;
}

export interface SiteRule {
  id: string;
  name: string;
  urlPattern: string;
  config: ExtractionConfig;
  enabled: boolean;
}

export interface ExtractionConfig {
  mode: ExtractionMode;
  selectors?: SelectorRule[];
  includeMetadata: boolean;
  maxDepth?: number;
  truncateText?: number;
  excludeSelectors?: string[];
}

export type AIAnalysisFocus =
  | "general"
  | "productRequirements"
  | "userInsights"
  | "marketCompetitive"
  | "technicalFeasibility"
  | "risksActions"
  | "custom";

export type AIOutputLanguage = "zh-CN" | "en";

export interface AIConfig {
  apiKey: string;
  apiUrl: string;
  model: string;
  autoSummarize: boolean;
  analysisFocus: AIAnalysisFocus;
  customAnalysisFocus: string;
  outputLanguage: AIOutputLanguage;
}

export interface ExportDefaults {
  format: "json" | "html" | "csv";
  prettyPrint: boolean;
  filenameTemplate: string;
}

export interface AppConfig {
  global: GlobalConfig;
  siteRules: SiteRule[];
  exportDefaults: ExportDefaults;
  ai?: AIConfig;
}
