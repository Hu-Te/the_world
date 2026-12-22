import * as T from 'three'
import { createExhibitWorld } from './exhibitWorld'
import type { Exhibit } from '~/utils/exhibits'

// A single offscreen renderer services all visible covers, one still per frame.
// Only the currently focused public work can keep a live scene.
// The cards retain only 2D pixels; no uploaded scripts or live iframes run here.
let renderer: T.WebGLRenderer | undefined
let frame = 0
let users = 0
const queue = new Map<HTMLCanvasElement, Exhibit>()
type World = ReturnType<typeof createExhibitWorld>
let active: { canvas: HTMLCanvasElement; work: Exhibit; world?: World; start: number; last: number } | undefined
const camera = new T.PerspectiveCamera(41, 2, 0.1, 100)

function paint(now: number) {
  frame = 0
  const next = queue.entries().next()
  const entry = next.done ? active : { canvas: next.value[0], work: next.value[1] }
  if (!entry) return
  const { canvas, work } = entry
  queue.delete(canvas)
  const live = active?.canvas === canvas ? active : undefined
  if (live && now - live.last < 32) {
    frame = requestAnimationFrame(paint)
    return
  }
  try {
    if (!renderer) {
      renderer = new T.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'low-power' })
    }
    if (renderer.domElement.width !== canvas.width || renderer.domElement.height !== canvas.height)
      renderer.setSize(canvas.width, canvas.height, false)
    camera.aspect = canvas.width / canvas.height
    camera.updateProjectionMatrix()
    const elapsed = live ? (now - live.start) / 1000 : 0
    const winter = work.theme === 'winter'
    camera.position.set(Math.sin(elapsed * 0.75) * 1.3, winter ? 2.12 : 3.5, winter ? 10.6 : 9.8)
    camera.lookAt(0, 3, 0)
    const world = live?.world ?? createExhibitWorld(work, true)
    if (live) {
      live.world = world
      live.last = now
    }
    try {
      world.update(2.7 + elapsed, 0, canvas.height, 0, 1)
      renderer.render(world.scene, camera)
      canvas.getContext('2d')?.drawImage(renderer.domElement, 0, 0)
      canvas.classList.add('painted')
    } finally {
      if (!live) world.dispose()
    }
  } catch {
    // The CSS fallback keeps the title and all actions available without WebGL.
    if (live) stopAnimation(canvas)
  }
  if (queue.size || active) frame = requestAnimationFrame(paint)
}

function stopAnimation(canvas: HTMLCanvasElement) {
  if (active?.canvas !== canvas) return
  active.world?.dispose()
  active = undefined
}

export function enqueueCover(canvas: HTMLCanvasElement, work: Exhibit, interactive = false) {
  users++
  queue.set(canvas, work)
  if (!frame) frame = requestAnimationFrame(paint)
  const link = interactive ? canvas.closest('a') : null
  const events = new AbortController()
  if (link) {
    const options = { signal: events.signal }
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const stop = () => stopAnimation(canvas)
    const visibility = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) stop()
    })
    visibility.observe(link)
    events.signal.addEventListener('abort', () => visibility.disconnect())
    const play = () => {
      if (document.hidden || motion.matches || active?.canvas === canvas) return
      active?.world?.dispose()
      active = { canvas, work, start: performance.now(), last: 0 }
      if (!frame) frame = requestAnimationFrame(paint)
    }
    link.addEventListener(
      'pointerenter',
      (event) => {
        if (event.pointerType === 'mouse') play()
      },
      options,
    )
    link.addEventListener('pointerleave', stop, options)
    link.addEventListener('focus', play, options)
    link.addEventListener('blur', stop, options)
    document.addEventListener('visibilitychange', stop, options)
    motion.addEventListener('change', stop, options)
    if (link.matches(':hover,:focus-visible')) play()
  }
  return () => {
    events.abort()
    stopAnimation(canvas)
    queue.delete(canvas)
    if (--users > 0) return
    cancelAnimationFrame(frame)
    frame = 0
    renderer?.dispose()
    renderer?.forceContextLoss()
    renderer = undefined
  }
}
