<template>
  <div
    class="sp-hud"
    :class="{ 'is-live': hud.arrival > 0.92 }"
    :style="{ '--accent': hud.themePrimary, '--arrive': hud.arrival }"
  >
    <header class="sp-hud__corner">
      <span>{{ copy.creatorMark }}</span>
      <strong>{{ creator.title }}</strong>
      <em>{{ creator.name }}</em>
      <small>{{ copy.badge }}</small>
    </header>
    <dl class="sp-hud__metrics">
      <div>
        <dt>{{ copy.fps }}</dt>
        <dd>{{ hud.fps }}</dd>
      </div>
      <div>
        <dt>{{ copy.backend }}</dt>
        <dd>{{ hud.backend }}</dd>
      </div>
      <div>
        <dt>{{ copy.particles }}</dt>
        <dd>{{ hud.particleCount }}</dd>
      </div>
      <div>
        <dt>{{ copy.tier }}</dt>
        <dd>T{{ hud.tier }}</dd>
      </div>
    </dl>
    <p class="sp-hud__coords">
      {{ copy.azimuth }} {{ formatDegree(hud.azimuth) }}
      <br />
      {{ copy.elevation }} {{ formatDegree(hud.elevation) }}
    </p>
    <ol class="sp-hud__focal">
      <li>{{ copy.focal }} {{ hud.focalLength }}mm</li>
      <li v-for="mark in focalMarks" :key="mark">{{ mark }}</li>
    </ol>
    <form class="sp-hud__ask" :class="{ 'is-awake': awake }" @submit.prevent="submit">
      <button class="sp-orb" type="button" :aria-label="copy.ask" :aria-expanded="awake" @click="toggleWake" />
      <template v-if="awake">
        <input ref="field" v-model="draft" type="text" :placeholder="copy.ask" />
        <p class="sp-hud__message">{{ typed }}</p>
        <div class="sp-hud__chips">
          <button
            v-for="chip in chips"
            :key="chip.id"
            type="button"
            :class="{ 'is-on': hud.focusedId === chip.id }"
            @click="emit('select', chip.id)"
          >
            {{ chip.label }}
          </button>
          <button type="button" :class="{ 'is-on': hud.wireframe }" @click="emit('wire')">
            [04] {{ copy.wireOn }}
          </button>
        </div>
      </template>
    </form>
  </div>
</template>

<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { COMMAND_CHIPS, COPY } from '~/data/copy'
import { CREATOR } from '~/data/portfolio'
import type { SpatialHudSnapshot } from '~/types/spatial'

const props = defineProps<{
  hud: SpatialHudSnapshot
  message: string
}>()

const emit = defineEmits<{
  ask: [utterance: string]
  select: [id: string]
  wire: []
  exit: []
  chat: []
}>()

const copy = COPY
const creator = CREATOR
const chips = COMMAND_CHIPS
const focalMarks = ['24', '35', '50', '85']
const draft = ref('')
const typed = ref('')
const awake = ref(false)
const field = ref<HTMLInputElement | null>(null)
let timer = 0

watch(
  () => props.message,
  (value) => {
    if (typeof window === 'undefined') return
    window.clearInterval(timer)
    typed.value = ''
    let index = 0
    timer = window.setInterval(() => {
      index += 1
      typed.value = value.slice(0, index)
      if (index >= value.length) window.clearInterval(timer)
    }, 18)
  },
  { immediate: true },
)

function onKey(event: KeyboardEvent): void {
  if (event.key === 'Escape') awake.value = false
}

function onOutside(event: PointerEvent): void {
  const target = event.target
  if (target instanceof Element && target.closest('.sp-hud__ask')) return
  awake.value = false
}

onMounted(() => {
  window.addEventListener('keydown', onKey)
})

onUnmounted(() => {
  window.clearInterval(timer)
  window.removeEventListener('keydown', onKey)
  window.removeEventListener('pointerdown', onOutside)
})

watch(awake, (open) => {
  if (open) window.addEventListener('pointerdown', onOutside)
  else window.removeEventListener('pointerdown', onOutside)
})

async function toggleWake(): Promise<void> {
  awake.value = !awake.value
  if (!awake.value) return
  await nextTick()
  field.value?.focus()
}

function submit(): void {
  const utterance = draft.value.trim()
  if (!utterance) return
  emit('ask', utterance)
  draft.value = ''
  awake.value = false
}

function formatDegree(value: number): string {
  const sign = value > 0 ? '+' : ''
  return `${sign}${value.toFixed(0)}°`
}
</script>

<style scoped>
.sp-hud {
  position: absolute;
  inset: 0;
  z-index: 4;
  pointer-events: none;
  color: #f4f6fa;
  font-family: 'SFMono-Regular', ui-monospace, monospace;
}

