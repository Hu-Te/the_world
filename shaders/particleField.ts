import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DataTexture,
  Points,
  ShaderMaterial,
  Sprite,
  Vector3,
  type WebGLRenderer,
} from 'three'
import { GPUComputationRenderer } from 'three/addons/misc/GPUComputationRenderer.js'
import {
  Fn,
  abs,
  atan,
  cos,
  float,
  floor,
  fract,
  greaterThan,
  hash,
  instanceIndex,
  instancedArray,
  length,
  max,
  mix,
  mod,
  normalize,
  select,
  vec2,
  sin,
  smoothstep,
  step,
  time,
  uniform,
  vec3,
  cameraPosition,
} from 'three/tsl'
import { SpriteNodeMaterial, type WebGPURenderer } from 'three/webgpu'

export interface ParticleField {
  object: Points | Sprite
  setPointer: (x: number, y: number, z: number, pressed: boolean) => void
  setHero: (x: number, y: number, z: number) => void
  setTheme: (primary: string, secondary: string, frequency: number) => void
  setBirth: (amount: number) => void
  step: (renderer: WebGLRenderer | WebGPURenderer) => void
  dispose: () => void
}

const FIELD_LIB = /* glsl */ `
vec3 hash33(vec3 p) {
  p = fract(p * vec3(443.897, 441.423, 437.195));
  p += dot(p, p.yzx + 19.19);
  return fract((p.xxy + p.yzz) * p.zyx) * 2.0 - 1.0;
}
vec3 fieldCurl(vec3 p) {
  float e = 0.18;
  vec3 dx = hash33(p + vec3(e, 0.0, 0.0)) - hash33(p - vec3(e, 0.0, 0.0));
  vec3 dy = hash33(p + vec3(0.0, e, 0.0)) - hash33(p - vec3(0.0, e, 0.0));
  vec3 dz = hash33(p + vec3(0.0, 0.0, e)) - hash33(p - vec3(0.0, 0.0, e));
  return vec3(dy.z - dz.y, dz.x - dx.z, dx.y - dy.x);
}
vec3 shellHome(vec2 uv, float time, float freq) {
  float rate = max(freq, 0.35);
  float lineId = floor(uv.y * 8.0);
  float along = fract(uv.y * 8.0);
  float family = step(4.0, lineId);
  float slot = mod(lineId, 4.0);
  float spin = time * (0.14 + slot * 0.02) * rate;
  float phi = mix(along * 6.2831853 + spin, slot * 1.570796 + spin * 0.25, family);
  float theta = mix(0.55 + slot * 0.42, 0.28 + along * 2.55, family);
  float radius = 4.15 + mod(lineId, 2.0) * 1.35;
  return vec3(sin(theta) * cos(phi), cos(theta) * 0.78, sin(theta) * sin(phi)) * radius;
}
`

const VELOCITY_FRAG = /* glsl */ `
uniform float uTime;
uniform float uFreq;
${FIELD_LIB}
void main() {
  vec2 uv = gl_FragCoord.xy / resolution.xy;
  vec3 pos = texture2D(texturePosition, uv).xyz;
  vec3 vel = texture2D(textureVelocity, uv).xyz;
  vec3 home = shellHome(uv, uTime, uFreq);
  vel = vel * 0.28 + (home - pos) * 0.72;
  gl_FragColor = vec4(vel, length(vel));
}
`

const POSITION_FRAG = /* glsl */ `
uniform float uTime;
uniform float uFreq;
uniform vec3 uMouse;
uniform float uPush;
uniform float uBirth;
${FIELD_LIB}
void main() {
  vec2 uv = gl_FragCoord.xy / resolution.xy;
  vec3 vel = texture2D(textureVelocity, uv).xyz;
  float along = fract(uv.x + uv.y * 0.37);
  float gate = smoothstep(0.0, 0.62, uBirth - along * 0.34);
  vec3 filament = vec3(0.0, (along - 0.5) * 0.16, 0.0);
  vec3 home = shellHome(uv, uTime, uFreq);
  vec3 offset = uMouse - home;
  float dist = max(length(offset), 0.001);
  home += offset / dist * smoothstep(1.4, 0.15, dist) * step(1.5, uPush) * 0.28;
  gl_FragColor = vec4(mix(filament, home, gate), length(vel));
}
`

