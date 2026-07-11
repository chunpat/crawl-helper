import type { CollectionRecord, ExportFormat } from "@/types/collection";
import { sanitizeHTML } from "@/lib/sanitizer";

export interface SerializationOutput {
  data: string;
  mimeType: string;
  extension: string;
}

export function serializeRecords(
  records: CollectionRecord[],
  format: ExportFormat,
  prettyPrint = true,
): SerializationOutput {
  switch (format) {
    case "json":
      return serializeToJSON(records, prettyPrint);
    case "html":
      return serializeToHTML(records);
    case "csv":
      return serializeToCSV(records);
  }
}

function serializeToJSON(
  records: CollectionRecord[],
  prettyPrint: boolean,
): SerializationOutput {
  const indent = prettyPrint ? 2 : undefined;
  return {
    data: JSON.stringify(records, null, indent),
    mimeType: "application/json",
    extension: "json",
  };
}

function serializeToHTML(records: CollectionRecord[]): SerializationOutput {
  const items = records
    .map((r) => {
      const title = escapeHTML(r.pageTitle);
      const url = escapeHTML(r.url);
      const time = new Date(r.timestamp).toISOString();
      const content =
        typeof r.result.results === "object" && "html" in r.result.results
          ? (() => {
              const capturedHtml = sanitizeHTML(r.result.results.html);
              return `<iframe sandbox="" title="Captured page" srcdoc="${escapeHTML(capturedHtml)}"></iframe>`;
            })()
          : `<pre>${escapeHTML(JSON.stringify(r.result.results, null, 2))}</pre>`;

      return `<article>
  <h2>${title}</h2>
  <p><a href="${url}">${url}</a></p>
  <p><time datetime="${time}">${time}</time></p>
  <div>${content}</div>
</article>`;
    })
    .join("\n\n");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>CrawlHelper Export</title>
  <style>
    body { font-family: system-ui, sans-serif; max-width: 960px; margin: 0 auto; padding: 2rem; }
    article { border: 1px solid #ddd; border-radius: 8px; padding: 1.5rem; margin-bottom: 2rem; }
    h2 { margin-top: 0; }
    time { color: #666; font-size: 0.9em; }
    iframe { width: 100%; min-height: 480px; border: 1px solid #ddd; background: #fff; }
  </style>
</head>
<body>
  <h1>CrawlHelper Export — ${records.length} record(s)</h1>
  ${items}
</body>
</html>`;

  return {
    data: html,
    mimeType: "text/html",
    extension: "html",
  };
}

function serializeToCSV(records: CollectionRecord[]): SerializationOutput {
  const header = "id,url,title,timestamp,mode,elements,sizeBytes";
  const rows = records.map((r) => {
    const mode = r.configSnapshot.mode;
    const elements = countResultElements(r.result.results);
    return [
      escapeCSV(r.id),
      escapeCSV(r.url),
      escapeCSV(r.pageTitle),
      r.timestamp,
      escapeCSV(mode),
      elements,
      r.sizeBytes,
    ].join(",");
  });

  return {
    data: [header, ...rows].join("\n"),
    mimeType: "text/csv",
    extension: "csv",
  };
}

function countResultElements(results: unknown): number {
  if (Array.isArray(results)) {
    return (results as { elements?: unknown[] }[]).reduce(
      (sum, r) => sum + (r.elements?.length ?? 0),
      0,
    );
  }
  if (results && typeof results === "object" && "content" in results) {
    return countStructured((results as { content: unknown[] }).content);
  }
  return 1;
}

function countStructured(items: unknown[]): number {
  let count = items.length;
  for (const item of items) {
    if (item && typeof item === "object" && "children" in item) {
      count += countStructured((item as { children: unknown[] }).children);
    }
  }
  return count;
}

function escapeHTML(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeCSV(str: string): string {
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}
