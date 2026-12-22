import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { prism, sculpture } from '~/shaders/sculpture'
import type { Exhibit } from '~/utils/exhibits'
import { lights } from '~/shaders/winter'
import { nebula } from '~/shaders/nebula'
import { tidalGlobe } from '~/shaders/tidalGlobe'
import { riftModel } from '~/shaders/rift'
import { butterflyModel, bloomModel } from './lightModels'
import { islandModel } from './islandModel'
import { speedModel } from './speedModel'
import { inkModel } from './inkModel'
import { star, winterLandscape } from './winterLandscape'

const TAU = Math.PI * 2
const models = {
  island: islandModel,
  speed: speedModel,
  ink: inkModel,
  butterfly: butterflyModel,
  bloom: bloomModel,
  rift: riftModel,
}

// Generate each facade in building-local coordinates, with a shared floor height.
// Fade windows that shrink below a pixel instead of drawing a shimmering line grid.
function nightFacade() {
  return new T.ShaderMaterial({
    vertexShader: `
      varying vec2 wall;
      varying float roof, side, block;
      void main() {
        vec4 p=instanceMatrix*vec4(position,1.);
        wall=vec2(uv.x*5.,p.y*11.);
        roof=abs(normal.y);
        side=.55+.45*abs(normal.x);
        block=dot(instanceMatrix[3].xz,vec2(17.,43.));
        gl_Position=projectionMatrix*modelViewMatrix*p;
      }`,
    fragmentShader: `
      varying vec2 wall;
      varying float roof, side, block;
      void main() {
        vec2 tile=floor(wall);
        float n=fract(sin(dot(tile,vec2(8.2,37.3))+block)*7163.1);
        vec2 w=fwidth(wall);
        vec2 pane=1.-smoothstep(vec2(.24,.13),vec2(.24,.13)+w,abs(fract(wall)-.5));
        float detail=1.-smoothstep(.25,1.,max(w.x,w.y));
        vec3 glass=vec3(.035,.13,.23)*side;
        vec3 lamp=mix(vec3(.27,.83,1.),vec3(1.,.76,.37),step(.88,n));
        glass+=mix(vec3(.035,.085,.1),lamp*pane.x*pane.y*smoothstep(.5,.93,n),detail);
        gl_FragColor=vec4(mix(glass,vec3(.19,.49,.62),roof),1.);
      }`,
  })
}

