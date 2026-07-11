import type { ExtractionConfig, ExtractionMode } from "./config";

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

export interface RedditPost {
  title: string;
  author: string;
  selftext: string;
  score: number;
  subreddit: string;
  url: string;
  createdUtc: number;
  numComments: number;
}

export interface RedditComment {
  id: string;
  author: string;
  body: string;
  score: number;
  depth: number;
  createdUtc: number;
  replies: RedditComment[];
}

export interface RedditThread {
  post: RedditPost;
  comments: RedditComment[];
}

export type ExtractionResults =
  SelectorResultItem[] | FullPageResult | StructuredResult | RedditThread;

export interface AIContext {
  text: string;
  generatedFrom: ExtractionMode;
  truncated: boolean;
  charCount: number;
}

export interface ExtractionResult {
  requestId: string;
  url: string;
  timestamp: number;
  config: ExtractionConfig;
  mode: ExtractionConfig["mode"];
  results: ExtractionResults;
  metadata: ExtractionMetadata;
  aiContext?: AIContext;
  summary?: string;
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

export type ExportFormat = "json" | "html" | "csv";
