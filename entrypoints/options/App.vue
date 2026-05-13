<script lang="ts" setup>
import { ref, onMounted } from 'vue';
import { sendMessage } from '@/messaging';
import { DEFAULT_GLOBAL_CONFIG } from '@/lib/storage';
import type { GlobalConfig, SiteRule } from '@/types/config';

const globalConfig = ref<GlobalConfig>({ ...DEFAULT_GLOBAL_CONFIG });
const siteRules = ref<SiteRule[]>([]);
const saved = ref(false);

onMounted(async () => {
  const config = await sendMessage('options:getConfig');
  globalConfig.value = config.global;
  siteRules.value = config.siteRules;
});

async function save() {
  await sendMessage('options:saveConfig', { global: globalConfig.value, siteRules: siteRules.value });
  saved.value = true;
  setTimeout(() => { saved.value = false; }, 2000);
}

function addRule() {
  siteRules.value.push({
    id: crypto.randomUUID(),
    name: 'New Rule',
    urlPattern: '*://*.example.com/*',
    config: {
      mode: 'fullPage',
      includeMetadata: true,
    },
    enabled: true,
  });
}

function removeRule(index: number) {
  siteRules.value.splice(index, 1);
}
</script>

<template>
  <div class="options-page">
    <header>
      <h1>CrawlHelper Settings</h1>
      <button class="save-btn" @click="save">{{ saved ? 'Saved!' : 'Save' }}</button>
    </header>

    <section class="section">
      <h2>Global Configuration</h2>
      <div class="form-group">
        <label>
          Default Mode
          <select v-model="globalConfig.defaultMode">
            <option value="fullPage">Full Page</option>
            <option value="selectors">Selectors</option>
            <option value="structured">Structured</option>
          </select>
        </label>
      </div>
      <div class="form-group">
        <label>
          <input type="checkbox" v-model="globalConfig.autoCollect" />
          Auto-collect on page load
        </label>
      </div>
      <div class="form-group">
        <label>
          Text Truncate Length
          <input type="number" v-model.number="globalConfig.truncateText" min="100" />
        </label>
      </div>
      <div class="form-group">
        <label>
          Exclude Selectors (comma-separated)
          <input
            type="text"
            :value="globalConfig.excludeSelectors.join(', ')"
            @input="globalConfig.excludeSelectors = ($event.target as HTMLInputElement).value.split(',').map(s => s.trim()).filter(Boolean)"
          />
        </label>
      </div>
    </section>

    <section class="section">
      <h2>Site Rules</h2>
      <button class="add-btn" @click="addRule">+ Add Rule</button>
      <div v-for="(rule, i) in siteRules" :key="rule.id" class="rule-card">
        <div class="rule-header">
          <input v-model="rule.name" class="rule-name" placeholder="Rule name" />
          <button class="remove-btn" @click="removeRule(i)">Remove</button>
        </div>
        <div class="form-group">
          <label>
            URL Pattern
            <input v-model="rule.urlPattern" placeholder="*://*.example.com/*" />
          </label>
        </div>
        <div class="form-group">
          <label>
            Mode
            <select v-model="rule.config.mode">
              <option value="fullPage">Full Page</option>
              <option value="selectors">Selectors</option>
              <option value="structured">Structured</option>
            </select>
          </label>
        </div>
        <div class="form-group">
          <label>
            <input type="checkbox" v-model="rule.enabled" />
            Enabled
          </label>
        </div>
      </div>
      <p v-if="siteRules.length === 0" class="empty">No site rules configured.</p>
    </section>
  </div>
</template>

<style>
body {
  font-family: system-ui, -apple-system, sans-serif;
  background: #fafafa;
  color: #1a1a1a;
  margin: 0;
}

.options-page {
  max-width: 720px;
  margin: 0 auto;
  padding: 32px 24px;
}

header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 32px;
}

h1 {
  font-size: 22px;
  margin: 0;
}

h2 {
  font-size: 16px;
  margin: 0 0 16px;
  color: #555;
}

.section {
  background: #fff;
  border: 1px solid #e5e5e5;
  border-radius: 10px;
  padding: 20px;
  margin-bottom: 20px;
}

.form-group {
  margin-bottom: 12px;
}

.form-group:last-child {
  margin-bottom: 0;
}

label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 13px;
  font-weight: 500;
  color: #555;
}

label:has(input[type="checkbox"]) {
  flex-direction: row;
  align-items: center;
  gap: 8px;
}

input[type="text"],
input[type="number"],
select {
  padding: 8px 12px;
  border: 1px solid #ddd;
  border-radius: 6px;
  font-size: 14px;
  background: #fff;
  color: #1a1a1a;
}

select {
  cursor: pointer;
}

.save-btn {
  padding: 8px 20px;
  background: #1a1a1a;
  color: #fff;
  border: none;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}

.save-btn:hover {
  background: #333;
}

.add-btn {
  padding: 8px 16px;
  background: transparent;
  color: #1a1a1a;
  border: 1px dashed #ccc;
  border-radius: 6px;
  font-size: 13px;
  cursor: pointer;
  margin-bottom: 12px;
  width: 100%;
}

.add-btn:hover {
  border-color: #999;
  background: #f5f5f5;
}

.rule-card {
  border: 1px solid #e5e5e5;
  border-radius: 8px;
  padding: 16px;
  margin-bottom: 12px;
}

.rule-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
  gap: 8px;
}

.rule-name {
  flex: 1;
  font-weight: 600;
}

.remove-btn {
  background: none;
  border: none;
  color: #d92d20;
  font-size: 13px;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 4px;
}

.remove-btn:hover {
  background: #fef3f2;
}

.empty {
  color: #999;
  font-size: 13px;
  text-align: center;
  padding: 16px;
  margin: 0;
}
</style>
