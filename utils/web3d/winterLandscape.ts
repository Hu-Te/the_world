import * as T from 'three'
import { lights, polarSky } from '~/shaders/winter'

const tau = Math.PI * 2
const { sin, cos } = Math

// Grow a single vertex-coloured mesh, not a draw call per twig.
export function fir(random: () => number, close: boolean) {
  const positions: number[] = [],
    colors: number[] = []
  const tiers = close ? 23 : 10
  const color = new T.Color()
  for (let i = 0; i < tiers; i++) {
    const f = i / tiers
    const radius = (1 - f) ** 0.88 * 1.92
    const count = Math.floor((close ? 28 : 11) * (1 - f * 0.63))
    for (let j = 0; j < count; j++) {
      const angle = ((j + random() * 0.5) * tau) / count + i * 2.4
      const dx = cos(angle),
        dz = sin(angle)
      const reach = radius * (0.83 + random() * 0.23)
      const y = 0.58 + f * 5.05 + random() * 0.13
      const shade = 0.42 + random() * 0.58
      const breadth = (reach * (close ? 3.8 : 5.2)) / count
      const sprays = close ? 52 : 5
      for (let k = 0; k < sprays; k++) {
        const t = k / sprays
        const r = reach * t
        const base = y + (1 - t) ** 2 * (0.29 + radius * 0.33) + 0.07 * t ** 6
        const spread = breadth * (1 - t * 0.78)
        for (const side of [-1, 1]) {
          const lateral = spread * side * (0.55 + random() * 0.64)
          const tip = Math.min(reach + 0.07, r + spread + 0.11)
          const height = base + random() * 0.09 - 0.105
          const snowy = random() < (close ? 0.17 : 0.31)
          color.setHex(snowy ? (close ? 0xb6dcff : 0x698baa) : close ? 0x146459 : 0x0b223d)
          color.multiplyScalar((0.13 + t * t) * shade)
          const x = dx * r,
            z = dz * r
          positions.push(
            x,
            base,
            z,
            dx * tip - dz * lateral,
            height,
            dz * tip + dx * lateral,
            dx * (r + 0.11),
            base - (close ? 0.057 : 0.33),
            dz * (r + 0.11),
          )
          colors.push(
            color.r * 0.24,
            color.g * 0.24,
            color.b * 0.24,
            color.r,
            color.g,
            color.b,
            color.r * 0.46,
            color.g * 0.46,
            color.b * 0.46,
          )
        }
      }
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  return geometry
}

export function star() {
  const positions: number[] = [],
    colors: number[] = []
  for (let i = 0; i < 10; i++) {
    const a = (i * tau) / 10,
      b = ((i + 1) * tau) / 10
    const r = i % 2 ? 0.147 : 0.336,
      s = i % 2 ? 0.336 : 0.147
    const tint = new T.Color(i % 2 ? 0xffbe4a : 0xfff6bf)
    for (const z of [-0.135, 0.135]) {
      positions.push(0, 0, z, sin(a) * r, cos(a) * r, 0, sin(b) * s, cos(b) * s, 0)
      colors.push(1, 1, 0.82, tint.r, tint.g, tint.b, tint.r, tint.g, tint.b)
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const mesh = new T.Mesh(geometry, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }))
  mesh.position.y = 6.02
  return mesh
}

function terrain(x: number, z: number) {
  const r = Math.hypot(x, z)
  return (
    Math.min(1, r * 0.23) *
      (0.19 * sin(x * 0.79 + z * 0.48) + 0.09 * sin(z * 1.62 - x * 0.33) + 0.24 * cos(z * 0.88 + x * 0.28)) +
    Math.max(0, r - 7) * 0.057
  )
}

export function winterLandscape(compact: boolean, isolated = false, signature = 1701) {
  let seed = (signature % 2147483646) + 1
  function random() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const scene = new T.Scene()
  scene.fog = new T.FogExp2(0x38678d, 0.019)
  const sky = polarSky()
  sky.visible = !isolated
  const crown = star()
  const needles = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
  const tree = new T.Mesh(fir(random, true), needles)
  scene.add(sky, tree, crown)
  const dummy = new T.Object3D()
  const color = new T.Color()
  const wood = new T.MeshPhongMaterial({ shininess: 12 })
  const blocks = new T.InstancedMesh(new T.BoxGeometry(), wood, 512)
  let n = 0
  function box(x: number, y: number, z: number, w: number, h: number, d: number, tint: number, tilt = 0) {
    dummy.position.set(x, y, z)
    dummy.scale.set(w, h, d)
    dummy.rotation.set(0, 0, tilt)
    dummy.updateMatrix()
    blocks.setMatrixAt(n, dummy.matrix)
    blocks.setColorAt(n++, color.setHex(tint))
  }
  box(0, 0.43, 0, 0.24, 1.1, 0.24, 0x51291d)
  const spots: number[] = [],
    tints: number[] = [],
    sizes: number[] = []
  function glow(x: number, y: number, z: number, size: number, flare = 0, order = 0) {
    spots.push(x, y, z)
    tints.push(1, 0.42 + random() * 0.29, 0.09 + random() * 0.19)
    sizes.push(size, random() * tau, flare, order)
  }
  // Follow the branch envelope. Small catenaries hang between the fixing points.
  const path: T.Vector3[] = []
  for (let i = 0; i <= 520; i++) {
    const v = i / 520,
      a = v * tau * 6.25
    const r = 2.03 * (1 - v) ** 0.89 + 0.075
    const y = 0.76 + v * 4.96 + 0.133 * sin(4 * a) * (1 - v * 0.64)
    const x = r * cos(a),
      z = r * sin(a)
    path.push(new T.Vector3(x, y, z))
    glow(x, y, z, (i % 4 ? 0.34 : 0.77) * (0.65 + random() * 0.65), i % 8 ? 0 : 0.8, v)
  }
  const wire = new T.TubeGeometry(new T.CatmullRomCurve3(path), 520, 0.009, 4, false)
  scene.add(new T.Mesh(wire, new T.MeshBasicMaterial({ color: 0xffc263 })))
  const balls = new T.InstancedMesh(
    new T.SphereGeometry(1, 16, 12),
    new T.MeshPhongMaterial({ shininess: 48, specular: 0xffecbc }),
    82,
  )
  for (let i = 0; i < balls.count; i++) {
    const f = (i + 0.3) / balls.count
    const a = i * 2.39996
    const r = (1 - f) ** 0.86 * 1.93 + 0.02
    const y = 0.62 + f * 4.93
    const size = (0.073 + random() * 0.082) * (1 - 0.46 * f)
    dummy.position.set(cos(a) * r, y, sin(a) * r)
    dummy.scale.setScalar(size)
    dummy.updateMatrix()
    balls.setMatrixAt(i, dummy.matrix)
    balls.setColorAt(i, color.setHex(i % 3 ? 0xd41421 : 0xffb139))
    box(dummy.position.x, y + size, dummy.position.z, size * 0.48, size * 0.44, size * 0.48, 0xffc651)
  }
  scene.add(balls)
  for (let i = 0; i < 780; i++) {
    const f = random(),
      a = random() * tau,
      r = (1 - f) ** 0.86 * (1.49 + random() * 0.67)
    glow(cos(a) * r, 0.54 + f * 5.1, sin(a) * r, 0.19 + random() * 0.39, 0, f)
  }
  const beacon = lights([0, 0, 0, 0, 0, 0], [1, 0.68, 0.24, 1, 0.64, 0.22], [2.95, 1, 1, 1, 1.7, 2, 1, 1])
  beacon.material.depthTest = false
  beacon.position.copy(crown.position)
  scene.add(beacon)
  const shadows: number[][] = []
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4,
      r = 1.1 + random() * 0.93
    const x = r * cos(a),
      z = r * sin(a),
      w = 0.32 + random() * 0.38,
      h = 0.2 + random() * 0.36
    const base = terrain(x, z)
    shadows.push([x, z, w])
    const wrapper = [0x9a1325, 0x085256, 0xcc2834, 0xe7ba72][i % 4]
    const ribbon = i % 4 === 3 ? 0xb01829 : 0xffcb67
    box(x, base + h * 0.5, z, w, h, w, wrapper)
    box(x, base + h, z, w + 0.035, 0.065, w + 0.035, wrapper)
    box(x, base + h * 0.5, z, 0.075, h + 0.08, w + 0.04, ribbon)
    box(x, base + h * 0.5, z, w + 0.04, h + 0.08, 0.075, ribbon)
  }

  if (!isolated) {
    // Concentrate vertices around the presents for baked contact shading.
    const snow = new T.PlaneGeometry(90, 90, 180, 180).rotateX(-Math.PI / 2)
    const distribute = (p: number) => p * (0.12 + (0.88 * Math.abs(p)) / 45)
    const vertices = snow.attributes.position
    const shade = []
    for (let i = 0; i < vertices.count; i++) {
      const x = distribute(vertices.getX(i)),
        z = distribute(vertices.getZ(i)),
        r = Math.hypot(x, z)
      vertices.setXYZ(i, x, terrain(x, z), z)
      const pool = Math.exp(-((r - 1.5) ** 2) * 0.6) * (0.87 + 0.13 * sin(x * 4 + z))
      let light = 0.87 + 0.08 * sin(x * 1.7 + z * 2.1) + 0.05 * sin(z * 5.6)
      if (r < 5) {
        for (const [px, pz, w] of shadows) {
          light *= 1 - 0.96 * Math.exp((-((x - px) ** 2 + (z - pz - 0.08) ** 2) * 1.68) / (w * w))
        }
      }
      shade.push((0.14 + pool * 1.35) * light, (0.38 + pool * 0.32) * light, (0.81 - pool * 0.38) * light)
    }
    snow.setAttribute('color', new T.Float32BufferAttribute(shade, 3))
    snow.computeVertexNormals()
    scene.add(new T.Mesh(snow, new T.MeshLambertMaterial({ vertexColors: true })))
    const forest = new T.InstancedMesh(fir(random, false), needles, compact ? 210 : 370)
    for (let i = 0; i < forest.count; i++) {
      const a = i * 2.39996,
        r = 23 + random() * 20
      const x = r * cos(a),
        z = r * sin(a)
      const height = 0.32 + random() ** 2 * 0.86
      dummy.position.set(x, terrain(x, z) - height * 0.69, z)
      dummy.scale.set(height * 0.78, height, height * 0.78)
      dummy.rotation.set(0, a, 0)
      dummy.updateMatrix()
      forest.setMatrixAt(i, dummy.matrix)
    }
    scene.add(forest)
    for (const [x, z] of [
      [-12, -18],
      [-16, -17],
      [-19, -13],
      [7, -20],
      [10, -19],
      [14, 16],
      [-15, 15],
    ]) {
      const y = terrain(x, z)
      box(x, y + 0.26, z, 1.86, 1.6, 1.5, 0x502319)
      box(x, y + 1.19, z, 1, 0.47, 1.5, 0x502319)
      box(x + 0.67, y + 1.29, z, 0.23, 0.87, 0.21, 0x462e28)
      for (const side of [-1, 1]) {
        box(x + side * 0.55, y + 1.18, z, 1.45, 0.16, 1.94, 0xd6eaff, -side * 0.57)
        for (const row of [0, 1]) {
          for (const col of [0, 1]) {
            const wx = x + side * 0.47 + col * 0.135,
              wy = y + 0.42 + row * 0.17
            glow(wx, wy, z + 0.77, 1.66)
            glow(wx, wy, z - 0.77, 0.93)
          }
        }
      }
    }
  }
  blocks.count = n
  const bulbs = lights(spots, tints, sizes)
  const flakes: number[] = [],
    white: number[] = [],
    grains: number[] = []
  for (let i = 0; !isolated && i < (compact ? 1400 : 3000); i++) {
    flakes.push(random() * 32 - 16, random() * 14, random() * 32 - 16)
    white.push(0.8, 0.91, 1)
    grains.push(0.027 + random() ** 3 * 0.072, random() * tau, random() * 0.74, random())
  }
  const snowfall = lights(flakes, white, grains, true)
  snowfall.visible = !isolated
  const moon = new T.DirectionalLight(0xc2e4ff, 1.48)
  moon.position.set(-4, 6, -4)
  const lamp = new T.PointLight(0xffbe61, 21, 7)
  lamp.position.set(-0.65, 2.12, 2.7)
  scene.add(blocks, bulbs, snowfall, moon, lamp, new T.HemisphereLight(0xb5dfff, 0x425080, 1.04))
  return {
    scene,
    crown,
    sky,
    bulbs,
    beacon,
    snowfall,
    lamp,
    dispose() {
      const materials = new Set<T.Material>()
      scene.traverse((obj) => {
        if (obj instanceof T.Mesh || obj instanceof T.Points) {
          obj.geometry.dispose()
          materials.add(obj.material)
          if (obj instanceof T.InstancedMesh) obj.dispose()
        }
      })
      materials.forEach((material) => material.dispose())
    },
  }
}
