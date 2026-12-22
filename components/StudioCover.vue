<script setup lang="ts">
import { describeExhibit, genericTitle } from '~/utils/exhibits'
import { readProfile } from '~/composables/useExhibits'

const props = defineProps<{
  item: { slug: string; title: string; summary?: string }
  published?: boolean
  interactive?: boolean
}>()
const emit = defineEmits<{ title: [value: string] }>()
const surface = ref<HTMLCanvasElement>()
const visible = ref(false)
onMounted(() => {
  const observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return
      visible.value = true
      observer.disconnect()
    },
    { rootMargin: '100px' },
  )
  observer.observe(surface.value!)
  onBeforeUnmount(() => observer.disconnect())
})
watchEffect(async (cleanup) => {
  const canvas = surface.value
  if (!visible.value || !canvas) return
  const page = { summary: '', featured: false, updatedAt: 0, ...props.item }
  const controller = new AbortController()
  let cancelled = false
  let release: (() => void) | undefined
  const timer = setTimeout(() => controller.abort(), 2200)
  cleanup(() => {
    cancelled = true
    clearTimeout(timer)
    controller.abort()
    release?.()
  })
  canvas.classList.remove('painted')
  const profile =
    props.published && genericTitle.test(page.title)
      ? await readProfile(page, controller.signal).catch(() => undefined)
      : undefined
  clearTimeout(timer)
  if (cancelled || !canvas.isConnected) return
  const work = describeExhibit(page, profile)
  if (profile) emit('title', work.title)
  const { enqueueCover } = await import('~/utils/web3d/studioCovers')
  if (!cancelled && canvas.isConnected) release = enqueueCover(canvas, work, props.interactive)
})
</script>

<template>
  <canvas ref="surface" :width="interactive ? 800 : 640" :height="interactive ? 500 : 320" aria-hidden="true" />
</template>
<style scoped>
canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0;
  transition:
    opacity 0.4s,
    transform 0.7s cubic-bezier(0.2, 0.75, 0.3, 1);
}
canvas.painted {
  opacity: 1;
}
@media (hover: hover) and (prefers-reduced-motion: no-preference) {
  article:hover canvas {
    transform: scale(1.07);
  }
}
</style>
