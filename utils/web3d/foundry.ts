import { Color, DoubleSide, Group, Mesh, NormalBlending, PlaneGeometry, ShaderMaterial, type Material } from 'three'
import { MeshBasicNodeMaterial } from 'three/webgpu'
import { abs, float, max, step, sub, uniform, uv, vec2 } from 'three/tsl'
import type { GraphicsBackend } from '~/types/spatial'

export interface Foundry {
  object: Group
  setColor: (hex: string) => void
  attach: (host: Group) => void
  dispose: () => void
}

const FRAME_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

const FRAME_FRAG = /* glsl */ `
uniform vec3 uColor;
varying vec2 vUv;
void main() {
  vec2 p = abs(vUv * 2.0 - 1.0);
  float edge = 0.9;
  float arm = 0.2;
  float w = 0.014;
  float tick = 0.006;
  float hx = step(edge - arm, p.x) * (1.0 - step(edge + w, p.x)) * step(edge - tick, p.y) * (1.0 - step(edge + tick, p.y));
  float hy = step(edge - arm, p.y) * (1.0 - step(edge + w, p.y)) * step(edge - tick, p.x) * (1.0 - step(edge + tick, p.x));
  float mark = step(edge - arm * 0.45, p.x) * (1.0 - step(edge - arm * 0.45 + tick, p.x)) * step(edge - 0.045, p.y) * (1.0 - step(edge + tick, p.y));
  float alpha = max(max(hx, hy), mark);
  if (alpha < 0.5) discard;
  gl_FragColor = vec4(uColor, 0.82);
}
`

export function createFoundry(backend: GraphicsBackend): Foundry {
  const group = new Group()
  const frame = createFrame(backend)
  const mesh = new Mesh(new PlaneGeometry(2.16, 2.16 * (560 / 900)), frame.material)
  mesh.position.z = 0.2
  mesh.renderOrder = -1
  group.add(mesh)

  return {
    object: group,
    setColor: frame.setColor,
    attach: (host) => {
      if (group.parent !== host) host.add(group)
    },
    dispose: () => {
      mesh.geometry.dispose()
      frame.dispose()
    },
  }
}

interface FrameMaterial {
  material: Material
  setColor: (hex: string) => void
  dispose: () => void
}

function createFrame(backend: GraphicsBackend): FrameMaterial {
  if (backend === 'webgpu') return createNodeFrame()
  const tint = new Color('#F4F6FA')
  const material = new ShaderMaterial({
    uniforms: { uColor: { value: tint } },
    vertexShader: FRAME_VERT,
    fragmentShader: FRAME_FRAG,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: NormalBlending,
  })
  return {
    material,
    setColor: (hex) => {
      tint.set(hex)
    },
    dispose: () => {
      material.dispose()
    },
  }
}

function createNodeFrame(): FrameMaterial {
  const tint = uniform(new Color('#F4F6FA'))
  const material = new MeshBasicNodeMaterial()
  material.transparent = true
  material.depthWrite = false
  material.side = DoubleSide
  material.blending = NormalBlending
  const p = abs(sub(uv().mul(2), vec2(1, 1)))
  const edge = float(0.9)
  const arm = float(0.2)
  const w = float(0.014)
  const tick = float(0.006)
  const hx = step(edge.sub(arm), p.x)
    .mul(float(1).sub(step(edge.add(w), p.x)))
    .mul(step(edge.sub(tick), p.y))
    .mul(float(1).sub(step(edge.add(tick), p.y)))
  const hy = step(edge.sub(arm), p.y)
    .mul(float(1).sub(step(edge.add(w), p.y)))
    .mul(step(edge.sub(tick), p.x))
    .mul(float(1).sub(step(edge.add(tick), p.x)))
  material.colorNode = tint
  material.opacityNode = max(hx, hy).mul(0.82)
  return {
    material,
    setColor: (hex) => {
      tint.value.set(hex)
    },
    dispose: () => {
      material.dispose()
    },
  }
}
