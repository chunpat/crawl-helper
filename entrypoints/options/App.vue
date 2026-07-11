<script lang="ts" setup>
import { ref, onMounted } from "vue";
import { sendMessage } from "@/messaging";
import { DEFAULT_GLOBAL_CONFIG, DEFAULT_AI_CONFIG } from "@/lib/storage";
import type { GlobalConfig, SiteRule, AIConfig } from "@/types/config";

const PROVIDER_PRESETS: Record<string, { apiUrl: string; model: string }> = {
  anthropic: {
    apiUrl: "https://api.anthropic.com",
    model: "claude-sonnet-4-6",
  },
  "minimax-cn": {
    apiUrl: "https://api.minimaxi.com/anthropic",
    model: "MiniMax-M2.7",
  },
  custom: { apiUrl: "", model: "" },
};

const globalConfig = ref<GlobalConfig>({ ...DEFAULT_GLOBAL_CONFIG });
const siteRules = ref<SiteRule[]>([]);
const aiConfig = ref<AIConfig>({ ...DEFAULT_AI_CONFIG });
const aiProvider = ref("anthropic");
const maxCollectionSizeMb = ref(50);
const saved = ref(false);
const testing = ref(false);
const testResult = ref<"success" | "fail" | null>(null);
const testError = ref("");
const saveError = ref("");

function selectProvider(key: string) {
  aiProvider.value = key;
  const preset = PROVIDER_PRESETS[key];
  if (preset) {
    if (preset.apiUrl) aiConfig.value.apiUrl = preset.apiUrl;
    if (preset.model) aiConfig.value.model = preset.model;
  }
}

async function testConnection() {
  testing.value = true;
  testResult.value = null;
  testError.value = "";
  try {
    const res = await sendMessage("ai:test", aiConfig.value);
    testResult.value = res.success ? "success" : "fail";
    if (!res.success) testError.value = res.error ?? "Unknown error";
  } catch (err) {
    testResult.value = "fail";
    testError.value = String(err);
  } finally {
    testing.value = false;
  }
}

onMounted(async () => {
  const config = await sendMessage("options:getConfig");
  globalConfig.value = config.global;
  siteRules.value = config.siteRules;
  maxCollectionSizeMb.value = Math.max(
    1,
    Math.round(config.global.maxCollectionSizeBytes / 1024 / 1024),
  );

  try {
    const ai = await sendMessage("options:getAIConfig");
    aiConfig.value = ai;
    const match = Object.entries(PROVIDER_PRESETS).find(
      ([, p]) => p.apiUrl === ai.apiUrl,
    );
    if (match) aiProvider.value = match[0];
    else if (ai.apiUrl) aiProvider.value = "custom";
  } catch {
    /* ignore */
  }
});

async function save() {
  try {
    saveError.value = "";
    globalConfig.value.maxCollectionSizeBytes =
      Math.max(1, maxCollectionSizeMb.value) * 1024 * 1024;
    await Promise.all([
      sendMessage("options:saveConfig", {
        global: globalConfig.value,
        siteRules: siteRules.value,
      }),
      sendMessage("options:saveAIConfig", aiConfig.value),
    ]);
    saved.value = true;
    setTimeout(() => {
      saved.value = false;
    }, 2000);
  } catch (error) {
    saveError.value = error instanceof Error ? error.message : String(error);
  }
}

function addRule() {
  siteRules.value.push({
    id: crypto.randomUUID(),
    name: "New Rule",
    urlPattern: "*://*.example.com/*",
    config: {
      mode: "fullPage",
      includeMetadata: true,
    },
    enabled: true,
  });
}

function removeRule(index: number) {
  siteRules.value.splice(index, 1);
}

function getRuleSelectors(rule: SiteRule): string {
  return (rule.config.selectors ?? [])
    .map((selector) => selector.selector)
    .join("\n");
}

function updateRuleSelectors(rule: SiteRule, value: string) {
  rule.config.selectors = value
    .split("\n")
    .map((selector) => selector.trim())
    .filter(Boolean)
    .map((selector) => ({
      selector,
      type: "css" as const,
      extract: ["textContent"] as const,
    }));
}
</script>

