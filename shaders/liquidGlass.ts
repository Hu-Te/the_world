import { Color, FrontSide, NormalBlending, ShaderMaterial, type Material } from 'three'
import { MeshBasicNodeMaterial } from 'three/webgpu'
import {
  abs,
  dot,
  float,
  fract,
  max,
  normalView,
  positionLocal,
  pow,
  saturate,
  smoothstep,
  uniform,
  uv,
  vec3,
} from 'three/tsl'
import type { GraphicsBackend } from '~/types/spatial'

export interface GlassSurface {
  material: Material
  setCurvature: (value: number) => void
  setHover: (u: number, v: number, ripple: number) => void
  setColor: (hex: string) => void
  setWireframe: (enabled: boolean) => void
  dispose: () => void
}

const GLASS_VERT = /* glsl */ `
uniform float uCurvature;
varying vec3 vNormal;
varying vec3 vView;
varying vec2 vUv;
void main() {
  vUv = uv;
  vec3 displaced = position;
  displaced.z += uCurvature * position.x * position.x;
  vec4 viewPosition = modelViewMatrix * vec4(displaced, 1.0);
  vView = -viewPosition.xyz;
  vNormal = normalize(normalMatrix * normal);
  vUv = uv;
  gl_Position = projectionMatrix * viewPosition;
}
`

const GLASS_FRAG = /* glsl */ `
uniform vec3 uColor;
varying vec3 vNormal;
varying vec3 vView;
varying vec2 vUv;
void main() {
  vec3 normal = normalize(vNormal);
  vec3 viewDir = normalize(vView);
  float fresnel = pow(1.0 - clamp(abs(dot(normal, viewDir)), 0.0, 1.0), 3.6);
  float grid = max(
    smoothstep(0.965, 0.995, fract(vUv.x * 24.0)),
    smoothstep(0.965, 0.995, fract(vUv.y * 14.0))
  );
  vec3 chroma = uColor + vec3(0.55, -0.08, 0.65) * fresnel;
  float alpha = fresnel * 0.92 + grid * 0.4;
  if (alpha < 0.03) discard;
  gl_FragColor = vec4(chroma, alpha);
}
`

export function createGlassSurface(backend: GraphicsBackend, hex: string): GlassSurface {
  if (backend === 'webgpu') return createNodeGlass(hex)
  return createGlslGlass(hex)
}

function createGlslGlass(hex: string): GlassSurface {
  const uniforms = {
    uCurvature: { value: 0.42 },
    uColor: { value: new Color(hex) },
  }
  const material = new ShaderMaterial({
    uniforms,
    vertexShader: GLASS_VERT,
    fragmentShader: GLASS_FRAG,
    transparent: true,
    depthWrite: false,
    side: FrontSide,
    blending: NormalBlending,
  })
  return {
    material,
    setCurvature: (value) => {
      uniforms.uCurvature.value = value
    },
    setHover: () => {},
    setColor: (next) => {
      uniforms.uColor.value.set(next)
    },
    setWireframe: (enabled) => {
      material.wireframe = enabled
    },
    dispose: () => {
      material.dispose()
    },
  }
}

function createNodeGlass(hex: string): GlassSurface {
  const curvature = uniform(0.42)
  const tint = uniform(new Color(hex))
  const material = new MeshBasicNodeMaterial()
  material.transparent = true
  material.depthWrite = false
  material.side = FrontSide
  material.blending = NormalBlending
  const bow = curvature.mul(positionLocal.x).mul(positionLocal.x)
  material.positionNode = positionLocal.add(vec3(0, 0, bow))
  const facing = abs(dot(normalView, vec3(0, 0, 1)))
  const fresnel = pow(saturate(float(1).sub(facing)), float(3.6))
  const grid = max(
    smoothstep(float(0.965), float(0.995), fract(uv().x.mul(24))),
    smoothstep(float(0.965), float(0.995), fract(uv().y.mul(14))),
  )
  const chroma = vec3(tint.r.add(fresnel.mul(0.55)), tint.g.sub(fresnel.mul(0.08)), tint.b.add(fresnel.mul(0.65)))
  material.colorNode = chroma
  material.opacityNode = fresnel.mul(0.92).add(grid.mul(0.45))
  return {
    material,
    setCurvature: (value) => {
      curvature.value = value
    },
    setHover: () => {},
    setColor: (next) => {
      tint.value.set(next)
    },
    setWireframe: (enabled) => {
      material.wireframe = enabled
    },
    dispose: () => {
      material.dispose()
    },
  }
}
