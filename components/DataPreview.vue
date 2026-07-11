<script lang="ts" setup>
import { onMounted, reactive, ref } from "vue";
import { marked } from "marked";
import { sendMessage } from "@/messaging";
import { sanitizeHTML } from "@/lib/sanitizer";
import type { AIConfig } from "@/types/config";
import type { CollectionRecord, RedditThread } from "@/types/collection";

const props = defineProps<{
  records: CollectionRecord[];
}>();

const emit = defineEmits<{
  cleared: [];
}>();

const summarizing = ref<string | null>(null);
const summarizeErrors = reactive<Record<string, string>>({});
const summarizeStatus = reactive<Record<string, string>>({});
const expandedSummaries = reactive<Record<string, boolean>>({});
const markdownCache = new Map<string, string>();
const aiConfig = ref<AIConfig | null>(null);

function truncate(str: string, max: number): string {
  return str.length > max ? str.slice(0, max) + "..." : str;
}

function isRedditRecord(record: CollectionRecord): boolean {
  return record.configSnapshot.mode === "reddit";
}

function getRedditThread(
  record: CollectionRecord,
): { postTitle: string; commentCount: number } | null {
  const thread = record.result.results as RedditThread;
  if (!thread?.post) return null;
  return {
    postTitle: thread.post.title,
    commentCount: thread.comments.length,
  };
}

function isSummaryExpanded(recordId: string): boolean {
  return !!expandedSummaries[recordId];
}

function toggleSummary(recordId: string) {
  expandedSummaries[recordId] = !isSummaryExpanded(recordId);
}

function renderMarkdown(markdown: string): string {
  const cached = markdownCache.get(markdown);
  if (cached) return cached;

  const rendered = marked.parse(markdown, {
    async: false,
    breaks: true,
    gfm: true,
  });
  const safeHtml = sanitizeHTML(rendered);
  markdownCache.set(markdown, safeHtml);
  return safeHtml;
}

async function saveAnalysisPreferences() {
  if (!aiConfig.value) return;
  await sendMessage("options:saveAIConfig", aiConfig.value);
}

onMounted(async () => {
  aiConfig.value = await sendMessage("options:getAIConfig");
});

async function handleSummarize(recordId: string) {
  summarizing.value = recordId;
  summarizeErrors[recordId] = "";
  summarizeStatus[recordId] = "Analyzing with AI...";
  try {
    const result = await sendMessage("summarize:run", { recordId });
    const record = props.records.find((r) => r.id === recordId);
    if (!result.success) {
      summarizeErrors[recordId] = result.error ?? "AI analysis failed";
      summarizeStatus[recordId] = "";
      return;
    }

    if (record && result.summary) {
      record.result.summary = result.summary;
      expandedSummaries[recordId] = false;
    }
    summarizeStatus[recordId] = "Analysis complete";
  } catch (err) {
    summarizeErrors[recordId] = String(err);
    summarizeStatus[recordId] = "";
  } finally {
    summarizing.value = null;
  }
}

async function clearAll() {
  if (!window.confirm("Delete all collected records? This cannot be undone."))
    return;
  await sendMessage("data:clear", {});
  emit("cleared");
}
</script>

<template>
  <div v-if="records.length > 0" class="preview">
    <div class="preview-heading">
      <h3 class="preview-title">Recent Collections</h3>
      <button class="clear-btn" @click="clearAll">Clear all</button>
    </div>
    <div v-if="aiConfig" class="analysis-preferences">
      <select
        v-model="aiConfig.analysisFocus"
        class="analysis-select"
        aria-label="Analysis direction"
        @change="saveAnalysisPreferences"
      >
        <option value="general">General</option>
        <option value="productRequirements">Product requirements</option>
        <option value="userInsights">User insights</option>
        <option value="marketCompetitive">Market &amp; competition</option>
        <option value="technicalFeasibility">Technical feasibility</option>
        <option value="risksActions">Risks &amp; actions</option>
        <option value="custom">Custom (Settings)</option>
      </select>
      <select
        v-model="aiConfig.outputLanguage"
        class="language-select"
        aria-label="Output language"
        @change="saveAnalysisPreferences"
      >
        <option value="zh-CN">中文</option>
        <option value="en">English</option>
      </select>
    </div>
    <div v-for="record in records" :key="record.id" class="preview-item">
      <div class="preview-header">
        <span class="preview-url">{{
          truncate(record.pageTitle || record.url, 50)
        }}</span>
        <span class="preview-time">{{
          new Date(record.timestamp).toLocaleTimeString()
        }}</span>
      </div>
      <div class="preview-meta">
        {{ record.configSnapshot.mode }}
        <template v-if="isRedditRecord(record) && getRedditThread(record)">
          &middot; {{ getRedditThread(record)!.commentCount }} comments
        </template>
        <template v-else>
          &middot; {{ record.result.metadata.totalElements }} elements
        </template>
      </div>
      <div v-if="record.result.summary" class="preview-summary">
        <div class="summary-header">
          <strong>AI Summary</strong>
          <div class="summary-actions">
            <button class="summary-link" @click="toggleSummary(record.id)">
              {{ isSummaryExpanded(record.id) ? "Collapse" : "Expand" }}
            </button>
            <button
              class="summary-link"
              :disabled="summarizing === record.id"
              @click="handleSummarize(record.id)"
            >
              {{ summarizing === record.id ? "Analyzing..." : "Re-analyze" }}
            </button>
          </div>
        </div>
        <!-- The rendered HTML is sanitized by DOMPurify in renderMarkdown. -->
        <!-- eslint-disable vue/no-v-html -->
        <div
          class="summary-body"
          :class="{ collapsed: !isSummaryExpanded(record.id) }"
          v-html="renderMarkdown(record.result.summary)"
        />
        <!-- eslint-enable vue/no-v-html -->
      </div>
      <div v-else class="preview-summarize">
        <button
          class="summarize-btn"
          :disabled="summarizing === record.id"
          @click="handleSummarize(record.id)"
        >
          {{ summarizing === record.id ? "Analyzing..." : "AI Analyze" }}
        </button>
        <span v-if="summarizeStatus[record.id]" class="summarize-status">{{
          summarizeStatus[record.id]
        }}</span>
      </div>
      <p v-if="summarizeErrors[record.id]" class="summarize-error">
        {{ summarizeErrors[record.id] }}
      </p>
    </div>
  </div>
  <div v-else class="preview-empty">
    <p>
      No collections yet. Click the button above to collect the current page.
    </p>
  </div>
