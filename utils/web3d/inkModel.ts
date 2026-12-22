import * as T from 'three'

const { sin, cos, PI } = Math
const water = -1.44
const gold = 0xffd387
const ink = 0x122e30

// Each moving part is one indexed mesh. Rings run bottom to top, or stern to bow.
class Carving {
  private positions: number[] = []
  private colors: number[] = []
  private indices: number[] = []
  private tint = new T.Color()

  point(x: number, y: number, z: number, color: T.ColorRepresentation) {
    this.positions.push(x, y, z)
    const c = this.tint.set(color)
    this.colors.push(c.r, c.g, c.b)
  }

  rings(rows: number, sides: number, sample: (u: number, a: number, row: number) => void) {
    for (let i = 0; i <= rows; i++) {
      const start = this.positions.length / 3
      for (let j = 0; j < sides; j++) {
        sample(i / rows, (2 * PI * j) / sides, i)
        if (!i) continue
        const p = start + j,
          q = start + ((j + 1) % sides)
        this.indices.push(p - sides, p, q, p - sides, q, q - sides)
      }
    }
  }

  oval(x: number, y: number, z: number, w: number, h: number, d: number, color: number) {
    this.rings(6, 12, (u, a) => {
      const r = sin(PI * u)
      this.point(x + w * r * cos(a), y - h * cos(PI * u), z + d * r * sin(a), color)
    })
  }

  mesh(lit = true) {
    const geometry = new T.BufferGeometry()
    geometry.setIndex(this.indices)
    geometry.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    geometry.computeVertexNormals()
    // Keep the celadon shadows luminous even in rooms with tinted ambient light.
    const material = lit
      ? new T.ShaderMaterial({
          vertexColors: true,
          vertexShader: `
        varying vec3 pigment, n;
        void main() {
          pigment = color;
          n = normalMatrix * normal;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }`,
          fragmentShader: `
        varying vec3 pigment, n;
        void main() {
          vec3 N = normalize(n);
          vec3 L = normalize(vec3(-.65, .85, .65));
          float diffuse = max(0., dot(N, L));
          float edge = pow(1. - clamp(N.z, 0., 1.), 3.);
          float sheen = pow(max(0., dot(N, normalize(L + vec3(0.,0.,1.)))), 42.);
          vec3 jade = pigment * (vec3(.43,.56,.63) + vec3(.82,.7,.56) * diffuse);
          jade += sqrt(pigment) * (edge * .38 + sheen * .42);
          gl_FragColor = vec4(jade, 1.);
          #include <colorspace_fragment>
        }`,
        })
      : new T.MeshBasicMaterial({ vertexColors: true })
    return new T.Mesh(geometry, material)
  }
}

function ferry() {
  const boat = new Carving()
  boat.rings(28, 12, (u, a) => {
    const x = 2 * u - 1
    const beam = 1 - x ** 4
    boat.point(
      0.47 * x,
      0.057 + 0.105 * x ** 6 + 0.058 * beam * sin(a),
      0.107 * beam * cos(a),
      sin(a) > 0.8 ? gold : 0x552c24,
    )
  })
  // Bamboo hoops over a barrel awning, lantern and a boatman in a straw hat.
  boat.rings(24, 16, (u, a, row) => {
    const rib = row % 6 === 0
    boat.point(-0.275 + 0.325 * u, 0.097 + (rib ? 0.168 : 0.16) * sin(a), 0.108 * cos(a), rib ? gold : 0xa4522b)
  })
  for (const x of [-0.275, 0.05]) boat.oval(x, 0.097, 0, 0.006, 0.16, 0.108, ink)
  boat.oval(-0.28, 0.194, 0.104, 0.035, 0.048, 0.033, 0xff5025)
  boat.oval(0.19, 0.19, 0, 0.04, 0.103, 0.034, 0xb7321d)
  boat.oval(0.19, 0.291, 0, 0.029, 0.034, 0.029, ink)
  boat.rings(2, 12, (u, a) => {
    const r = u === 0.5 ? 0.085 : 0
    boat.point(0.19 + r * cos(a), 0.295 + 0.07 * u ** 2, r * sin(a), gold)
  })
  boat.rings(1, 6, (u, a) =>
    boat.point(0.48 - 0.36 * u + 0.01 * cos(a), -0.028 + 0.398 * u, 0.057 + 0.01 * sin(a), ink),
  )
  return boat.mesh()
}

