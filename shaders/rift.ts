import * as T from 'three'

// The lensed half of the disc follows the camera; the foreground dust orbits in world space.
export function riftModel(seed: number) {
  const group = new T.Group()
  const uniforms = { time: { value: 0 }, pulse: { value: 0 } }
  const lens = new T.Mesh(
    new T.PlaneGeometry(6.52, 5),
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `
      varying vec2 coord;
      void main(){
        coord=position.xy;
        vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
        center.xy+=coord*length(modelViewMatrix[0].xyz);
        gl_Position=projectionMatrix*center;
      }`,
      fragmentShader: `
      varying vec2 coord;
      uniform float time, pulse;
      void main(){
        vec2 p=mat2(.978,-.208,.208,.978)*coord;
        float r=length(p);
        float a=atan(p.y,p.x);
        float rim=abs(r-1.085);
        float ring=.95*exp(-rim*76.)+.41*exp(-rim*10.);
        float warped=length(vec2(p.x,p.y*.93))-.97;
        float upper=exp(-abs(warped-.29)*7.)*smoothstep(.0,.55,p.y);
        float lower=exp(-abs(r-1.18)*22.)*smoothstep(.0,.5,-p.y);
        float y=p.y+.16+.09*exp(-p.x*p.x);
        float band=abs(y)/(.145+.08*abs(p.x));
        float disk=exp(-band*2.1)*(1.-smoothstep(1.54,3.06,abs(p.x)));
        float t=time*.67;
        float u=mix(warped,y,smoothstep(.0,.32,disk));
        float phase=48.*u+2.*sin(3.*a+t)+1.7*sin(p.x*2.-t);
        float grain=.89+.17*sin(phase)+.11*sin(phase*2.8+a*4.-t)+.08*cos(phase*6.2-3.*t);
        float heat=(upper+lower+disk*2.35)*grain*(1.-p.x*.19)+ring;
        heat+=.19*exp(-abs(r-1.24)*2.)+.12*exp(-band*.65);
        heat*=1.+pulse*.65;
        vec3 fire=vec3(1.8,.64,.19)*heat+vec3(.14,.3,.5)*heat*heat;
        float shadow=1.-smoothstep(1.02,1.09,r);
        float glow=1.-smoothstep(2.67,3.2,r);
        float opacity=max(shadow,clamp(heat*2.9,0.,1.))*glow;
        gl_FragColor=vec4(vec3(.008,.003,.026)+fire/max(.23,opacity),opacity);
      }`,
    }),
  )
  group.add(lens)
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const positions = []
  for (let i = 0; i < 950; i++) {
    const a = random() * Math.PI * 2,
      r = 1.52 + random() * 1.32
    positions.push(r * Math.cos(a), (random() - 0.5) * 0.14, r * Math.sin(a))
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  const dust = new T.Points(
    geometry,
    new T.PointsMaterial({
      size: 0.027,
      color: 0xffb661,
      transparent: true,
      depthWrite: false,
      opacity: 0.6,
      blending: T.AdditiveBlending,
    }),
  )
  dust.rotation.order = 'ZXY'
  dust.rotation.x = 0.14
  dust.rotation.z = 0.21
  dust.renderOrder = -1
  group.add(dust)
  return {
    group,
    update(t: number, burst: number) {
      uniforms.time.value = t
      uniforms.pulse.value = burst
      dust.rotation.y = 0.31 * t
    },
  }
}
