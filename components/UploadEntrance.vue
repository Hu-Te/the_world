<script setup lang="ts">
import type { Exhibit } from '~/utils/exhibits'
import type { createGalleryStage } from '~/utils/web3d/winterStage'

const props = defineProps<{ work: Exhibit }>()
const surface = ref<HTMLCanvasElement>()
const failed = ref(false)
let stage: ReturnType<typeof createGalleryStage> | undefined
let observer: IntersectionObserver | undefined
onMounted(async () => {
  try {
    const { createGalleryStage } = await import('~/utils/web3d/winterStage')
    if (!surface.value) return
    stage = createGalleryStage(
      surface.value,
      props.work,
      () => stage?.reset(),
      () => {},
      [],
      true,
    )
    observer = new IntersectionObserver(([entry]) => stage?.pause(!entry.isIntersecting))
    observer.observe(surface.value)
  } catch {
    failed.value = true
  }
})
watch(
  () => props.work,
  (next, _, cleanup) => {
    const timer = setTimeout(() => stage?.switchTo(next, []), 260)
    cleanup(() => clearTimeout(timer))
  },
)
onBeforeUnmount(() => {
  observer?.disconnect()
  stage?.dispose()
})
</script>

<template>
  <figure :style="{ '--accent': work.accent }">
    <canvas ref="surface" aria-label="拖动旋转入口预览" />
    <figcaption>
      <small>{{ work.label }}</small>
      <strong>{{ work.title }}</strong>
      <span>{{ failed ? '此设备无法预览，不影响上传' : '自动生成的 3D 入口 · 拖动旋转' }}</span>
    </figcaption>
  </figure>
</template>

<style scoped>
figure {
  position: relative;
  margin: 16px 0;
  border-radius: 12px;
  overflow: hidden;
  background: #060d23;
}
canvas {
  display: block;
  width: 100%;
  height: clamp(200px, 28vh, 290px);
  cursor: grab;
  touch-action: none;
}
figcaption {
  pointer-events: none;
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
  justify-content: center;
  padding-left: 5%;
  background: linear-gradient(90deg, #020a1cde, transparent 65%);
}
small {
  color: var(--accent);
  letter-spacing: 0.18em;
}
strong {
  font:
    500 clamp(22px, 3.6vw, 38px)/1.25 'Songti SC',
    serif;
  max-width: 44%;
  overflow-wrap: anywhere;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
span {
  font-size: 13px;
  color: #cee0f7;
}
@media (max-width: 540px) {
  canvas {
    height: 245px;
  }
  figcaption {
    justify-content: end;
    align-items: center;
    padding: 0 10px 12px;
    gap: 4px;
    background: linear-gradient(transparent 50%, #020a1c 89%);
  }
  strong {
    max-width: 100%;
    -webkit-line-clamp: 1;
  }
  small {
    display: none;
  }
}
</style>
