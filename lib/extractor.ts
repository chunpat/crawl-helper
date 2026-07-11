import type { ExtractionConfig, SelectorRule } from "@/types/config";
import type {
  AIContext,
  ExtractionResult,
  ElementData,
  SelectorResultItem,
  FullPageResult,
  StructuredResult,
  StructuredContentItem,
  RedditPost,
  RedditComment,
  RedditThread,
} from "@/types/collection";

export function generateRequestId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}

const AI_CONTEXT_CHAR_LIMIT = 12000;
const AI_ITEM_TEXT_LIMIT = 280;
const AI_SECTION_ITEM_LIMIT = 12;

export async function extractFromDocument(
  config: ExtractionConfig,
  requestId: string,
): Promise<ExtractionResult> {
  const startTime = performance.now();
  const url = window.location.href;
  const pageTitle = document.title;

  let results:
    SelectorResultItem[] | FullPageResult | StructuredResult | RedditThread;

  switch (config.mode) {
    case "fullPage":
      results = extractFullPage(config);
      break;
    case "selectors":
      results = extractBySelectors(config);
      break;
    case "structured":
      results = extractStructured(config);
      break;
    case "reddit":
      results = await extractReddit(url);
      break;
    default:
      results = extractFullPage(config);
  }

  const totalElements = countResultElements(results);
  const aiContext = buildAIContext(config.mode, results);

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
    aiContext,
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

      if (rule.extract.includes("innerHTML")) {
        data.innerHTML = truncateIfNeeded(el.innerHTML, config.truncateText);
      }
      if (rule.extract.includes("outerHTML")) {
        data.outerHTML = truncateIfNeeded(el.outerHTML, config.truncateText);
      }
      if (rule.extract.includes("textContent")) {
        data.textContent = truncateIfNeeded(
          el.textContent ?? "",
          config.truncateText,
        );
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
  if (rule.type === "xpath") {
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
  void _config;
  const title = document.title;

  const headings = Array.from(
    document.querySelectorAll("h1, h2, h3, h4, h5, h6"),
  ).map((el) => ({
    level: parseInt(el.tagName[1]!, 10),
    text: el.textContent?.trim() ?? "",
  }));

  const paragraphs = Array.from(document.querySelectorAll("p")).map(
    (el) => el.textContent?.trim() ?? "",
  );

  const links = Array.from(document.querySelectorAll("a[href]")).map((el) => ({
    href: (el as HTMLAnchorElement).href,
    text: el.textContent?.trim() ?? "",
  }));

  const images = Array.from(document.querySelectorAll("img[src]")).map(
    (el) => ({
      src: (el as HTMLImageElement).src,
      alt: (el as HTMLImageElement).alt,
    }),
  );

  const tables = Array.from(document.querySelectorAll("table")).map((table) => {
    const headers = Array.from(table.querySelectorAll("th")).map(
      (th) => th.textContent?.trim() ?? "",
    );
    const rows = Array.from(table.querySelectorAll("tr"))
      .filter((tr) => tr.querySelectorAll("td").length > 0)
      .map((tr) =>
        Array.from(tr.querySelectorAll("td")).map(
          (td) => td.textContent?.trim() ?? "",
        ),
      );
    return { headers, rows };
  });

  const content = extractStructuredContent(document.body);

  return { title, headings, paragraphs, links, images, tables, content };
}

function buildAIContext(
  mode: ExtractionConfig["mode"],
  results:
    SelectorResultItem[] | FullPageResult | StructuredResult | RedditThread,
): AIContext {
  switch (mode) {
    case "reddit":
      return buildRedditAIContext(results as RedditThread);
    case "selectors":
      return buildSelectorAIContext(results as SelectorResultItem[]);
    case "structured":
      return buildStructuredAIContext(results as StructuredResult);
    case "fullPage":
    default:
      return buildDocumentAIContext(mode);
  }
}

function buildDocumentAIContext(mode: ExtractionConfig["mode"]): AIContext {
  const root =
    document.querySelector('main, article, [role="main"]') ?? document.body;
  const metaDescription =
    document
      .querySelector<HTMLMetaElement>('meta[name="description"]')
      ?.content?.trim() ?? "";
  const headings = uniqueStrings(
    Array.from(document.querySelectorAll("h1, h2, h3")).map((el) =>
      cleanText(el.textContent ?? ""),
    ),
  ).slice(0, AI_SECTION_ITEM_LIMIT);
  const paragraphs = collectDenseText(
    root,
    "p, li, blockquote",
    AI_SECTION_ITEM_LIMIT * 2,
  );
  const tables = Array.from(root.querySelectorAll("table"))
    .slice(0, 3)
    .map((table, index) => {
      const headers = Array.from(table.querySelectorAll("th"))
        .map((th) => cleanText(th.textContent ?? ""))
        .filter(Boolean)
        .slice(0, 6);
      const rowCount = table.querySelectorAll("tr").length;
      return `Table ${index + 1}: ${headers.length > 0 ? headers.join(" | ") : "No headers"} (${rowCount} rows)`;
    });
  const links = uniqueStrings(
    Array.from(root.querySelectorAll("a[href]"))
      .map((el) => cleanText(el.textContent ?? ""))
      .filter((text) => text.length >= 8),
  ).slice(0, 10);

  return finalizeAIContext(mode, [
    `Page title: ${cleanText(document.title) || "(untitled)"}`,
    metaDescription ? `Meta description: ${metaDescription}` : "",
    headings.length > 0 ? `Headings:\n- ${headings.join("\n- ")}` : "",
    paragraphs.length > 0 ? `Key content:\n- ${paragraphs.join("\n- ")}` : "",
    tables.length > 0 ? `Tables:\n- ${tables.join("\n- ")}` : "",
    links.length > 0 ? `Important link labels:\n- ${links.join("\n- ")}` : "",
  ]);
}

function buildStructuredAIContext(results: StructuredResult): AIContext {
  const headings = results.headings
    .map(
      (heading) =>
        `${"H".repeat(Math.max(1, heading.level))}: ${cleanText(heading.text)}`,
    )
    .filter(Boolean)
    .slice(0, AI_SECTION_ITEM_LIMIT);
  const paragraphs = uniqueStrings(results.paragraphs.map(cleanText))
    .filter((text) => text.length >= 30)
    .slice(0, AI_SECTION_ITEM_LIMIT * 2)
    .map((text) => limitText(text, AI_ITEM_TEXT_LIMIT));
  const links = results.links
    .map((link) => cleanText(`${link.text} -> ${link.href}`))
    .filter((text) => text.length >= 12)
    .slice(0, 8);
  const tables = results.tables
    .slice(0, 3)
    .map(
      (table, index) =>
        `Table ${index + 1}: ${table.headers.join(" | ") || "No headers"} (${table.rows.length} rows)`,
    );

  return finalizeAIContext("structured", [
    `Structured page title: ${cleanText(results.title) || "(untitled)"}`,
    headings.length > 0 ? `Headings:\n- ${headings.join("\n- ")}` : "",
    paragraphs.length > 0 ? `Paragraphs:\n- ${paragraphs.join("\n- ")}` : "",
    links.length > 0 ? `Links:\n- ${links.join("\n- ")}` : "",
    tables.length > 0 ? `Tables:\n- ${tables.join("\n- ")}` : "",
  ]);
}

function buildSelectorAIContext(results: SelectorResultItem[]): AIContext {
  const selectorBlocks = results.slice(0, AI_SECTION_ITEM_LIMIT).map((item) => {
    const elements = item.elements
      .slice(0, 5)
      .map((element) => {
        const candidate =
          element.textContent ??
          htmlToText(element.innerHTML ?? "") ??
          htmlToText(element.outerHTML ?? "") ??
          "";
        const attributes = element.attributes
          ? Object.entries(element.attributes)
              .filter(([, value]) => value)
              .slice(0, 4)
              .map(([key, value]) => `${key}=${value}`)
              .join(", ")
          : "";
        const summary = limitText(cleanText(candidate), AI_ITEM_TEXT_LIMIT);
        return [summary, attributes ? `attrs: ${attributes}` : ""]
          .filter(Boolean)
          .join(" | ");
      })
      .filter(Boolean);

    return [
      `Selector: ${item.label ?? item.selector}`,
      elements.length > 0
        ? `Matches:\n- ${elements.join("\n- ")}`
        : "Matches: none",
    ].join("\n");
  });

  return finalizeAIContext("selectors", [
    `Selector extraction from: ${cleanText(document.title) || window.location.href}`,
    ...selectorBlocks,
  ]);
}

function buildRedditAIContext(thread: RedditThread): AIContext {
  const topComments = flattenComments(thread.comments)
    .sort((a, b) => b.score - a.score)
    .slice(0, 25)
    .map((comment) => {
      const body = limitText(cleanText(comment.body), AI_ITEM_TEXT_LIMIT);
      return `${"  ".repeat(Math.min(comment.depth, 2))}u/${comment.author} (${comment.score}): ${body}`;
    });

  return finalizeAIContext("reddit", [
    `Reddit thread: ${cleanText(thread.post.title)}`,
    `Subreddit: r/${thread.post.subreddit} | Author: u/${thread.post.author} | Score: ${thread.post.score} | Comments: ${thread.post.numComments}`,
    `Post body:\n${limitText(cleanText(thread.post.selftext || "(link post)"), 1500)}`,
    topComments.length > 0
      ? `Top comments:\n- ${topComments.join("\n- ")}`
      : "",
  ]);
}

function finalizeAIContext(
  mode: ExtractionConfig["mode"],
  sections: string[],
): AIContext {
  const text = sections
    .map((section) => section.trim())
    .filter(Boolean)
    .join("\n\n");
  const truncated = text.length > AI_CONTEXT_CHAR_LIMIT;
  const finalText = truncated
    ? `${text.slice(0, AI_CONTEXT_CHAR_LIMIT).trim()}\n\n[Content truncated for AI analysis]`
    : text;

  return {
    text: finalText,
    generatedFrom: mode,
    truncated,
    charCount: finalText.length,
  };
}

function collectDenseText(
  root: ParentNode,
  selector: string,
  limit: number,
): string[] {
  const items = Array.from(root.querySelectorAll(selector))
    .map((el) => cleanText(el.textContent ?? ""))
    .filter((text) => text.length >= 30);

  return uniqueStrings(items)
    .slice(0, limit)
    .map((text) => limitText(text, AI_ITEM_TEXT_LIMIT));
}

function flattenComments(comments: RedditComment[]): RedditComment[] {
  return comments.flatMap((comment) => [
    comment,
    ...flattenComments(comment.replies),
  ]);
}

function uniqueStrings(values: string[]): string[] {
  return Array.from(new Set(values.filter(Boolean)));
}

function cleanText(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function limitText(text: string, maxLength: number): string {
  if (text.length <= maxLength) {
    return text;
  }
  return `${text.slice(0, maxLength).trim()}...`;
}

function htmlToText(html: string): string {
  if (!html) {
    return "";
  }
  const container = document.createElement("div");
  container.innerHTML = html;
  return cleanText(container.textContent ?? "");
}

const CONTENT_TAGS = new Set([
  "article",
  "section",
  "main",
  "nav",
  "header",
  "footer",
  "aside",
  "div",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "p",
  "ul",
  "ol",
  "li",
  "table",
  "form",
  "figure",
  "blockquote",
  "pre",
  "details",
  "dialog",
]);

function extractStructuredContent(
  element: Element,
  depth = 0,
): StructuredContentItem[] {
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
      .join(" ");
    if (directText) {
      item.text = directText;
    }

    if (child instanceof HTMLElement && child.attributes.length > 0) {
      item.attributes = {};
      for (const attr of child.attributes) {
        if (
          [
            "id",
            "class",
            "href",
            "src",
            "alt",
            "type",
            "role",
            "aria-label",
          ].includes(attr.name)
        ) {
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

async function extractReddit(pageUrl: string): Promise<RedditThread> {
  const jsonUrl = pageUrl.replace(/\/$/, "") + ".json";
  const resp = await fetch(jsonUrl);
  if (!resp.ok) throw new Error(`Reddit API returned ${resp.status}`);
  const data = await resp.json();

  const postData = data[0]?.data?.children?.[0]?.data;
  if (!postData) throw new Error("No post data found");

  const post: RedditPost = {
    title: postData.title ?? "",
    author: postData.author ?? "[deleted]",
    selftext: postData.selftext ?? "",
    score: postData.score ?? 0,
    subreddit: postData.subreddit ?? "",
    url: postData.url ?? pageUrl,
    createdUtc: postData.created_utc ?? 0,
    numComments: postData.num_comments ?? 0,
  };

  const commentsData = data[1]?.data?.children ?? [];
  const comments = parseComments(commentsData);

  return { post, comments };
}

function parseComments(
  children: Array<{ kind: string; data: Record<string, unknown> }>,
  depth = 0,
): RedditComment[] {
  const comments: RedditComment[] = [];
  for (const child of children) {
    if (child.kind !== "t1") continue;
    const d = child.data;
    if (!d) continue;
    const replies =
      (
        d.replies as {
          data?: {
            children?: Array<{ kind: string; data: Record<string, unknown> }>;
          };
        }
      )?.data?.children ?? [];
    comments.push({
      id: String(d.id ?? ""),
      author: String(d.author ?? "[deleted]"),
      body: String(d.body ?? ""),
      score: Number(d.score ?? 0),
      depth,
      createdUtc: Number(d.created_utc ?? 0),
      replies: parseComments(replies, depth + 1),
    });
  }
  return comments;
}

function countResultElements(
  results:
    SelectorResultItem[] | FullPageResult | StructuredResult | RedditThread,
): number {
  if (Array.isArray(results)) {
    return results.reduce((sum, r) => sum + r.elements.length, 0);
  }
  if ("content" in results) {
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
    return text.slice(0, maxLength) + "...";
  }
  return text;
}
