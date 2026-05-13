export interface ValidationResult {
  valid: boolean;
  error?: string;
  suggestion?: string;
}

export function validateCSSSelector(selector: string): ValidationResult {
  if (!selector.trim()) {
    return { valid: false, error: 'Selector cannot be empty' };
  }
  try {
    document.querySelectorAll(selector);
    return { valid: true };
  } catch {
    return { valid: false, error: 'Invalid CSS selector syntax' };
  }
}

export function validateXPath(expression: string): ValidationResult {
  if (!expression.trim()) {
    return { valid: false, error: 'XPath expression cannot be empty' };
  }
  try {
    const result = document.evaluate(
      expression,
      document,
      null,
      XPathResult.ANY_TYPE,
      null,
    );
    return { valid: true };
  } catch {
    return { valid: false, error: 'Invalid XPath expression syntax' };
  }
}

export function suggestSelector(element: Element): string {
  const parts: string[] = [];
  let current: Element | null = element;

  while (current && current !== document.body && current !== document.documentElement) {
    const tag = current.tagName.toLowerCase();

    if (current.id) {
      parts.unshift(`#${CSS.escape(current.id)}`);
      break;
    }

    let selector = tag;

    if (current.classList.length > 0) {
      const classes = Array.from(current.classList)
        .filter((c) => !c.startsWith('_') && c.length < 30)
        .slice(0, 3);
      if (classes.length > 0) {
        selector += '.' + classes.map((c) => CSS.escape(c)).join('.');
      }
    }

    if (!current.id && current.parentElement) {
      const siblings = Array.from(current.parentElement.children).filter(
        (s) => s.tagName === current!.tagName,
      );
      if (siblings.length > 1) {
        const index = siblings.indexOf(current) + 1;
        selector += `:nth-child(${index})`;
      }
    }

    parts.unshift(selector);
    current = current.parentElement;

    if (parts.length >= 5) break;
  }

  return parts.join(' > ') || element.tagName.toLowerCase();
}
