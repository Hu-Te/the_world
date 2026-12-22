import * as T from 'three'

type Point = [number, number, number]
type Tint = number | T.Color
const tau = Math.PI * 2
const ink = 0x0d0922,
  blue = 0x36eaff,
  pink = 0xff3598

// Independent panel normals keep the coachwork creases sharp. AB → DC is the gradient axis.
class Panels {
  private positions: number[] = []
  private colors: number[] = []
  private indices: number[] = []
  private tint = new T.Color()

  quad(a: Point, b: Point, c: Point, d: Point, from: Tint, to = from, fade = false) {
    const i = this.positions.length / 3
    this.positions.push(...a, ...b, ...c, ...d)
    this.pair(from, 1)
    this.pair(to, fade ? 0 : 1)
    this.indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }

  private pair(color: Tint, alpha: number) {
    const { r, g, b } = this.tint.set(color)
    this.colors.push(r, g, b, alpha, r, g, b, alpha)
  }

  box(x: number, y: number, z: number, w: number, h: number, depth: number, color: Tint) {
    const face = (v: number): Point[] => [
      [x - w / 2, v, z - depth / 2],
      [x + w / 2, v, z - depth / 2],
      [x + w / 2, v, z + depth / 2],
      [x - w / 2, v, z + depth / 2],
    ]
    const a = face(y - h / 2),
      b = face(y + h / 2)
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      this.quad(a[i], a[j], b[j], b[i], color)
    }
    this.quad(a[0], a[1], a[2], a[3], color)
    this.quad(b[0], b[1], b[2], b[3], color)
  }

  halo(center: Point, rx: number, ry: number, color: Tint, ground = false) {
    const [x, y, z] = center
    const edge = (a: number): Point => [
      x + rx * Math.cos(a),
      y + (ground ? 0 : ry * Math.sin(a)),
      z + (ground ? ry * Math.sin(a) : 0),
    ]
    for (let i = 0; i < 48; i++) {
      this.quad(center, center, edge((tau * i) / 48), edge((tau * (i + 1)) / 48), color, color, true)
    }
  }

  mesh<M extends T.Material>(material: M) {
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('color', new T.Float32BufferAttribute(this.colors, 4))
    geometry.setIndex(this.indices)
    if (material instanceof T.MeshPhongMaterial) geometry.computeVertexNormals()
    return new T.Mesh(geometry, material)
  }
}

function sunset(disc: Panels, glow: Panels) {
  const radius = 1.64
  const point = (s: number, y: number, depth = 0): Point => [
    -0.16 + s * radius * Math.sqrt(Math.max(0, 1 - y * y)),
    0.56 + radius * y,
    -2.18 - depth,
  ]
  const tint = (y: number) => new T.Color(0xff7242).lerp(new T.Color(y > 0 ? 0xfff983 : 0xff126d), Math.abs(y))
  // Separate solid slices, with progressively wider gaps toward the horizon.
  for (let i = 0; i <= 10; i++) {
    const top = i ? 0.22 - (i - 1) * 0.122 - i * 0.007 : 1
    const base = 0.22 - i * 0.122
    const start = Math.acos(top),
      end = Math.acos(base)
    const steps = Math.ceil((end - start) * 32)
    const latitude = (k: number) => Math.cos(T.MathUtils.lerp(start, end, k / steps))
    for (let j = 0; j < steps; j++) {
      const a = latitude(j),
        b = latitude(j + 1)
      for (const z of [0, 0.12])
        disc.quad(point(-1, a, z), point(1, a, z), point(1, b, z), point(-1, b, z), tint(a), tint(b))
      for (const s of [-1, 1])
        disc.quad(point(s, a), point(s, b), point(s, b, 0.12), point(s, a, 0.12), tint(b), 0xab1343)
    }
    for (const y of [top, base])
      disc.quad(point(-1, y), point(1, y), point(1, y, 0.12), point(-1, y, 0.12), tint(y), 0x8d133f)
  }
  glow.halo([-0.16, 0.14, -2.32], 2.08, 2.06, 0xff4326)
}

