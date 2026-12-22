import * as T from 'three'

export interface PreviewSpec {
  id: string
  title: string
  summary: string
  primary: string
  secondary: string
  generic: boolean
}

function hashOf(text: string) {
  let hash = 2166136261
  for (const char of text) hash = Math.imul(hash ^ char.codePointAt(0)!, 16777619)
  return hash >>> 0
}

function unit(seed: number, salt: number) {
  const mixed = Math.imul(seed ^ Math.imul(salt + 1, 0x9e3779b1), 0x85ebca6b)
  return ((mixed ^ (mixed >>> 16)) >>> 0) / 4294967296
}

function motifOf(spec: PreviewSpec) {
  const text = `${spec.id} ${spec.title} ${spec.summary}`.toLowerCase()
  if (/圣诞|christmas|chrimas|tree|树/.test(text)) return 'tree'
  if (/城市|维港|香港|city|harbour|harbor|楼/.test(text)) return 'city'
  if (/金融|行情|交易|finance|market|金/.test(text)) return 'bars'
  return 'page'
}

function solid(color: string, glow = 0.15) {
  return new T.MeshPhongMaterial({
    color,
    emissive: new T.Color(color).multiplyScalar(glow),
    shininess: 28,
  })
}

function add(group: T.Group, mesh: T.Mesh, x: number, y: number, z: number) {
  mesh.position.set(x, y, z)
  group.add(mesh)
  return mesh
}

function tree(spec: PreviewSpec, seed: number) {
  const group = new T.Group()
  const green = new T.Color('#1f7a45').lerp(new T.Color(spec.secondary), 0.18)
  const foliage = solid(`#${green.getHexString()}`, 0.22)
  const trunk = solid('#6a4328', 0.05)
  const gold = solid('#f0c14a', 0.45)
  add(group, new T.Mesh(new T.CylinderGeometry(0.07, 0.11, 0.42, 8), trunk), 0, -0.78, 0)
  for (let tier = 0; tier < 6; tier++) {
    const radius = 0.62 - tier * 0.08
    const cone = new T.Mesh(new T.ConeGeometry(radius, 0.38, 10), foliage)
    add(group, cone, 0, -0.52 + tier * 0.24, 0)
  }
  add(group, new T.Mesh(new T.OctahedronGeometry(0.09, 0), gold), 0, 0.98, 0)
  for (let i = 0; i < 14; i++) {
    const tier = i % 5
    const angle = unit(seed, i) * Math.PI * 2
    const radius = 0.42 - tier * 0.06
    const ball = new T.Mesh(new T.SphereGeometry(0.035, 8, 6), i % 2 ? gold : solid(spec.primary, 0.4))
    add(group, ball, Math.cos(angle) * radius, -0.46 + tier * 0.24, Math.sin(angle) * radius)
  }
  return group
}

function city(spec: PreviewSpec, seed: number) {
  const group = new T.Group()
  const body = solid(spec.primary, 0.12)
  const roof = solid(spec.secondary, 0.28)
  for (let i = 0; i < 16; i++) {
    const height = 0.28 + unit(seed, i) * 0.9
    const x = ((i % 4) - 1.5) * 0.32
    const z = (Math.floor(i / 4) - 1.5) * 0.32
    add(group, new T.Mesh(new T.BoxGeometry(0.2, height, 0.2), body), x, height * 0.5 - 0.7, z)
    add(group, new T.Mesh(new T.BoxGeometry(0.22, 0.03, 0.22), roof), x, height - 0.68, z)
  }
  return group
}

function bars(spec: PreviewSpec, seed: number) {
  const group = new T.Group()
  const up = solid(spec.secondary, 0.3)
  const down = solid(spec.primary, 0.18)
  for (let i = 0; i < 9; i++) {
    const height = 0.22 + unit(seed, i + 3) * 0.85
    const rising = unit(seed, i + 11) > 0.45
    add(group, new T.Mesh(new T.BoxGeometry(0.1, height, 0.1), rising ? up : down), (i - 4) * 0.16, height * 0.5 - 0.62, 0)
  }
  return group
}

function page(spec: PreviewSpec, seed: number) {
  const group = new T.Group()
  const sheet = solid(spec.secondary, 0.08)
  const ink = solid(spec.primary, 0.25)
  for (let i = 0; i < 3; i++) {
    const slab = new T.Mesh(new T.BoxGeometry(0.92, 1.15, 0.03), sheet)
    slab.rotation.y = (i - 1) * 0.18
    add(group, slab, (i - 1) * 0.08, 0.05, (i - 1) * -0.06)
  }
  const marks = 4 + Math.floor(unit(seed, 2) * 4)
  for (let i = 0; i < marks; i++) {
    const width = 0.28 + unit(seed, i + 5) * 0.42
    add(group, new T.Mesh(new T.BoxGeometry(width, 0.035, 0.02), ink), -0.08, 0.38 - i * 0.12, 0.04)
  }
  return group
}

export function buildPreview(spec: PreviewSpec) {
  const seed = hashOf(spec.id + spec.title)
  const motif = motifOf(spec)
  const model = motif === 'tree' ? tree(spec, seed) : motif === 'city' ? city(spec, seed) : motif === 'bars' ? bars(spec, seed) : page(spec, seed)
  model.name = spec.id
  return model
}

export function disposePreview(model: T.Object3D) {
  model.traverse((node) => {
    if (!(node instanceof T.Mesh)) return
    node.geometry.dispose()
    const material = node.material
    if (Array.isArray(material)) material.forEach((item) => item.dispose())
    else material.dispose()
  })
}
