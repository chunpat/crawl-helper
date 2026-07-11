import type { CollectionRecord } from "@/types/collection";

export const MAX_AI_ANALYZE_RECORD_BYTES = 512 * 1024;

export function getAIAnalysisBlockReason(
  record: CollectionRecord,
): string | null {
  if (record.sizeBytes > MAX_AI_ANALYZE_RECORD_BYTES) {
    return "Collection is too large for AI analysis. Use Structured mode or narrower selectors first.";
  }

  return null;
}
