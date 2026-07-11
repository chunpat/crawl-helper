import { onMessage, sendMessage } from "@/messaging";
import {
  addRecord,
  deleteRecords,
  getRecord,
  getRecordCount,
  getStorageUsage,
  queryRecords,
  updateRecord,
} from "@/lib/db";
import { resolveExtractionConfig } from "@/lib/collection-config";
import { serializeRecords } from "@/lib/serializer";
import {
  getAIConfig,
  getExportDefaults,
  getGlobalConfig,
  getSiteRules,
  setAIConfig,
  setGlobalConfig,
  setSiteRules,
} from "@/lib/storage";
import {
  buildAIHeaders,
  fetchWithTimeout,
  validateAIEndpoint,
} from "@/lib/ai-client";
import { getAIAnalysisBlockReason } from "@/lib/ai-policy";
import { summarizeRecord } from "@/lib/summarizer";
import type { ExtractionConfig } from "@/types/config";
import type { CollectionRecord, ExtractionResult } from "@/types/collection";

const autoCollectedUrls = new Map<number, string>();

function createRequestId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}

function toErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function saveExtraction(
  result: ExtractionResult,
  maxSizeBytes: number,
): Promise<CollectionRecord> {
  const sizeBytes = new Blob([JSON.stringify(result)]).size;
  if (sizeBytes > maxSizeBytes) {
    throw new Error(
      `Collection is ${(sizeBytes / 1024 / 1024).toFixed(1)} MB, exceeding the configured ${(maxSizeBytes / 1024 / 1024).toFixed(1)} MB limit. Use Structured mode or narrower selectors.`,
    );
  }

  const record: CollectionRecord = {
    id: result.requestId,
    url: result.url,
    pageTitle: result.metadata.pageTitle,
    timestamp: result.timestamp,
    configSnapshot: result.config,
    result,
    sizeBytes,
  };
  await addRecord(record);

  const aiConfig = await getAIConfig();
  if (
    aiConfig.autoSummarize &&
    aiConfig.apiKey &&
    aiConfig.apiUrl &&
    aiConfig.model &&
    !getAIAnalysisBlockReason(record)
  ) {
    try {
      record.result.summary = (await summarizeRecord(record, aiConfig)).trim();
      record.sizeBytes = new Blob([JSON.stringify(record.result)]).size;
      await updateRecord(record);
    } catch (error) {
      console.warn("[CrawlHelper] Auto-summary failed:", toErrorMessage(error));
    }
  }
  return record;
}

async function collectTab(
  tabId: number,
  url: string,
  requestId: string,
  config?: ExtractionConfig,
): Promise<CollectionRecord> {
  const [global, rules] = await Promise.all([
    getGlobalConfig(),
    getSiteRules(),
  ]);
  const effectiveConfig = config ?? resolveExtractionConfig(url, global, rules);
  const result = (await sendMessage(
    "extract:run",
    { config: effectiveConfig, requestId },
    tabId,
  )) as ExtractionResult;
  return saveExtraction(result, global.maxCollectionSizeBytes);
}

async function notifyCollected(record: CollectionRecord): Promise<void> {
  await browser.notifications.create({
    type: "basic",
    iconUrl: "icon/48.png",
    title: "CrawlHelper",
    message: `Page collected: ${record.pageTitle || record.url}`,
  });
}

