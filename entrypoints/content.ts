import { extractFromDocument } from "@/lib/extractor";
import { sanitizeJSON } from "@/lib/sanitizer";
import { suggestSelector } from "@/lib/selector-validator";
import { onMessage } from "@/messaging";
import type { ExtractionResult } from "@/types/collection";

export default defineContentScript({
  matches: ["http://*/*", "https://*/*"],
  runAt: "document_idle",

  main() {
    let lastContextMenuSelector: string | null = null;

    document.addEventListener("contextmenu", (event) => {
      const target = event.target;
      lastContextMenuSelector =
        target instanceof Element ? suggestSelector(target) : null;
    });

    onMessage("extract:run", async ({ data: { config, requestId } }) => {
      const result = await extractFromDocument(config, requestId);
      return sanitizeJSON(result) as ExtractionResult;
    });

    onMessage("extract:element", async ({ data: { selector, requestId } }) => {
      const config = {
        mode: "selectors" as const,
        selectors: [
          {
            selector,
            type: "css" as const,
            extract: ["innerHTML", "outerHTML", "textContent"] as (
              "innerHTML" | "outerHTML" | "textContent"
            )[],
          },
        ],
        includeMetadata: true,
      };

      const result = await extractFromDocument(config, requestId);
      return sanitizeJSON(result) as ExtractionResult;
    });

    onMessage("element:getLastSelector", () =>
      Promise.resolve(lastContextMenuSelector),
    );
  },
});
