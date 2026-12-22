<script setup lang="ts">
import type { Exhibit, GallerySlot } from '~/utils/exhibits'

defineProps<{ slots: GallerySlot[]; selected: string; opening: string; anchors?: Record<string, number> }>()
defineEmits<{ open: [work: Exhibit]; hover: [slug: string] }>()
</script>

<template>
  <div class="lineup" :class="{ trio: slots.length === 3 }" role="group" aria-label="同屏展出的作品" aria-live="polite">
    <div
      v-for="{ work, x } in slots"
      :key="work.slug"
      class="piece"
      :style="{
        '--accent': work.accent,
        left: `${(anchors?.[work.slug] ?? x) * 100}%`,
        width: `${slots.length === 1 ? 88 : slots.length === 2 ? 44 : 29}%`,
      }"
      :class="{ active: work.slug === selected, opening: opening === work.slug }"
    >
      <button
        class="caption"
        :aria-label="`${work.action}：${work.title}`"
        :title="work.name"
        @pointerenter="$emit('hover', work.slug)"
        @pointerleave="$emit('hover', '')"
        @focus="$emit('hover', work.slug)"
        @blur="$emit('hover', '')"
        @click="$emit('open', work)"
      >
        <span class="label">{{ work.label }}</span>
        <span class="title" :class="{ long: work.title.length > 10 }"
          ><span>{{ work.title }}</span>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19 19 5M6 5h13v13" /></svg>
        </span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.lineup {
  position: absolute;
  inset: 0;
  pointer-events: none;
  transition: opacity 0.35s;
}
.piece {
  position: absolute;
  top: 80%;
  translate: -50% 0;
  text-align: center;
  transition:
    left 0.52s cubic-bezier(0.2, 0.85, 0.3, 1),
    top 0.5s,
    scale 0.5s,
    opacity 0.4s;
}
.trio .piece {
  top: 70%;
  scale: 0.86;
}
.trio .active {
  top: 78%;
  scale: 1.14;
}
.piece:not(.active) {
  opacity: 0.58;
  scale: 0.86;
}
.piece.opening {
  scale: 1.28;
}
button {
  cursor: pointer;
  pointer-events: auto;
  background: none;
  border: 0;
  color: white;
}
.caption {
  display: inline-grid;
  max-width: 100%;
  gap: 9px;
  text-shadow: 0 3px 12px #011127;
  padding: 6px;
  animation: appear 0.65s ease-out both;
}
.label {
  font:
    500 clamp(10px, 0.8vw, 14px) Arial,
    sans-serif;
  letter-spacing: 0.25em;
  color: var(--accent);
}
.title {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 14px;
  min-width: 0;
  font:
    500 clamp(23px, min(2.65vw, 4.8vh), 50px)/1.2 'Songti SC',
    serif;
  letter-spacing: 0.1em;
}
.title span,
.label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.title.long {
  font-size: clamp(17px, min(2.12vw, 4vh), 34px);
  letter-spacing: 0.035em;
  gap: 8px;
}
svg {
  flex: none;
  width: 0.48em;
  border: 1px solid color-mix(in srgb, var(--accent) 68%, transparent);
  padding: 0.22em;
  border-radius: 50%;
  fill: none;
  stroke: var(--accent);
  stroke-width: 1.8;
  transition:
    transform 0.3s,
    background 0.3s;
}
.active svg,
.caption:is(:hover, :focus-visible) svg {
  background: var(--accent);
  stroke: #071124;
  box-shadow: 0 0 22px color-mix(in srgb, var(--accent) 39%, transparent);
}
.caption:hover svg {
  transform: translate(3px, -3px);
}
.caption:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 4px;
}
@keyframes appear {
  from {
    opacity: 0;
    transform: translateY(16px);
  }
}
@media (max-aspect-ratio: 94/100) {
  .piece {
    /* The panorama camera frames its exhibits by height, even on tall phones. */
    top: 74%;
  }
  .title {
    font-size: clamp(18px, 5vw, 30px);
    gap: 6px;
  }
  .title.long span {
    white-space: normal;
    overflow-wrap: anywhere;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
  }
  .label {
    font-size: 9px;
    letter-spacing: 0.08em;
  }
}
@media (max-aspect-ratio: 2/3) {
  .piece:not(.active) {
    display: none;
  }
}
@media (max-height: 520px) {
  .piece {
    top: 76%;
  }
  .caption {
    gap: 4px;
  }
  .label {
    display: none;
  }
  .title {
    font-size: 20px;
  }
}
@media (prefers-reduced-motion: reduce) {
  * {
    animation: none !important;
    transition: none !important;
  }
}
</style>
