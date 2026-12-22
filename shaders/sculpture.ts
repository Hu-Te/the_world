import * as T from 'three'
import type { Exhibit } from '~/utils/exhibits'

// The same surface language works on instanced blocks and free-form sculptures.
// Reflections are analytic light strips, so no environment maps need downloading.
export function prism(work: Exhibit, time: { value: number }, blocks = false) {
  return new T.ShaderMaterial({
    uniforms: {
      time,
      tint: { value: new T.Color(work.accent) },
      ink: { value: new T.Color(work.pigment) },
      folds: { value: 3 + (work.seed % 7) },
      phase: { value: (work.seed % 628) / 100 },
    },
    side: T.DoubleSide,
    vertexShader: `
      uniform float time,folds,phase;
      varying vec3 vPos, coord;
      varying vec2 st;
      void main(){
        vec3 p=position;
        coord=p;
        st=uv;
        #ifdef USE_INSTANCING
          p=(instanceMatrix*vec4(p,1.)).xyz;
        #else
          float a=atan(p.y,p.x);
          float l=length(p.xy);
          float wave=sin(folds*a+phase+2.2*p.z+time*.5)*smoothstep(0.,.6,l);
          p*=1.+.155*wave+.065*cos(p.z*7.-time*.64);
          float twist=.48*p.z+.22*sin(time*.4+phase);
          p.xy=mat2(cos(twist),sin(twist),-sin(twist),cos(twist))*p.xy;
        #endif
        vec4 view=modelViewMatrix*vec4(p,1.);
        vPos=view.xyz;
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader: `
      uniform vec3 tint,ink;
      uniform float time,phase,folds;
      varying vec3 vPos,coord;
      varying vec2 st;
      void main(){
        vec3 n=normalize(cross(dFdx(vPos),dFdy(vPos)));
        vec3 eye=normalize(-vPos);
        vec3 ray=reflect(-eye,n);
        float f=pow(1.-abs(dot(eye,n)),2.);
        float stripe=ray.y+.21*ray.x+.16*sin(ray.z*3.+time*.4+phase);
        float sheen=exp(-abs(stripe-.35)*14.)+.64*exp(-abs(stripe+.39)*28.);
        vec3 palette=mix(ink,tint,.47+.43*sin(coord.z*3.+ray.x*2.+phase+time*.35));
        vec3 col=vec3(.025,.045,.11)+palette*(.145+.38*max(0.,n.y));
        col+=(palette+.45)*(sheen+.25*f)+vec3(.48,.74,1.)*f;
        #ifdef BLOCKS
          vec3 q=abs(coord);
          float edge=max(min(q.x,q.y),min(max(q.x,q.y),q.z));
          col*=.58;
          col+=vec3(.54,.67,.84)*max(0.,n.y);
          col+=mix(vec3(.14,.52,1.),vec3(.93,1.,1.),.5+.5*sin(time*2.+vPos.x))*smoothstep(.38,.445,edge);
        #else
          float thread=abs(sin(3.14159*(st.y*(folds+6.)+2.*st.x-time*.2)));
          col+=(palette+.3)*.32*(1.-smoothstep(.02,.12+fwidth(thread),thread));
          col+=vec3(.26,.04,.37)*(.5+.5*sin(7.*stripe+phase));
        #endif
        gl_FragColor=vec4(col,1.);
      }`,
    defines: blocks ? { BLOCKS: 1 } : {},
  })
}

export function sculpture(work: Exhibit, time: { value: number }, compact: boolean) {
  const code = work.seed
  const resolution = compact ? 180 : 320
  let body: T.BufferGeometry
  switch (work.form) {
    case 'crystal':
      body = new T.IcosahedronGeometry(1.85, compact ? 21 : 35)
      break
    case 'knot':
      body = new T.TorusKnotGeometry(1.18, 0.32 + (code % 17) / 100, resolution, 22, 2, 3 + 2 * ((code >>> 6) % 3))
      break
    case 'helix': {
      const path = Array.from({ length: 120 }, (_, i) => {
        const f = i / 119,
          a = 5 * Math.PI * f
        return new T.Vector3(1.17 * Math.cos(a), 3.5 * f - 1.75, 1.17 * Math.sin(a))
      })
      body = new T.TubeGeometry(new T.CatmullRomCurve3(path), resolution, 0.32, 18)
      break
    }
    case 'star': {
      const path = Array.from({ length: 12 }, (_, i) => {
        const r = i % 2 ? 0.93 : 2.03,
          a = (i * Math.PI) / 6
        return new T.Vector3(r * Math.sin(a), r * Math.cos(a), 0.32 * Math.sin(a * 3))
      })
      body = new T.TubeGeometry(new T.CatmullRomCurve3(path, true), resolution, 0.22, 16, true)
      break
    }
    default:
      body = new T.TorusGeometry(1.56, 0.48 + (code % 23) / 100, 34, resolution)
  }
  const mesh = new T.Mesh(body, prism(work, time))
  mesh.frustumCulled = false
  return mesh
}
