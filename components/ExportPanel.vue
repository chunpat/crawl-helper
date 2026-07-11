<script lang="ts" setup>
import { ref } from "vue";
import { sendMessage } from "@/messaging";
import type { ExportFormat } from "@/types/collection";

defineProps<{
  disabled: boolean;
}>();

const exportFormat = ref<ExportFormat>("json");
const isExporting = ref(false);
const exportError = ref("");

async function handleExport() {
  isExporting.value = true;
  exportError.value = "";

  const result = await sendMessage("export:start", {
    format: exportFormat.value,
  });

  isExporting.value = false;

  if (!result.success) {
    exportError.value = result.error ?? "Export failed";
  }
}
</script>

<template>
  <div class="export-panel">
    <div class="export-row">
      <select v-model="exportFormat" class="format-select" :disabled="disabled">
        <option value="json">JSON</option>
        <option value="html">HTML</option>
        <option value="csv">CSV</option>
      </select>
      <button
        class="export-btn"
        :disabled="disabled || isExporting"
        @click="handleExport"
      >
        {{ isExporting ? "Exporting..." : "Export" }}
      </button>
    </div>
    <p v-if="exportError" class="export-error">{{ exportError }}</p>
  </div>
</template>

<style scoped>
.export-panel {
  border-top: 1px solid #e5e5e5;
  padding-top: 8px;
}

.export-row {
  display: flex;
  gap: 8px;
}

.format-select {
  padding: 8px 12px;
  border: 1px solid #ddd;
  border-radius: 6px;
  font-size: 13px;
  background: #fff;
  cursor: pointer;
  flex: 1;
}

.export-btn {
  padding: 8px 16px;
  background: #1a1a1a;
  color: #fff;
  border: none;
  border-radius: 6px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}

.export-btn:hover:not(:disabled) {
  background: #333;
}

.export-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.export-error {
  color: #d92d20;
  font-size: 12px;
  margin: 6px 0 0;
}
</style>
