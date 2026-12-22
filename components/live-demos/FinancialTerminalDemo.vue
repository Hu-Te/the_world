<template>
  <div class="book" :style="{ '--accent': accent }">
    <button
      v-for="row in rows"
      :key="row.symbol"
      type="button"
      :class="{ 'is-on': row.symbol === active }"
      @click.stop="active = row.symbol"
    >
      <span>{{ row.symbol }}</span>
      <b>{{ row.price.toFixed(2) }}</b>
      <em :class="{ down: row.delta < 0 }">{{ row.delta.toFixed(2) }}</em>
    </button>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'

defineProps<{ accent: string }>()

const rows = ref([
  { symbol: 'XAU', price: 2384.2, delta: 1.4 },
  { symbol: 'XAG', price: 31.08, delta: -0.12 },
  { symbol: 'XPT', price: 978.4, delta: 0.6 },
])
const active = ref('XAU')
// Seed the demonstration with a synthetic history, then append each displayed tick.
const prices = rows.value.map(({ price }, i) =>
  Array.from({ length: 41 }, (_, j) => {
    const age = 40 - j
    return (
      price +
      (i === 1 ? 0.1 : 1) *
        (0.75 * Math.sin(age * 0.21 + i) - 0.75 * Math.sin(i) + 0.19 * Math.sin(age * 1.3) - age * 0.025)
    )
  }),
)
const emit = defineEmits<{ sample: [number, number, number[][]] }>()
watchEffect(() => {
  const i = rows.value.findIndex((row) => row.symbol === active.value)
  emit('sample', i, rows.value[i].delta, prices)
})
let timer = 0

onMounted(() => {
  timer = window.setInterval(() => {
    rows.value = rows.value.map((row, i) => {
      const delta = (Math.random() - 0.5) * (row.symbol === 'XAG' ? 0.08 : 0.8)
      prices[i].shift()
      prices[i].push(row.price + delta)
      return { ...row, price: row.price + delta, delta }
    })
  }, 500)
})

onUnmounted(() => {
  window.clearInterval(timer)
})
</script>

<style scoped>
.book {
  display: grid;
  gap: 8px;
}
button {
  display: grid;
  grid-template-columns: 1fr auto auto;
  gap: 16px;
  border: 0;
  border-bottom: 1px solid rgba(244, 246, 250, 0.18);
  background: transparent;
  color: #f4f6fa;
  font:
    22px ui-monospace,
    monospace;
  padding: 8px 0;
  cursor: pointer;
  text-align: left;
}
em {
  font-style: normal;
  color: var(--accent);
}
em.down {
  color: #ff5a6a;
}
.is-on span {
  color: var(--accent);
}
</style>
