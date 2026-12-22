<template>
  <section class="cabin" :style="{ '--accent': accent }">
    <header>
      <span>GUIDE</span>
      <button type="button" @click="emit('close')">{{ copy.exit }}</button>
    </header>
    <ol>
      <li v-for="turn in history" :key="turn.id" :class="turn.role">{{ turn.text }}</li>
    </ol>
    <form @submit.prevent="send">
      <input v-model="draft" type="text" :placeholder="copy.ask" />
      <button type="submit">↵</button>
      <button type="button" @click="stop">■</button>
    </form>
  </section>
</template>

<script setup lang="ts">
import { onUnmounted, ref } from 'vue'
import { COPY } from '~/data/copy'
import { createChatProvider } from '~/services/ai/chatAdapter'
import type { SpatialAction } from '~/services/ai/spatialActionBus'

const props = defineProps<{
  accent: string
  wireframe: boolean
}>()

const emit = defineEmits<{
  close: []
  focus: [id: string]
  fullscreen: [id: string]
  wire: [enabled: boolean]
}>()

const copy = COPY
const draft = ref('')
const history = ref<{ id: number; role: 'user' | 'assistant'; text: string }[]>([])
let turnId = 0
let abort: AbortController | null = null

const provider = createChatProvider(
  () => props.wireframe,
  (action: SpatialAction) => {
    if (action.type === 'wireframe') emit('wire', action.enabled)
    if (action.type === 'focus') emit('focus', action.projectId)
    if (action.type === 'fullscreen') emit('fullscreen', action.projectId)
  },
)

async function send(): Promise<void> {
  const text = draft.value.trim()
  if (!text) return
  draft.value = ''
  stop()
  history.value.push({ id: ++turnId, role: 'user', text })
  const reply = { id: ++turnId, role: 'assistant' as const, text: '' }
  history.value.push(reply)
  abort = new AbortController()
  for await (const glyph of provider.stream(text, abort.signal)) {
    reply.text += glyph
    history.value = history.value.slice()
  }
}

function stop(): void {
  abort?.abort()
  abort = null
}

onUnmounted(stop)
</script>

<style scoped>
.cabin {
  position: absolute;
  left: 50%;
  bottom: 118px;
  z-index: 6;
  width: min(520px, calc(100% - 32px));
  transform: translateX(-50%);
  display: grid;
  gap: 12px;
  padding: 16px;
  color: #f4f6fa;
  background: rgba(5, 6, 8, 0.82);
  border: 1px solid color-mix(in srgb, var(--accent) 70%, white);
  font-family: ui-monospace, monospace;
}
header,
form {
  display: flex;
  justify-content: space-between;
  gap: 8px;
}
ol {
  list-style: none;
  margin: 0;
  padding: 0;
  max-height: 220px;
  overflow: auto;
  display: grid;
  gap: 8px;
}
.user {
  color: var(--accent);
}
input,
button {
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
}
input {
  flex: 1;
  border-bottom: 1px solid rgba(244, 246, 250, 0.35);
  outline: none;
}
button {
  cursor: pointer;
}
</style>
