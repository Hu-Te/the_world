import * as T from 'three'

const TAU = Math.PI * 2

// 将每个面的明暗烘进顶点色，展厅切换灯光时仍能读清小尺寸的屋檐和帆格。
function batch() {
  const positions: number[] = []
  const colors: number[] = []
  const cube = new T.BoxGeometry()
  const frame = new T.Matrix4()
  const matrix = new T.Matrix4()
  const sun = new T.Vector3(-0.52, 0.81, 0.48).normalize()
  const normal = new T.Vector3()
  const color = new T.Color()
  const triangle = new T.Triangle()
  const corners = [triangle.a, triangle.b, triangle.c]

  function place(x = 0, y = 0, z = 0, yaw = 0, scale = 1, roll = 0) {
    frame
      .makeRotationFromEuler(new T.Euler(0, yaw, roll))
      .scale(new T.Vector3(scale, scale, scale))
      .setPosition(x, y, z)
  }

  function stamp(shape: T.BufferGeometry, tint: number) {
    matrix.premultiply(frame)
    const points = shape.getAttribute('position')
    const index = shape.getIndex()
    for (let i = 0; i < (index?.count ?? points.count); i += 3) {
      for (let j = 0; j < 3; j++)
        corners[j].fromBufferAttribute(points, index?.getX(i + j) ?? i + j).applyMatrix4(matrix)
      const light = triangle.getNormal(normal).dot(sun)
      color.setHex(tint).multiplyScalar(0.54 + 0.61 * Math.max(0, light) + 0.15 * Math.min(0, light))
      for (const p of corners) {
        positions.push(p.x, p.y, p.z)
        colors.push(color.r, color.g, color.b)
      }
    }
  }

  // 方块以中心定位，锥台以底面定位。
  function box(x: number, y: number, z: number, w: number, h: number, d: number, tint: number, roll = 0) {
    matrix
      .makeRotationZ(roll)
      .scale(new T.Vector3(w, h, d))
      .setPosition(x, y, z)
    stamp(cube, tint)
  }
  function taper(x: number, y: number, z: number, bottom: number, top: number, h: number, tint: number, sides = 7) {
    matrix.makeTranslation(x, y + h / 2, z)
    stamp(new T.CylinderGeometry(top, bottom, h, sides, Math.PI / sides), tint)
  }
  function mesh() {
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    return new T.Mesh(geometry, new T.MeshBasicMaterial({ vertexColors: true }))
  }
  return { box, taper, place, mesh }
}

