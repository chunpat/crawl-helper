import type { AIConfig } from '@/types/config';
import type {
  CollectionRecord,
  ExtractionResult,
  FullPageResult,
  SelectorResultItem,
  StructuredResult,
  RedditThread,
} from '@/types/collection';
import { buildAIHeaders, isAnthropicEndpoint, normalizeAIEndpoint } from '@/lib/ai-client';

function buildPrompt(record: CollectionRecord): string {
  const context = record.result.aiContext?.text ?? buildFallbackContext(record.result);
  const sourceLabel = context === record.result.aiContext?.text
    ? `${record.result.aiContext?.generatedFrom ?? record.configSnapshot.mode} extraction`
    : `${record.configSnapshot.mode} extraction (fallback context)`;

  return [
    '请基于下面的页面采集内容做高密度分析。',
    '要求：',
    '1. 优先提炼关键事实、主要观点、结论、风险和可执行建议。',
    '2. 不要复述 JSON 结构，不要描述无关字段。',
    '3. 如果信息不完整，明确指出缺失点。',
    '4. 用中文输出，尽量分点，简洁但有信息量。',
    '',
    `页面标题: ${record.pageTitle || '(untitled)'}`,
    `页面地址: ${record.url}`,
    `采集模式: ${record.configSnapshot.mode}`,
    `AI 上下文来源: ${sourceLabel}`,
    '',
    '采集内容摘要：',
    context,
  ].join('\n');
}

function buildFallbackContext(result: ExtractionResult): string {
  if ('post' in result.results) {
    return buildFallbackRedditContext(result.results);
  }

  if (Array.isArray(result.results)) {
    return buildFallbackSelectorContext(result.results);
  }

  if ('content' in result.results) {
    return buildFallbackStructuredContext(result.results);
  }

  return buildFallbackFullPageContext(result.results);
}

function buildFallbackRedditContext(thread: RedditThread): string {
  const comments = flattenComments(thread.comments)
    .sort((a, b) => b.score - a.score)
    .slice(0, 20)
    .map((comment) => `u/${comment.author} (${comment.score}): ${limitText(cleanText(comment.body), 240)}`);

  return [
    `Reddit thread: ${cleanText(thread.post.title)}`,
    `Subreddit: r/${thread.post.subreddit} | Score: ${thread.post.score} | Comments: ${thread.post.numComments}`,
    `Post body: ${limitText(cleanText(thread.post.selftext || '(link post)'), 1200)}`,
    comments.length > 0 ? `Top comments:\n- ${comments.join('\n- ')}` : '',
  ].filter(Boolean).join('\n\n');
}

function buildFallbackSelectorContext(results: SelectorResultItem[]): string {
  return results.slice(0, 10).map((item) => {
    const elements = item.elements.slice(0, 4).map((element) =>
      limitText(cleanText(
        element.textContent ||
        stripHtml(element.innerHTML || '') ||
        stripHtml(element.outerHTML || ''),
      ), 220),
    ).filter(Boolean);

    return [
      `Selector: ${item.label ?? item.selector}`,
      elements.length > 0 ? `Content:\n- ${elements.join('\n- ')}` : 'Content: none',
    ].join('\n');
  }).join('\n\n');
}

function buildFallbackStructuredContext(result: StructuredResult): string {
  const headings = result.headings
    .slice(0, 12)
    .map((heading) => `H${heading.level}: ${cleanText(heading.text)}`);
  const paragraphs = result.paragraphs
    .map(cleanText)
    .filter((text) => text.length >= 30)
    .slice(0, 20)
    .map((text) => limitText(text, 240));

  return [
    `Structured page: ${cleanText(result.title)}`,
    headings.length > 0 ? `Headings:\n- ${headings.join('\n- ')}` : '',
    paragraphs.length > 0 ? `Paragraphs:\n- ${paragraphs.join('\n- ')}` : '',
  ].filter(Boolean).join('\n\n');
}

function buildFallbackFullPageContext(result: FullPageResult): string {
  const text = limitText(cleanText(stripHtml(result.html)), 5000);
  return [
    `Page title: ${cleanText(result.title)}`,
    `Page URL: ${result.url}`,
    `Extracted text:\n${text}`,
  ].join('\n\n');
}

function flattenComments(thread: RedditThread['comments']): RedditThread['comments'] {
  return thread.flatMap((comment) => [comment, ...flattenComments(comment.replies)]);
}

function cleanText(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function limitText(text: string, maxLength: number): string {
  if (text.length <= maxLength) {
    return text;
  }
  return `${text.slice(0, maxLength).trim()}...`;
}

function extractAnthropicContent(json: Record<string, unknown>): string {
  const content = json.content;
  if (!Array.isArray(content)) return '';
  return content
    .map((block: Record<string, unknown>) => (block.text ?? block.thinking ?? '') as string)
    .join('')
    .trim();
}

function stripHtml(html: string): string {
  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, ' ')
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ');
}

export async function summarizeRecord(
  record: CollectionRecord,
  config: AIConfig,
): Promise<string> {
  const prompt = buildPrompt(record);

  const apiUrl = normalizeAIEndpoint(config.apiUrl);
  const response = await fetch(apiUrl, {
    method: 'POST',
    headers: buildAIHeaders(apiUrl, config.apiKey),
    body: JSON.stringify({
      model: config.model,
      max_tokens: 2000,
      messages: [{ role: 'user', content: prompt }],
    }),
  });

  if (!response.ok) {
    const errBody = await response.text();
    throw new Error(`API error ${response.status}: ${errBody}`);
  }

  const json = await response.json();

  let text = '';
  if (isAnthropicEndpoint(apiUrl)) {
    text = extractAnthropicContent(json);
  } else {
    text = json.choices?.[0]?.message?.content ?? '';
  }

  if (!text) {
    const preview = JSON.stringify(json).slice(0, 500);
    console.error('[summarizeRecord] empty result. isAnthropic:', isAnthropicEndpoint(apiUrl), 'raw:', preview);
    throw new Error(`API returned unrecognized format. First 500 chars: ${preview}`);
  }

  return text;
}