export function inkModel(seed: number) {
  const group = new T.Group()
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const stone = new Carving()
  // Polished oval pool with a flared foot and two fine gilt inlays.
  const profile = [
    [0, -1.96, ink],
    [1.63, -1.96, ink],
    [1.72, -1.92, gold],
    [1.73, -1.9, gold],
    [1.72, -1.88, 0x123e41],
    [1.89, -1.79, 0x155359],
    [2.12, -1.66, 0x20837e],
    [2.2, -1.54, 0x73caba],
    [2.23, -1.51, gold],
    [2.23, -1.48, gold],
    [2.2, water, 0xdef4dd],
    [2.1, water, 0x78c9bc],
    [1.7, water, 0x4ea9a9],
    [0, water, 0x235660],
  ]
  stone.rings(profile.length - 1, 96, (_, a, i) => {
    const [r, y, tint] = profile[i]
    stone.point(r * cos(a), y, r * 0.62 * sin(a), tint)
  })
  for (let i = 0; i < 62; i++) {
    const z = 0.32 + random() * 0.94
    const x = (random() * 2 - 1) * 1.94 * Math.sqrt(1 - (z / 1.33) ** 2)
    stone.oval(x, water + 0.004, z, 0.03 + random() * 0.13, 0.006, 0.011, Math.abs(x - 0.84) < 0.27 ? gold : 0xbcf3dc)
  }

  const palettes = [
    [0x41828e, 0x7cc4bb, 0xffecc4],
    [0x104e60, 0x32b69b, 0xc2eaad],
    [0x0c3948, 0x138476, 0x8ad69e],
  ]
  // Vertical flutes follow a winding spine. Offset the shoulders and crown of
  // each crag so the ridges interlock rather than reading as concentric cones.
  function peak(x: number, z: number, top: number, w: number, d: number, lean: number, layer: number) {
    const phase = random() * 2 * PI
    const [base, jade, crest] = palettes[layer].map((hex) => new T.Color(hex))
    const tint = new T.Color()
    stone.rings(26, 48, (u, a) => {
      const angle = a + 0.18 * sin(5 * u + phase) + 0.045 * sin(16 * u + phase)
      const vein = 0.5 * sin(7 * angle + phase) + 0.32 * cos(13 * angle + 4 * u) + 0.18 * sin(19 * angle)
      const shoulder = 0.85 + 0.13 * cos(9 * u + phase) + 0.055 * cos(23 * u + phase)
      const r = (1 - u) ** 0.47 * (shoulder + 0.24 * vein + 0.17 * cos(3 * angle))
      const ridge = x + lean * u + 0.15 * w * sin(7 * u + phase)
      const h = u + 0.045 * sin(PI * u) * (sin(3 * a + phase) + vein)
      tint
        .copy(base)
        .lerp(jade, Math.min(1, 0.28 + 0.46 * u + 0.26 * vein))
        .lerp(crest, u ** 9 * 0.88)
        .multiplyScalar(0.91 + 0.29 * vein + random() * 0.12)
      stone.point(ridge + w * r * cos(a), water + (top - water) * h, z + d * r * sin(a), tint)
    })
  }
  peak(-1.16, -0.54, 1.23, 0.61, 0.4, -0.23, 0)
  peak(0.05, -0.63, 1.01, 0.65, 0.36, 0.04, 0)
  peak(0.8, -0.61, 0.54, 0.6, 0.34, 0.22, 0)
  peak(-0.5, -0.19, 2.15, 0.84, 0.61, -0.18, 1)
  peak(-0.95, -0.1, 1.55, 0.53, 0.5, -0.04, 1)
  peak(-1.49, -0.05, 0.66, 0.46, 0.44, -0.14, 1)
  peak(1.13, -0.16, 0.96, 0.73, 0.5, 0.23, 1)
  peak(0.81, 0.07, 0.23, 0.51, 0.38, -0.2, 2)
  peak(1.62, 0.04, 0.14, 0.44, 0.41, 0.09, 2)
  peak(-1.23, 0.42, -0.19, 0.69, 0.37, 0.22, 2)
  peak(1.34, 0.53, -0.74, 0.51, 0.32, -0.13, 2)

  // A windswept pine grows out of the near cliff.
  const bark = 0x482f24
  const trunkX = (u: number) => -1.16 + 0.58 * u + 0.082 * sin(9 * u)
  const trunkZ = (u: number) => 0.47 + 0.19 * u
  stone.rings(20, 8, (u, a) => {
    const r = 0.059 - 0.042 * u
    stone.point(trunkX(u) + r * cos(a), -0.66 + 1.14 * u, trunkZ(u) + r * sin(a), a === PI ? 0xb37a43 : bark)
  })
  for (const [x, y, width, root] of [
    [-1.24, 0.012, 0.27, 0.45],
    [-0.48, 0.205, 0.34, 0.6],
    [-0.96, 0.332, 0.23, 0.75],
    [-0.52, 0.486, 0.27, 0.85],
  ]) {
    const rootY = -0.66 + 1.14 * root
    stone.rings(8, 7, (u, a) => {
      const r = 0.026 * (1 - 0.65 * u)
      stone.point(
        trunkX(root) * (1 - u) + x * u + r * cos(a),
        rootY + (y - rootY) * u ** 2,
        trunkZ(root) * (1 - u) + 0.68 * u + r * sin(a),
        bark,
      )
    })
    for (let j = -4; j <= 4; j++) {
      const h = y + 0.06 * (1 - (j / 4) ** 2) + 0.032 * random()
      stone.oval(
        x + j * width * 0.21,
        h,
        0.62 + 0.14 * random(),
        width * 0.4,
        0.045 + random() * 0.04,
        0.11,
        j % 3 ? 0x135648 : 0x247b51,
      )
    }
  }
  group.add(stone.mesh())

  const sun = new Carving()
  const scarlet = new T.Color(0xe32d19),
    apricot = new T.Color(0xff9851),
    sunset = new T.Color()
  sun.rings(32, 64, (u, a) => {
    const r = 0.64 * sin(PI * u)
    sun.point(
      0.92 + r * cos(a),
      1.36 - 0.64 * cos(PI * u),
      -0.84 + 0.55 * r * sin(a),
      sunset.copy(scarlet).lerp(apricot, (1 - u) ** 1.7),
    )
  })
  group.add(sun.mesh(false))

  // A cloud is a tapered solid with a scalloped upper surface and a trailing wisp.
  function mist(x: number, y: number, z: number, width: number, height: number) {
    const cloud = new Carving()
    const pearl = new T.Color(0xfff5d9),
      shadow = new T.Color(0x91cac2)
    const tint = new T.Color()
    for (const offset of [0, 1]) {
      cloud.rings(46, 12, (u, a) => {
        const r = sin(PI * u) ** 0.72
        const billow = 0.48 + 0.55 * sin(8 * u) ** 2 + 0.35 * cos(14 * u) ** 2
        const h = r * sin(a) * (offset ? 0.16 : sin(a) > 0 ? billow : 0.44)
        cloud.point(
          x + width * (u - 0.5 + 0.16 * offset),
          y + height * (h + 0.3 * sin(7 * u) - 0.72 * offset),
          z + r * 0.16 * cos(a) + 0.07 * offset,
          tint.copy(shadow).lerp(pearl, 0.62 + 0.38 * sin(a)),
        )
      })
    }
    const mesh = cloud.mesh()
    group.add(mesh)
    return mesh
  }
  const clouds = [
    mist(-1.37, 0.85, 0.11, 1.55, 0.102),
    mist(1.09, 0.83, -0.28, 1.62, 0.083),
    mist(0.22, -0.23, 0.36, 2.59, 0.16),
    mist(-0.38, -0.9, 0.51, 2.13, 0.103),
  ]
  const boat = ferry()
  group.add(boat)
  const birds = [
    [0.54, 1.48, 0.14],
    [0.89, 1.62, 0.107],
    [1.15, 1.72, 0.078],
    [0.77, 1.31, 0.081],
  ].map(([x, y, w]) => {
    const gull = new Carving()
    gull.rings(20, 6, (u, a) => {
      const wing = Math.abs(2 * u - 1)
      gull.point(
        x + (2 * u - 1) * w,
        w * (0.44 * sin(2.56 * wing) + 0.117 * (1 - wing) * sin(a)),
        -0.24 + w * (0.35 * wing + 0.17 * (1 - wing) * cos(a)),
        ink,
      )
    })
    const bird = gull.mesh(false)
    bird.position.y = y
    group.add(bird)
    return { bird, y }
  })
  function update(t: number, burst: number) {
    group.rotation.set(0.245, -0.065 + 0.047 * sin(t * 0.24), 0, 'YXZ')
    boat.position.set(0.15 + 0.22 * sin(t * 0.29), water + 0.006 * sin(t * 1.63), 0.93)
    boat.rotation.z = 0.023 * sin(t * 1.51)
    clouds.forEach((cloud, i) => {
      cloud.position.x = 0.098 * sin(t * 0.32 + i * 2) + 0.07 * burst * (i % 2 ? 1 : -1)
      cloud.position.y = 0.023 * cos(t * 0.47 + i) + 0.035 * burst
    })
    birds.forEach(({ bird, y }, i) => {
      bird.position.x = 0.095 * sin(0.48 * t) + 0.032 * i * burst
      bird.position.y = y + 0.03 * sin(0.81 * t + i) + 0.125 * burst
      bird.scale.y = 0.98 + 0.45 * sin(2.96 * t + i * 1.8)
    })
  }
  update(0, 0)
  return { group, update }
}
