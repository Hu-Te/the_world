// The disk is projected once at the display resolution. Only the foreground
// particles and the camera move, so the directory doesn't need another WebGL context.
const turn = 2 * Math.PI
type Brush = CanvasRenderingContext2D

function glow(c: Brush, x: number, y: number, w: number, h: number, color: string) {
  c.save()
  c.translate(x, y)
  c.scale(w, h)
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1)
  g.addColorStop(0, color)
  g.addColorStop(1, 'transparent')
  c.fillStyle = g
  c.fillRect(-1, -1, 2, 2)
  c.restore()
}

function flare(c: Brush, x: number, y: number, s: number) {
  glow(c, x, y, s * 3, s * 3, '#71bcff83')
  glow(c, x, y, s * 0.18, s * 2, '#dcfaff')
  glow(c, x, y, s * 2.6, s * 0.14, '#fff')
  glow(c, x, y, s * 0.55, s * 0.55, '#fff')
}

function disk(c: Brush, random: () => number) {
  c.globalCompositeOperation = 'lighter'
  glow(c, 0, 0, 510, 230, '#323db79c')
  glow(c, -48, -14, 270, 166, '#196ff5ce')
  glow(c, 154, 10, 350, 130, '#8249ff93')
  glow(c, -125, 0, 480, 44, '#148aff94')
  // Project the far side over the dark sphere, then draw the near side across it.
  function rings(front: boolean) {
    for (let i = 0; i < 470; i++) {
      const t = random()
      const r = 124 + 520 * t ** 2
      const offset = (random() - 0.5) * (5 + t * 28)
      const a = front ? 0 : Math.PI
      const noise = random() * turn
      const thickness = random()
      const gradient = c.createLinearGradient(-r, 0, r, 0)
      gradient.addColorStop(0, '#3071f1')
      gradient.addColorStop(0.32, '#75ddff')
      gradient.addColorStop(0.52, '#98acff')
      gradient.addColorStop(0.73, '#b28bff')
      gradient.addColorStop(1, '#6732df')
      c.strokeStyle = gradient
      c.lineWidth = thickness > 0.91 ? 3 + 8 * random() : 0.28 + random() * 0.89
      c.globalAlpha = (thickness > 0.91 ? 0.021 : 0.08) * (0.42 + random()) * (1 - t) ** 0.72
      if (i % 27 === 0) c.globalAlpha *= 3
      c.beginPath()
      const start = a + random() * 0.49
      const end = a + Math.PI - random() * 0.5
      for (let theta = start; theta < end; theta += 0.022) {
        const x = Math.cos(theta) * r
        const z = Math.sin(theta)
        let y = offset + z * (0.127 * r + 2.5 * Math.sin(theta * 6 + noise) + 3 * Math.sin(0.018 * r + theta * 3))
        if (!front) y -= 82 * Math.exp(-((x / 75) ** 2)) * Math.min(1, 190 / r)
        c.lineTo(x, y)
      }
      c.stroke()
    }
    c.globalAlpha = 1
  }
  rings(false)
  c.globalCompositeOperation = 'source-over'
  const core = c.createRadialGradient(8, 2, 15, 0, 0, 95)
  core.addColorStop(0, '#01010a')
  core.addColorStop(0.86, '#060a1d')
  core.addColorStop(0.96, '#122453')
  core.addColorStop(1, '#73bbff')
  c.fillStyle = core
  c.beginPath()
  c.arc(0, 0, 95, 0, turn)
  c.fill()
  c.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 100; i++) {
    c.beginPath()
    const a = random() * turn
    c.strokeStyle = random() > 0.4 ? '#5e8bff' : '#9aecff'
    c.globalAlpha = 0.03 + random() * 0.24
    c.lineWidth = random() * 1.6
    c.arc(0, 0, 95 + random() ** 3 * 20, a, a + random() * 2.4)
    c.stroke()
  }
  c.globalAlpha = 1
  for (let i = 0; i < 130; i++) {
    const a = (i / 130) * turn
    glow(c, 96 * Math.cos(a), 96 * Math.sin(a), 26, 26, a < 1.8 ? '#aa66ff42' : '#399aff56')
  }
  rings(true)
  glow(c, -75, 18, 330, 17, '#48bcffad')
  glow(c, 100, 14, 230, 13, '#bd79ff98')
  glow(c, -110, 9, 180, 3, '#bfeaff')
  glow(c, -98, 8, 78, 70, '#2e94ffbc')
  flare(c, -98, 8, 17)
  flare(c, 91, 18, 6)
  for (let i = 0; i < 21000; i++) {
    const r = 105 + random() ** 1.7 * 530
    const a = random() * turn
    const x = Math.cos(a) * r
    const y = Math.sin(a) * r * 0.147 + (random() - 0.5) * r * 0.48 * random() ** 2
    if (Math.hypot(x, y) < 100) continue
    const size = 0.24 + random() ** 5 * 1.25
    c.globalAlpha = random() * (1 - r / 665)
    c.fillStyle = random() > 0.8 ? '#ffffff' : x > 0 ? '#ba9dff' : '#82ceff'
    c.fillRect(x, y, size, size)
  }
  c.globalAlpha = 1
}

