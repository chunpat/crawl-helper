import { extractFromDocument } from '@/lib/extractor';
import { sanitizeJSON } from '@/lib/sanitizer';
import { onMessage } from '@/messaging';

export default defineContentScript({
  matches: ['<all_urls>'],
  runAt: 'document_idle',

  main() {
    onMessage('extract:run', ({ data: { config, requestId } }) => {
      const result = extractFromDocument(config, requestId);
      return Promise.resolve(sanitizeJSON(result));
    });

    onMessage('extract:element', ({ data: { selector, requestId } }) => {
      const config = {
        mode: 'selectors' as const,
        selectors: [{
          selector,
          type: 'css' as const,
          extract: ['innerHTML', 'outerHTML', 'textContent'] as ('innerHTML' | 'outerHTML' | 'textContent')[],
        }],
        includeMetadata: true,
      };

      const result = extractFromDocument(config, requestId);
      return Promise.resolve(sanitizeJSON(result));
    });
  },
});