function wheel(body: Panels, neon: Panels, side: number, z: number) {
  const p = (r: number, a: number, x: number): Point => [side * x, 0.39 + r * Math.cos(a), z + r * Math.sin(a)]
  function ring(batch: Panels, x: number, r: number, x2: number, r2: number, color: number) {
    for (let i = 0; i < 32; i++) {
      const a = (i * tau) / 32,
        b = ((i + 1) * tau) / 32
      batch.quad(p(r, a, x), p(r, b, x), p(r2, b, x2), p(r2, a, x2), color)
    }
  }
  ring(body, 0.79, 0.39, 1.085, 0.39, 0x151226)
  ring(body, 1.085, 0.39, 1.13, 0.35, 0x302643)
  ring(body, 1.13, 0.35, 1.13, 0.28, ink)
  ring(neon, 1.13, 0.28, 1.14, 0.262, blue)
  ring(body, 1.14, 0.262, 1.1, 0.225, 0x8262ac)
  ring(neon, 1.1, 0.225, 1.1, 0, 0x170d36)
  for (let i = 0; i < 7; i++) {
    const a = (tau * i) / 7
    neon.quad(
      p(0.054, a, 1.145),
      p(0.054, a + 0.45, 1.145),
      p(0.245, a + 0.55, 1.13),
      p(0.245, a + 0.28, 1.13),
      0x5633a1,
      0xffacdc,
    )
  }
  ring(neon, 1.15, 0.075, 1.15, 0.048, pink)
  ring(body, 1.15, 0.048, 1.15, 0, ink)
}

// Cross sections from tail to nose: z, half-width, shoulder, wheel opening, hood height.
type Section = [number, number, number, number, number]
function coachwork(body: Panels, neon: Panels, side: number) {
  const rows: Section[] = [[-2.09, 1.01, 0.74, 0.16, 0.78]]
  for (const axle of [-1.3, 1.3]) {
    const front = axle > 0
    wheel(body, neon, side, axle)
    rows.push([axle - 0.46, 1.1, 0.77, 0.15, 0.77])
    for (let j = 0; j <= 16; j++) {
      const a = (Math.PI * j) / 16,
        hump = Math.sin(a)
      rows.push([
        axle - 0.46 * Math.cos(a),
        1.1 + 0.05 * hump,
        (front ? 0.77 - (0.14 * j) / 16 : 0.77) + 0.18 * hump,
        0.39 + 0.46 * hump,
        front ? 0.69 + 0.08 * Math.cos(a) : 0.77,
      ])
    }
    rows.push([axle + 0.46, 1.1, front ? 0.63 : 0.77, 0.15, front ? 0.61 : 0.77])
  }
  rows.push([2.09, 0.995, 0.555, 0.16, 0.55])
  function profile([z, w, h, low, hood]: Section): Point[] {
    const x = side * w
    return [
      [0, hood, z],
      [0.69 * x, hood + 0.015, z],
      [0.92 * x, h + 0.04, z],
      [x, h, z],
      [x, h - 0.018, z],
      [x, low, z],
      [x * 0.72, low, z],
    ]
  }
  for (let i = 1; i < rows.length; i++) {
    const a = profile(rows[i - 1]),
      b = profile(rows[i])
    function band(j: number, top: number, base: number, batch = body) {
      batch.quad(a[j], b[j], b[j + 1], a[j + 1], top, base)
    }
    band(0, 0x8623af, 0xff2584)
    band(1, 0xeb1b85, 0xff7cb4)
    band(2, 0xff6cae, 0xb41a87)
    band(3, 0xff91ca, pink, neon)
    band(4, 0xbc178a, 0x291681)
    band(5, 0x462494, ink)
  }
  const x = 1.105 * side
  body.quad([x, 0.66, -0.8], [x, 0.58, 0.56], [x, 0.28, -0.48], [x, 0.25, -0.8], ink, 0x302066)
  for (let i = 0; i < 4; i++) {
    const y = 0.32 + i * 0.082
    neon.quad(
      [x * 1.004, y, -0.8],
      [x * 1.004, y, -0.51 + i * 0.2],
      [x * 1.004, y + 0.02, -0.46 + i * 0.2],
      [x * 1.004, y + 0.02, -0.8],
      0xb137fa,
      blue,
    )
  }
  body.box(x, 0.17, 0, 0.1, 0.12, 1.67, ink)
  neon.box(x, 0.14, 0, 0.115, 0.035, 1.68, blue)
}

