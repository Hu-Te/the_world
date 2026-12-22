import * as T from 'three'
import { createHarbour } from './harbour'
import { buildPreview, disposePreview, type PreviewSpec } from './previewModel'

const tau = Math.PI * 2
const palette = [0x83e9ff, 0xffcc83, 0xa9bfff]
export interface Flight {
  u: number
  v: number
  force: number
  time: number
  warp: number
  travel: number
  focus: number
  mode: number
  index: number
  generic: boolean
  x: number
  y: number
  zoom: number
  choice: number
  atlas: import('./atlas').Atlas
  prices: number[][]
  level: number
  rotation: number
  pitch: number
  pulse: number
  previews: Array<PreviewSpec | null>
}

// Each vertex stores a position along a filament, a filament ID and a
// stable random seed. Positions are reconstructed on the GPU every frame.
function lightField() {
  const count = 128 * 1024
  const values = new Float32Array(count * 3)
  let seed = 821
  for (let i = 0; i < count; i++) {
    seed = (seed * 16807) % 2147483647
    values[3 * i] = (i % 1024) / 1024
    values[3 * i + 1] = Math.floor(i / 1024)
    values[3 * i + 2] = seed / 2147483647
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.BufferAttribute(values, 3))
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: {
      phase: { value: 0 },
      weights: { value: new T.Vector3(1, 0, 0) },
      expand: { value: 0 },
      pulse: { value: 0 },
      pixels: { value: 1 },
      fade: { value: 1 },
    },
    vertexShader: `
    uniform float phase,expand,pulse,pixels,fade;
    uniform vec3 weights;
    varying vec3 light;
    varying float power;
    const float TAU=6.2831853;
    mat2 turn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
    float rand(float k){return fract(sin(k*12.783)*3471.32);}
    void main(){
      float i=position.y,seed=position.z,t=phase;
      float a=TAU*position.x,b=i*2.399963;
      float lane=rand(i+5.);
      float size=1.0;
      float gain=.34;
      float flow=sin(3.*a-t*2.3+b*.11);
      vec3 p;
      if(i<84.){
        // A rotating constellation with a moving, corrugated scan front.
        float lat=(i/83.-.5)*2.98;
        float az=a+t*.17+.23*sin(5.*lat+t);
        float scan=pow(.5+.5*cos(lat*5.-t*1.6),9.);
        float radius=1.49+.085*sin(az*5.+lat*7.+t)*cos(lat)+.18*scan;
        vec3 sphere=radius*vec3(cos(az)*cos(lat),sin(lat),sin(az)*cos(lat));
        sphere.xy=turn(.38)*sphere.xy;
        // Magnetic lines threading a pulsing dipole.
        float angle=i*TAU/84.+t*.16;
        float r=1.27+.61*sin(3.*angle+t*.7)+.32*cos(5.*angle-t);
        float dist=.12+r*(.5+.5*cos(a+t*.3));
        vec3 flux=vec3(dist*cos(angle),1.38*sin(a+t*.3),dist*sin(angle));
        flux.xz=turn(flux.y*.65)*flux.xz;
        flux.xy=turn(-.54)*flux.xy;
        // Interleaved helices with independently propagating packets.
        float s=position.x*2.-1.;
        float helixAngle=s*4.8+mod(i,3.)*TAU/3.+t+lane*.6;
        float width=.86+.18*sin(7.*s-t)+.26*lane;
        vec3 helix=vec3(cos(helixAngle)*width,s*1.94,sin(helixAngle)*width);
        helix.xy=turn(.53)*helix.xy;
        p=sphere*weights.x+flux*weights.y+helix*weights.z;
        gain=(.18+.32*lane+.82*scan*weights.x+.52*pow(.5+.5*flow,5.))*(.15+.85*seed);
        size=1.12+seed*1.34;
        if(mod(i,6.)<1.){size*=3.8;gain*=.095;}
        if(mod(i,4.)<1.)gain*=.26;
      }else if(i<113.){
        // Three inclined orbital tracks, with broken traces and bright heads.
        float track=mod(i,3.);
        float speed=.46+track*.25;
        float angle=a+t*speed;
        float radius=1.86+track*.17+lane*.11+.05*cos(a*4.+t);
        p=vec3(radius*cos(angle),.18*sin(3.*angle+t)+lane*.11,radius*sin(angle));
        p.yz=turn(.18+.23*sin(t*.38+track)+lane*.06)*p.yz;
        p.xy=turn(-.37+track*1.09+.14*sin(t*.24))*p.xy;
        float packet=pow(.5+.5*cos(a*2.+track),16.);
        gain=(.235+1.18*packet)*(.38+.62*seed);
        if(lane<.48)gain*=step(.44,fract(a*12.+i*.05));
        size=1.58+packet;
        if(mod(i,7.)<1.){size*=4.;gain*=.075;}
      }else{
        // Sparse plasma, including the bright central emitter.
        float z=seed*2.-1.;
        float r=sqrt(max(0.,1.-z*z));
        float rad=rand(seed*42.);
        p=vec3(r*cos(a),z,r*sin(a))*(i<119.?.38*(.25+rad):1.56+rad*1.17);
        p.xz=turn(t*.23)*p.xz;
        gain=i<119.?.39:.1+.82*pow(rad,5.);
        size=1.+seed*2.;
        if(i>122.){size*=3.;gain*=.07;}
      }
      float shock=pulse*(.2+1.5*seed*seed);
      p*=1.+shock*.61+expand*(.08+lane*.44);
      p.xy=turn(shock*.36+expand*p.z*.54)*p.xy;
      if(i>=119.)p*=1.+.14*sin(t*1.7+b);
      p+=vec3(cos(b),sin(a*8.),sin(b))*((seed-.5)*(.018+expand*.68+shock*.85));
      vec4 eye=modelViewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*eye;
      float depth=clamp(9.+eye.z,-2.,2.);
      vec3 cold=mix(vec3(.015,.23,1.),vec3(.08,1.,.97),.5+.5*sin(b+.7*t));
      vec3 violet=mix(vec3(.36,.095,1.),vec3(.02,.68,1.),.5+.5*cos(a*2.+t));
      light=mix(cold,violet,.5+.5*sin(p.y*1.9+t*.35));
      if(i>=84.&&i<113.)light=mix(vec3(.02,.67,1.),vec3(.68,.36,1.),mod(i,3.)*.5);
      if(seed>.976)light=vec3(.74,.97,1.);
      power=gain*(1.09+.25*depth)*fade;
      gl_PointSize=clamp(size*pixels*9./max(.1,-eye.z),1.,28.);
    }`,
    fragmentShader: `
    varying vec3 light;
    varying float power;
    void main(){
      vec2 q=gl_PointCoord*2.-1.;
      float d=dot(q,q);
      gl_FragColor=vec4(light,power*(exp(-d*3.)+.15*exp(-d*8.)));
    }`,
  })
  const points = new T.Points(geometry, material)
  points.frustumCulled = false
  return points
}

