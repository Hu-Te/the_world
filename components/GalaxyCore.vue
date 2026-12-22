<script setup lang="ts">
import { createGalaxy } from '~/utils/web3d/directoryGalaxy'

const canvas = ref<HTMLCanvasElement>()
const trigger = ref<HTMLButtonElement>()
let core: ReturnType<typeof createGalaxy> | undefined
onMounted(() => {
  core = createGalaxy(canvas.value!, trigger.value!)
})
onBeforeUnmount(() => core?.dispose())
</script>

<template>
  <canvas ref="canvas" aria-hidden="true" />
  <button ref="trigger" class="core" type="button" aria-label="触发星系粒子爆发" @click="core?.burst()" />
</template>

<style scoped>
canvas {
  position: absolute;
  width: 100vw;
  left: 50%;
  top: -32%;
  height: 164%;
  transform: translateX(-50%);
  pointer-events: none;
  mask-image: linear-gradient(transparent, #000 16%, #000 72%, transparent 100%);
}
.share .core {
  position: absolute;
  left: var(--center);
  top: 50%;
  height: 78%;
  aspect-ratio: 1;
  transform: translate(-50%, -50%);
  cursor: crosshair;
  border: none;
  background: transparent;
  border-radius: 50%;
}
@media (prefers-reduced-motion: reduce) {
  .core {
    visibility: hidden;
  }
}
</style>
