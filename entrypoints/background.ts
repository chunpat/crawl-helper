import { onMessage, sendMessage } from '@/messaging';
import { addRecord, updateRecord, queryRecords, deleteRecords, getRecordCount, getStorageUsage } from '@/lib/db';
import { serializeRecords } from '@/lib/serializer';
import {
  getGlobalConfig,
  setGlobalConfig,
  getSiteRules,
  setSiteRules,
  getExportDefaults,
  getAIConfig,
  setAIConfig,
} from '@/lib/storage';
import { buildAIHeaders, normalizeAIEndpoint } from '@/lib/ai-client';
import { summarizeThread } from '@/lib/summarizer';
import type { CollectionRecord, RedditThread } from '@/types/collection';
import type { ExtractionResult } from '@/types/collection';

export default defineBackground(() => {
  browser.runtime.onInstalled.addListener(async () => {
    const config = await getGlobalConfig();
    browser.contextMenus.create({
      id: 'collect-element',
      title: 'CrawlHelper: Collect this element',
      contexts: ['all'],
    });
    browser.contextMenus.create({
      id: 'collect-page',
      title: 'CrawlHelper: Collect this page',
      contexts: ['page'],
    });
  });

  onMessage('collect:start', async ({ data: { config, requestId } }) => {
    try {
      const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id) {
        return { success: false, error: 'No active tab found' };
      }

      const sanitized = await sendMessage('extract:run', { config, requestId }, tab.id) as ExtractionResult;

      const record: CollectionRecord = {
        id: requestId,
        url: sanitized.url,
        pageTitle: sanitized.metadata.pageTitle,
        timestamp: sanitized.timestamp,
        configSnapshot: sanitized.config,
        result: sanitized,
        sizeBytes: new Blob([JSON.stringify(sanitized)]).size,
      };

      await addRecord(record);

      return { success: true };
    } catch (err) {
      return { success: false, error: String(err) };
    }
  });

  onMessage('data:query', async ({ data: { filter, limit, offset } }) => {
    return queryRecords(filter, limit, offset);
  });

  onMessage('data:clear', async ({ data: { filter } }) => {
    const deleted = await deleteRecords(filter);
    return { deleted };
  });

  onMessage('export:start', async ({ data: { format, filter, filenameTemplate } }) => {
    try {
      const { records } = await queryRecords(filter);
      if (records.length === 0) {
        return { success: false, error: 'No records to export' };
      }

      const exportDefaults = await getExportDefaults();
      const fmt = format || exportDefaults.format;
      const { data, mimeType, extension } = serializeRecords(records, fmt, true);

      const blob = new Blob([data], { type: mimeType });
      const reader = new FileReader();
      const dataUrl = await new Promise<string>((resolve) => {
        reader.onloadend = () => resolve(reader.result as string);
        reader.readAsDataURL(blob);
      });

      const firstRecord = records[0]!;
      const hostname = new URL(firstRecord.url).hostname;
      const date = new Date().toISOString().slice(0, 10);
      const template = filenameTemplate || exportDefaults.filenameTemplate;
      const filename = template
        .replace('{hostname}', hostname)
        .replace('{date}', date)
        .replace('{ext}', extension);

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
    } catch (err) {
      return { success: false, error: String(err) };
    }
  });

  onMessage('data:add', async ({ data: { record: sanitized, requestId } }) => {
    const record: CollectionRecord = {
      id: requestId,
      url: sanitized.url,
      pageTitle: sanitized.metadata.pageTitle,
      timestamp: sanitized.timestamp,
      configSnapshot: sanitized.config,
      result: sanitized,
      sizeBytes: new Blob([JSON.stringify(sanitized)]).size,
    };

    await addRecord(record);
    return { success: true };
  });

  onMessage('status:get', async () => {
    const [storedRecords, storageBytes] = await Promise.all([
      getRecordCount(),
      getStorageUsage(),
    ]);
    return { storedRecords, storageBytes };
  });

  onMessage('options:getConfig', async () => {
    const [global, siteRules] = await Promise.all([
      getGlobalConfig(),
      getSiteRules(),
    ]);
    return { global, siteRules };
  });

  onMessage('options:saveConfig', async ({ data: { global, siteRules } }) => {
    if (global) {
      await setGlobalConfig(global);
    }
    if (siteRules) {
      await setSiteRules(siteRules);
    }
  });

  onMessage('options:getAIConfig', async () => {
    return getAIConfig();
  });

  onMessage('options:saveAIConfig', async ({ data }) => {
    await setAIConfig(data);
  });

  onMessage('ai:test', async ({ data: config }) => {
    try {
      const apiUrl = normalizeAIEndpoint(config.apiUrl);
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: buildAIHeaders(apiUrl, config.apiKey),
        body: JSON.stringify({
          model: config.model,
          max_tokens: 10,
          messages: [{ role: 'user', content: 'Hi' }],
        }),
      });
      if (!response.ok) {
        const err = await response.text();
        return { success: false, error: `${response.status}: ${err.slice(0, 200)}` };
      }
      return { success: true };
    } catch (err) {
      return { success: false, error: String(err) };
    }
  });

  onMessage('summarize:run', async ({ data: { recordId } }) => {
    try {
      const { records } = await queryRecords();
      const record = records.find(r => r.id === recordId);
      if (!record) {
        return { success: false, error: 'Record not found' };
      }

      const thread = record.result.results as RedditThread;
      if (!thread?.post) {
        return { success: false, error: 'AI analysis is only available for Reddit thread collections right now' };
      }

      const aiConfig = await getAIConfig();
      if (!aiConfig.apiKey || !aiConfig.apiUrl || !aiConfig.model) {
        return { success: false, error: 'AI settings are incomplete. Please check API URL, key, and model in Settings.' };
      }

      const summary = (await summarizeThread(thread, aiConfig)).trim();
      if (!summary) {
        return { success: false, error: 'The AI API returned an empty summary' };
      }

      record.result.summary = summary;
      record.sizeBytes = new Blob([JSON.stringify(record)]).size;
      await updateRecord(record);

      return { success: true, summary };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : String(err) };
    }
  });

  browser.contextMenus.onClicked.addListener(async (info, tab) => {
    if (!tab?.id) return;

    if (info.menuItemId === 'collect-page') {
      const globalConfig = await getGlobalConfig();
      const requestId = `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;

      const sanitized = await sendMessage(
        'extract:run',
        {
          config: {
            mode: globalConfig.defaultMode,
            selectors: [],
            includeMetadata: true,
            excludeSelectors: globalConfig.excludeSelectors,
            truncateText: globalConfig.truncateText,
          },
          requestId,
        },
        tab.id,
      ) as ExtractionResult;
      const record: CollectionRecord = {
        id: requestId,
        url: sanitized.url,
        pageTitle: sanitized.metadata.pageTitle,
        timestamp: sanitized.timestamp,
        configSnapshot: sanitized.config,
        result: sanitized,
        sizeBytes: new Blob([JSON.stringify(sanitized)]).size,
      };

      await addRecord(record);

      browser.notifications.create({
        type: 'basic',
        iconUrl: 'icon/48.png',
        title: 'CrawlHelper',
        message: `Page collected: ${sanitized.metadata.pageTitle}`,
      });
    }
  });
});
