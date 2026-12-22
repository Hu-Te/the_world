import * as T from 'three'

// The panorama needs a silhouette from every camera angle. Use one solid lens
// with a procedural interior, not a second camera or a cropped ocean mesh.
export function tidalGlobe(time: T.IUniform<number>, phase: number) {
  const burst = { value: 0 }
  const globe = new T.Mesh(
    new T.SphereGeometry(2.16, 80, 52),
    new T.ShaderMaterial({
      uniforms: { time, phase: { value: phase }, burst },
      vertexShader: `
        varying vec3 n, view;
        varying vec2 orbit;
        void main() {
          vec4 p = modelViewMatrix * vec4(position, 1.);
          n = normalMatrix * normal;
          view = -p.xyz;
          vec3 eye = normalize(-modelViewMatrix[3].xyz);
          orbit = vec2(dot(eye, normalize(modelViewMatrix[0].xyz)), eye.y);
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: `
        uniform float time, phase, burst;
        varying vec3 n, view;
        varying vec2 orbit;

        float hash(vec2 p) {
          vec3 q = fract(p.xyx * vec3(.1031, .103, .0973));
          q += dot(q, q.yzx + 33.33);
          return fract((q.x + q.y) * q.z);
        }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f*f*(3.-2.*f);
          return mix(mix(hash(i), hash(i+vec2(1,0)), f.x),
                     mix(hash(i+vec2(0,1)), hash(i+1.), f.x), f.y);
        }
        float swell(float x, float t) {
          return .112*sin(4.6*x+t+.55*sin(3.*x-t)) + .036*sin(9.*x-t*1.3)
               + .016*sin(16.*x+t*1.4);
        }

        void main() {
          vec3 N = normalize(n), V = normalize(view);
          vec3 right = normalize(cross(vec3(0,1,0), V));
          vec2 uv = vec2(dot(N,right), dot(N,cross(V,right)));
          float facing = clamp(dot(N,V),0.,1.);
          float r = length(uv);
          float aa = max(.001, fwidth(uv.x));
          float t = time*.63 + phase;
          // A curved horizon with separate parallax for the moon, shore and swells.
          vec2 p = uv * (1. + .28*(1.-facing));
          p.y += .105*p.x*p.x + orbit.y*.48;
          vec2 moon = vec2(.19-orbit.x*.31, .365+.022*sin(t*.4));
          float d = length(p-moon);
          vec3 mint = vec3(.33,1.,.93);
          vec3 sky = mix(vec3(.075,.57,.69),vec3(.009,.036,.15),smoothstep(.04,.8,p.y));
          sky += vec3(.46,.92,1.)*(.7*exp(-5.*d)+.52*exp(-17.*abs(d-.136)));
          sky += vec3(1.,.99,.86)*(1.-smoothstep(.136-aa,.136+aa,d));
          vec2 stars = (p+vec2(orbit.x*.14,0.))*24.;
          float seed = hash(floor(stars));
          sky += smoothstep(.948,1.,seed)*exp(-36.*dot(fract(stars)-.5,fract(stars)-.5))
                 * (.65+.35*sin(3.*t+seed*460.));
          float coast = abs(p.x-moon.x);
          float x = p.x+orbit.x*.26;
          float ridge = .09 + smoothstep(.12,.95,coast)*
            (.26*noise(vec2(x*5.,phase))+.11*noise(vec2(x*13.,2.))+.042*noise(vec2(x*44.,3.)));
          sky = mix(sky, vec3(.024,.18,.29)+.18*mint*exp(-coast*4.),1.-smoothstep(ridge-aa,ridge+aa,p.y));

          // Wave crests curl toward the viewer; the fine lines fade below pixel scale.
          float u = p.x + orbit.x*.48;
          float h = swell(u,t);
          float waterline = .014 + h;
          float z = waterline-p.y;
          float chop = noise(vec2(13.*u+t, 58.*p.y-t*2.));
          float fleck = noise(vec2(u*49.-t, p.y*112.+t*3.));
          float back = .105+.26*swell(u+1.,t*.81);
          float path = exp(-abs(p.x-moon.x+.12*(chop-.5))*(8.+15.*max(p.y,0.)));
          vec3 sea = mix(vec3(.018,.20,.33),vec3(.03,.69,.77),chop*chop);
          sea += vec3(.94,1.,.88)*path*(.35+1.9*smoothstep(.4,.84,chop));
          vec3 col = mix(sky,sea,1.-smoothstep(back-aa,back+aa,p.y));
          float depth = max(0.,z);
          float flow = depth + .1*sin(depth*6.+t+u*3.)*depth + .18*h*sin(depth*7.);
          float lines = flow*75. + .45*chop - t*2.;
          float streak = pow(.5+.5*cos(lines),5.)*(1.-smoothstep(1.2,3.5,fwidth(lines)));
          float rays = noise(vec2((u-.28*depth)*16.+t,depth*2.-t*.32));
          float glow = exp(-depth*3.6);
          vec3 deep = vec3(.009,.041,.155) + vec3(.005,.56,.62)*glow*(.35+rays);
          deep += mint*(.24+.35*glow)*streak*(.35+.65*rays);
          deep += vec3(.01,.38,.49)*exp(-abs(flow-.43)*9.)*(.46+rays);
          deep += mint*exp(-abs(z)*22.)*(.57+fleck) + vec3(.7,1.,1.)*exp(-abs(z)*82.);
          deep += vec3(.65,1.,.97)*smoothstep(.64,.94,fleck)*exp(-abs(z)*6.);
          col = mix(col,deep,smoothstep(-aa,aa,z+.012*(chop-.5)));

          // Dark internal bevel, fine cyan rim and two moving reflections in the glass.
          float edge = 1.-facing;
          float highlight = dot(uv, normalize(vec2(-.65+.16*orbit.x,.8)));
          col *= 1.-.63*smoothstep(.67,1.,r);
          col += vec3(.12,.65,.94)*edge*edge + mint*pow(edge,5.);
          col += vec3(.32,.83,1.)*exp(-abs(r-.932)*66.)*(.32+.68*abs(highlight));
          col += vec3(.85,1.,1.)*exp(-abs(r-.885)*31.)*smoothstep(.64,.88,highlight);
          col += vec3(.54,.95,1.)*exp(-abs(r-.84)*28.)*smoothstep(.71,.84,-highlight);
          col += vec3(.24,.74,.95)*pow(max(0.,-uv.y),5.)*(.25+rays);
          gl_FragColor = vec4(col+burst*mint*(.32+glow),1.);
        }`,
    }),
  )
  const reflection = new T.Mesh(
    new T.PlaneGeometry(6.6, 6.6).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      uniforms: { time, phase: { value: phase }, burst },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
        varying vec2 offset;
        void main() {
          offset = position.xz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }`,
      fragmentShader: `
        varying vec2 offset;
        uniform float time, phase, burst;
        void main() {
          float t = time*.89 + phase;
          float d = length(offset);
          float w = d + .045*sin(11.*offset.y+t)*sin(5.*offset.x-t);
          float ripple = pow(.5+.5*cos(w*17.-t*2.),5.);
          float pool = exp(-d*d*1.15)*(.72-.16*sin(t));
          float glow = pool + (.08+.48*ripple)*exp(-d*d*.42);
          gl_FragColor = vec4(vec3(.14,.84,1.)*glow*(1.+burst), 1.);
        }`,
    }),
  )
  reflection.position.y = -2.15
  return {
    globe,
    reflection,
    update(t: number, pulse: number) {
      burst.value = pulse
      globe.position.y = 0.27 + Math.sin(t * 0.89 + phase) * 0.075
    },
  }
}
