import { extractFromDocument } from '@/lib/extractor';
import { sanitizeJSON } from '@/lib/sanitizer';
import { onMessage, sendMessage } from '@/messaging';
import type { ExtractionResult } from '@/types/collection';

export default defineContentScript({
  matches: ['<all_urls>'],
  runAt: 'document_idle',

  main() {
    onMessage('extract:run', async ({ data: { config, requestId } }) => {
      const result = await extractFromDocument(config, requestId);
      return sanitizeJSON(result) as ExtractionResult;
    });

    onMessage('extract:element', async ({ data: { selector, requestId } }) => {
      const config = {
        mode: 'selectors' as const,
        selectors: [{
          selector,
          type: 'css' as const,
          extract: ['innerHTML', 'outerHTML', 'textContent'] as ('innerHTML' | 'outerHTML' | 'textContent')[],
        }],
        includeMetadata: true,
      };

      const result = await extractFromDocument(config, requestId);
      return sanitizeJSON(result) as ExtractionResult;
    });

    watchAutoCollect();
  },
});

function isRedditThread(url: string): boolean {
  return /reddit\.com\/r\/.+\/comments\//.test(url);
}

async function watchAutoCollect() {
  let lastUrl = '';

  const check = async () => {
    const url = window.location.href;
    if (url === lastUrl) return;
    lastUrl = url;

    if (!isRedditThread(url)) return;

    const { autoCollect } = await browser.storage.local.get('autoCollect');
    if (!autoCollect) return;

    const requestId = `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
    const config = {
      mode: 'reddit' as const,
      includeMetadata: true,
    };

    const result = await extractFromDocument(config, requestId);
    const sanitized = sanitizeJSON(result) as ExtractionResult;
    await sendMessage('data:add', { record: sanitized, requestId });
  };

  // Check on load
  check();

  // Watch for SPA navigation
  const observer = new MutationObserver(() => {
    if (window.location.href !== lastUrl) check();
  });
  observer.observe(document.body, { childList: true, subtree: true });

  // Also watch via popstate/hashchange
  window.addEventListener('popstate', () => setTimeout(check, 500));
  window.addEventListener('hashchange', () => setTimeout(check, 500));
}
