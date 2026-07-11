<script lang="ts" setup>
defineProps<{
  count: number;
  bytes: string;
}>();
</script>

<template>
  <div class="badge">
    <span class="count">{{ count }} record{{ count !== 1 ? "s" : "" }}</span>
    <span class="bytes">{{ bytes }}</span>
  </div>
</template>

<style scoped>
.badge {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
}

.count {
  font-size: 12px;
  font-weight: 600;
  color: #333;
}

.bytes {
  font-size: 11px;
  color: #999;
}
</style>
