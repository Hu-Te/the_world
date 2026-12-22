<template>
  <div class="swatches" :style="{ '--accent': accent }">
    <button
      v-for="(item, i) in forms"
      :key="item"
      type="button"
      :aria-pressed="active === i"
      :class="{ 'is-on': active === i }"
      @click.stop="active = i"
    >
      <svg
        viewBox="0 0 24 24"
        width="18"
        height="18"
        fill="none"
        stroke="currentColor"
        stroke-width="1.35"
        aria-hidden="true"
      >
        <g v-if="i === 0">
          <circle cx="12" cy="12" r="8" />
          <ellipse cx="12" cy="12" rx="11" ry="3" transform="rotate(-32 12 12)" />
        </g>
        <g v-else-if="i === 1">
          <ellipse
            v-for="angle in [0, 60, 120]"
            :key="angle"
            cx="12"
            cy="12"
            rx="10"
            ry="4"
            :transform="'rotate(' + angle + ' 12 12)'"
          />
        </g>
        <path v-else d="M5 2C5 11 19 13 19 22M19 2C19 11 5 13 5 22M6 5H18M8 8H16M8 16H16M6 19H18" />
      </svg>
      {{ item }}
    </button>
  </div>
</template>
<script setup lang="ts">
defineProps<{ accent: string }>()
const forms = ['星核', '磁场', '螺旋']
const active = ref(0)
const emit = defineEmits<{ sample: [number, number] }>()
watchEffect(() => emit('sample', active.value, 0))
</script>
<style scoped>
button {
  cursor: pointer;
}
</style>