export function createGalaxy(el: HTMLCanvasElement, hit: HTMLButtonElement) {
  const c = el.getContext('2d')
  const plate = document.createElement('canvas')
  const ink = plate.getContext('2d')
  if (!c || !ink) return
  const host = el.parentElement!
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const life = new AbortController()
  const options = { signal: life.signal }
  let seed = 715
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const stars = Array.from({ length: 1050 }, () => ({
    x: rand(),
    y: rand(),
    size: 0.25 + rand() ** 5 * 1.22,
    phase: rand() * turn,
  }))
  const dust = Array.from({ length: 760 }, () => ({ r: 114 + rand() ** 1.6 * 440, a: rand() * turn, k: rand() }))
  let width = 0,
    height = 0,
    scale = 1,
    center = 0,
    frame = 0,
    last = 0,
    time = 0,
    pulse = 0
  let dx = 0,
    dy = 0,
    tx = 0,
    ty = 0,
    visible = true

  const draw = (now: number) => {
    frame = 0
    if (document.hidden || !visible || !width) return
    if (!reduced.matches) frame = requestAnimationFrame(draw)
    if (frame && last && now - last < 31) return
    const elapsed = reduced.matches ? 0 : Math.min(0.06, (now - last) / 1000)
    last = now
    time += elapsed
    pulse = Math.max(0, pulse - elapsed * 0.68)
    dx += (tx - dx) * 0.1
    dy += (ty - dy) * 0.1
    const blast = Math.sin(pulse * Math.PI)
    c.clearRect(0, 0, width, height)
    c.save()
    c.fillStyle = '#b7daff'
    for (const star of stars) {
      c.globalAlpha = 0.48 + 0.38 * Math.cos(time + star.phase)
      const x = star.x * width + dx * 8 * star.size,
        y = star.y * height + dy * 6 * star.size
      if (star.size > 1.44 && star.phase > 4) flare(c, x, y, 3.4)
      else c.fillRect(x, y, star.size, star.size)
    }
    c.globalAlpha = 1
    c.translate(center + dx * 14, height * 0.5 + dy * 7)
    c.rotate(-0.203 + 0.023 * Math.sin(time * 0.44) + dy * 0.04)
    const zoom = scale * (1 + blast * 0.085)
    c.scale(zoom, zoom)
    c.drawImage(plate, -680, -245, 1360, 490)
    c.globalCompositeOperation = 'lighter'
    for (const { r, a, k } of dust) {
      const theta = a + (time * 63) / r
      const travel = blast * (30 + k * 390)
      const x = Math.cos(theta) * (r + travel)
      const y = Math.sin(theta) * (0.16 * r + travel) + (k - 0.5) * 44
      if (Math.hypot(x, y) < 100 && Math.sin(theta) < 0) continue
      c.globalAlpha = 0.36 + 0.32 * Math.sin(time * 1.9 + a * 31) + 0.29 * blast
      c.fillStyle = k > 0.75 ? '#ffe6dd' : '#9acaff'
      if (k > 0.986) flare(c, x, y, 2.8)
      else c.fillRect(x, y, 1 + k * 2, 1 + k)
    }
    c.globalAlpha = 0.7 + 0.25 * Math.sin(time * 1.7)
    glow(c, -94, 10, 132, 6, '#cbf9ff')
    if (blast) glow(c, 0, 0, 330, 255, `rgba(71,144,255,${blast * 0.56})`)
    c.restore()
  }
  function start() {
    cancelAnimationFrame(frame)
    last = 0
    frame = requestAnimationFrame(draw)
  }
  const resize = new ResizeObserver(() => {
    width = el.clientWidth
    height = el.clientHeight
    const dpr = Math.min(devicePixelRatio, 1.6)
    center = hit.getBoundingClientRect().left - el.getBoundingClientRect().left + hit.offsetWidth / 2
    scale = Math.min(height / 460, width / 425)
    el.width = Math.round(width * dpr)
    el.height = Math.round(height * dpr)
    c.setTransform(dpr, 0, 0, dpr, 0, 0)
    const density = scale * dpr
    plate.width = Math.round(1360 * density)
    plate.height = Math.round(490 * density)
    ink.setTransform(density, 0, 0, density, plate.width / 2, plate.height / 2)
    seed = 1024
    disk(ink, rand)
    start()
  })
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    start()
  })
  observer.observe(el)
  resize.observe(el)
  host.addEventListener(
    'pointermove',
    (e) => {
      if (reduced.matches) return
      const bounds = host.getBoundingClientRect()
      tx = ((e.clientX - bounds.left) / bounds.width) * 2 - 1
      ty = ((e.clientY - bounds.top) / bounds.height) * 2 - 1
    },
    options,
  )
  host.addEventListener(
    'pointerleave',
    () => {
      tx = ty = 0
    },
    options,
  )
  document.addEventListener('visibilitychange', start, options)
  reduced.addEventListener(
    'change',
    () => {
      pulse = dx = dy = tx = ty = 0
      start()
    },
    options,
  )
  return {
    burst() {
      if (!reduced.matches) pulse = 1
    },
    dispose() {
      cancelAnimationFrame(frame)
      life.abort()
      resize.disconnect()
      observer.disconnect()
    },
  }
}
