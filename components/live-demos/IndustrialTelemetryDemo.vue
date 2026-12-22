<script setup lang="ts">
defineProps<{ accent: string; active?: number }>()
defineEmits<{ sample: [number, number] }>()
</script>
<template>
  <div class="demo">
    <button
      v-for="(name, i) in ['全景', '国金二期', '中银大厦', '中环广场', '环球贸易广场']"
      :key="name"
      :class="{ 'is-on': active === i - 1 }"
      :aria-pressed="active === i - 1"
      @click.stop="$emit('sample', i - 1, 0)"
    >
      {{ name }}
    </button>
  </div>
</template>
