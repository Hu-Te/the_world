import * as T from 'three'
import { createExhibitWorld } from './exhibitWorld'
import { createPanorama } from './panorama'
import type { Exhibit, GallerySlot } from '~/utils/exhibits'

export function createGalleryStage(
  canvas: HTMLCanvasElement,
  initial: Exhibit | undefined,
  select: (target?: Exhibit) => void,
  open: (target?: Exhibit) => void,
  slots: GallerySlot[],
  embedded = false,
  onLayout?: (anchors: Record<string, number>) => void,
) {
  const compact = embedded || matchMedia('(pointer: coarse)').matches
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  let work = initial
  const panorama = slots.length ? createPanorama(slots, compact) : undefined
  let world = panorama ? undefined : createExhibitWorld(work, compact)
  const camera = new T.PerspectiveCamera(42, 1, 0.08, 100)
  const life = new AbortController()
  const { signal } = life
  const { clamp, damp, smoothstep } = T.MathUtils
  let width = 1,
    height = 1,
    vertical = false
  let yaw = 0,
    pitch = 0,
    zoom = 1,
    x = 0,
    y = 0
  let angle = 0,
    tilt = 0,
    scale = 1,
    pan = 0,
    lift = 0
  let raf = 0,
    last = 0,
    clock = 0,
    idle = 0,
    flight = 0
  let paused = false,
    entering = false,
    dragging = false
  let pulse = 0
  const touches = new Map<number, T.Vector2>()
  const start = new T.Vector2()
  const base = new T.Vector3(),
    tip = new T.Vector3()
  function onModel(px: number, py: number) {
    if (embedded) return false
    if (panorama) return !!panorama.pick(px, py)
    base.set(0, 0, 0).project(camera)
    tip.set(0, 6.35, 0).project(camera)
    const f = (1 - (2 * py) / height - base.y) / (tip.y - base.y)
    if (work?.theme !== 'winter') {
      const u = (((2 * px) / width - 1 - base.x) * camera.aspect) / (tip.y - base.y)
      return Math.hypot(u, f - 0.5) < 0.46
    }
    return (
      f > 0 && f < 1 && Math.abs((2 * px) / width - 1 - base.x) < ((tip.y - base.y) * (0.38 - 0.31 * f)) / camera.aspect
    )
  }
  function request() {
    if (!raf && !document.hidden && !paused && !signal.aborted) raf = requestAnimationFrame(frame)
  }
  function wake() {
    idle = 0
    request()
  }
  function resize() {
    width = Math.max(1, canvas.clientWidth)
    height = Math.max(1, canvas.clientHeight)
    vertical = embedded ? matchMedia('(max-width: 540px)').matches : width / height <= 0.94
    renderer.setPixelRatio(Math.min(devicePixelRatio, compact ? 1.25 : 1.5, Math.sqrt(2800000 / (width * height))))
    renderer.setSize(width, height, false)
    wake()
  }
  function frame(now: number) {
    raf = 0
    if (document.hidden || paused || signal.aborted) return
    const lowRate = idle > 2 && !entering && !touches.size
    if (lowRate && now - last < 32) {
      request()
      return
    }
    const dt = last ? Math.min(0.06, (now - last) * 0.001) : 1 / 60
    last = now
    idle += dt
    const still = reduced.matches
    if (!still) clock += dt
    const t = still ? 0 : clock
    if (entering) flight = still ? 1 : Math.min(1, flight + dt / 0.79)
    const burst = flight ** 2
    const intro = still || embedded ? 0 : (1 - Math.min(1, clock / 2.25)) ** 3
    const ease = still ? 1 : dt
    angle = damp(angle, yaw, 8, ease)
    tilt = damp(tilt, pitch, 8, ease)
    scale = damp(scale, panorama ? clamp(zoom, 0.74, 1.34) : zoom, 9, ease)
    pan = damp(pan, still ? 0 : x, 4, ease)
    lift = damp(lift, still ? 0 : y, 4, ease)
    const azimuth = angle + intro * 0.43 + pan * (panorama ? 0.08 : 0.28) + 0.04 * Math.sin(t * 0.22)
    const elevation = tilt + intro * 0.17 + lift * (panorama ? 0.02 : 0.1)
    // Leave space for the nebula's outer strands on narrow screens.
    const halfWidth = work ? 2.43 : 3.3
    const distance = (vertical ? 14.8 : 10.95) * scale * (1 - 0.87 * burst)
    camera.fov =
      (vertical ? Math.max(42, T.MathUtils.radToDeg(2 * Math.atan((halfWidth * height) / (width * 14.8)))) : 42) +
      intro * 19
    const target = 2.98
    const away = distance * Math.cos(elevation)
    camera.position.set(
      away * Math.sin(azimuth),
      target - 0.76 + distance * Math.sin(elevation),
      away * Math.cos(azimuth),
    )
    camera.lookAt(0, target, 0)
    const shift = (1 - burst) * (1 - intro * 0.51)
    camera.setViewOffset(
      width,
      height,
      vertical ? 0 : -width * 0.166 * shift,
      vertical ? height * 0.124 * shift : 0,
      width,
      height,
    )
    if (!still) pulse = Math.max(0, pulse - dt / 2.4)
    if (panorama && work) {
      panorama.render(renderer, work, t, dt, burst, intro, angle, tilt, scale, still, pan, lift)
      onLayout?.(panorama.anchors())
    } else if (world) {
      world.update(t, work ? burst : pulse, canvas.height, azimuth, still ? 1 : smoothstep(clock, 0, 1.72))
      renderer.render(world.scene, camera)
    }
    if (flight === 1) {
      open(work)
      return
    }
    if (!still) request()
  }
  function enter(target?: Exhibit) {
    if (target) work = target
    if (!work) {
      pulse = reduced.matches ? (pulse ? 0 : 0.82) : 1
      wake()
      return
    }
    if (entering) return
    entering = true
    wake()
  }
  function reset() {
    yaw = pitch = x = y = 0
    zoom = 1
    wake()
  }
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button !== 0 || entering) return
      canvas.setPointerCapture(e.pointerId)
      touches.set(e.pointerId, new T.Vector2(e.clientX, e.clientY))
      if (touches.size === 1) start.set(e.clientX, e.clientY)
      dragging = touches.size > 1
      wake()
    },
    { signal },
  )
  canvas.addEventListener(
    'pointermove',
    (e) => {
      if (entering) return
      const point = touches.get(e.pointerId)
      if (point) {
        const next = new T.Vector2(e.clientX, e.clientY)
        if (next.distanceTo(start) > 6) dragging = true
        if (touches.size === 2) {
          const other = Array.from(touches.values()).find((p) => p !== point)!
          zoom = clamp((zoom * other.distanceTo(point)) / Math.max(1, other.distanceTo(next)), 0.67, 1.23)
        } else if (dragging) {
          yaw -= (next.x - point.x) * (panorama ? 0.0045 : 0.007)
          pitch = clamp(pitch + (next.y - point.y) * 0.004, panorama ? -0.18 : -0.08, panorama ? 0.38 : 0.44)
        }
        point.copy(next)
      } else if (e.pointerType === 'mouse') {
        x = e.offsetX / width - 0.5
        y = e.offsetY / height - 0.5
        canvas.style.cursor = onModel(e.clientX, e.clientY) ? 'pointer' : 'grab'
        if (panorama) panorama.hover(panorama.pick(e.clientX, e.clientY)?.slug ?? '')
      }
      wake()
    },
    { signal },
  )
  function release(e: PointerEvent) {
    if (!touches.delete(e.pointerId)) return
    if (!dragging && e.type === 'pointerup' && onModel(e.clientX, e.clientY))
      select(panorama?.pick(e.clientX, e.clientY))
    else if (!dragging && e.type === 'pointerup' && panorama) panorama.pulse(e.clientX, e.clientY)
  }
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
    canvas.addEventListener(event, release, { signal })
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey) return
      e.preventDefault()
      zoom = clamp(zoom * Math.exp(e.deltaY * (e.deltaMode ? 0.04 : 0.001)), panorama ? 0.74 : 0.67, panorama ? 1.34 : 1.23)
      wake()
    },
    { passive: false, signal },
  )
  function resume() {
    cancelAnimationFrame(raf)
    raf = last = 0
    wake()
  }
  document.addEventListener('visibilitychange', resume, { signal })
  reduced.addEventListener('change', resume, { signal })
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  return {
    enter,
    reset,
    hover(slug: string) {
      panorama?.hover(slug)
      wake()
    },
    switchTo(next: Exhibit | undefined, lineup: GallerySlot[]) {
      if (panorama) {
        if (entering) return
        panorama.sync(lineup)
        work = next
        wake()
        return
      }
      if (work?.slug === next?.slug && work?.theme === next?.theme && work?.seed === next?.seed) return
      const replacement = createExhibitWorld(next, compact)
      world?.dispose()
      world = replacement
      work = next
      touches.clear()
      entering = dragging = false
      clock = flight = last = angle = tilt = pan = lift = pulse = 0
      scale = 1
      reset()
      if (!reduced.matches) canvas.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 620, easing: 'ease-out' })
    },
    pause(value: boolean) {
      paused = value
      resume()
    },
    dispose() {
      life.abort()
      observer.disconnect()
      cancelAnimationFrame(raf)
      panorama?.dispose()
      world?.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
