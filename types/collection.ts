import type { ExtractionConfig } from './config';

export interface SelectorResultItem {
  label?: string;
  selector: string;
  elements: ElementData[];
}

export interface ElementData {
  index: number;
  innerHTML?: string;
  outerHTML?: string;
  textContent?: string;
  attributes?: Record<string, string | null>;
}

export interface FullPageResult {
  html: string;
  url: string;
  title: string;
}

export interface StructuredContentItem {
  tag: string;
  text?: string;
  attributes?: Record<string, string | null>;
  children?: StructuredContentItem[];
}

export interface StructuredResult {
  title: string;
  headings: { level: number; text: string }[];
  paragraphs: string[];
  links: { href: string; text: string }[];
  images: { src: string; alt: string }[];
  tables: { headers: string[]; rows: string[][] }[];
  content: StructuredContentItem[];
}

export interface ExtractionResult {
  requestId: string;
  url: string;
  timestamp: number;
  config: ExtractionConfig;
  mode: ExtractionConfig['mode'];
  results: SelectorResultItem[] | FullPageResult | StructuredResult;
  metadata: ExtractionMetadata;
}

export interface ExtractionMetadata {
  totalElements: number;
  extractionTimeMs: number;
  pageTitle: string;
}

export interface CollectionRecord {
  id: string;
  url: string;
  pageTitle: string;
  timestamp: number;
  configSnapshot: ExtractionConfig;
  result: ExtractionResult;
  sizeBytes: number;
  tags?: string[];
}

export interface DataFilter {
  url?: string;
  tag?: string;
  from?: number;
  to?: number;
}

export type ExportFormat = 'json' | 'html' | 'csv';
