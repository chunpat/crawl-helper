import type { GlobalConfig, SiteRule, ExportDefaults, AppConfig } from '@/types/config';

export interface StorageSchema {
  'local:globalConfig': GlobalConfig;
  'local:siteRules': SiteRule[];
  'local:exportDefaults': ExportDefaults;
}

export const DEFAULT_GLOBAL_CONFIG: GlobalConfig = {
  defaultMode: 'fullPage',
  autoCollect: false,
  excludeSelectors: ['script', 'style', 'noscript', 'iframe', 'svg', 'link', 'meta'],
  truncateText: 5000,
  maxCollectionSizeBytes: 50 * 1024 * 1024,
};

export const DEFAULT_EXPORT_DEFAULTS: ExportDefaults = {
  format: 'json',
  prettyPrint: true,
  filenameTemplate: 'crawl-{hostname}-{date}.{ext}',
};

export const DEFAULT_APP_CONFIG: AppConfig = {
  global: DEFAULT_GLOBAL_CONFIG,
  siteRules: [],
  exportDefaults: DEFAULT_EXPORT_DEFAULTS,
};

export async function getGlobalConfig(): Promise<GlobalConfig> {
  const result = await browser.storage.local.get('globalConfig');
  return (result.globalConfig as GlobalConfig) ?? DEFAULT_GLOBAL_CONFIG;
}

export async function setGlobalConfig(config: GlobalConfig): Promise<void> {
  await browser.storage.local.set({ globalConfig: config });
}

export async function getSiteRules(): Promise<SiteRule[]> {
  const result = await browser.storage.local.get('siteRules');
  return (result.siteRules as SiteRule[]) ?? [];
}

export async function setSiteRules(rules: SiteRule[]): Promise<void> {
  await browser.storage.local.set({ siteRules: rules });
}

export async function getExportDefaults(): Promise<ExportDefaults> {
  const result = await browser.storage.local.get('exportDefaults');
  return (result.exportDefaults as ExportDefaults) ?? DEFAULT_EXPORT_DEFAULTS;
}

export async function setExportDefaults(defaults: ExportDefaults): Promise<void> {
  await browser.storage.local.set({ exportDefaults: defaults });
}

export async function getAppConfig(): Promise<AppConfig> {
  const [global, siteRules, exportDefaults] = await Promise.all([
    getGlobalConfig(),
    getSiteRules(),
    getExportDefaults(),
  ]);
  return { global, siteRules, exportDefaults };
}
