import type { ExtractionConfig, GlobalConfig, SiteRule } from "@/types/config";

export function isRedditThreadUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      /(^|\.)reddit\.com$/i.test(parsed.hostname) &&
      /\/r\/[^/]+\/comments\//i.test(parsed.pathname)
    );
  } catch {
    return false;
  }
}

export function matchesUrlPattern(url: string, pattern: string): boolean {
  const value = pattern.trim();
  if (!value) return false;

  try {
    const expression = value
      .split("*")
      .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
      .join(".*");
    return new RegExp(`^${expression}$`, "i").test(url);
  } catch {
    return false;
  }
}

export function getMatchingSiteRule(
  url: string,
  rules: SiteRule[],
): SiteRule | undefined {
  return rules.find(
    (rule) => rule.enabled && matchesUrlPattern(url, rule.urlPattern),
  );
}

export function getBaseExtractionConfig(
  global: GlobalConfig,
  url: string,
): ExtractionConfig {
  return {
    mode:
      global.defaultMode === "fullPage" && isRedditThreadUrl(url)
        ? "reddit"
        : global.defaultMode,
    includeMetadata: true,
    excludeSelectors: global.excludeSelectors,
    truncateText: global.truncateText,
  };
}

export function resolveExtractionConfig(
  url: string,
  global: GlobalConfig,
  rules: SiteRule[],
): ExtractionConfig {
  const base = getBaseExtractionConfig(global, url);
  const rule = getMatchingSiteRule(url, rules);
  if (!rule) return base;

  return {
    ...base,
    ...rule.config,
    selectors: rule.config.selectors ?? base.selectors,
    excludeSelectors: rule.config.excludeSelectors ?? base.excludeSelectors,
    truncateText: rule.config.truncateText ?? base.truncateText,
  };
}
