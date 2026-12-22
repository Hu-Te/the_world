import * as T from 'three'
import { lights, polarSky } from '~/shaders/winter'
import type { Exhibit, GallerySlot } from '~/utils/exhibits'
import { createExhibitWorld } from './exhibitWorld'
import { fir } from './winterLandscape'

// A shared hall. Works stand at different depths, and the camera walks through it.
export function createPanorama(initial: GallerySlot[], compact: boolean) {
  const scene = new T.Scene()
  scene.fog = new T.FogExp2(0x07101f, 0.028)
  const sky = polarSky()
  const eye = new T.PerspectiveCamera(48, 1, 0.1, 120)
  const trees = new T.InstancedMesh(
    fir(Math.random, false),
    new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
    compact ? 95 : 230,
  )
  const pose = new T.Object3D()
  for (let i = 0; i < trees.count; i++) {
    const h = 0.45 + Math.random() ** 2 * 0.45
    pose.position.set((Math.random() - 0.5) * 80, 1.15, -10 - Math.random() * 16)
    pose.scale.set(h * 0.83, h, h * 0.83)
    pose.rotation.y = i
    pose.updateMatrix()
    trees.setMatrixAt(i, pose.matrix)
  }
  const positions: number[] = [],
    colors: number[] = [],
    flakes: number[] = []
  for (let i = 0; i < (compact ? 900 : 1800); i++) {
    positions.push((Math.random() - 0.5) * 28, Math.random() * 9, 8 - Math.random() * 30)
    colors.push(0.62, 0.78, 1)
    flakes.push(0.02 + Math.random() ** 3 * 0.07, Math.random() * 6.28, Math.random(), Math.random())
  }
  const dust = lights(positions, colors, flakes, true)
  const pads = Array.from({ length: 3 }, () => new T.Vector4())
  const floor = new T.Mesh(
    new T.PlaneGeometry(80, 80, 1, 1).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      transparent: true,
      uniforms: {
        time: { value: 0 },
        ripple: { value: new T.Vector3() },
        focus: { value: new T.Color('#9bafff') },
        pads: { value: pads },
        eye: { value: new T.Vector3() },
      },
      vertexShader: `
        varying vec3 world;
        void main(){
          world = (modelMatrix * vec4(position, 1.)).xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }`,
      fragmentShader: `
        uniform float time;
        uniform vec3 ripple, focus, eye;
        uniform vec4 pads[3];
        varying vec3 world;
        float hash(vec2 p){
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        void main(){
          float dist = length(world.xz);
          float fade = 1. - smoothstep(10., 36., dist);
          vec3 view = normalize(eye - world);
          float fresnel = pow(1. - max(view.y, 0.), 2.4);
          float grain = hash(floor(world.xz * 7.));
          float ring = abs(length(world.xz - ripple.xy) - ripple.z);
          float wave = exp(-ring * 2.4) * smoothstep(8., 0., ripple.z);
          vec3 col = mix(vec3(0.012, 0.02, 0.045), vec3(0.03, 0.055, 0.1), fresnel);
          col += vec3(0.04, 0.07, 0.12) * grain * 0.35;
          col += vec3(0.45, 0.7, 1.) * wave * 0.55;
          for (int i = 0; i < 3; i++) {
            vec4 pad = pads[i];
            if (pad.w <= 0.) continue;
            float d = length(world.xz - pad.xy) / pad.z;
            float pool = exp(-d * d * 1.6);
            float rim = exp(-abs(d - 1.) * 8.);
            col += focus * pool * 0.16 * pad.w;
            col += vec3(0.7, 0.86, 1.) * rim * 0.22 * pad.w;
            col *= 1. - 0.35 * exp(-d * d * 2.4);
          }
          float horizon = exp(-dist * 0.045);
          col += vec3(0.05, 0.1, 0.18) * horizon;
          gl_FragColor = vec4(col, fade * 0.96);
        }`,
    }),
  )
  floor.position.y = 0
  const beam = new T.Mesh(
    new T.CylinderGeometry(0.18, 1.35, 7.2, 20, 1, true),
    new T.MeshBasicMaterial({
      color: 0x9fd4ff,
      transparent: true,
      opacity: 0.07,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
    }),
  )
  beam.position.y = 3.6
  const plinths = pads.map(() => {
    const disc = new T.Mesh(
      new T.CylinderGeometry(1.55, 1.72, 0.07, 48),
      new T.MeshBasicMaterial({ color: 0x102033, transparent: true, opacity: 0.92 }),
    )
    const rim = new T.Mesh(
      new T.TorusGeometry(1.58, 0.018, 8, 64),
      new T.MeshBasicMaterial({ color: 0x9fd4ff, transparent: true, opacity: 0.55 }),
    )
    rim.rotation.x = Math.PI / 2
    rim.position.y = 0.04
    const group = new T.Group()
    group.add(disc, rim)
    group.visible = false
    scene.add(group)
    return group
  })
  scene.add(sky, trees, floor, dust, beam)

  const worlds = new Map<string, ReturnType<typeof createExhibitWorld>>()
  const emphasis = new Map<string, number>()
  const marks = new Map<string, { x: number; y: number; r: number }>()
  const stance = new Map<string, { x: number; z: number; s: number }>()
  let slots = initial
  let hover = ''
  let rippleAt = 0
  const ripple = floor.material.uniforms.ripple.value as T.Vector3
  function sync(next: GallerySlot[]) {
    slots = next
    for (const [slug, world] of worlds) {
      if (slots.some((s) => s.work.slug === slug)) continue
      world.dispose()
      worlds.delete(slug)
      emphasis.delete(slug)
      marks.delete(slug)
      stance.delete(slug)
    }
    for (const { work } of slots) {
      if (!worlds.has(work.slug)) worlds.set(work.slug, createExhibitWorld(work, true, true))
    }
    const winter = slots.every((s) => s.work.theme === 'winter')
    trees.visible = winter
    hover = ''
  }
  sync(initial)
  let width = 1
  let height = 1
  function standOn(work: Exhibit, scale: number) {
    if (work.theme === 'winter' && !work.form) return 0.08
    const extent = work.form === 'crystal' ? 1.92 : work.form === 'knot' ? 1.72 : 2.15
    return 0.16 - (3 - extent) * scale
  }
  function pick(x: number, y: number) {
    let best: Exhibit | undefined
    let score = Infinity
    for (const { work } of slots) {
      const mark = marks.get(work.slug)
      if (!mark) continue
      const d = Math.hypot(x - mark.x, y - mark.y)
      if (d < mark.r && d < score) {
        score = d
        best = work
      }
    }
    return best
  }
  function render(
    renderer: T.WebGLRenderer,
    active: Exhibit,
    t: number,
    dt: number,
    burst: number,
    intro: number,
    angle: number,
    tilt: number,
    zoom: number,
    still: boolean,
    lookX = 0,
    lookY = 0,
  ) {
    const canvas = renderer.domElement
    width = canvas.clientWidth
    height = canvas.clientHeight
    const aspect = width / Math.max(1, height)
    eye.aspect = aspect
    eye.fov = slots.length === 1 ? Math.max(48, T.MathUtils.radToDeg(2 * Math.atan(0.213 / aspect))) : 48
    const dolly = T.MathUtils.clamp(zoom, 0.72, 1.28)
    const dist = (aspect < 0.94 ? 12.8 : 11.3) * dolly * (1 + intro * 0.18) * (1 - burst * 0.72)
    const yaw = angle + lookX * 0.28
    const pitch = tilt + lookY * 0.12
    const target = new T.Vector3(lookX * 0.45, 1.85, burst * 1.4)
    if (burst > 0) {
      const mark = marks.get(active.slug)
      if (mark) target.x += ((mark.x / width) * 2 - 1) * 2.2 * burst
    }
    eye.position.set(Math.sin(yaw) * dist, 1.72 + pitch * 1.8, Math.cos(yaw) * dist)
    eye.lookAt(target.x, 2.15, target.z)
    floor.material.uniforms.eye.value.copy(eye.position)
    eye.updateProjectionMatrix()
    // Project labels and hit targets with this frame's view, including single-frame reduced motion.
    eye.updateMatrixWorld()
    sky.position.copy(eye.position)
    sky.material.uniforms.time.value = t
    dust.material.uniforms.time.value = t
    dust.material.uniforms.pixels.value = canvas.height
    floor.material.uniforms.time.value = t
    floor.material.uniforms.focus.value.lerp(new T.Color(active.accent), still ? 1 : 1 - Math.exp(-dt * 3))
    if (rippleAt > 0) {
      rippleAt += dt
      ripple.z = rippleAt * 7.5
      if (rippleAt > 1.15) rippleAt = 0
    } else ripple.z = 0

    const activeIndex = Math.max(
      0,
      slots.findIndex((slot) => slot.work.slug === active.slug),
    )
    const narrow = aspect < 0.94
    slots.forEach(({ work }, i) => {
      const selected = active.slug === work.slug
      const goal = selected ? 1 : hover === work.slug ? 0.45 : 0
      const k = T.MathUtils.damp(emphasis.get(work.slug) ?? goal, goal, 6, still ? 1 : dt)
      emphasis.set(work.slug, k)
      const world = worlds.get(work.slug)
      if (!world) return
      const side = i < activeIndex ? -1 : 1
      const rank = Math.abs(i - activeIndex)
      const sideOffset = narrow ? 3.35 : 5.35 + rank * 0.25
      const goalX = selected ? (slots.length === 2 ? (activeIndex === 0 ? -1.65 : 1.65) : 0) : side * sideOffset
      const goalZ = (selected ? 1.35 : -2.4 - rank * 0.5) + k * (selected ? 0 : 0.3) - intro * 1.2
      const goalS =
        (work.theme === 'winter' && !work.form ? (selected ? 0.62 : 0.42) : selected ? 0.74 : 0.48) *
        (1 + (selected ? burst * 0.28 : 0))
      // A jump in the index can swap the side of a background piece. Don't fly it through the centre.
      const last = stance.get(work.slug)
      const held =
        !last || still || Math.abs(last.x - goalX) > sideOffset * 1.5 ? { x: goalX, z: goalZ, s: goalS } : last
      held.x = T.MathUtils.damp(held.x, goalX, 4.8, dt)
      held.z = T.MathUtils.damp(held.z, goalZ, 4.8, dt)
      held.s = T.MathUtils.damp(held.s, goalS, 4.8, dt)
      stance.set(work.slug, held)
      const lane = held.x
      const depth = held.z
      const scale = held.s
      world.scene.position.set(lane, standOn(work, scale), depth)
      world.scene.scale.setScalar(scale)
      world.scene.rotation.y = lookX * 0.1 + (selected ? -0.18 : side * 0.42)
      pads[i].set(lane, depth, selected ? 2.4 : 1.3, selected ? 1 : 0.28)
      const tidal = work.theme === 'ocean' && !work.form
      const center = tidal ? world.scene.position.y + 3.27 * scale : work.theme === 'winter' && !work.form ? 2.3 : 2.05
      const anchor = new T.Vector3(lane, center, depth)
      const radius = tidal
        ? (2.32 * scale * height * eye.projectionMatrix.elements[5]) / (2 * eye.position.distanceTo(anchor))
        : (selected ? 0.24 : 0.14) * Math.min(width, height) * (1 + k * 0.12)
      anchor.project(eye)
      marks.set(work.slug, {
        x: (anchor.x * 0.5 + 0.5) * width,
        y: (-anchor.y * 0.5 + 0.5) * height,
        r: radius,
      })
    })
    for (let i = slots.length; i < 3; i++) {
      pads[i].w = 0
      if (plinths[i]) plinths[i].visible = false
    }

    const focusMark = marks.get(active.slug)
    const focusWorld = worlds.get(active.slug)
    if (focusWorld) {
      beam.position.x = focusWorld.scene.position.x
      beam.position.z = focusWorld.scene.position.z
      beam.material.color.set(active.accent)
      beam.material.opacity = 0.08 + 0.06 * (emphasis.get(active.slug) ?? 1)
    }
    beam.visible =
      !!focusMark && !['ocean', 'rift', 'bloom', 'butterfly', 'speed', 'island', 'ink'].includes(active.theme)

    renderer.autoClear = true
    renderer.render(scene, eye)
    renderer.autoClear = false
    for (const { work } of slots) {
      const world = worlds.get(work.slug)
      if (!world) continue
      const selected = active.slug === work.slug
      world.update(
        t,
        selected ? burst : 0,
        canvas.height * (work.stardust ? 1.2 : 0.95),
        yaw + world.scene.rotation.y,
        1 - intro,
      )
      renderer.render(world.scene, eye)
    }
    renderer.autoClear = true
  }
  return {
    sync,
    render,
    pick,
    anchors() {
      const next: Record<string, number> = {}
      for (const { work } of slots) {
        const mark = marks.get(work.slug)
        if (mark) next[work.slug] = mark.x / width
      }
      return next
    },
    hover(slug: string) {
      hover = slug
    },
    pulse(x: number, y: number) {
      const ndc = new T.Vector3((x / width) * 2 - 1, -(y / height) * 2 + 1, 0.4).unproject(eye)
      const dir = ndc.sub(eye.position).normalize()
      const hit = eye.position.y / Math.max(0.001, -dir.y)
      ripple.x = eye.position.x + dir.x * hit
      ripple.y = eye.position.z + dir.z * hit
      rippleAt = 0.001
    },
    dispose() {
      worlds.forEach((w) => w.dispose())
      for (const obj of [sky, trees, floor, dust, beam]) {
        obj.geometry.dispose()
        obj.material.dispose()
      }
      for (const plinth of plinths) {
        plinth.traverse((obj) => {
          if (obj instanceof T.Mesh) {
            obj.geometry.dispose()
            obj.material.dispose()
          }
        })
      }
      trees.dispose()
    },
  }
}
