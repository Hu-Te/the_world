import { BackSide, Color, Mesh, ShaderMaterial, SphereGeometry, Vector3 } from 'three'
import {
  abs,
  cameraPosition,
  dot,
  float,
  floor,
  fract,
  hash,
  length,
  max,
  min,
  normalize,
  positionWorld,
  smoothstep,
  sqrt,
  sub,
  time,
  uniform,
} from 'three/tsl'
import { MeshBasicNodeMaterial } from 'three/webgpu'
import type { GraphicsBackend } from '~/types/spatial'

export interface ComputeVault {
  object: Mesh
  setRadius: (radius: number) => void
  setColor: (hex: string) => void
  dispose: () => void
}

const VERT = /* glsl */ `
varying vec3 vWorld;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`

const FRAG = /* glsl */ `
uniform vec3 uCamera;
uniform float uTime;
uniform float uRadius;
uniform vec3 uColor;
varying vec3 vWorld;

float hash31(vec3 p) {
  return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
}

float lattice(vec3 p, float scale, float width) {
  vec3 g = abs(fract(p / scale) - 0.5);
  float edge = min(0.5 - g.x, min(0.5 - g.y, 0.5 - g.z));
  return 1.0 - smoothstep(0.0, width, edge);
}

void main() {
  vec3 rd = normalize(vWorld - uCamera);
  float shell = 30.0;
  float b = dot(uCamera, rd);
  float disc = max(b * b - (dot(uCamera, uCamera) - shell * shell), 0.0);
  vec3 hit = uCamera + rd * (-b + sqrt(disc));
  float fine = lattice(hit, 2.4, 0.05);
  float coarse = lattice(hit, 9.6, 0.18);
  vec3 id = floor(hit / 2.4);
  float life = fract(hash31(id) + uTime * 0.08);
  float cell = smoothstep(0.55, 0.84, life) * (1.0 - smoothstep(0.9, 0.99, life));
  vec3 g = abs(fract(hit / 2.4) - 0.5);
  float inside = smoothstep(0.02, 0.12, min(0.5 - g.x, min(0.5 - g.y, 0.5 - g.z)));
  float flow = fract(hit.y * 0.2 - uTime * 0.6);
  float packet = smoothstep(0.0, 0.02, flow) * smoothstep(0.12, 0.02, flow);
  float sweep = fract(length(hit) * 0.05 - uTime * 0.07);
  float ring = smoothstep(0.0, 0.015, sweep) * smoothstep(0.08, 0.015, sweep);
  float reveal = smoothstep(8.4, 15.2, uRadius);
  float signal = fine * 0.4 + coarse * 0.22 + cell * inside * 0.5 + packet * fine * 1.2 + ring * coarse * 0.8;
  gl_FragColor = vec4(uColor, clamp(signal * reveal, 0.0, 0.78));
}
`

export function createComputeVault(backend: GraphicsBackend): ComputeVault {
  const geometry = new SphereGeometry(8, 24, 16)
  const tint = new Color('#7CFFF2')
  if (backend === 'webgpu') return buildNodeVault(geometry, tint)
  return buildGlslVault(geometry, tint)
}

function buildGlslVault(geometry: SphereGeometry, tint: Color): ComputeVault {
  const material = new ShaderMaterial({
    uniforms: {
      uCamera: { value: new Vector3() },
      uTime: { value: 0 },
      uRadius: { value: 7.2 },
      uColor: { value: tint },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
    side: BackSide,
    transparent: true,
    depthWrite: false,
  })
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.renderOrder = -2
  let elapsed = 0
  return {
    object: mesh,
    setRadius: (radius) => {
      elapsed += 0.016
      material.uniforms.uTime.value = elapsed
      material.uniforms.uRadius.value = radius
      const parent = mesh.parent
      if (parent && 'position' in parent) material.uniforms.uCamera.value.copy(parent.position)
    },
    setColor: (hex) => {
      tint.set(hex)
    },
    dispose: () => {
      geometry.dispose()
      material.dispose()
    },
  }
}

function buildNodeVault(geometry: SphereGeometry, tint: Color): ComputeVault {
  const uRadius = uniform(7.2)
  const uColor = uniform(tint)
  const material = new MeshBasicNodeMaterial()
  material.side = BackSide
  material.transparent = true
  material.depthWrite = false
  const rd = normalize(sub(positionWorld, cameraPosition))
  const shell = float(30)
  const b = dot(cameraPosition, rd)
  const disc = max(b.mul(b).sub(dot(cameraPosition, cameraPosition).sub(shell.mul(shell))), float(0))
  const hit = cameraPosition.add(rd.mul(b.negate().add(sqrt(disc))))
  const fine = lattice(hit, 2.4, 0.05)
  const coarse = lattice(hit, 9.6, 0.18)
  const id = floor(hit.div(2.4))
  const life = fract(hash(id.x.mul(12.9898).add(id.y.mul(78.233)).add(id.z.mul(37.719))).add(time.mul(0.08)))
  const cell = smoothstep(float(0.55), float(0.84), life).mul(float(1).sub(smoothstep(float(0.9), float(0.99), life)))
  const g = abs(fract(hit.div(2.4)).sub(0.5))
  const inside = smoothstep(float(0.02), float(0.12), min(float(0.5).sub(g.x), min(float(0.5).sub(g.y), float(0.5).sub(g.z))))
  const flow = fract(hit.y.mul(0.2).sub(time.mul(0.6)))
  const packet = smoothstep(float(0), float(0.02), flow).mul(smoothstep(float(0.12), float(0.02), flow))
  const sweep = fract(length(hit).mul(0.05).sub(time.mul(0.07)))
  const ring = smoothstep(float(0), float(0.015), sweep).mul(smoothstep(float(0.08), float(0.015), sweep))
  const reveal = smoothstep(float(8.4), float(15.2), uRadius)
  const signal = fine
    .mul(0.4)
    .add(coarse.mul(0.22))
    .add(cell.mul(inside).mul(0.5))
    .add(packet.mul(fine).mul(1.2))
    .add(ring.mul(coarse).mul(0.8))
    .mul(reveal)
    .saturate()
  material.colorNode = uColor
  material.opacityNode = signal.mul(0.78)
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.renderOrder = -2
  return {
    object: mesh,
    setRadius: (radius) => {
      uRadius.value = radius
    },
    setColor: (hex) => {
      tint.set(hex)
    },
    dispose: () => {
      geometry.dispose()
      material.dispose()
    },
  }
}

function lattice(p: { div: (scale: number) => { x: unknown; y: unknown; z: unknown } }, scale: number, width: number) {
  const cell = p.div(scale)
  const gx = abs(fract(cell.x as Parameters<typeof fract>[0]).sub(0.5))
  const gy = abs(fract(cell.y as Parameters<typeof fract>[0]).sub(0.5))
  const gz = abs(fract(cell.z as Parameters<typeof fract>[0]).sub(0.5))
  const edge = min(float(0.5).sub(gx), min(float(0.5).sub(gy), float(0.5).sub(gz)))
  return float(1).sub(smoothstep(float(0), float(width), edge))
}
