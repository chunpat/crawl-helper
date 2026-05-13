import type { ExtractionConfig, SiteRule } from './config';
import type { CollectionRecord, DataFilter, ExportFormat, ExtractionResult } from './collection';

export interface CollectionStatus {
  tabId: number;
  isCollecting: boolean;
  lastCollection?: {
    timestamp: number;
    recordCount: number;
  };
  storedRecords: number;
}

export type CollectionCommand = 'collect:start' | 'collect:stop';

export interface CollectStartPayload {
  tabId: number;
  config: ExtractionConfig;
  requestId: string;
}

export interface CollectCompletePayload {
  requestId: string;
  success: boolean;
  recordId?: string;
  error?: string;
}

export interface DataQueryPayload {
  filter?: DataFilter;
  limit?: number;
  offset?: number;
}

export interface DataQueryResult {
  records: CollectionRecord[];
  total: number;
}

export interface DataClearPayload {
  filter?: DataFilter;
}

export interface DataClearResult {
  deleted: number;
}

export interface ExportStartPayload {
  format: ExportFormat;
  filter?: DataFilter;
  filenameTemplate?: string;
}

export interface ExportStartResult {
  success: boolean;
  fileSize?: number;
  recordCount?: number;
  error?: string;
}

export interface SiteRulesUpdatePayload {
  rules: SiteRule[];
}
