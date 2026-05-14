<script lang="ts" setup>
import { reactive, ref } from 'vue';
import { sendMessage } from '@/messaging';
import type { CollectionRecord, RedditThread } from '@/types/collection';

const props = defineProps<{
  records: CollectionRecord[];
}>();

const summarizing = ref<string | null>(null);
const summarizeErrors = reactive<Record<string, string>>({});
const summarizeStatus = reactive<Record<string, string>>({});

function truncate(str: string, max: number): string {
  return str.length > max ? str.slice(0, max) + '...' : str;
}

function isRedditRecord(record: CollectionRecord): boolean {
  return record.configSnapshot.mode === 'reddit';
}

function getRedditThread(record: CollectionRecord): { postTitle: string; commentCount: number } | null {
  const thread = record.result.results as RedditThread;
  if (!thread?.post) return null;
  return {
    postTitle: thread.post.title,
    commentCount: thread.comments.length,
  };
}

async function handleSummarize(recordId: string) {
  summarizing.value = recordId;
  summarizeErrors[recordId] = '';
  summarizeStatus[recordId] = 'Analyzing with AI...';
  try {
    const result = await sendMessage('summarize:run', { recordId });
    const record = props.records.find(r => r.id === recordId);
    if (!result.success) {
      summarizeErrors[recordId] = result.error ?? 'AI analysis failed';
      summarizeStatus[recordId] = '';
      return;
    }

    if (record && result.summary) {
      record.result.summary = result.summary;
    }
    summarizeStatus[recordId] = 'Analysis complete';
  } catch (err) {
    summarizeErrors[recordId] = String(err);
    summarizeStatus[recordId] = '';
  } finally {
    summarizing.value = null;
  }
}
</script>

<template>
  <div v-if="records.length > 0" class="preview">
    <h3 class="preview-title">Recent Collections</h3>
    <div v-for="record in records" :key="record.id" class="preview-item">
      <div class="preview-header">
        <span class="preview-url">{{ truncate(record.pageTitle || record.url, 50) }}</span>
        <span class="preview-time">{{ new Date(record.timestamp).toLocaleTimeString() }}</span>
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
          <button class="summary-link" :disabled="summarizing === record.id" @click="handleSummarize(record.id)">
            {{ summarizing === record.id ? 'Analyzing...' : 'Re-analyze' }}
          </button>
        </div>
        <div class="summary-body">{{ record.result.summary }}</div>
      </div>
      <div v-else-if="isRedditRecord(record)" class="preview-summarize">
        <button
          class="summarize-btn"
          :disabled="summarizing === record.id"
          @click="handleSummarize(record.id)"
        >
          {{ summarizing === record.id ? 'Analyzing...' : 'AI Analyze' }}
        </button>
        <span v-if="summarizeStatus[record.id]" class="summarize-status">{{ summarizeStatus[record.id] }}</span>
      </div>
      <p v-if="summarizeErrors[record.id]" class="summarize-error">{{ summarizeErrors[record.id] }}</p>
    </div>
  </div>
  <div v-else class="preview-empty">
    <p>No collections yet. Click the button above to collect the current page.</p>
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

.summary-body {
  white-space: pre-wrap;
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