export function islandModel(seed: number) {
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const pick = <V>(items: V[]) => items[Math.floor(random() * items.length)]
  const group = new T.Group()
  const land = batch()
  const { box, taper, place } = land
  const grass = [0x99d951, 0xb3df59, 0xa2d94a, 0x8ed454]
  const stone = [0xb39a91, 0xa58d97, 0x958999, 0x98839a]
  const timber = 0x8e452b
  const water = [0x29c4ed, 0x67f6ff, 0x26dfec, 0x37abef]
  const lawn = 0.22
  const cell = 0.32
  const rows = [3, 4, 5, 6, 6, 6, 5, 4, 3]

  // 后坡抬高风车，前岸留出两格连续水面。石柱向岛心逐层收尖。
  rows.forEach((span, row) => {
    const z = (row - 4) * cell
    for (let i = -span; i <= span; i++) {
      const x = i * cell
      const stream = (i === 0 || i === 1) && row > 0
      const y = stream ? 0.17 : lawn + Math.max(0, 4 - row) * 0.12
      const depth = Math.max(0, 1 - Math.hypot(x / 2.18, z / 1.56))
      const foot = -0.38 - 0.92 * depth - random() * 0.24
      const tip = Math.max(-2.1, foot - 0.22 - depth * 0.42 - random() * 0.2)
      box(x, (foot + y - 0.2) / 2, z, cell, y - 0.2 - foot, cell, pick(stone))
      taper(x, tip, z, 0.028, 0.216, foot - tip + 0.09, pick([0x77678a, 0x665b81, 0x887699]), 5)
      box(x, y - 0.14, z, cell, 0.12, cell, stream ? 0x287796 : 0xc98b53)
      box(x, y - 0.04, z, cell, 0.08, cell, stream ? 0x2adbe6 : pick(grass))
      if (stream) {
        box(x + random() * 0.16 - 0.08, y + 0.004, z, 0.026, 0.009, 0.16, 0xb9ffff)
        continue
      }
      if (Math.abs(i) > (rows[row + 1] ?? -1)) {
        for (let j = -1; j <= 1; j++) {
          const h = 0.08 + random() * 0.32
          box(x + j * 0.095, y - h / 2 - 0.03, z + 0.16, 0.096, h, 0.054, pick([0x5ebd51, 0x88d04a, 0x339a66]))
        }
      }
      if (row >= 6 && random() < 0.48) {
        for (let j = 0; j < 4; j++) {
          const px = x + random() * 0.25 - 0.125
          const pz = z + random() * 0.2 - 0.1
          box(px, y + 0.04, pz, 0.014, 0.08, 0.014, 0x478c39)
          box(px, y + 0.09, pz, 0.05, 0.046, 0.048, pick([0xfff5d5, 0xff6755, 0xffcd29]))
        }
      }
    }
  })
  for (const side of [-1, 1]) {
    taper(side * 2.08, -0.99, 0, 0.025, 0.17, 0.29, 0x94849d, 6)
    taper(side * 2.08, -0.7, 0, 0.17, 0.17, 0.05, 0x99da59, 6)
    taper(side * 1.68, -1.22, 0.35, 0.01, 0.091, 0.16, 0x908194, 5)
  }

  // 松林沿两翼与后脊排列，避开风车和屋顶的轮廓。
  for (const [i, row, h] of [
    [-6, 4, 0.81],
    [-5, 3, 1.18],
    [-4, 1, 0.93],
    [-3, 0, 0.79],
    [0, 0, 0.73],
    [2, 0, 1.09],
    [3, 1, 0.78],
    [4, 1, 1.22],
    [5, 2, 0.83],
    [6, 4, 1.02],
    [5, 6, 0.68],
    [3, 7, 0.45],
    [-3, 7, 0.37],
  ]) {
    place(i * cell, lawn + Math.max(0, 4 - row) * 0.12, (row - 4) * cell, random() * TAU, h)
    const pine = pick([
      [0x116459, 0x158f65, 0x42bf77],
      [0x286e46, 0x52a841, 0x89d044],
      [0x185966, 0x188679, 0x29bc94],
    ])
    taper(0, 0, 0, 0.24, 0.24, 0.009, 0x65ab46)
    box(0, 0.18, 0, 0.1, 0.36, 0.1, timber)
    pine.forEach((c, j) => taper(0, 0.16 + j * 0.19, 0, 0.27 - j * 0.045, 0, 0.46, c))
  }

  function cottage(x: number, z: number, yaw: number, size: number) {
    place(x, lawn, z, yaw, size)
    box(0, 0.06, 0, 0.81, 0.12, 0.72, 0xb78963)
    box(0, 0.34, 0, 0.76, 0.49, 0.68, 0xffecb9)
    box(0, 0.58, 0, 0.535, 0.535, 0.68, 0xffecb9, Math.PI / 4)
    for (const side of [-1, 1]) {
      box(side * 0.35, 0.35, 0.35, 0.05, 0.49, 0.04, timber)
      box(side * 0.39, 0.36, 0, 0.04, 0.25, 0.23, timber)
      box(side * 0.41, 0.36, 0, 0.02, 0.19, 0.17, 0xffca51)
      const slope = (-side * Math.PI) / 4
      box(side * 0.227, 0.757, 0, 0.69, 0.083, 0.87, 0xf54b32, slope)
      box(side * 0.227, 0.736, 0.432, 0.7, 0.055, 0.04, 0xa13328, slope)
      for (let j = 1; j < 5; j++) box(side * j * 0.105, 1.05 - j * 0.105, 0, 0.044, 0.031, 0.86, 0xff8049, slope)
    }
    box(0, 1.029, 0, 0.089, 0.064, 0.9, 0xff824a)
    box(0.22, 0.935, -0.16, 0.13, 0.36, 0.14, 0xb7583c)
    box(0.22, 1.12, -0.16, 0.17, 0.062, 0.18, 0xffddaa)
    box(-0.154, 0.29, 0.36, 0.25, 0.4, 0.05, timber)
    box(-0.154, 0.27, 0.39, 0.18, 0.34, 0.028, 0x23878c)
    box(-0.154, 0.058, 0.43, 0.32, 0.1, 0.2, 0xffc88b)
    for (const [px, py, w] of [
      [0.155, 0.36, 0.2],
      [0, 0.69, 0.13],
    ]) {
      box(px, py, 0.355, w + 0.05, w + 0.05, 0.045, timber)
      box(px, py, 0.38, w, w, 0.022, 0xffce52)
      box(px, py, 0.397, w, 0.017, 0.02, timber)
      box(px, py, 0.397, 0.017, w, 0.02, timber)
    }
  }
  cottage(1.07, 0.15, -0.36, 0.97)
  cottage(-1.34, 0.51, 0.31, 0.69)

  const millX = -0.72
  const millY = lawn + 0.24
  place(millX, millY, -0.64)
  taper(0, 0, 0, 0.38, 0.35, 0.12, 0xb48364, 10)
  taper(0, 0.1, 0, 0.34, 0.22, 1.02, 0xfff2d2, 10)
  taper(0, 1.06, 0, 0.29, 0.29, 0.065, timber, 10)
  taper(0, 1.125, 0, 0.34, 0.05, 0.33, 0xff5432, 10)
  taper(0, 1.455, 0, 0.054, 0.014, 0.08, 0xffbf38)
  box(0, 0.27, 0.31, 0.21, 0.38, 0.066, timber)
  box(0, 0.25, 0.35, 0.15, 0.32, 0.03, 0x287b87)
  taper(0, 0.525, 0, 0.41, 0.41, 0.055, timber, 10)
  taper(0, 0.69, 0, 0.39, 0.39, 0.025, 0xb26131, 10)
  for (let j = 0; j < 10; j++) {
    const a = (j * TAU) / 10
    box(Math.sin(a) * 0.38, 0.63, Math.cos(a) * 0.38, 0.028, 0.17, 0.028, timber)
  }
  box(0, 0.99, 0.32, 0.1, 0.1, 0.36, timber)

  const rotor = batch()
  for (let i = 0; i < 4; i++) {
    rotor.place(0, 0, 0, 0, 1, (i * Math.PI) / 2)
    rotor.box(0.075, 0.495, 0, 0.15, 0.49, 0.028, 0xfff5ca)
    rotor.box(0, 0.38, 0.022, 0.042, 0.76, 0.041, timber)
    rotor.box(0.148, 0.495, 0.02, 0.018, 0.5, 0.022, 0xc6743e)
    for (let j = 0; j <= 4; j++) rotor.box(0.075, 0.25 + 0.122 * j, 0.029, 0.18, 0.016, 0.02, 0xb76336)
  }
  rotor.box(0, 0, 0.04, 0.16, 0.16, 0.11, 0x69352b)
  rotor.box(0, 0, 0.106, 0.094, 0.094, 0.04, 0xffbd34)
  const sails = rotor.mesh()
  sails.position.set(millX, millY + 0.99, -0.14)

  // 木桥横跨前景；桥下的溪水在崖口分成长度不一的细流。
  place(0.16, lawn, 0.8)
  for (let j = -5; j <= 5; j++) {
    const h = 0.108 - j * j * 0.0036
    box(j * 0.096, h, 0, 0.092, 0.05, 0.35, j % 2 ? 0xe6994f : 0xffc772, -j * 0.072)
    if (j % 2) {
      for (const side of [-1, 1]) {
        box(j * 0.096, h + 0.078, side * 0.16, 0.035, 0.21, 0.035, timber)
        if (j < 5)
          box((j + 1) * 0.096, h + 0.14 - (j + 1) * 0.0072, side * 0.16, 0.21, 0.028, 0.032, 0xb86637, -(j + 1) * 0.072)
      }
    }
  }
  place()
  const falls = Array.from({ length: 12 }, (_, i) => {
    const x = -0.16 + ((i + 0.5) * 0.64) / 12
    const length = 1.17 + random() * 0.39
    box(x, 0.17 - length / 2, 1.47, 0.054, length, 0.125, pick(water))
    return { x, length, phase: random(), speed: 0.73 + random() * 0.38 }
  })
  const foam = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial({ color: 0xd8ffff }), falls.length * 3)
  foam.frustumCulled = false
  const pose = new T.Matrix4()
  group.add(land.mesh(), sails, foam)
  group.rotation.x = 0.26
  function update(t: number, burst: number) {
    group.rotation.y = 0.13 * Math.sin(t * 0.36)
    sails.rotation.z = 0.68 + t * 0.61 + burst * 0.24
    falls.forEach(({ x, length, phase, speed }, i) => {
      const p = (phase + t * speed) % 1
      for (let j = 0; j < 2; j++) {
        const u = (p + j * 0.5) % 1
        pose.makeScale(0.018, 0.17 * Math.sin(Math.PI * u), 0.02).setPosition(x, 0.17 - u * length, 1.54)
        foam.setMatrixAt(i * 3 + j, pose)
      }
      const s = (1 - p) * (0.056 + burst * 0.035)
      pose.makeScale(s, s, s).setPosition(x + (x - 0.16) * p * 0.35, 0.17 - length - p * 0.32, 1.53 + p * 0.19)
      foam.setMatrixAt(i * 3 + 2, pose)
    })
    foam.instanceMatrix.needsUpdate = true
  }
  update(0, 0)
  return { group, update }
}
