import DOMPurify from 'dompurify';

type SanitizeConfig = {
  ALLOWED_TAGS: string[];
  ALLOWED_ATTR: string[];
  ALLOW_DATA_ATTR: boolean;
  ALLOW_ARIA_ATTR: boolean;
};

const SANITIZE_CONFIG: SanitizeConfig = {
  ALLOWED_TAGS: [
    'html', 'head', 'title', 'base', 'link', 'meta', 'style',
    'body', 'article', 'section', 'nav', 'aside', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
    'header', 'footer', 'address', 'main',
    'p', 'hr', 'pre', 'blockquote', 'ol', 'ul', 'li', 'dl', 'dt', 'dd',
    'figure', 'figcaption', 'div',
    'a', 'em', 'strong', 'small', 's', 'cite', 'q', 'dfn', 'abbr', 'ruby', 'rt', 'rp',
    'data', 'time', 'code', 'var', 'samp', 'kbd', 'sub', 'sup', 'i', 'b', 'u', 'mark',
    'bdi', 'bdo', 'span', 'br', 'wbr', 'ins', 'del',
    'img', 'picture', 'source',
    'table', 'caption', 'colgroup', 'col', 'tbody', 'thead', 'tfoot', 'tr', 'td', 'th',
    'form', 'label', 'input', 'button', 'select', 'datalist', 'optgroup', 'option',
    'textarea', 'output', 'progress', 'meter', 'fieldset', 'legend',
    'details', 'summary', 'dialog',
    'script', 'noscript', 'template', 'slot', 'canvas',
  ],
  ALLOWED_ATTR: [
    'id', 'class', 'style', 'title', 'lang', 'dir',
    'href', 'target', 'rel', 'src', 'alt', 'width', 'height',
    'type', 'value', 'name', 'placeholder', 'disabled', 'readonly', 'checked', 'selected',
    'colspan', 'rowspan', 'scope', 'headers',
    'data-*', 'aria-*', 'role',
  ],
  ALLOW_DATA_ATTR: true,
  ALLOW_ARIA_ATTR: true,
};

export function sanitizeHTML(html: string): string {
  if (typeof DOMPurify?.sanitize === 'function') {
    return DOMPurify.sanitize(html, SANITIZE_CONFIG) as unknown as string;
  }
  return html
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function sanitizeJSON(data: unknown): unknown {
  if (typeof data === 'string') {
    return sanitizeHTML(data);
  }
  if (Array.isArray(data)) {
    return data.map(sanitizeJSON);
  }
  if (data !== null && typeof data === 'object') {
    const sanitized: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
      if (key === 'innerHTML' || key === 'outerHTML') {
        sanitized[key] = typeof value === 'string' ? sanitizeHTML(value) : value;
      } else {
        sanitized[key] = sanitizeJSON(value);
      }
    }
    return sanitized;
  }
  return data;
}