function coupe(body: Panels, neon: Panels, glow: Panels) {
  body.box(0, 0.39, 0, 1.66, 0.53, 4.12, ink)
  body.box(0, 1.255, -0.465, 1.32, 0.075, 0.71, 0xe32783)
  neon.box(0, 1.294, -0.12, 1.32, 0.016, 0.035, 0xffabcf)
  // Raked windshield with a hard sunset reflection under the dark roofline.
  const glass = (s: number, f: number, lift = 0): Point => [
    s * (0.65 + 0.22 * f),
    1.28 - 0.51 * f + lift,
    -0.115 + 0.89 * f,
  ]
  neon.quad(glass(-1, 0), glass(1, 0), glass(1, 1), glass(-1, 1), 0x0f1039, 0x762f9a)
  neon.quad(
    glass(-0.87, 0, 0.006),
    glass(-0.24, 0, 0.006),
    glass(-0.62, 1, 0.006),
    glass(-0.94, 1, 0.006),
    0x252468,
    0xfc659d,
  )
  body.quad([-0.66, 1.28, -0.82], [0.66, 1.28, -0.82], [0.9, 0.77, -1.68], [-0.9, 0.77, -1.68], ink)
  for (let i = 0; i < 6; i++) body.box(0, 1.24 - i * 0.074, -0.92 - i * 0.125, 1.4 + i * 0.064, 0.04, 0.115, 0x37205c)
  body.box(0, 1.1, -1.97, 2.31, 0.07, 0.24, ink)
  neon.box(0, 1.14, -1.97, 2.32, 0.016, 0.24, pink)
  body.box(0, 0.45, -2.085, 2.02, 0.59, 0.035, ink)
  body.box(0, 0.35, 2.076, 1.99, 0.4, 0.04, ink)
  body.box(0, 0.146, 2.018, 2.07, 0.085, 0.24, 0x28145a)
  neon.box(0, 0.115, 2.14, 2.055, 0.023, 0.014, blue)
  for (const s of [-1, 1]) {
    coachwork(body, neon, s)
    const p = (x: number, y: number, z: number): Point => [s * x, y, z]
    const a = p(0.66, 1.28, -0.82),
      b = glass(s, 0),
      c = glass(s, 1),
      d = p(0.93, 0.78, -1.68)
    body.quad(a, b, c, d, 0xff71af, 0xdd1785)
    neon.quad(
      p(0.7, 1.232, -0.775),
      p(0.69, 1.232, -0.093),
      p(0.887, 0.825, 0.63),
      p(0.893, 0.825, -1.24),
      0x10133b,
      0x392477,
    )
    neon.quad(
      glass(s, 0, 0.008),
      glass(s * 0.965, 0, 0.008),
      glass(s * 0.965, 1, 0.008),
      glass(s, 1, 0.008),
      0xffb6d6,
      pink,
    )
    body.box(0.72 * s, 0.935, -1.97, 0.064, 0.34, 0.105, ink)
    body.box(1.15 * s, 1.1, -1.97, 0.038, 0.17, 0.29, 0xb51c76)
    body.box(s * 0.98, 0.885, 0.49, 0.34, 0.05, 0.06, ink)
    body.box(s * 1.15, 0.93, 0.49, 0.27, 0.105, 0.148, 0xf33294)
    neon.box(s * 1.15, 0.947, 0.567, 0.23, 0.022, 0.013, blue)
    // Twin hood stripes and the recessed, segmented lamp clusters.
    for (const [z0, h0, z1, h1] of [
      [0.84, 0.783, 1.76, 0.623],
      [1.76, 0.623, 2.09, 0.563],
    ] as const) {
      neon.quad(p(0.07, h0, z0), p(0.07, h1, z1), p(0.265, h1, z1), p(0.265, h0, z0), 0x2a1053, 0x501064)
      neon.quad(p(0.285, h0, z0), p(0.285, h1, z1), p(0.305, h1, z1), p(0.305, h0, z0), 0xff94c2)
    }
    for (let i = 0; i < 5; i++) {
      neon.box(s * (0.31 + i * 0.146), 0.551, -2.11, 0.133, 0.12, 0.02, 0xff1952)
      neon.box(s * (0.31 + i * 0.146), 0.581, -2.123, 0.124, 0.032, 0.01, 0xffccaf)
    }
    neon.quad(
      p(0.24, 0.523, 2.103),
      p(0.966, 0.527, 2.103),
      p(0.914, 0.364, 2.103),
      p(0.32, 0.364, 2.103),
      0xd6ffff,
      0x1479ea,
    )
    for (let i = 0; i < 3; i++) neon.box(s * (0.408 + i * 0.202), 0.454, 2.111, 0.178, 0.092, 0.014, 0xfaffff)
    neon.box(s * 0.958, 0.305, 2.11, 0.058, 0.073, 0.022, 0xff8531)
    glow.halo(p(0.61, 0.45, 2.14), 0.44, 0.3, 0x328bff)
    glow.halo(p(0.61, 0.46, 2.15), 0.46, 0.048, 0x8ffaff)
    neon.quad(p(0, 0.383, 2.111), p(0.103, 0.465, 2.111), p(0.052, 0.465, 2.111), p(0, 0.429, 2.111), pink)
    for (let i = 0; i < 3; i++) body.box(s * (0.17 + i * 0.22), 0.262, 2.11, 0.036, 0.133, 0.05, 0x513373)
    glow.halo(p(0.88, 0.016, 0), 0.59, 1.73, 0x4516e6, true)
  }
}

