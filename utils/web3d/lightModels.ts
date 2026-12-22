import * as T from 'three'

function bezier(a: number, b: number, c: number, d: number, t: number) {
  const s = 1 - t
  return s * s * s * a + 3 * s * s * t * b + 3 * s * t * t * c + t * t * t * d
}

// Generate both wings from each sample so even the veins line up during flight.
export function butterflyModel(seed: number, compact: boolean) {
  const group = new T.Group()
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const vertices: number[] = [],
    tint: number[] = []
  for (let i = 0; i < (compact ? 8200 : 12800); i++) {
    const upper = random() < 0.62
    const u = random(),
      line = random()
    const f = line < 0.21 ? Math.round(u * 15) / 15 : u
    const r = line > 0.82 ? 1 - random() ** 3 * 0.09 : line > 0.72 ? 0.8 + random() * 0.013 : Math.sqrt(random())
    let x, y
    if (!upper) {
      x = bezier(0.56, 0.88, 0.26, 0.04, f)
      y =
        bezier(-0.045, -0.28, -0.79, -0.24, f) - 0.16 * Math.exp(-(((f - 0.57) / 0.041) ** 2)) + 0.02 * Math.cos(f * 46)
    } else if (f < 0.48) {
      x = bezier(0.02, 0.33, 0.99, 1, f / 0.48)
      y = bezier(0.1, 0.47, 0.86, 0.69, f / 0.48)
    } else {
      x = bezier(1, 0.99, 0.76, 0.51, (f - 0.48) / 0.52)
      y = bezier(0.69, 0.42, 0.02, -0.06, (f - 0.48) / 0.52)
    }
    const bend = 0.04 * Math.sin(r * 4.8) * Math.sin(f * 12)
    x = 0.016 + x * r + bend * 0.35
    y = y * r + bend + (upper ? 0.026 : -0.025)
    let z = 0.2 * Math.sin(r * Math.PI) * Math.cos(3 * f) + 0.055 * Math.sin(9 * f) * r
    const body = random() < 0.042
    if (body) {
      const a = random()
      x = a > 0.8 ? 0.01 + 0.16 * ((a - 0.8) * 5) ** 2 : 0.024 * random() * Math.sin(a * Math.PI)
      y = a > 0.8 ? 0.1 + (a - 0.8) * 1.25 : a * 0.5 - 0.3
      z = 0.04
    }
    const gold = body || r > 0.993 || (line < 0.21 && r > 0.7)
    const v = 0.37 + 0.48 * r + 0.15 * Math.cos(32 * f + 6 * r)
    const size = random() ** 5
    for (const side of [-1, 1]) {
      vertices.push(side * x * 2.5, y * 2.52, z * 2.5)
      if (gold) tint.push(1, 0.63, 0.22, size)
      else tint.push(0.04, v * v, 0.94 - 0.48 * r, size)
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('tint', new T.Float32BufferAttribute(tint, 4))
  const uniforms = { time: { value: 0 }, pixels: { value: 0 }, pulse: { value: 0 } }
  const wings = new T.Points(
    geometry,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      vertexShader: `
      attribute vec4 tint;
      varying vec3 col;
      uniform float time, pixels, pulse;
      void main() {
        vec3 p=position;
        float flap=.29+.35*sin(time*2.7-.64*abs(p.x)+.24*p.y);
        p.x*=cos(flap);
        p.z+=abs(position.x)*sin(flap);
        p*=1.+.2*pulse;
        vec4 eye=modelViewMatrix*vec4(p,1.);
        float scale=pixels*projectionMatrix[1][1]*length(modelViewMatrix[0].xyz)/(-2.*eye.z);
        float size=(.031+.072*tint.a)*scale;
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(size,1.35,18.);
        col=tint.rgb*(.72+.28*sin(position.y*9.+time*2.1+tint.a*6.)+pulse)*min(1.,size/1.35);
      }`,
      fragmentShader: `
      varying vec3 col;
      void main(){
        vec2 d=2.*gl_PointCoord-1.;
        float f=max(0.,1.-dot(d,d));
        gl_FragColor=vec4(col,.64*f*f*f);
      }`,
    }),
  )
  wings.frustumCulled = false
  group.add(wings)
  return {
    group,
    update(t: number, burst: number, pixels: number) {
      uniforms.time.value = t
      uniforms.pulse.value = burst
      uniforms.pixels.value = pixels
      group.position.y = 0.09 * Math.sin(t * 1.5)
      group.rotation.set(-0.1, 0.15 * Math.cos(t * 0.8), 0.12 * Math.sin(t * 0.7) - 0.08)
    },
  }
}

// One instanced surface per petal. The fragment shader draws the fine luminous filaments.
export function bloomModel(seed: number, compact: boolean) {
  const group = new T.Group()
  const uniforms = { time: { value: 0 }, pulse: { value: 0 } }
  const petals = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1, compact ? 18 : 32, compact ? 36 : 56),
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      blending: T.AdditiveBlending,
      vertexShader: `
        uniform float time,pulse;
        varying vec2 coord;
        varying float layer;
        void main(){
          layer=floor(float(gl_InstanceID)/8.);
          coord=uv;
          float u=uv.x*2.-1., v=uv.y;
          float beat=.065*sin(time*2.4+layer*1.4)+pulse*.3;
          float width=pow(max(0.,sin(v*3.141593)),.62)*(.52+.72*v);
          float r=(2.36-.49*layer+beat)*v;
          float a=.39*u*width+.5*v+.08*sin(time+v*3.+layer);
          float z=(.55*layer-.62)*v*v+.43*width*(1.-u*u)+.15*sin(4.*u+time)*v+beat;
          vec3 p=vec3(r*cos(a),r*sin(a),z);
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);
        }`,
      fragmentShader: `
        varying vec2 coord;
        varying float layer;
        uniform float time,pulse;
        void main(){
          float v=coord.y, edge=abs(2.*coord.x-1.);
          float thread=coord.x*13.+.12*sin(v*7.-time+layer);
          float aa=clamp(fwidth(thread),.025,.5);
          float strand=1.-smoothstep(.04,.04+aa,abs(fract(thread)-.5));
          float rim=smoothstep(.89,1.,edge);
          float wave=pow(.5+.5*cos(v*15.-time*3.2+layer*2.+edge),6.);
          vec3 color=mix(vec3(1.,.47,.07),vec3(.99,.025,.22),smoothstep(.24,.96,v-.21*layer));
          color+=vec3(.2,.25,.62)*rim;
          float strength=.16+.49*strand+.31*rim+.16*wave+pulse*.28;
          gl_FragColor=vec4(color,strength*(.55+.45*v));
        }`,
    }),
    24,
  )
  for (let i = 0; i < petals.count; i++) {
    petals.setMatrixAt(i, new T.Matrix4().makeRotationZ((i * Math.PI) / 4 + Math.floor(i / 8) * 0.39))
  }
  petals.frustumCulled = false
  group.add(petals)
  return {
    group,
    update(t: number, burst: number) {
      uniforms.time.value = t
      uniforms.pulse.value = burst
      group.rotation.set(0.29 + 0.12 * Math.sin(t * 0.7), -0.14, 0.13 * t + (seed % 6))
    },
  }
}