.sp-hud__corner,
.sp-hud__metrics,
.sp-hud__coords,
.sp-hud__focal,
.sp-hud__ask {
  position: absolute;
  pointer-events: none;
  opacity: max(0, calc((var(--arrive) - 0.72) / 0.28));
  transform: translateY(calc((1 - var(--arrive)) * 18px));
}

.sp-hud__corner {
  top: 22px;
  left: 22px;
  display: grid;
  gap: 4px;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  font-size: 11px;
}

.sp-hud__corner strong {
  font-weight: 500;
  letter-spacing: 0.08em;
  text-transform: none;
  font-family: 'Iowan Old Style', Palatino, serif;
  font-size: 18px;
}

.sp-hud__corner em {
  font-style: normal;
  color: color-mix(in srgb, var(--accent) 80%, white);
}

.sp-hud__corner small {
  margin-top: 8px;
  max-width: 280px;
  font-size: 9px;
  letter-spacing: 0.12em;
  line-height: 1.5;
  color: rgba(244, 246, 250, 0.55);
}

.sp-hud__metrics {
  top: 22px;
  right: 22px;
  display: grid;
  grid-template-columns: repeat(4, auto);
  gap: 16px;
  margin: 0;
}

.sp-hud__metrics dt {
  color: rgba(244, 246, 250, 0.45);
  font-size: 10px;
  letter-spacing: 0.14em;
}

.sp-hud__metrics dd {
  margin: 4px 0 0;
  font-size: 13px;
}

.sp-hud__coords {
  left: 22px;
  bottom: 128px;
  margin: 0;
  font-size: 11px;
  letter-spacing: 0.16em;
  line-height: 1.8;
}

.sp-hud__focal {
  right: 22px;
  top: 50%;
  margin: 0;
  padding: 0;
  list-style: none;
  transform: translateY(calc(-50% + (1 - var(--arrive)) * 18px));
  display: grid;
  gap: 18px;
  justify-items: end;
  font-size: 10px;
  letter-spacing: 0.16em;
  color: rgba(244, 246, 250, 0.55);
}

.sp-hud__focal li:first-child {
  color: #f4f6fa;
}

.sp-hud.is-live .sp-hud__ask {
  pointer-events: auto;
}

.sp-hud__ask {
  left: 50%;
  bottom: 22px;
  width: min(720px, calc(100% - 32px));
  transform: translateX(-50%) translateY(calc((1 - var(--arrive)) * 18px));
  display: grid;
  justify-items: center;
  gap: 12px;
  padding: 0;
  pointer-events: auto;
  border: 0;
  background: transparent;
}

.sp-hud__ask.is-awake {
  padding: 16px 18px 14px;
  border: 1px solid color-mix(in srgb, var(--accent) 35%, rgba(244, 246, 250, 0.16));
  border-radius: 28px;
  background: rgba(8, 10, 14, 0.72);
  backdrop-filter: blur(16px);
}

.sp-orb {
  width: 48px;
  height: 48px;
  border: 1px solid color-mix(in srgb, var(--accent) 70%, white);
  border-radius: 50%;
  cursor: pointer;
  background:
    radial-gradient(circle, transparent 58%, color-mix(in srgb, var(--accent) 80%, white) 60% 64%, transparent 66%),
    radial-gradient(
      circle,
      transparent 38%,
      color-mix(in srgb, var(--accent) 55%, transparent) 40% 43%,
      transparent 46%
    );
  animation: sp-breathe 3.6s ease-in-out infinite;
}

.sp-hud__ask input {
  width: min(460px, 100%);
  pointer-events: auto;
  border: 1px solid rgba(244, 246, 250, 0.18);
  border-radius: 999px;
  background: rgba(5, 6, 8, 0.55);
  color: #f4f6fa;
  text-align: center;
  font: inherit;
  letter-spacing: 0.06em;
  padding: 10px 16px;
  outline: none;
  caret-color: var(--accent);
}

.sp-hud__message {
  min-height: 1.2em;
  margin: 0;
  font-size: 12px;
  letter-spacing: 0.04em;
  color: rgba(244, 246, 250, 0.8);
}

.sp-hud__chips {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
}

.sp-hud__chips button {
  pointer-events: auto;
  border: 1px solid rgba(244, 246, 250, 0.16);
  border-radius: 999px;
  background: rgba(5, 6, 8, 0.35);
  color: rgba(244, 246, 250, 0.82);
  font: inherit;
  font-size: 11px;
  letter-spacing: 0.06em;
  padding: 7px 12px;
  cursor: pointer;
}

.sp-hud__chips button.is-on {
  border-color: color-mix(in srgb, var(--accent) 75%, white);
  background: color-mix(in srgb, var(--accent) 16%, rgba(5, 6, 8, 0.8));
  color: #f4f6fa;
}

@keyframes sp-breathe {
  50% {
    opacity: 0.72;
  }
}
</style>