export function createExhibitWorld(work: Exhibit | undefined, compact: boolean, isolated = false) {
  if (work?.theme === 'winter' && !work.stardust && !work.form) {
    const snow = winterLandscape(compact, isolated, work.seed)
    return {
      scene: snow.scene,
      update(t: number, burst: number, pixels: number, azimuth: number, wake: number) {
        snow.sky.material.uniforms.time.value = t
        snow.crown.rotation.y = azimuth + Math.sin(t * 0.87) * 0.38
        snow.lamp.intensity = 18 + 2 * Math.sin(t * 1.9) + burst * 70
        for (const points of [snow.bulbs, snow.beacon, snow.snowfall]) {
          const u = points.material.uniforms
          u.time.value = t
          u.pixels.value = pixels
          u.wake.value = wake
          u.burst.value = burst
        }
      },
      dispose: snow.dispose,
    }
  }
  let seed = work?.seed ?? 4087
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const scene = new T.Scene()
  const model = new T.Group()
  model.position.y = 3
  scene.add(model)
  const hue = new T.Color(work?.accent ?? '#88acff')
  if (work) hue.lerp(new T.Color(work.pigment), work.theme === 'music' ? 0.12 : 0.26)
  const time = { value: 0 }
  const light = new T.DirectionalLight(0xfff2de, 3)
  light.position.set(-4, 6, 2)
  const rim = new T.PointLight(hue, 70)
  rim.position.set(2, 4, -3)
  scene.add(light, rim, new T.AmbientLight(hue, 0.64))
  const sky = new T.Mesh(
    new T.SphereGeometry(55, 32, 16),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { time, tint: { value: hue } },
      vertexShader: `
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
      }`,
      fragmentShader: `
      uniform vec3 tint;
      uniform float time;
      varying vec3 ray;
      void main(){
        vec3 p=normalize(ray);
        float h=p.y+.036*sin(p.x*7.+time*.22)+.045*sin(p.z*9.+time*.18);
        float mist=.24*exp(-abs(h)*6.)+.07*exp(-abs(h)*33.);
        gl_FragColor=vec4(vec3(.008,.021,.065)+mist*tint,1.);
      }`,
    }),
  )
  sky.renderOrder = -2
  sky.visible = !isolated
  scene.add(sky)
  const spots: number[] = [],
    colors: number[] = [],
    params: number[] = []
  function spark(x: number, y: number, z: number, size: number) {
    spots.push(x, y, z)
    const v = 0.32 + random() * 0.52
    colors.push(hue.r * v + 0.12, hue.g * v + 0.12, hue.b * v + 0.12)
    params.push(size, random() * TAU, 0, 0)
  }
  for (let i = 0; !isolated && i < (compact ? 1300 : 2800); i++) {
    const a = random() * TAU,
      r = 14 + random() * 17
    spark(r * Math.sin(a), 3 + (random() - 0.5) * r, r * Math.cos(a), 0.12 + random() ** 3 * 0.66)
  }
  const phase = random() * TAU
  let animate: (t: number, burst: number, pixels: number) => void
  if (!work) {
    const { cloud, corona, uniforms: u } = nebula(compact)
    model.add(corona, cloud)
    animate = (t, pulse, pixels) => {
      u.time.value = t
      u.pulse.value = pulse
      u.pixels.value = pixels
      cloud.rotation.set(0.25 + 0.12 * Math.sin(t * 0.19), 0, 0.28 + 0.06 * Math.sin(t * 0.13), 'ZXY')
    }
  } else if (work.form) {
    model.add(sculpture(work, time, compact))
    for (let i = 0; i < (compact ? 1000 : 2400); i++) {
      const a = random() * TAU
      const r = 2.38 + random() * 0.44
      spark(
        Math.cos(a) * r,
        Math.sin(a) * r,
        0.51 * Math.cos(3 * a + phase) + random() * 0.17,
        0.04 + random() ** 4 * 0.21,
      )
    }
    animate = (t) => {
      model.rotation.set(0.31 + 0.086 * Math.sin(t * 0.3), 0.38 * Math.sin(t * 0.22), -0.35, 'ZXY')
    }
  } else if (work.theme in models) {
    const piece = models[work.theme as keyof typeof models](work.seed, compact)
    model.add(piece.group)
    animate = piece.update
  } else if (work.theme === 'boot') {
    const pieces = new T.InstancedMesh(new RoundedBoxGeometry(0.91, 0.91, 0.91, 2, 0.074), prism(work, time, true), 26)
    const core = new T.Mesh(new T.OctahedronGeometry(0.83), new T.MeshBasicMaterial({ color: 0xbefaff }))
    model.add(pieces, core)
    const cells: T.Vector3[] = []
    const pose = new T.Object3D()
    for (let i = 0; i < 27; i++) {
      if (i === 13) continue
      const cell = new T.Vector3((i % 3) - 1, (Math.floor(i / 3) % 3) - 1, Math.floor(i / 9) - 1)
      cells.push(cell)
    }
    for (let i = 0; i < 550; i++) {
      const a = random() * TAU,
        r = 1.97 + random() * 0.9
      spark(r * Math.sin(a), random() * 4.6 - 2.3, r * Math.cos(a), random() ** 3 * 0.29)
    }
    animate = (t, burst) => {
      const beat = (Math.sin(t * 1.35 + phase) + 1) * 0.5
      model.rotation.set(0.52 + 0.08 * Math.sin(t), -0.78 + 0.35 * Math.sin(t * 0.46), -0.13)
      core.rotation.set(t, t * 1.6, 0)
      cells.forEach((cell, i) => {
        const open = beat ** 3 * (0.5 + 0.5 * Math.sin(t * 2 + cell.y + i * 0.47)) + burst
        pose.position.copy(cell).multiplyScalar(1.04 + open * 0.6)
        pose.rotation.set(open * 0.25, open * 0.32, 0)
        pose.updateMatrix()
        pieces.setMatrixAt(i, pose.matrix)
      })
      pieces.instanceMatrix.needsUpdate = true
    }
  } else if (work.stardust) {
    const crown = star()
    crown.position.y -= 3
    model.add(crown)
    const turns = 5 + (work.seed % 3)
    const strand = Array.from({ length: 401 }, (_, i) => {
      const f = i / 400,
        r = (1 - f) ** 0.84 * 2.14,
        a = f * turns * TAU + phase
      return new T.Vector3(r * Math.cos(a), f * 5.6 - 2.73 + 0.08 * Math.sin(3 * a), r * Math.sin(a))
    })
    model.add(
      new T.Mesh(
        new T.TubeGeometry(new T.CatmullRomCurve3(strand), 400, 0.014, 5, false),
        new T.MeshBasicMaterial({ color: 0xd9eaff }),
      ),
    )
    const total = compact ? 10500 : 20500
    for (let i = 0; i < total; i++) {
      const ribbon = i % 3 === 0
      const f = random()
      const a = ribbon ? f * turns * TAU + phase : random() * TAU
      const radius = (1 - f) ** 0.84 * (ribbon ? 2.14 : 1.93 * Math.sqrt(random()))
      const r = radius + (random() - 0.5) * 0.13
      const y = f * 5.6 - 2.78 + (ribbon ? 0.08 * Math.sin(3 * a) : 0.15 * Math.cos(18 * f))
      spots.push(r * Math.cos(a), y + random() * 0.1, r * Math.sin(a))
      if (ribbon) colors.push(0.72, 0.65, 1)
      else if (i % 13 === 0) colors.push(1, 0.42, 0.72)
      else colors.push(0.025, 0.32 + random() * 0.43, 1)
      params.push(i % 89 === 0 ? 0.62 : 0.08 + random() ** 3 * 0.19, random() * TAU, i % 89 ? 0 : 0.9, f)
    }
    spots.push(0, 3.02, 0)
    colors.push(0.5, 0.88, 1)
    params.push(3.1, 0, 1, 1)
    animate = (t) => {
      model.rotation.y = 0.18 * t
      crown.rotation.y = -model.rotation.y + Math.sin(t) * 0.35
    }
  } else if (work.theme === 'music') {
    const ribbon = (radius: number, lift: number, gain: number) =>
      new T.Mesh(
        new T.PlaneGeometry(1, 1, compact ? 96 : 168, 8),
        new T.ShaderMaterial({
          side: T.DoubleSide,
          transparent: true,
          depthWrite: false,
          uniforms: {
            time,
            phase: { value: phase + lift },
            tint: { value: hue },
            radius: { value: radius },
            gain: { value: gain },
          },
          vertexShader: `
            uniform float time, phase, radius, gain;
            varying float band, crest;
            void main(){
              float a = uv.x * 6.2831853;
              float wave = sin(5.0 * a + time * 1.15 + phase) * cos(2.0 * a - time * 0.62);
              crest = wave * wave;
              band = uv.y;
              float h = (0.22 + 1.55 * crest) * gain;
              float r = radius + 0.045 * sin(3.0 * a + time * 0.7 + phase);
              vec3 p = vec3(r * sin(a), (uv.y - 0.5) * h, r * cos(a));
              gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
            }`,
          fragmentShader: `
            uniform vec3 tint;
            varying float band, crest;
            void main(){
              float edge = smoothstep(0.0, 0.18, band) * smoothstep(1.0, 0.82, band);
              float glow = 0.18 + 0.82 * crest;
              vec3 col = mix(tint * 0.35, tint + vec3(0.28, 0.16, 0.22), glow);
              gl_FragColor = vec4(col, edge * (0.28 + 0.62 * glow));
            }`,
        }),
      )
    const halo = new T.Mesh(
      new T.TorusGeometry(2.08, 0.012, 8, compact ? 72 : 128),
      new T.MeshBasicMaterial({ color: hue, transparent: true, opacity: 0.72 }),
    )
    halo.rotation.x = Math.PI / 2
    const inner = new T.Mesh(
      new T.TorusGeometry(1.42, 0.008, 8, compact ? 64 : 112),
      new T.MeshBasicMaterial({ color: hue, transparent: true, opacity: 0.38 }),
    )
    inner.rotation.x = Math.PI / 2
    model.add(ribbon(2.08, 0, 1), ribbon(1.46, 1.7, 0.62), halo, inner)
    for (let i = 0; i < (compact ? 420 : 780); i++) {
      const a = random() * TAU
      const r = 1.7 + random() * 0.7
      spark(r * Math.sin(a), (random() - 0.5) * 1.8, r * Math.cos(a), 0.03 + random() ** 3 * 0.16)
    }
    animate = (t) => {
      model.rotation.set(0.16 + 0.04 * Math.sin(t * 0.35), t * 0.11, 0.04 * Math.sin(t * 0.27))
    }
  } else if (work.theme === 'city' || work.theme === 'market') {
    const city = work.theme === 'city'
    const count = city ? 121 : 48
    const boxes = new T.InstancedMesh<T.BoxGeometry, T.Material>(
      new T.BoxGeometry(),
      city ? nightFacade() : new T.MeshPhongMaterial({ shininess: 40 }),
      city ? count : count * 2,
    )
    const pose = new T.Object3D()
    const color = new T.Color()
    function box(i: number, x: number, y: number, z: number, w: number, h: number, tint: T.Color) {
      pose.position.set(x, y, z)
      pose.scale.set(w, h, w)
      pose.updateMatrix()
      boxes.setMatrixAt(i, pose.matrix)
      if (!city) boxes.setColorAt(i, tint)
    }
    for (let i = 0; i < count; i++) {
      const x = city ? ((i % 11) - 5) * 0.4 : ((i % 24) - 11.5) * 0.21
      const z = city ? (Math.floor(i / 11) - 5) * 0.4 : Math.floor(i / 24) * 1.4 - 0.7
      if (city) {
        const h = 0.26 + Math.exp(-0.59 * (x * x + z * z)) * (1.8 + random() * 2.9) + random() * 0.75
        box(i, x, h * 0.5 - 2, z, 0.24 + random() * 0.1, h, hue)
        if (h > 1.4) spark(x, h - 1.95, z, 0.48)
      } else {
        const h = 0.15 + random() * 0.78
        const y = x * 0.53 + 0.55 * Math.sin(x * 2.9 + phase + z) + random() * 0.63
        color.setHex(random() > 0.45 ? 0xffb249 : 0x36dcd7)
        box(i, x, y, z, 0.14, h, color)
        box(i + count, x, y, z, 0.022, h + 0.65, color)
      }
    }
    if (city) {
      const base = new T.Mesh(new T.BoxGeometry(4.45, 0.09, 4.45), new T.MeshPhongMaterial({ color: 0x13334a }))
      base.position.y = -2.04
      model.add(base)
    }
    boxes.frustumCulled = false
    model.add(boxes)
    animate = (t) => {
      model.rotation.set(0.3, city ? t * 0.09 + 0.58 : 0.26 * Math.sin(t * 0.41) - 0.26, 0)
    }
  } else if (work.theme === 'ocean' && isolated) {
    const tide = tidalGlobe(time, phase)
    model.add(tide.globe, tide.reflection)
    for (let i = 0; i < 240; i++) {
      const a = random() * TAU
      const y = random() * 2 - 1
      const r = 2.21 + random() ** 2 * 0.49
      const width = r * Math.sqrt(1 - y * y)
      spark(width * Math.cos(a), 0.27 + y * r, width * Math.sin(a), 0.035 + random() ** 4 * 0.19)
    }
    animate = tide.update
  } else if (work.theme === 'ocean') {
    const waves = new T.PlaneGeometry(36, 36, 180, 180).rotateX(-Math.PI / 2)
    model.add(
      new T.Mesh(
        waves,
        new T.ShaderMaterial({
          uniforms: { time, phase: { value: phase } },
          side: T.DoubleSide,
          vertexShader: `
        uniform float time, phase;
        varying float height;
        varying vec2 coord;
        void main(){
          vec3 p=position;
          coord=p.xz;
          height=.44*sin(p.x*1.49+time+phase+sin(p.z*1.2))+.23*sin(p.z*2.4+time*1.4)+.09*sin(p.x*4.5+p.z*3.-time);
          p.y+=height;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }`,
          fragmentShader: `
        varying float height;
        varying vec2 coord;
        void main(){
          float streak=pow(.5+.5*cos(coord.y*23.+height*6.),6.);
          float light=smoothstep(-.68,.82,height);
          vec3 c=mix(vec3(.008,.036,.11),vec3(.024,.43,.59),light);
          c+=vec3(.45,1.,.88)*(streak*.55+smoothstep(.48,.76,height));
          gl_FragColor=vec4(c*exp(-.12*length(coord)),1.);
        }`,
        }),
      ),
    )
    model.position.y = 1.78
    animate = () => {
      model.rotation.x = 0.14
    }
  } else {
    model.add(
      new T.Mesh(
        new T.SphereGeometry(1.86, 80, 52),
        new T.ShaderMaterial({
          uniforms: { time, phase: { value: phase }, tint: { value: hue } },
          vertexShader: `
          varying vec3 n, p;
          void main(){ n=normalMatrix*normal;p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
          fragmentShader: `
          varying vec3 n,p;
          uniform vec3 tint;
          uniform float time,phase;
          void main(){
            float u=p.y*19.+sin(p.x*2.+time*.43+phase)+.38*sin(p.z*7.);
            float band=.54+.16*sin(u)+.1*sin(u*3.7)+.03*sin(u*17.);
            float lit=max(0.,dot(normalize(n),normalize(vec3(-1.,.8,.3))));
            gl_FragColor=vec4(tint*(band*(lit+.053)+pow(1.-max(0.,n.z),3.)),1.);
          }`,
        }),
      ),
    )
    for (let i = 0; i < 7500; i++) {
      const a = random() * TAU,
        r = 2.19 + random() ** 2 * 0.94
      if (r > 2.52 && r < 2.62) continue
      spark(r * Math.cos(a), (random() - 0.5) * 0.056, r * Math.sin(a), 0.042 + random() * 0.112)
    }
    animate = (t) => {
      model.rotation.set(0.31 + 0.086 * Math.sin(t * 0.3), t * 0.055, -0.35, 'ZXY')
    }
  }
  const dust = lights(spots, colors, params)
  model.add(dust)
  return {
    scene,
    update(t: number, burst: number, pixels: number, _azimuth: number, wake: number) {
      time.value = t
      dust.material.uniforms.time.value = t
      dust.material.uniforms.burst.value = burst
      dust.material.uniforms.pixels.value = pixels
      dust.material.uniforms.wake.value = wake
      animate(t, burst, pixels)
    },
    dispose() {
      scene.traverse((obj) => {
        if (obj instanceof T.Mesh || obj instanceof T.Points) {
          obj.geometry.dispose()
          obj.material.dispose()
          if (obj instanceof T.InstancedMesh) obj.dispose()
        }
      })
    },
  }
}
