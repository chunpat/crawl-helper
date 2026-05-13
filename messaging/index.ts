import { defineExtensionMessaging } from '@webext-core/messaging';
import type {
  ExtractionConfig,
  SiteRule,
} from '@/types/config';
import type {
  CollectionRecord,
  DataFilter,
  ExportFormat,
  ExtractionResult,
} from '@/types/collection';
import type { GlobalConfig } from '@/types/config';

export interface ProtocolMap {
  'collect:start': (
    payload: { config: ExtractionConfig; requestId: string },
  ) => Promise<{ success: boolean; error?: string }>;

  'collect:stop': () => void;

  'extract:run': (
    payload: { config: ExtractionConfig; requestId: string },
  ) => Promise<ExtractionResult>;

  'extract:element': (
    payload: { selector: string; requestId: string },
  ) => Promise<ExtractionResult>;

  'data:query': (
    payload: { filter?: DataFilter; limit?: number; offset?: number },
  ) => Promise<{ records: CollectionRecord[]; total: number }>;

  'data:clear': (
    payload: { filter?: DataFilter },
  ) => Promise<{ deleted: number }>;

  'export:start': (
    payload: { format: ExportFormat; filter?: DataFilter; filenameTemplate?: string },
  ) => Promise<{ success: boolean; fileSize?: number; recordCount?: number; error?: string }>;

  'status:get': () => Promise<{
    storedRecords: number;
    storageBytes: number;
  }>;

  'options:getConfig': () => Promise<{
    global: GlobalConfig;
    siteRules: SiteRule[];
  }>;

  'options:saveConfig': (
    payload: { global?: GlobalConfig; siteRules?: SiteRule[] },
  ) => Promise<void>;
}

export const { sendMessage, onMessage } = defineExtensionMessaging<ProtocolMap>();