export default defineBackground(() => {
  browser.runtime.onInstalled.addListener(async () => {
    await browser.contextMenus.removeAll();
    browser.contextMenus.create({
      id: "collect-element",
      title: "CrawlHelper: Collect this element",
      contexts: ["all"],
    });
    browser.contextMenus.create({
      id: "collect-page",
      title: "CrawlHelper: Collect this page",
      contexts: ["page"],
    });
  });

  onMessage("collect:start", async ({ data: { config, requestId } }) => {
    try {
      const [tab] = await browser.tabs.query({
        active: true,
        currentWindow: true,
      });
      if (!tab?.id || !tab.url)
        return { success: false, error: "No collectable active tab found" };
      await collectTab(tab.id, tab.url, requestId, config);
      return { success: true };
    } catch (error) {
      return { success: false, error: toErrorMessage(error) };
    }
  });

  onMessage("collect:current", async ({ data: { requestId } }) => {
    try {
      const [tab] = await browser.tabs.query({
        active: true,
        currentWindow: true,
      });
      if (!tab?.id || !tab.url)
        return { success: false, error: "No collectable active tab found" };
      await collectTab(tab.id, tab.url, requestId);
      return { success: true };
    } catch (error) {
      return { success: false, error: toErrorMessage(error) };
    }
  });

  onMessage("data:query", async ({ data: { filter, limit, offset } }) =>
    queryRecords(filter, limit, offset),
  );

  onMessage("data:clear", async ({ data: { filter } }) => ({
    deleted: await deleteRecords(filter),
  }));

  onMessage(
    "export:start",
    async ({ data: { format, filter, filenameTemplate } }) => {
      try {
        const { records } = await queryRecords(filter);
        if (records.length === 0)
          return { success: false, error: "No records to export" };

        const exportDefaults = await getExportDefaults();
        const { data, mimeType, extension } = serializeRecords(
          records,
          format || exportDefaults.format,
          exportDefaults.prettyPrint,
        );
        const blob = new Blob([data], { type: mimeType });
        const dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result as string);
          reader.readAsDataURL(blob);
        });
        const hostname = new URL(records[0]!.url).hostname;
        const filename = (filenameTemplate || exportDefaults.filenameTemplate)
          .replace("{hostname}", hostname)
          .replace("{date}", new Date().toISOString().slice(0, 10))
          .replace("{ext}", extension);

        await browser.downloads.download({
          url: dataUrl,
          filename,
          saveAs: true,
        });
        return {
          success: true,
          fileSize: blob.size,
          recordCount: records.length,
        };
      } catch (error) {
        return { success: false, error: toErrorMessage(error) };
      }
    },
  );

  onMessage("data:add", async ({ data: { record, requestId } }) => {
    try {
      const global = await getGlobalConfig();
      await saveExtraction(
        { ...record, requestId },
        global.maxCollectionSizeBytes,
      );
      return { success: true };
    } catch (error) {
      return { success: false, error: toErrorMessage(error) };
    }
  });

  onMessage("status:get", async () => {
    const [storedRecords, storageBytes] = await Promise.all([
      getRecordCount(),
      getStorageUsage(),
    ]);
    return { storedRecords, storageBytes };
  });

  onMessage("options:getConfig", async () => {
    const [global, siteRules] = await Promise.all([
      getGlobalConfig(),
      getSiteRules(),
    ]);
    return { global, siteRules };
  });

  onMessage("options:saveConfig", async ({ data: { global, siteRules } }) => {
    await Promise.all([
      global ? setGlobalConfig(global) : Promise.resolve(),
      siteRules ? setSiteRules(siteRules) : Promise.resolve(),
    ]);
  });

  onMessage("options:getAIConfig", () => getAIConfig());
  onMessage("options:saveAIConfig", ({ data }) => setAIConfig(data));

  onMessage("ai:test", async ({ data: config }) => {
    try {
      const apiUrl = validateAIEndpoint(config.apiUrl);
      const response = await fetchWithTimeout(apiUrl, {
        method: "POST",
        headers: buildAIHeaders(apiUrl, config.apiKey),
        body: JSON.stringify({
          model: config.model,
          max_tokens: 10,
          messages: [{ role: "user", content: "Reply with OK." }],
        }),
      });
      if (!response.ok)
        return {
          success: false,
          error: `${response.status}: ${(await response.text()).slice(0, 200)}`,
        };
      return { success: true };
    } catch (error) {
      return { success: false, error: toErrorMessage(error) };
    }
  });

  onMessage("summarize:run", async ({ data: { recordId } }) => {
    try {
      const record = await getRecord(recordId);
      if (!record) return { success: false, error: "Record not found" };
      const blockReason = getAIAnalysisBlockReason(record);
      if (blockReason) return { success: false, error: blockReason };

      const aiConfig = await getAIConfig();
      if (!aiConfig.apiKey || !aiConfig.apiUrl || !aiConfig.model) {
        return {
          success: false,
          error:
            "AI settings are incomplete. Please check API URL, key, and model in Settings.",
        };
      }
      const summary = (await summarizeRecord(record, aiConfig)).trim();
      if (!summary)
        return {
          success: false,
          error: "The AI API returned an empty summary",
        };

      record.result.summary = summary;
      record.sizeBytes = new Blob([JSON.stringify(record.result)]).size;
      await updateRecord(record);
      return { success: true, summary };
    } catch (error) {
      return { success: false, error: toErrorMessage(error) };
    }
  });

  browser.contextMenus.onClicked.addListener(async (info, tab) => {
    if (!tab?.id || !tab.url) return;
    const requestId = createRequestId();
    try {
      if (info.menuItemId === "collect-page") {
        const record = await collectTab(tab.id, tab.url, requestId);
        await notifyCollected(record);
      }
      if (info.menuItemId === "collect-element") {
        const selector = await sendMessage(
          "element:getLastSelector",
          undefined,
          tab.id,
        );
        if (!selector)
          throw new Error(
            "Could not identify the selected element. Please reload the page and try again.",
          );
        const result = (await sendMessage(
          "extract:element",
          { selector, requestId },
          tab.id,
        )) as ExtractionResult;
        const global = await getGlobalConfig();
        const record = await saveExtraction(
          result,
          global.maxCollectionSizeBytes,
        );
        await notifyCollected(record);
      }
    } catch (error) {
      await browser.notifications.create({
        type: "basic",
        iconUrl: "icon/48.png",
        title: "CrawlHelper",
        message: `Collection failed: ${toErrorMessage(error)}`,
      });
    }
  });

  browser.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
    if (changeInfo.status === "loading") autoCollectedUrls.delete(tabId);
    if (changeInfo.status !== "complete" || !tab.url) return;

    const global = await getGlobalConfig();
    if (!global.autoCollect || autoCollectedUrls.get(tabId) === tab.url) return;
    autoCollectedUrls.set(tabId, tab.url);
    try {
      await collectTab(tabId, tab.url, createRequestId());
    } catch (error) {
      console.warn(
        "[CrawlHelper] Auto-collection failed:",
        toErrorMessage(error),
      );
    }
  });

  browser.tabs.onRemoved.addListener((tabId) =>
    autoCollectedUrls.delete(tabId),
  );
});