</template>

<style scoped>
.preview {
  border-top: 1px solid #e5e5e5;
  padding-top: 8px;
}

.preview-title {
  font-size: 12px;
  font-weight: 600;
  color: #999;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  margin: 0 0 8px;
}

.preview-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.analysis-preferences {
  display: flex;
  gap: 6px;
  margin: 0 0 8px;
}

.analysis-select,
.language-select {
  background: #fff;
  border: 1px solid #d0d5dd;
  border-radius: 5px;
  color: #344054;
  font-size: 11px;
  min-width: 0;
  padding: 5px 6px;
}

.analysis-select {
  flex: 1;
}

.language-select {
  width: 78px;
}

.clear-btn {
  border: 0;
  background: none;
  color: #b42318;
  font-size: 11px;
  cursor: pointer;
  padding: 2px 0;
}

.preview-item {
  padding: 8px;
  background: #fff;
  border-radius: 6px;
  border: 1px solid #eee;
  margin-bottom: 6px;
}

.preview-item:last-child {
  margin-bottom: 0;
}

.preview-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}

.preview-url {
  font-size: 13px;
  font-weight: 500;
  color: #333;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
}

.preview-time {
  font-size: 11px;
  color: #999;
  white-space: nowrap;
}

.preview-meta {
  font-size: 11px;
  color: #999;
  margin-top: 2px;
}

.preview-summary {
  font-size: 12px;
  color: #444;
  margin-top: 6px;
  padding: 8px 10px;
  background: #f0f7ff;
  border-radius: 4px;
  line-height: 1.4;
}

.summary-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 6px;
}

.summary-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.summary-body {
  overflow-wrap: anywhere;
}

.summary-body :deep(h1),
.summary-body :deep(h2),
.summary-body :deep(h3),
.summary-body :deep(h4) {
  color: #1d2939;
  line-height: 1.3;
  margin: 12px 0 6px;
}

.summary-body :deep(h1) {
  font-size: 16px;
}

.summary-body :deep(h2) {
  font-size: 14px;
}

.summary-body :deep(h3),
.summary-body :deep(h4) {
  font-size: 13px;
}

.summary-body :deep(p),
.summary-body :deep(ul),
.summary-body :deep(ol),
.summary-body :deep(blockquote),
.summary-body :deep(pre),
.summary-body :deep(table) {
  margin: 6px 0;
}

.summary-body :deep(ul),
.summary-body :deep(ol) {
  padding-left: 20px;
}

.summary-body :deep(li) {
  margin: 3px 0;
}

.summary-body :deep(blockquote) {
  border-left: 3px solid #98a2b3;
  color: #667085;
  padding-left: 8px;
}

.summary-body :deep(code) {
  background: rgba(16, 24, 40, 0.07);
  border-radius: 3px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  padding: 1px 3px;
}

.summary-body :deep(pre) {
  background: #101828;
  border-radius: 5px;
  color: #f2f4f7;
  overflow-x: auto;
  padding: 8px;
}

.summary-body :deep(pre code) {
  background: transparent;
  padding: 0;
}

.summary-body :deep(table) {
  border-collapse: collapse;
  display: block;
  font-size: 11px;
  max-width: 100%;
  overflow-x: auto;
}

.summary-body :deep(th),
.summary-body :deep(td) {
  border: 1px solid #d0d5dd;
  min-width: 72px;
  padding: 4px 6px;
  text-align: left;
  vertical-align: top;
}

.summary-body :deep(a) {
  color: #175cd3;
}

.summary-body :deep(> :first-child) {
  margin-top: 0;
}

.summary-body :deep(> :last-child) {
  margin-bottom: 0;
}

.summary-body.collapsed {
  max-height: 92px;
  overflow: hidden;
  position: relative;
}

.summary-body.collapsed::after {
  content: "";
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  height: 26px;
  background: linear-gradient(transparent, #f0f7ff);
  pointer-events: none;
}

.preview-summarize {
  margin-top: 6px;
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.summarize-btn {
  font-size: 12px;
  padding: 4px 10px;
  background: #1a1a1a;
  color: #fff;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}

.summarize-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.summarize-btn:hover:not(:disabled) {
  background: #333;
}

.summary-link {
  background: none;
  border: none;
  color: #175cd3;
  font-size: 12px;
  cursor: pointer;
  padding: 0;
}

.summary-link:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.summarize-status {
  font-size: 12px;
  color: #667085;
}

.preview-empty {
  text-align: center;
  padding: 16px 8px;
  color: #999;
  font-size: 13px;
}

.summarize-error {
  font-size: 12px;
  color: #d92d20;
  margin: 8px 0 0;
  padding: 6px 8px;
  background: #fef3f2;
  border-radius: 4px;
}

.preview-empty p {
  margin: 0;
}
</style>
