<script lang="ts" setup>
import { ref, onMounted } from "vue";
import CollectionControls from "@/components/CollectionControls.vue";
import StatusBadge from "@/components/StatusBadge.vue";
import ExportPanel from "@/components/ExportPanel.vue";
import DataPreview from "@/components/DataPreview.vue";
import { sendMessage } from "@/messaging";
import type { GlobalConfig } from "@/types/config";
import type { CollectionRecord } from "@/types/collection";

const recordCount = ref(0);
const storageBytes = ref(0);
const isLoading = ref(false);
const lastError = ref("");
const recentRecords = ref<CollectionRecord[]>([]);
const autoCollect = ref(false);
const globalConfig = ref<GlobalConfig | null>(null);

async function refreshStatus() {
  const status = await sendMessage("status:get");
  recordCount.value = status.storedRecords;
  storageBytes.value = status.storageBytes;

  if (status.storedRecords > 0) {
    const { records } = await sendMessage("data:query", { limit: 5 });
    recentRecords.value = records;
  } else {
    recentRecords.value = [];
  }
}

async function handleToggleAuto(value: boolean) {
  if (!globalConfig.value) return;
  globalConfig.value = { ...globalConfig.value, autoCollect: value };
  autoCollect.value = value;
  await sendMessage("options:saveConfig", { global: globalConfig.value });
}

async function handleCollect() {
  isLoading.value = true;
  lastError.value = "";

  try {
    const result = await sendMessage("collect:current", {
      requestId: `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`,
    });
    if (!result.success) {
      lastError.value = result.error ?? "Unknown error";
    } else {
      await refreshStatus();
    }
  } catch (error) {
    lastError.value = error instanceof Error ? error.message : String(error);
  } finally {
    isLoading.value = false;
  }
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function openSettings() {
  window.open(browser.runtime.getURL("/options.html"), "_blank");
}

onMounted(async () => {
  await refreshStatus();
  const { global } = await sendMessage("options:getConfig");
  globalConfig.value = global;
  autoCollect.value = global.autoCollect;
});
</script>

<template>
  <div class="popup">
    <header class="header">
      <h1 class="title">CrawlHelper</h1>
      <StatusBadge :count="recordCount" :bytes="formatBytes(storageBytes)" />
    </header>

    <main class="main">
      <CollectionControls
        :is-loading="isLoading"
        :auto-collect="autoCollect"
        @collect="handleCollect"
        @toggle-auto="handleToggleAuto"
      />

      <p v-if="lastError" class="error">{{ lastError }}</p>

      <DataPreview :records="recentRecords" @cleared="refreshStatus" />

      <ExportPanel :disabled="recordCount === 0" />
    </main>

    <footer class="footer">
      <button class="options-link" @click="openSettings">Settings</button>
    </footer>
  </div>
</template>

<style scoped>
.popup {
  width: 360px;
  min-height: 400px;
  font-family:
    system-ui,
    -apple-system,
    sans-serif;
  color: #1a1a1a;
  background: #fafafa;
}

.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  background: #fff;
  border-bottom: 1px solid #e5e5e5;
}

.title {
  font-size: 16px;
  font-weight: 700;
  margin: 0;
  color: #111;
}

.main {
  padding: 12px 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.error {
  color: #d92d20;
  font-size: 13px;
  margin: 0;
  padding: 8px 12px;
  background: #fef3f2;
  border-radius: 6px;
}

.footer {
  padding: 8px 16px;
  border-top: 1px solid #e5e5e5;
  text-align: center;
}

.options-link {
  background: none;
  border: none;
  color: #667085;
  font-size: 12px;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 4px;
}

.options-link:hover {
  background: #f0f0f0;
  color: #333;
}
</style>