export function speedModel(seed: number) {
  const group = new T.Group(),
    car = new T.Group()
  car.rotation.set(0.202, 0.77, 0)
  car.position.set(0.025, -1.67, 0)
  group.add(car)
  const solid = () => new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, toneMapped: false })
  const additive = () =>
    new T.MeshBasicMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      forceSinglePass: true,
      toneMapped: false,
    })
  const disc = new Panels(),
    corona = new Panels()
  sunset(disc, corona)
  group.add(disc.mesh(solid()), corona.mesh(additive()))
  const body = new Panels(),
    neon = new Panels(),
    glow = new Panels()
  coupe(body, neon, glow)
  const bloom = glow.mesh(additive())
  car.add(
    body.mesh(
      new T.MeshPhongMaterial({
        vertexColors: true,
        side: T.DoubleSide,
        specular: 0x69567b,
        shininess: 48,
        emissive: 0x090621,
      }),
    ),
    neon.mesh(solid()),
    bloom,
  )

  const trails = new Panels()
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const x = s * (1.23 + i * 0.115)
      trails.quad(
        [x, 0.055, 0],
        [x + 0.029, 0.055, 0],
        [x + 0.029, 0.055, -1],
        [x, 0.055, -1],
        i === 1 ? pink : blue,
        0x6f23fd,
        true,
      )
    }
  }
  const streams = trails.mesh(additive())
  car.add(streams)
  const positions = streams.geometry.getAttribute('position')
  function update(t: number, burst: number) {
    bloom.material.opacity = 0.71 + 0.07 * Math.sin(t * 3.5) + burst * 0.4
    for (let i = 0; i < 6; i++) {
      const progress = T.MathUtils.euclideanModulo(seed * 0.013 + i * 0.381 + t * (0.46 + (i % 3) * 0.13) + burst, 1)
      const length = 0.86 + burst
      const head = 1.58 + length - progress * (3.16 + length)
      const front = Math.min(1.58, head)
      const back = Math.max(-1.58, head - length)
      positions.setZ(i * 4, front)
      positions.setZ(i * 4 + 1, front)
      positions.setZ(i * 4 + 2, back)
      positions.setZ(i * 4 + 3, back)
    }
    positions.needsUpdate = true
  }
  update(0, 0)
  return { group, update }
}