export function createOrbits(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' })
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(48, 1, 0.1, 80)
  camera.position.z = 9
  const exhibit = new T.Group()
  const art = lightField()
  const forms = [new T.Vector3(1, 0, 0), new T.Vector3(0, 1, 0), new T.Vector3(0, 0, 1)]
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let lastTime = 0
  scene.add(art, exhibit)
  const dummy = new T.Object3D()
  let seed = 731
  function random() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  // Each pair spans a short exposure along the camera path.
  const stars = new T.BufferGeometry()
  const origins = [],
    tails = []
  for (let i = 0; i < 3200; i++) {
    const a = random() * tau,
      r = 0.65 + random() ** 1.45 * 15,
      z = random() * 24
    for (const tip of [0, 1]) {
      origins.push(Math.cos(a) * r, Math.sin(a) * r, z)
      tails.push(tip)
    }
  }
  stars.setAttribute('position', new T.Float32BufferAttribute(origins, 3))
  stars.setAttribute('tip', new T.Float32BufferAttribute(tails, 1))
  const streaks = new T.ShaderMaterial({
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    uniforms: { travel: { value: 0 }, warp: { value: 0 }, tint: { value: new T.Color() } },
    vertexShader: `attribute float tip; uniform float travel,warp; varying float strength;
 void main(){
 float z=mod(position.z+travel,24.);
 strength=(.12+warp*.85)*(.15+.85*tip)*smoothstep(0.,4.,z);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position.xy,z-16.-(1.-tip)*(.085+warp*4.),1.);
 }`,
    fragmentShader: `uniform vec3 tint; varying float strength;
 void main(){gl_FragColor=vec4(tint+vec3(.52),strength);}`,
  })
  const field = new T.LineSegments(stars, streaks)
  field.frustumCulled = false
  scene.add(field)

  const market = new T.Group()
  const previews = new T.Group()
  const previewLight = new T.Group()
  previewLight.add(new T.AmbientLight(0xffffff, 0.85))
  const previewKeyLight = new T.DirectionalLight(0xffffff, 1.8)
  previewKeyLight.position.set(2.2, 3.4, 4.5)
  previewLight.add(previewKeyLight)
  scene.add(previews, previewLight)
  const previewModels = new Map<string, T.Group>()
  let previewKey = ''
  const aim = new T.Vector3()
  function clearPreviews() {
    for (const model of previewModels.values()) {
      previews.remove(model)
      disposePreview(model)
    }
    previewModels.clear()
    previewKey = ''
  }
  function syncPreviews(list: Array<PreviewSpec | null>) {
    const key = list.map((item) => (item?.generic ? item.id : '')).join('|')
    if (key === previewKey) return
    clearPreviews()
    previewKey = key
    for (const item of list) {
      if (!item?.generic || previewModels.has(item.id)) continue
      const model = buildPreview(item)
      previewModels.set(item.id, model)
      previews.add(model)
    }
  }
  function placeModel(model: T.Group, x: number, y: number, w: number, h: number, size: number) {
    aim.set((x / w) * 2 - 1, -(y / h) * 2 + 1, 0.5).unproject(camera)
    aim.sub(camera.position).normalize()
    model.position.copy(camera.position).addScaledVector(aim, 6.4)
    model.scale.setScalar(size)
    model.visible = true
  }
  let harbour: ReturnType<typeof createHarbour> | undefined
  const cube = new T.BoxGeometry()
  exhibit.add(market)
  let viewTime = 0,
    marketRow = 0
  const bars = new T.InstancedMesh(cube, new T.MeshPhongMaterial({ shininess: 45 }), 240)
  const key = new T.DirectionalLight(0xffffff, 3)
  key.position.set(1, 4, 3)
  const floor = new T.GridHelper(5.3, 40, 0xb57942, 0x814623)
  floor.material.transparent = true
  floor.material.opacity = 0.35
  floor.position.y = -1.26
  floor.scale.z = 0.73
  market.add(bars, key, new T.AmbientLight(0xb4d8ff, 1.15), floor)
  const tint = new T.Color(),
    other = new T.Color()
  let width = 0,
    height = 0
  function draw(f: Flight, w: number, h: number, quality: number) {
    if (camera.aspect !== w / h) {
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
    const ratio = Math.min(1.6, devicePixelRatio, Math.sqrt(2900000 / (w * h))) * quality
    const W = Math.round(w * ratio),
      H = Math.round(h * ratio)
    if (width !== W || height !== H) {
      renderer.setSize(W, H, false)
      width = W
      height = H
    }
    const t = f.time,
      focus = f.focus
    const scale = Math.min(1, (w / h) * 1.43)
    const cx = 0.5 + f.x * 0.012,
      cy = 0.42 - f.y * 0.012
    camera.setViewOffset(w, h, (0.5 - cx) * (1 - f.warp) * w, (0.5 - cy) * (1 - f.warp) * h, w, h)
    tint.setHex(palette[Math.floor(f.mode)]).lerp(other.setHex(palette[Math.ceil(f.mode)]), f.mode % 1)
    streaks.uniforms.tint.value.copy(tint)
    streaks.uniforms.warp.value = f.warp
    streaks.uniforms.travel.value = f.travel
    const reveal = Math.max(0.002, 1 - f.warp * 0.99)
    const showData = !f.generic && focus >= 0.5 && f.index !== 2
    exhibit.visible = showData
    art.visible = !f.generic && !showData && focus > 0.49
    syncPreviews(f.previews)
    for (const model of previewModels.values()) model.visible = false
    previews.visible = focus < 0.5 || (f.generic && focus > 0.42)
    previewLight.visible = previews.visible
    if (previews.visible) {
      camera.updateMatrixWorld()
      if (focus < 0.5) {
        for (const gate of document.querySelectorAll<HTMLElement>('.gate')) {
          const slot = Number(gate.dataset.slot)
          const spec = f.previews[slot]
          const model = spec?.generic ? previewModels.get(spec.id) : undefined
          if (!model) continue
          const rect = gate.getBoundingClientRect()
          const size = (rect.height / Math.max(h, 1)) * (gate.classList.contains('selected') ? 1.85 : 1.45) * reveal
          placeModel(model, rect.left + rect.width * 0.5, rect.top + rect.height * 0.46, w, h, size)
          model.rotation.set(0.12, t * 0.35 + f.rotation * 0.15, 0)
        }
      } else if (f.generic) {
        const spec = f.previews[1]
        const model = spec?.generic ? previewModels.get(spec.id) : undefined
        if (model) {
          placeModel(model, w * 0.5, h * 0.36, w, h, 1.25 * reveal)
          model.rotation.set(0.18 + f.pitch, f.rotation + t * 0.2, 0)
        }
      }
    }
    if (art.visible) {
      const u = art.material.uniforms
      const target = f.choice
      const elapsed = t - lastTime
      u.weights.value.lerp(
        forms[target] ?? forms[0],
        reduced.matches || lastTime === 0 ? 1 : 1 - Math.exp(-elapsed * 7),
      )
      lastTime = t
      u.phase.value = t
      u.expand.value = f.zoom
      u.pulse.value = f.pulse
      u.pixels.value = Math.max(0.73, Math.min(3.2, (H * scale) / 685))
      u.fade.value = reveal * reveal
      art.scale.setScalar(scale * reveal * 1.02)
      art.rotation.set(
        0.27 + f.pitch + f.y * 0.29 + 0.24 * Math.sin(t * 0.27),
        0.32 * Math.cos(t * 0.31) + f.rotation + f.x * 0.42,
        t * 0.094 + 0.19,
      )
    }
    if (showData) {
      const follow = reduced.matches || viewTime === 0 ? 1 : 1 - Math.exp(-Math.abs(t - viewTime) * 4)
      viewTime = t
      market.visible = f.index === 1
      const magnify = (1 + f.zoom * 0.35) * reveal
      if (!market.visible && !harbour) {
        harbour = createHarbour(f.atlas)
        exhibit.add(harbour.city)
        harbour.ready
          .then(() => (canvas.dataset.harbour = 'ready'))
          .catch((error) => {
            canvas.dataset.harbour = 'failed'
            console.error(error)
          })
      }
      if (harbour) {
        harbour.city.visible = !market.visible
        if (harbour.city.visible) harbour.draw(f, follow, reveal, camera)
      }
      if (market.visible) {
        marketRow += (f.choice - marketRow) * follow
        exhibit.position.y = -0.31
        exhibit.scale.setScalar(Math.min(1.32, (w / h) * 1.13) * magnify)
        exhibit.rotation.set(
          0.31 + f.pitch * 0.66 + f.y * 0.18,
          -0.25 + 0.19 * (marketRow - 1) + Math.sin(t * 0.17) * 0.12 + f.rotation + f.x * 0.43,
          0,
          'XYZ',
        )
        market.position.z = (1 - marketRow) * 0.6
        for (const [row, values] of f.prices.entries()) {
          const low = Math.min(...values),
            high = Math.max(...values)
          const norm = 2 / Math.max(0.001, high - low)
          for (let jx = 0; jx < 40; jx++) {
            const i = row * 40 + jx
            const open = (values[jx] - low) * norm - 1
            const close = (values[jx + 1] - low) * norm - 1
            const x = (jx - 19.5) * 0.125
            const z = (row - 1) * 1.62
            const color = other.setHex(close > open ? 0xffd071 : 0x70e8ff).multiplyScalar(row === f.choice ? 1.7 : 0.32)
            for (let j = 0; j < 2; j++) {
              dummy.position.set(x, (open + close) * 0.5, z)
              dummy.rotation.set(0, 0, 0)
              dummy.scale.set(
                j ? 0.009 : 0.079,
                Math.max(0.026, Math.abs(open - close)) + (j ? 0.22 : 0),
                j ? 0.009 : 0.079,
              )
              dummy.updateMatrix()
              bars.setMatrixAt(i * 2 + j, dummy.matrix)
              bars.setColorAt(i * 2 + j, color)
            }
          }
        }
        bars.instanceMatrix.needsUpdate = true
        bars.instanceColor!.needsUpdate = true
      }
    }
    renderer.render(scene, camera)
  }
  function dispose() {
    const resources = new Set<T.Material | T.BufferGeometry>()
    scene.traverse((obj) => {
      if (obj instanceof T.Mesh || obj instanceof T.Line || obj instanceof T.Points) {
        resources.add(obj.geometry)
        for (const m of [obj.material].flat()) resources.add(m)
        if (obj instanceof T.InstancedMesh) obj.dispose()
      }
    })
    resources.forEach((r) => r.dispose())
    harbour?.dispose()
    clearPreviews()
    renderer.dispose()
  }
  return { draw, dispose }
}