const POINT_VERT = /* glsl */ `
attribute vec2 reference;
uniform sampler2D texturePosition;
uniform vec3 uHero;
uniform float uDpr;
uniform float uBirth;
uniform float uTime;
uniform float uFreq;
varying float vSpark;
varying float vScan;
varying float vClear;
varying float vDepth;
varying float vFlare;
void main() {
  vec3 pos = texture2D(texturePosition, reference).xyz;
  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mv;
  vSpark = step(0.992, fract(reference.x * 47.0 + reference.y * 13.0));
  float azimuth = atan(pos.z, pos.x);
  float scan = abs(fract(azimuth / 6.2831853 + uTime * 0.08 * max(uFreq, 0.35)) - 0.5);
  float belt = abs(fract(pos.y * 0.11 - uTime * 0.07 * max(uFreq, 0.35)) - 0.5);
  vScan = max(smoothstep(0.05, 0.0, scan), smoothstep(0.04, 0.0, belt));
  vFlare = sin(clamp(uBirth, 0.0, 1.0) * 3.14159);
  float size = mix(2.4, 3.2, max(vSpark, vScan)) * uDpr;
  gl_PointSize = clamp(size, 2.2, 3.4);
  vec2 ndc = gl_Position.xy / gl_Position.w;
  vClear = smoothstep(0.06, 0.2, length(ndc * vec2(0.92, 0.7)));
  vClear *= smoothstep(0.45, 1.35, length(pos - uHero));
  vDepth = mix(0.35, 1.0, smoothstep(-12.0, -4.2, mv.z));
  vDepth *= 1.0 - smoothstep(-2.2, -0.55, mv.z);
}
`

const POINT_FRAG = /* glsl */ `
uniform vec3 uPrimary;
uniform vec3 uSecondary;
uniform float uBirth;
varying float vSpark;
varying float vScan;
varying float vClear;
varying float vDepth;
varying float vFlare;
void main() {
  vec2 p = gl_PointCoord - vec2(0.5);
  float dist = length(p);
  if (dist > 0.42) discard;
  float core = pow(smoothstep(0.42, 0.0, dist), 0.85);
  float live = max(vSpark, vScan);
  float alpha = mix(0.72, 1.0, live) * core;
  alpha *= mix(1.0, 1.2, vFlare * live);
  alpha *= vClear * vDepth * smoothstep(0.0, 0.08, uBirth);
  if (alpha < 0.02) discard;
  gl_FragColor = vec4(mix(uSecondary, uPrimary, clamp(live, 0.0, 1.0)), alpha);
}
`

function disposeComputeVariable(variable: object): void {
  if (!('renderTargets' in variable) || !('material' in variable)) return
  const targets = variable.renderTargets
  const material = variable.material
  if (!Array.isArray(targets) || !material || typeof material !== 'object' || !('dispose' in material)) return
  for (const target of targets) {
    if (target && typeof target === 'object' && 'dispose' in target && typeof target.dispose === 'function') target.dispose()
  }
  if (typeof material.dispose === 'function') material.dispose()
}

function shellHome(u: number, v: number): [number, number, number] {
  const lineId = Math.floor(v * 8)
  const along = v * 8 - lineId
  const family = lineId >= 4 ? 1 : 0
  const slot = lineId % 4
  const phi = family === 0 ? along * Math.PI * 2 : slot * 1.570796
  const theta = family === 0 ? 0.55 + slot * 0.42 : 0.28 + along * 2.55
  const radius = 4.15 + (lineId % 2) * 1.35
  return [Math.sin(theta) * Math.cos(phi) * radius, Math.cos(theta) * 0.78 * radius, Math.sin(theta) * Math.sin(phi) * radius]
}

function writeSeed(position: DataTexture, velocity: DataTexture, width: number, height: number): void {
  const pos = position.image.data as Float32Array
  const vel = velocity.image.data as Float32Array
  const count = width * height
  for (let i = 0; i < count; i += 1) {
    const home = shellHome((i % width + 0.5) / width, (Math.floor(i / width) + 0.5) / height)
    const i4 = i * 4
    pos[i4] = home[0]
    pos[i4 + 1] = home[1]
    pos[i4 + 2] = home[2]
    pos[i4 + 3] = 0
    vel[i4] = 0
    vel[i4 + 1] = 0
    vel[i4 + 2] = 0
    vel[i4 + 3] = 0
  }
}

