<script lang="ts" setup>
defineProps<{
  isLoading: boolean;
  autoCollect: boolean;
}>();

const emit = defineEmits<{
  collect: [];
  'toggle-auto': [value: boolean];
}>();
</script>

<template>
  <div class="controls">
    <button
      class="collect-btn"
      :disabled="isLoading"
      @click="emit('collect')"
    >
      <span v-if="isLoading" class="spinner" />
      <span v-else>+</span>
      {{ isLoading ? 'Collecting...' : 'Collect Current Page' }}
    </button>
    <button
      class="auto-btn"
      :class="{ active: autoCollect }"
      @click="emit('toggle-auto', !autoCollect)"
    >
      Auto
    </button>
  </div>
</template>

<style scoped>
.controls {
  display: flex;
  gap: 8px;
}

.collect-btn {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 10px 16px;
  background: #1a1a1a;
  color: #fff;
  border: none;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s;
}

.collect-btn:hover:not(:disabled) {
  background: #333;
}

.collect-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.auto-btn {
  padding: 10px 12px;
  background: #f0f0f0;
  color: #666;
  border: 1px solid #ddd;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s;
  white-space: nowrap;
}

.auto-btn.active {
  background: #1a1a1a;
  color: #fff;
  border-color: #1a1a1a;
}

.auto-btn:hover {
  border-color: #999;
}

.auto-btn.active:hover {
  background: #333;
}

.spinner {
  width: 14px;
  height: 14px;
  border: 2px solid rgba(255, 255, 255, 0.3);
  border-top-color: #fff;
  border-radius: 50%;
  animation: spin 0.6s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}
</style>
