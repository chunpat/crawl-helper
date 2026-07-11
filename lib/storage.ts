import type {
  GlobalConfig,
  SiteRule,
  ExportDefaults,
  AppConfig,
  AIConfig,
} from "@/types/config";

export interface StorageSchema {
  "local:globalConfig": GlobalConfig;
  "local:siteRules": SiteRule[];
  "local:exportDefaults": ExportDefaults;
  "local:aiConfig": AIConfig;
}

export const DEFAULT_GLOBAL_CONFIG: GlobalConfig = {
  defaultMode: "fullPage",
  autoCollect: false,
  excludeSelectors: [
    "script",
    "style",
    "noscript",
    "iframe",
    "svg",
    "link",
    "meta",
  ],
  truncateText: 5000,
  maxCollectionSizeBytes: 50 * 1024 * 1024,
};

export const DEFAULT_EXPORT_DEFAULTS: ExportDefaults = {
  format: "json",
  prettyPrint: true,
  filenameTemplate: "crawl-{hostname}-{date}.{ext}",
};

export const DEFAULT_AI_CONFIG: AIConfig = {
  apiKey: "",
  apiUrl: "https://api.anthropic.com/v1/messages",
  model: "claude-sonnet-4-6",
  autoSummarize: false,
  analysisFocus: "general",
  customAnalysisFocus: "",
  outputLanguage: "zh-CN",
};

export const DEFAULT_APP_CONFIG: AppConfig = {
  global: DEFAULT_GLOBAL_CONFIG,
  siteRules: [],
  exportDefaults: DEFAULT_EXPORT_DEFAULTS,
  ai: DEFAULT_AI_CONFIG,
};

export async function getGlobalConfig(): Promise<GlobalConfig> {
  const result = await browser.storage.local.get("globalConfig");
  return {
    ...DEFAULT_GLOBAL_CONFIG,
    ...((result.globalConfig as Partial<GlobalConfig>) ?? {}),
  };
}

export async function setGlobalConfig(config: GlobalConfig): Promise<void> {
  await browser.storage.local.set({ globalConfig: config });
}

export async function getSiteRules(): Promise<SiteRule[]> {
  const result = await browser.storage.local.get("siteRules");
  return (result.siteRules as SiteRule[]) ?? [];
}

export async function setSiteRules(rules: SiteRule[]): Promise<void> {
  await browser.storage.local.set({ siteRules: rules });
}

export async function getExportDefaults(): Promise<ExportDefaults> {
  const result = await browser.storage.local.get("exportDefaults");
  return {
    ...DEFAULT_EXPORT_DEFAULTS,
    ...((result.exportDefaults as Partial<ExportDefaults>) ?? {}),
  };
}

export async function setExportDefaults(
  defaults: ExportDefaults,
): Promise<void> {
  await browser.storage.local.set({ exportDefaults: defaults });
}

export async function getAIConfig(): Promise<AIConfig> {
  const result = await browser.storage.local.get("aiConfig");
  return {
    ...DEFAULT_AI_CONFIG,
    ...((result.aiConfig as Partial<AIConfig>) ?? {}),
  };
}

export async function setAIConfig(config: AIConfig): Promise<void> {
  await browser.storage.local.set({ aiConfig: config });
}

export async function getAppConfig(): Promise<AppConfig> {
  const [global, siteRules, exportDefaults, ai] = await Promise.all([
    getGlobalConfig(),
    getSiteRules(),
    getExportDefaults(),
    getAIConfig(),
  ]);
  return { global, siteRules, exportDefaults, ai };
}
