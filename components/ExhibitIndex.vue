<script setup lang="ts">
import type { Exhibit, Theme } from '~/utils/exhibits'

const props = defineProps<{ items: Exhibit[]; selected?: string; error: boolean; loading: boolean }>()
defineEmits<{ select: [slug: string]; retry: [] }>()
const query = ref('')
const results = computed(() => {
  const words = query.value.trim().toLowerCase().split(/\s+/)
  return props.items.filter((item) => {
    const text = [item.name, item.title, item.subtitle, item.slug, item.label].join(' ').toLowerCase()
    return words.every((word) => text.includes(word))
  })
})
const marks: Record<Theme, string> = {
  island: 'M3 11l9-4 9 4-9 4z M5 14l7 7 7-7 M10 8V5l4-2v5',
  butterfly: 'M12 10C2 0 1 8 7 13c-6 6 3 10 5 1 2 9 11 5 5-1 6-5 5-13-5-3z M12 10l-2-6m2 6 2-6',
  speed: 'M3 15l3-7 12-1 3 7v4H3z M5 12h14 M6 15h2m8 0h2',
  ink: 'M2 18l7-12 6 12m-2-4 4-5 5 9 M16 4a2 2 0 1 0 .01 0 M4 21h16',
  bloom: 'M12 9C2-4 0 16 9 12c-12 10 10 13 6 1 13 3 5-16-3-4z M12 10a2 2 0 1 0 .01 0',
  rift: 'M5 12a7 7 0 1 1 14 0 M2 15l20-6 M6 17a7 7 0 0 0 13-3',
  winter:
    'M16 2v28M4 9l24 14M4 23 28 9M12 6l4 4 4-4M12 26l4-4 4 4M5 14l6-1-2-6M23 25l-2-6 6-1M5 18l6 1-2 6M23 7l-2 6 6 1',
  city: 'M3 27h26M5 27V13h7m0 14V7l8-3v23m0-13h6v13M16 10v3m0 3v3',
  boot: 'M16 2 29 9v14l-13 7-13-7V9zM3 9l13 7 13-7M16 16v14M9 6l13 7v7',
  market: 'M6 14v12m0-9h3v6H3v-6h3m10-9v16m-3-12h6v8h-6zM26 4v14m-3-11h6v7h-6z',
  music: 'M3 14v4m5-9v14m5-19v24m5-16v8m5-13v18m5-12v6',
  space: 'M25 16a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM7 16C-9 33 33 14 29 9q-1-1-6 0',
  ocean: 'M2 11q4-5 9 0t10 0 9 0M2 17q4-5 9 0t10 0 9 0M2 23q4-5 9 0t10 0 9 0',
  generative: 'M16 3 28 10v12l-12 7-12-7V10zM16 3l6 13-6 13-6-13zM4 10l18 6-18 6M28 10l-18 6 18 6',
}
</script>

<template>
  <div class="catalog">
    <h2>
      作品索引 <small>{{ items.length }}</small>
    </h2>
    <input
      v-if="items.length > 4"
      v-model="query"
      type="search"
      placeholder="搜索作品或简介"
      aria-label="搜索作品"
      @keydown.enter.stop.prevent="!$event.isComposing && results.length === 1 && $emit('select', results[0].slug)"
    />
    <div class="list">
      <button
        v-for="item in results"
        :key="item.slug"
        :style="{ '--accent': item.accent }"
        :aria-current="selected === item.slug ? 'true' : undefined"
        @click="$emit('select', item.slug)"
      >
        <svg viewBox="0 0 32 32" aria-hidden="true"><path :d="marks[item.theme]" /></svg>
        <span
          >{{ item.title }}<small>{{ item.name !== item.title ? item.name : item.subtitle || item.slug }}</small></span
        >
        <span aria-hidden="true">↗</span>
      </button>
      <p v-if="!results.length && !loading && !error">{{ query ? '没有匹配的作品' : '暂无优秀作品' }}</p>
    </div>
    <p v-if="loading" role="status">正在加载作品…</p>
    <button v-else-if="error" class="retry" @click="$emit('retry')">索引加载失败，重新加载</button>
  </div>
</template>

<style scoped>
.catalog {
  display: grid;
  gap: 18px;
}
h2 {
  font:
    500 22px 'Songti SC',
    serif;
  letter-spacing: 0.13em;
  margin: 0;
}
h2 small {
  display: inline;
  font: 13px monospace;
}
input {
  box-sizing: border-box;
  width: 100%;
  color: inherit;
  background: #020916;
  border: 1px solid #eefaff38;
  border-radius: 10px;
  padding: 12px;
  font-size: 16px;
}
.list {
  max-height: 50dvh;
  overflow: auto;
  scrollbar-width: thin;
}
button {
  display: flex;
  width: 100%;
  align-items: center;
  text-align: left;
  gap: 14px;
  border: 0;
  border-top: 1px solid #e4f6ff24;
  padding: 16px 8px;
  background: none;
  color: inherit;
  font: inherit;
  font-size: 16px;
  line-height: 1.5;
  cursor: pointer;
}
button:is(:hover, :focus-visible, [aria-current]) {
  background: color-mix(in srgb, var(--accent) 8%, transparent);
  color: var(--accent);
}
svg {
  width: 32px;
  fill: none;
  stroke: var(--accent);
  stroke-width: 1.4;
  stroke-linecap: round;
  stroke-linejoin: round;
}
span:first-of-type {
  flex: 1;
  min-width: 0;
}
small,
span {
  display: block;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
small {
  color: #adbed4;
  font-size: 12px;
  margin-top: 5px;
}
.retry {
  color: #ffdfa2;
  font-size: 14px;
}
</style>
