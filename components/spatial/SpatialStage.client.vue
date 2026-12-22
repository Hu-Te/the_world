<template>
  <div ref="stageEl" class="sp-stage">
    <div ref="cssEl" class="sp-css-root" :class="{ 'is-hidden': immersiveId }" />
    <canvas ref="canvasEl" />
    <SpatialHud
      :hud="hud"
      :message="message"
      @ask="ask"
      @select="present"
      @wire="toggleWire"
      @exit="close"
      @chat="chatOpen = !chatOpen"
    />
    <SpatialCustomerService
      v-if="chatOpen"
      :accent="hud.themePrimary"
      :wireframe="hud.wireframe"
      @close="chatOpen = false"
      @focus="aim"
      @fullscreen="open"
      @wire="setWire"
    />
    <ProjectSheet :project="activeProject" @close="close" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import ProjectSheet from '~/components/spatial/ProjectSheet.vue'
import SpatialCustomerService from '~/components/spatial/SpatialCustomerService.vue'
import SpatialHud from '~/components/spatial/SpatialHud.vue'
import { useSpatialEngine } from '~/composables/engine/useSpatialEngine'
import { PORTFOLIO } from '~/data/portfolio'

const stageEl = ref<HTMLElement | null>(null)
const canvasEl = ref<HTMLCanvasElement | null>(null)
const cssEl = ref<HTMLElement | null>(null)
const chatOpen = ref(false)
const { hud, immersiveId, message, attach, close, ask, open, aim, present, toggleWire } = useSpatialEngine()

function setWire(enabled: boolean): void {
  if (hud.value.wireframe !== enabled) toggleWire()
}

const activeProject = computed(() => PORTFOLIO.find((project) => project.id === immersiveId.value) ?? null)

onMounted(() => {
  if (!stageEl.value || !canvasEl.value || !cssEl.value) return
  void attach(stageEl.value, canvasEl.value, cssEl.value)
})
</script>

<style scoped>
.sp-stage {
  position: fixed;
  inset: 0;
  overflow: hidden;
  background: #050608;
  touch-action: none;
}

.sp-css-root,
canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

canvas {
  z-index: 2;
  pointer-events: none;
}

.sp-css-root {
  z-index: 1;
}

.sp-css-root.is-hidden {
  visibility: hidden;
}
</style>

<style>
.sp-css {
  position: absolute;
  inset: 0;
}

.sp-card {
  box-sizing: border-box;
  width: 900px;
  height: 560px;
  padding: 36px;
  display: grid;
  align-content: start;
  gap: 16px;
  pointer-events: auto;
  color: #f4f6fa;
  background: rgba(5, 6, 8, 0.9);
  backface-visibility: hidden;
  border: 1px solid color-mix(in srgb, var(--accent, #f4f6fa) 62%, white);
  outline: 1px solid rgba(244, 246, 250, 0.2);
  outline-offset: 7px;
  box-shadow:
    inset 0 0 0 1px rgba(244, 246, 250, 0.08),
    10px 10px 0 -9px color-mix(in srgb, var(--accent, #f4f6fa) 80%, white),
    -10px -10px 0 -9px color-mix(in srgb, var(--accent, #f4f6fa) 80%, white);
  font-family: 'Iowan Old Style', Palatino, serif;
  overflow: hidden;
}

.sp-card__kicker {
  margin: 0;
  font-family: 'SFMono-Regular', ui-monospace, monospace;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  font-size: 18px;
}

.sp-card__title {
  margin: 0;
  font-size: 54px;
  font-weight: 500;
  line-height: 0.95;
}

.sp-live {
  min-height: 220px;
}
.sp-enter {
  justify-self: start;
  border: 1px solid color-mix(in srgb, var(--accent, #00f0ff) 85%, white);
  border-radius: 999px;
  color: #f4f6fa;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.85);
  font:
    16px ui-monospace,
    monospace;
  letter-spacing: 0.2em;
  cursor: pointer;
  padding: 12px 22px;
  background:
    linear-gradient(105deg, transparent 32%, rgba(255, 255, 255, 0.45) 50%, transparent 68%),
    color-mix(in srgb, var(--accent, #00f0ff) 82%, #050608);
  background-size:
    240% 100%,
    100% 100%;
  background-position:
    130% 0,
    0 0;
  box-shadow:
    0 0 0 1px color-mix(in srgb, var(--accent, #00f0ff) 40%, transparent),
    0 0 22px color-mix(in srgb, var(--accent, #00f0ff) 55%, transparent);
  animation:
    sp-enter-scan 2.2s linear infinite,
    sp-enter-glow 2.2s ease-in-out infinite;
}

.sp-enter::after {
  content: '▸';
  margin-left: 12px;
  color: #f4f6fa;
}

.sp-enter:hover {
  background:
    linear-gradient(105deg, transparent 32%, rgba(255, 255, 255, 0.5) 50%, transparent 68%),
    color-mix(in srgb, var(--accent, #00f0ff) 100%, white);
  background-size:
    240% 100%,
    100% 100%;
}

@keyframes sp-enter-scan {
  to {
    background-position:
      -50% 0,
      0 0;
  }
}

@keyframes sp-enter-glow {
  50% {
    box-shadow:
      0 0 0 1px color-mix(in srgb, var(--accent, #00f0ff) 70%, white),
      0 0 36px color-mix(in srgb, var(--accent, #00f0ff) 85%, transparent);
  }
}

@media (prefers-reduced-motion: reduce) {
  .sp-enter {
    animation: none;
  }
}
</style>