<template>
  <div class="options-page">
    <header>
      <h1>CrawlHelper Settings</h1>
      <button class="save-btn" @click="save">
        {{ saved ? "Saved!" : "Save" }}
      </button>
    </header>
    <p v-if="saveError" class="save-error">{{ saveError }}</p>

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
          <input v-model="globalConfig.autoCollect" type="checkbox" />
          Auto-collect on page load
        </label>
      </div>
      <div class="form-group">
        <label>
          Text Truncate Length
          <input
            v-model.number="globalConfig.truncateText"
            type="number"
            min="100"
          />
        </label>
      </div>
      <div class="form-group">
        <label>
          Maximum Collection Size (MB)
          <input
            v-model.number="maxCollectionSizeMb"
            type="number"
            min="1"
            max="200"
          />
        </label>
      </div>
      <div class="form-group">
        <label>
          Exclude Selectors (comma-separated)
          <input
            type="text"
            :value="globalConfig.excludeSelectors.join(', ')"
            @input="
              globalConfig.excludeSelectors = (
                $event.target as HTMLInputElement
              ).value
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean)
            "
          />
        </label>
      </div>
    </section>

    <section class="section">
      <h2>Site Rules</h2>
      <button class="add-btn" @click="addRule">+ Add Rule</button>
      <div v-for="(rule, i) in siteRules" :key="rule.id" class="rule-card">
        <div class="rule-header">
          <input
            v-model="rule.name"
            class="rule-name"
            placeholder="Rule name"
          />
          <button class="remove-btn" @click="removeRule(i)">Remove</button>
        </div>
        <div class="form-group">
          <label>
            URL Pattern
            <input
              v-model="rule.urlPattern"
              placeholder="*://*.example.com/*"
            />
          </label>
        </div>
        <div class="form-group">
          <label>
            Mode
            <select v-model="rule.config.mode">
              <option value="fullPage">Full Page</option>
              <option value="selectors">Selectors</option>
              <option value="structured">Structured</option>
              <option value="reddit">Reddit Thread</option>
            </select>
          </label>
        </div>
        <div v-if="rule.config.mode === 'selectors'" class="form-group">
          <label>
            CSS Selectors (one per line; extracts text)
            <textarea
              :value="getRuleSelectors(rule)"
              placeholder="article h1&#10;article p"
              @input="
                updateRuleSelectors(
                  rule,
                  ($event.target as HTMLTextAreaElement).value,
                )
              "
            />
          </label>
        </div>
        <div class="form-group">
          <label>
            <input v-model="rule.enabled" type="checkbox" />
            Enabled
          </label>
        </div>
      </div>
      <p v-if="siteRules.length === 0" class="empty">
        No site rules configured.
      </p>
    </section>

    <section class="section">
      <h2>AI Analysis</h2>
      <div class="form-group">
        <label>
          Provider
          <select v-model="aiProvider" @change="selectProvider(aiProvider)">
            <option value="anthropic">Anthropic</option>
            <option value="minimax-cn">MiniMax CN</option>
            <option value="custom">Custom</option>
          </select>
        </label>
      </div>
      <div class="form-group">
        <label>
          API Endpoint
          <input
            v-model="aiConfig.apiUrl"
            type="text"
            placeholder="https://api.anthropic.com"
          />
        </label>
      </div>
      <div class="form-group">
        <label>
          API Key
          <input
            v-model="aiConfig.apiKey"
            type="password"
            placeholder="sk-..."
          />
        </label>
      </div>
      <div class="form-group">
        <label>
          Model
          <input
            v-model="aiConfig.model"
            type="text"
            placeholder="claude-sonnet-4-6"
          />
        </label>
      </div>
      <div class="form-group">
        <label>
          Analysis Direction
          <select v-model="aiConfig.analysisFocus">
            <option value="general">General Summary / 通用分析</option>
            <option value="productRequirements">
              Product Requirements / 深挖产品需求
            </option>
            <option value="userInsights">User Insights / 用户洞察</option>
            <option value="marketCompetitive">
              Market &amp; Competition / 市场与竞品
            </option>
            <option value="technicalFeasibility">
              Technical Feasibility / 技术可行性
            </option>
            <option value="risksActions">
              Risks &amp; Actions / 风险与行动
            </option>
            <option value="custom">Custom / 自定义方向</option>
          </select>
        </label>
      </div>
      <div v-if="aiConfig.analysisFocus === 'custom'" class="form-group">
        <label>
          Custom Analysis Direction
          <textarea
            v-model="aiConfig.customAnalysisFocus"
            placeholder="例如：重点分析用户为什么放弃购买，并给出可验证的产品改进方案"
          />
        </label>
      </div>
      <div class="form-group">
        <label>
          Output Language
          <select v-model="aiConfig.outputLanguage">
            <option value="zh-CN">简体中文（仅中文）</option>
            <option value="en">English only</option>
          </select>
        </label>
      </div>
      <div class="form-group">
        <label>
          <input v-model="aiConfig.autoSummarize" type="checkbox" />
          Generate AI summary automatically after each collection
        </label>
      </div>
      <div class="ai-test">
        <button class="test-btn" :disabled="testing" @click="testConnection">
          {{ testing ? "Testing..." : "Test Connection" }}
        </button>
        <span v-if="testResult === 'success'" class="test-success"
          >Connected</span
        >
        <span v-if="testResult === 'fail'" class="test-fail">{{
          testError
        }}</span>
      </div>
      <p class="hint">
        Analysis direction and language apply to the next AI analysis or
        re-analysis. Markdown headings, lists, links, code and tables are
        rendered in the popup. <br /><br />
        Supports Anthropic-compatible endpoints like MiniMax. If you fill only
        the Anthropic base path, the extension will auto-append
        <code>/v1/messages</code>. Your API key is stored in the browser
        extension profile; use a limited-scope key and clear it before sharing
        the profile.
      </p>
    </section>
  </div>
</template>

<style>
body {
  font-family:
    system-ui,
    -apple-system,
    sans-serif;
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
textarea,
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

textarea {
  min-height: 88px;
  resize: vertical;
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

.save-error {
  color: #b42318;
  font-size: 13px;
  margin: -20px 0 20px;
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

.ai-test {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 8px;
}

.test-btn {
  padding: 6px 16px;
  background: #1a1a1a;
  color: #fff;
  border: none;
  border-radius: 6px;
  font-size: 13px;
  cursor: pointer;
}

.test-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.test-success {
  color: #16a34a;
  font-size: 13px;
  font-weight: 500;
}

.test-fail {
  color: #d92d20;
  font-size: 12px;
  max-width: 300px;
  overflow: hidden;
  text-overflow: ellipsis;
}

.hint {
  color: #888;
  font-size: 12px;
  margin: 12px 0 0;
}

.empty {
  color: #999;
  font-size: 13px;
  text-align: center;
  padding: 16px;
  margin: 0;
}
</style>