export function createWebglParticles(
  renderer: WebGLRenderer,
  width: number,
  height: number,
  dpr: number,
): ParticleField {
  const count = width * height
  const gpu = new GPUComputationRenderer(width, height, renderer)
  const position0 = gpu.createTexture()
  const velocity0 = gpu.createTexture()
  writeSeed(position0, velocity0, width, height)
  const velocityVar = gpu.addVariable('textureVelocity', VELOCITY_FRAG, velocity0)
  const positionVar = gpu.addVariable('texturePosition', POSITION_FRAG, position0)
  gpu.setVariableDependencies(velocityVar, [positionVar, velocityVar])
  gpu.setVariableDependencies(positionVar, [positionVar, velocityVar])
  const mouse = new Vector3(0, 40, 0)
  const uTime = { value: 0 }
  const uFreq = { value: 1 }
  const uniforms = positionVar.material.uniforms as {
    uTime: { value: number }
    uFreq: { value: number }
    uMouse: { value: Vector3 }
    uPush: { value: number }
    uBirth: { value: number }
  }
  const velocityUniforms = velocityVar.material.uniforms as {
    uTime: { value: number }
    uFreq: { value: number }
  }
  uniforms.uTime = uTime
  uniforms.uFreq = uFreq
  uniforms.uMouse = { value: mouse }
  uniforms.uPush = { value: 1 }
  uniforms.uBirth = { value: 0 }
  velocityUniforms.uTime = uTime
  velocityUniforms.uFreq = uFreq
  const error = gpu.init()
  if (error) throw new Error(error)

  const references = new Float32Array(count * 2)
  const origins = new Float32Array(count * 3)
  for (let i = 0; i < count; i += 1) {
    references[i * 2] = (i % width + 0.5) / width
    references[i * 2 + 1] = (Math.floor(i / width) + 0.5) / height
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(origins, 3))
  geometry.setAttribute('reference', new BufferAttribute(references, 2))
  const hero = new Vector3()
  const material = new ShaderMaterial({
    uniforms: {
      texturePosition: { value: gpu.getCurrentRenderTarget(positionVar).texture },
      textureVelocity: { value: gpu.getCurrentRenderTarget(velocityVar).texture },
      uPrimary: { value: new Color('#F4F6FA') },
      uSecondary: { value: new Color('#00F0FF') },
      uHero: { value: hero },
      uDpr: { value: dpr },
      uBirth: { value: 0 },
      uTime,
      uFreq,
    },
    vertexShader: POINT_VERT,
    fragmentShader: POINT_FRAG,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  })
  const points = new Points(geometry, material)
  points.frustumCulled = false

  return {
    object: points,
    setPointer: (x, y, z, pressed) => {
      mouse.set(x, y, z)
      uniforms.uPush.value = pressed ? 2.4 : 1
    },
    setHero: (x, y, z) => {
      hero.set(x, y, z)
    },
    setTheme: (primary, secondary, frequency) => {
      material.uniforms.uPrimary.value.set(primary)
      material.uniforms.uSecondary.value.set(secondary)
      uFreq.value = frequency
    },
    setBirth: (amount) => {
      uniforms.uBirth.value = amount
      const birth = material.uniforms.uBirth
      if (birth) birth.value = amount
    },
    step: () => {
      uTime.value += 0.016
      gpu.compute()
      material.uniforms.texturePosition.value = gpu.getCurrentRenderTarget(positionVar).texture
      material.uniforms.textureVelocity.value = gpu.getCurrentRenderTarget(velocityVar).texture
    },
    dispose: () => {
      geometry.dispose()
      material.dispose()
      position0.dispose()
      velocity0.dispose()
      disposeComputeVariable(positionVar)
      disposeComputeVariable(velocityVar)
    },
  }
}

