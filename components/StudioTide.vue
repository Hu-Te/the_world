<script setup lang="ts">
const canvas = ref<HTMLCanvasElement>()
const props = defineProps<{ admin: boolean }>()
onMounted(() => {
  const el = canvas.value!
  const ctx = el.getContext('2d')
  if (!ctx) return
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const life = new AbortController()
  const options = { signal: life.signal }
  let width = 1,
    height = 1,
    frame = 0,
    last = 0,
    t = 0,
    offset = 0,
    target = 0,
    visible = true
  const stars = Array.from({ length: 190 }, () => [Math.random(), Math.random(), Math.random()])
  function draw(now: number) {
    frame = 0
    if (!visible || document.hidden) return
    if (!reduced.matches) frame = requestAnimationFrame(draw)
    if (last && now - last < 48 && frame) return
    t += reduced.matches ? 0 : Math.min(80, now - last) * 0.00048
    last = now
    offset += (target - offset) * 0.1
    const c = ctx!
    c.clearRect(0, 0, width, height)
    c.globalCompositeOperation = 'lighter'
    const gradient = c.createLinearGradient(width * 0.15, 0, width, 0)
    gradient.addColorStop(0, 'transparent')
    gradient.addColorStop(0.34, props.admin ? '#9363fe' : '#347aff')
    gradient.addColorStop(0.58, props.admin ? '#819aff' : '#3addfd')
    gradient.addColorStop(0.76, props.admin ? '#b29dff' : '#94baff')
    gradient.addColorStop(0.87, props.admin ? '#377cfc' : '#7964ff')
    gradient.addColorStop(1, 'transparent')
    c.strokeStyle = gradient
    const at = (x: number, k: number) =>
      height *
      (0.47 +
        0.16 * Math.cos(x * 8 + t * 0.56 + k * 2) +
        0.22 * Math.sin(x * 6.5 - t * 0.39 + k * 2.3) +
        0.09 * Math.sin(x * 16 + k * 4 + t * 0.8) +
        offset * x * 0.07)
    for (let i = 0; i < 66; i++) {
      const k = i / 65
      const haze = i % 9 === 0
      c.lineWidth = haze ? 12 : 0.8
      c.globalAlpha = haze ? 0.022 : 0.095 + 0.1 * Math.sin(3 * k) ** 2
      c.beginPath()
      for (let x = 0.1; x < 1.02; x += 0.008) c.lineTo(x * width, at(x, k))
      c.stroke()
    }
    c.fillStyle = '#c1e6ff'
    for (const [u, v, r] of stars) {
      const x = (u + t * 0.016 * r) % 1
      const y = r > 0.52 ? at(x, v) + Math.sin(t + u * 70) * 13 : height * v
      c.globalAlpha = (0.38 + 0.33 * Math.cos(u * 230 + t * 3)) * Math.min(1, x * 2)
      c.beginPath()
      c.arc(x * width, y, 0.35 + r * 0.95, 0, Math.PI * 2)
      c.fill()
    }
  }
  function start() {
    cancelAnimationFrame(frame)
    last = 0
    frame = requestAnimationFrame(draw)
  }
  const resize = new ResizeObserver(() => {
    const dpr = Math.min(1.5, devicePixelRatio)
    width = el.clientWidth
    height = el.clientHeight
    el.width = Math.round(width * dpr)
    el.height = Math.round(height * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    start()
  })
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    start()
  })
  visibility.observe(el)
  resize.observe(el)
  document.addEventListener('visibilitychange', start, options)
  reduced.addEventListener('change', start, options)
  const hero = el.parentElement
  hero?.addEventListener(
    'pointermove',
    (e) => {
      if (!reduced.matches) target = ((e.clientY - hero.getBoundingClientRect().top) / height) * 2 - 1
    },
    options,
  )
  hero?.addEventListener(
    'pointerleave',
    () => {
      target = 0
    },
    options,
  )
  onBeforeUnmount(() => {
    life.abort()
    resize.disconnect()
    visibility.disconnect()
    cancelAnimationFrame(frame)
  })
})
</script>

<template><canvas ref="canvas" class="tide" aria-hidden="true" /></template>
<style scoped>
.tide {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  mask-image: linear-gradient(transparent, #000 22% 74%, transparent);
}
</style>
