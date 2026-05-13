<script lang="ts" setup>
import type { CollectionRecord } from '@/types/collection';

defineProps<{
  records: CollectionRecord[];
}>();

function truncate(str: string, max: number): string {
  return str.length > max ? str.slice(0, max) + '...' : str;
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
        {{ record.configSnapshot.mode }} &middot; {{ record.result.metadata.totalElements }} elements
      </div>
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

.preview-empty {
  text-align: center;
  padding: 16px 8px;
  color: #999;
  font-size: 13px;
}

.preview-empty p {
  margin: 0;
}
</style>
