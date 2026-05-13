export interface GlobalConfig {
  defaultMode: 'fullPage' | 'selectors' | 'structured';
  autoCollect: boolean;
  excludeSelectors: string[];
  truncateText: number;
  maxCollectionSizeBytes: number;
}

export interface SelectorRule {
  selector: string;
  type: 'css' | 'xpath';
  extract: ('innerHTML' | 'outerHTML' | 'textContent')[];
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
  mode: 'fullPage' | 'selectors' | 'structured';
  selectors?: SelectorRule[];
  includeMetadata: boolean;
  maxDepth?: number;
  truncateText?: number;
  excludeSelectors?: string[];
}

export interface ExportDefaults {
  format: 'json' | 'html' | 'csv';
  prettyPrint: boolean;
  filenameTemplate: string;
}

export interface AppConfig {
  global: GlobalConfig;
  siteRules: SiteRule[];
  exportDefaults: ExportDefaults;
}
