<template>
  <section v-if="project" class="sp-sheet" style="view-transition-name: project-focus">
    <header>
      <p>{{ project.kicker }}</p>
      <h1>{{ project.title }}</h1>
    </header>
    <div class="sp-sheet__body">
      <p>{{ project.summary }}</p>
      <p class="sp-sheet__notes">{{ typed }}</p>
      <ul>
        <li v-for="tag in project.tags" :key="tag">{{ tag }}</li>
      </ul>
    </div>
    <button type="button" @click="emit('close')">{{ copy.exit }}</button>
  </section>
</template>

<script setup lang="ts">
import { onUnmounted, ref, watch } from 'vue'
import { COPY } from '~/data/copy'
import type { PortfolioProject } from '~/types/portfolio'

const props = defineProps<{
  project: PortfolioProject | null
}>()

const emit = defineEmits<{
  close: []
}>()

const copy = COPY
const typed = ref('')
let timer = 0

watch(
  () => props.project,
  (project) => {
    if (typeof window === 'undefined') return
    window.clearInterval(timer)
    typed.value = ''
    if (!project) return
    let index = 0
    timer = window.setInterval(() => {
      index += 1
      typed.value = project.systemNotes.slice(0, index)
      if (index >= project.systemNotes.length) window.clearInterval(timer)
    }, 16)
  },
  { immediate: true },
)

onUnmounted(() => {
  window.clearInterval(timer)
})
</script>

<style scoped>
.sp-sheet {
  position: absolute;
  inset: 0;
  z-index: 5;
  display: grid;
  align-content: end;
  gap: 18px;
  padding: 8vh 8vw 12vh;
  background: linear-gradient(180deg, rgba(5, 6, 8, 0.2), #050608 78%);
  color: #f4f6fa;
  font-family: 'Iowan Old Style', Palatino, serif;
}

.sp-sheet header p,
.sp-sheet__notes,
.sp-sheet li,
.sp-sheet button {
  font-family: 'SFMono-Regular', ui-monospace, monospace;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  font-size: 12px;
}

.sp-sheet h1 {
  margin: 8px 0 0;
  font-size: clamp(40px, 6vw, 84px);
  font-weight: 500;
  line-height: 0.95;
}

.sp-sheet__body {
  max-width: 720px;
  display: grid;
  gap: 14px;
}

.sp-sheet__body p {
  margin: 0;
  font-size: 20px;
  line-height: 1.45;
}

.sp-sheet__notes {
  text-transform: none;
  letter-spacing: 0.02em;
  line-height: 1.6;
  color: rgba(244, 246, 250, 0.78);
}

.sp-sheet ul {
  display: flex;
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.sp-sheet button {
  justify-self: start;
  border: 1px solid #f4f6fa;
  border-radius: 999px;
  background: #f4f6fa;
  color: #050608;
  font-size: 14px;
  cursor: pointer;
  padding: 12px 22px;
  box-shadow: 0 0 22px rgba(244, 246, 250, 0.45);
  animation: sp-sheet-glow 2.4s ease-in-out infinite;
}

.sp-sheet button:hover {
  background: #ffffff;
}

@keyframes sp-sheet-glow {
  50% {
    box-shadow: 0 0 36px rgba(244, 246, 250, 0.75);
  }
}

@media (prefers-reduced-motion: reduce) {
  .sp-sheet button {
    animation: none;
  }
}
</style>
