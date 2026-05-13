import type { ExtractionConfig, SelectorRule } from '@/types/config';
import type {
  ExtractionResult,
  ElementData,
  SelectorResultItem,
  FullPageResult,
  StructuredResult,
  StructuredContentItem,
} from '@/types/collection';

export function generateRequestId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}

export function extractFromDocument(config: ExtractionConfig, requestId: string): ExtractionResult {
  const startTime = performance.now();
  const url = window.location.href;
  const pageTitle = document.title;

  let results: SelectorResultItem[] | FullPageResult | StructuredResult;

  switch (config.mode) {
    case 'fullPage':
      results = extractFullPage(config);
      break;
    case 'selectors':
      results = extractBySelectors(config);
      break;
    case 'structured':
      results = extractStructured(config);
      break;
    default:
      results = extractFullPage(config);
  }

  const totalElements = countResultElements(results);

  return {
    requestId,
    url,
    timestamp: Date.now(),
    config,
    mode: config.mode,
    results,
    metadata: {
      totalElements,
      extractionTimeMs: Math.round(performance.now() - startTime),
      pageTitle,
    },
  };
}

function extractFullPage(config: ExtractionConfig): FullPageResult {
  const doc = document.documentElement.cloneNode(true) as HTMLElement;

  const excludeSelectors = config.excludeSelectors ?? [];
  for (const sel of excludeSelectors) {
    doc.querySelectorAll(sel).forEach((el) => el.remove());
  }

  return {
    html: doc.outerHTML,
    url: window.location.href,
    title: document.title,
  };
}

function extractBySelectors(config: ExtractionConfig): SelectorResultItem[] {
  const rules = config.selectors ?? [];
  const results: SelectorResultItem[] = [];

  for (const rule of rules) {
    const elements = queryElements(rule);
    const elementData: ElementData[] = [];

    elements.forEach((el, index) => {
      const data: ElementData = { index };

      if (rule.extract.includes('innerHTML')) {
        data.innerHTML = truncateIfNeeded(el.innerHTML, config.truncateText);
      }
      if (rule.extract.includes('outerHTML')) {
        data.outerHTML = truncateIfNeeded(el.outerHTML, config.truncateText);
      }
      if (rule.extract.includes('textContent')) {
        data.textContent = truncateIfNeeded(el.textContent ?? '', config.truncateText);
      }
      if (rule.attributes && rule.attributes.length > 0) {
        data.attributes = {};
        for (const attr of rule.attributes) {
          data.attributes[attr] = el.getAttribute(attr);
        }
      }

      elementData.push(data);
    });

    results.push({
      label: rule.label ?? rule.selector,
      selector: rule.selector,
      elements: elementData,
    });
  }

  return results;
}

function queryElements(rule: SelectorRule): Element[] {
  if (rule.type === 'xpath') {
    const result = document.evaluate(
      rule.selector,
      document,
      null,
      XPathResult.ORDERED_NODE_SNAPSHOT_TYPE,
      null,
    );
    const elements: Element[] = [];
    for (let i = 0; i < result.snapshotLength; i++) {
      const node = result.snapshotItem(i);
      if (node instanceof Element) {
        elements.push(node);
      }
    }
    return elements;
  }

  return Array.from(document.querySelectorAll(rule.selector));
}

function extractStructured(_config: ExtractionConfig): StructuredResult {
  const title = document.title;

  const headings = Array.from(document.querySelectorAll('h1, h2, h3, h4, h5, h6')).map((el) => ({
    level: parseInt(el.tagName[1]!, 10),
    text: el.textContent?.trim() ?? '',
  }));

  const paragraphs = Array.from(document.querySelectorAll('p')).map(
    (el) => el.textContent?.trim() ?? '',
  );

  const links = Array.from(document.querySelectorAll('a[href]')).map((el) => ({
    href: (el as HTMLAnchorElement).href,
    text: el.textContent?.trim() ?? '',
  }));

  const images = Array.from(document.querySelectorAll('img[src]')).map((el) => ({
    src: (el as HTMLImageElement).src,
    alt: (el as HTMLImageElement).alt,
  }));

  const tables = Array.from(document.querySelectorAll('table')).map((table) => {
    const headers = Array.from(table.querySelectorAll('th')).map(
      (th) => th.textContent?.trim() ?? '',
    );
    const rows = Array.from(table.querySelectorAll('tr'))
      .filter((tr) => tr.querySelectorAll('td').length > 0)
      .map((tr) =>
        Array.from(tr.querySelectorAll('td')).map((td) => td.textContent?.trim() ?? ''),
      );
    return { headers, rows };
  });

  const content = extractStructuredContent(document.body);

  return { title, headings, paragraphs, links, images, tables, content };
}

const CONTENT_TAGS = new Set([
  'article', 'section', 'main', 'nav', 'header', 'footer', 'aside',
  'div', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'ul', 'ol', 'li',
  'table', 'form', 'figure', 'blockquote', 'pre', 'details', 'dialog',
]);

function extractStructuredContent(element: Element, depth = 0): StructuredContentItem[] {
  const items: StructuredContentItem[] = [];
  const maxDepth = 10;

  if (depth > maxDepth) return items;

  for (const child of element.children) {
    const tag = child.tagName.toLowerCase();
    if (!CONTENT_TAGS.has(tag)) continue;

    const item: StructuredContentItem = { tag };

    const directText = Array.from(child.childNodes)
      .filter((n) => n.nodeType === Node.TEXT_NODE)
      .map((n) => n.textContent?.trim())
      .filter(Boolean)
      .join(' ');
    if (directText) {
      item.text = directText;
    }

    if (child instanceof HTMLElement && child.attributes.length > 0) {
      item.attributes = {};
      for (const attr of child.attributes) {
        if (['id', 'class', 'href', 'src', 'alt', 'type', 'role', 'aria-label'].includes(attr.name)) {
          item.attributes[attr.name] = attr.value;
        }
      }
    }

    const children = extractStructuredContent(child, depth + 1);
    if (children.length > 0) {
      item.children = children;
    }

    items.push(item);
  }

  return items;
}

function countResultElements(results: SelectorResultItem[] | FullPageResult | StructuredResult): number {
  if (Array.isArray(results)) {
    return results.reduce((sum, r) => sum + r.elements.length, 0);
  }
  if ('content' in results) {
    return countStructuredItems(results.content);
  }
  return 1;
}

function countStructuredItems(items: StructuredContentItem[]): number {
  let count = items.length;
  for (const item of items) {
    if (item.children) {
      count += countStructuredItems(item.children);
    }
  }
  return count;
}

function truncateIfNeeded(text: string, maxLength?: number): string {
  if (maxLength != null && text.length > maxLength) {
    return text.slice(0, maxLength) + '...';
  }
  return text;
}