export function createWebgpuParticles(count: number): ParticleField {
  const positions = instancedArray(count, 'vec3')
  const velocities = instancedArray(count, 'vec3')
  const uMouse = uniform(new Vector3(0, 40, 0))
  const uPush = uniform(1)
  const uFrequency = uniform(0.65)
  const uPrimary = uniform(new Color('#F4F6FA'))
  const uSecondary = uniform(new Color('#00F0FF'))
  const uBirth = uniform(0)

  const computeInit = Fn(() => {
    const position = positions.element(instanceIndex)
    const velocity = velocities.element(instanceIndex)
    const azimuth = hash(instanceIndex.add(1)).mul(Math.PI * 2)
    const polar = hash(instanceIndex.add(2)).mul(Math.PI)
    const radius = hash(instanceIndex.add(3)).mul(1.5).add(3.7)
    position.assign(
      vec3(
        sin(polar).mul(cos(azimuth)).mul(radius),
        cos(polar).mul(radius).mul(0.62),
        sin(polar).mul(sin(azimuth)).mul(radius),
      ),
    )
    velocity.assign(vec3(0, 0, 0))
  })().compute(count)

  const computeUpdate = Fn(() => {
    const position = positions.element(instanceIndex)
    const velocity = velocities.element(instanceIndex)
    const idx = float(instanceIndex)
    const span = float(count)
    const u = fract(idx.div(span))
    const v = fract(idx.mul(0.6180339887))
    const lineId = floor(v.mul(8))
    const along = fract(v.mul(8))
    const family = step(4, lineId)
    const slot = lineId.sub(family.mul(4))
    const rate = max(uFrequency, 0.35)
    const spin = time.mul(float(0.14).add(slot.mul(0.02))).mul(rate)
    const phi = mix(along.mul(6.2831853).add(spin), slot.mul(1.570796).add(spin.mul(0.25)), family)
    const theta = mix(float(0.55).add(slot.mul(0.42)), float(0.28).add(along.mul(2.55)), family)
    const radius = float(4.15).add(mod(lineId, 2).mul(1.35))
    const home = vec3(sin(theta).mul(cos(phi)), cos(theta).mul(0.78), sin(theta).mul(sin(phi))).mul(radius)
    velocity.assign(home.sub(position))
    const gate = smoothstep(0, 0.62, uBirth.sub(fract(u).mul(0.34)))
    const filament = vec3(0, u.sub(0.5).mul(0.16), 0)
    const offset = uMouse.sub(home)
    const dist = max(length(offset), 0.001)
    const push = select(greaterThan(uPush, 1.5), offset.div(dist).mul(float(1).sub(dist.div(1.4)).saturate()).mul(0.28), vec3(0, 0, 0))
    position.assign(mix(filament, home.add(push), gate))
  })().compute(count)

  const material = new SpriteNodeMaterial()
  material.positionNode = positions.toAttribute()
  const placed = positions.toAttribute()
  const scan = smoothstep(0.05, 0, abs(fract(atan(placed.z, placed.x).div(6.2831853).add(time.mul(0.08).mul(max(uFrequency, 0.35)))).sub(0.5)))
  material.scaleNode = vec2(0.014, 0.014)
  material.colorNode = mix(uSecondary, uPrimary, scan)
  material.transparent = true
  material.depthWrite = false
  material.blending = AdditiveBlending
  const shell = smoothstep(0.55, 2.4, length(positions.toAttribute().sub(cameraPosition)))
  material.opacityNode = mix(float(0.7), float(1), scan).mul(smoothstep(0, 0.08, uBirth)).mul(shell)
  const points = new Sprite(material)
  points.count = count
  points.frustumCulled = false

  let started = false
  return {
    object: points,
    setPointer: (x, y, z, pressed) => {
      uMouse.value.set(x, y, z)
      uPush.value = pressed ? 2.4 : 1
    },
    setHero: () => {},
    setTheme: (primary, secondary, frequency) => {
      uPrimary.value.set(primary)
      uSecondary.value.set(secondary)
      uFrequency.value = frequency
    },
    setBirth: (amount) => {
      uBirth.value = amount
    },
    step: (renderer) => {
      const gpuRenderer = renderer as WebGPURenderer
      if (!started) {
        gpuRenderer.compute(computeInit)
        started = true
      }
      gpuRenderer.compute(computeUpdate)
    },
    dispose: () => {
      material.dispose()
    },
  }
}
