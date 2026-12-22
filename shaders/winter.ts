import * as T from 'three'

// Sky directions follow the projection, including the off-axis framing of the tree.
export function polarSky() {
  const material = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: { time: { value: 0 } },
    vertexShader: `
      varying vec3 ray;
      void main(){
        ray = position;
        gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
      }`,
    fragmentShader: `
      varying vec3 ray;
      uniform float time;
      float hash(vec2 p){
        vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));
        p3+=dot(p3,p3.yzx+33.33);
        return fract((p3.x+p3.y)*p3.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p), f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                   mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      float stars(vec2 p,float spread){
        vec2 cell=floor(p);
        float k=hash(cell);
        vec2 d=fract(p)-.18-.64*vec2(hash(cell+9.),hash(cell-7.));
        return smoothstep(.78,1.,k)*exp(-dot(d,d)*spread)*(.76+.24*sin(time*1.5+356.*k));
      }
      vec3 aurora(float x, float y, float phase){
        float t=time*.065+phase;
        float bend=.074*sin(5.*x+t)+.034*sin(10.*x-t*.7)+.008*sin(24.*x+t);
        float h=y-.241-bend-.042*phase;
        float u=x-y*.27+.036*sin(18.*x+t)+.012*sin(42.*x-t);
        float rays=noise(vec2(u*104.,t))*.5+noise(vec2(u*391.,t))*.28+noise(vec2(u*872.,t))*.22;
        float folds=noise(vec2(u*13.,t*.4));
        float veil=(.22+folds*folds)*(.49+1.08*rays*rays);
        float glow=exp(-abs(h)*19.)*.52+smoothstep(-.017,.02,h)*exp(-abs(h)*9.);
        vec3 hue=mix(vec3(.02,.93,.71),vec3(.10,.32,.98),smoothstep(.0,.17,h+.046*sin(x*8.)));
        return hue*veil*glow;
      }
      void main(){
        vec3 d=normalize(ray);
        float x=atan(d.x,-d.z), y=asin(clamp(d.y,-1.,1.));
        if(abs(x)>1.57) x=sign(x)*(3.14159265-abs(x));
        vec2 p=vec2(x,y);
        float haze=noise(p*5.)*.58+noise(p*11.)*.29+noise(p*32.)*.13;
        vec3 col=mix(vec3(.012,.032,.098),vec3(.20,.46,.64),exp(-max(y,0.)*7.));
        col+=vec3(.018,.052,.128)*haze;
        col+=aurora(x,y,0.)*.87+aurora(x+.22,y,1.9)*.48;
        col+=vec3(.81,.91,1.)*(stars(p*92.,390.)+stars(p*167.,750.)*.72);
        for(int i=0;i<3;i++){
          float k=float(i);
          vec2 s=vec2(x*5.+k*7.,2.+k);
          float ridge=.048-k*.041+noise(s)*.114+noise(s*3.)*.049+noise(s*13.)*.015+noise(s*39.)*.005;
          float depth=ridge-y;
          float ice=smoothstep(.058,.095,.035+noise(vec2(x*65.+y*95.,y*14.))*.064-depth);
          vec3 rock=mix(vec3(.085,.20,.34),vec3(.018,.060,.14),k*.42);
          rock+=vec3(.27,.38,.46)*ice*(1.-k*.48);
          rock+=vec3(.075,.15,.18)*exp(-abs(y)*18.);
          col=mix(col,rock,smoothstep(-.001,.001,depth));
        }
        gl_FragColor=vec4(col+(hash(gl_FragCoord.xy)-.5)*.014,1.);
      }`,
  })
  const sky = new T.Mesh(new T.SphereGeometry(75, 48, 24), material)
  sky.frustumCulled = false
  sky.renderOrder = -10
  return sky
}

// The four channels of each point describe size, sparkle phase, glow and assembly order.
export function lights(positions: number[], colors: number[], params: number[], snow = false) {
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geometry.setAttribute('params', new T.Float32BufferAttribute(params, 4))
  const material = new T.ShaderMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { time: { value: 0 }, pixels: { value: 1 }, wake: { value: 1 }, burst: { value: 0 } },
    defines: { SNOW: Number(snow) },
    vertexShader: `
      uniform float time, pixels, wake, burst;
      attribute vec4 params;
      varying vec3 tint;
      varying float flare;
      void main(){
        vec3 p=position;
        float a=params.y;
        float energy=.79+.21*sin(a+time*2.4);
        flare=params.z;
        #if SNOW
          p.y=mod(p.y-time*(.32+.12*cos(a)),14.)-.25;
          p.x+=sin(time*.55+a)*.54+sin(p.y*.65+a)*.32;
          p.z+=cos(time*.29+a)*.42;
          energy*=smoothstep(0.,.48,p.y);
        #else
          float on=smoothstep(params.w-.22,params.w,wake);
          energy*=on*(1.+3.*pow(max(0.,sin(a*6.3+time*1.6)),32.)+burst);
        #endif
        vec4 view=modelViewMatrix*vec4(p,1.);
        float z=max(1.,-view.z);
        #if SNOW
          energy*=smoothstep(.4,3.4,z)*(.4+.6*params.w);
          view.xy*=1.+burst*.8;
        #endif
        tint=color*energy;
        gl_PointSize=clamp(params.x*pixels/z,1.,320.);
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader: `
      varying vec3 tint;
      varying float flare;
      void main(){
        vec2 q=gl_PointCoord*2.-1.;
        float r=dot(q,q);
        if(r>1.)discard;
        #if SNOW
          float intensity=mix(exp(-r*4.),1.-smoothstep(.4,1.,r),flare);
        #else
          float intensity=exp(-r*7.)*.11+exp(-r*53.)*.54+exp(-r*372.)*2.8;
          intensity+=flare*(exp(-abs(q.x*q.y)*180.)*exp(-r*5.)*.6+exp(-r*3.)*.085);
        #endif
        gl_FragColor=vec4(tint*intensity,1.);
      }`,
  })
  const points = new T.Points(geometry, material)
  points.frustumCulled = false
  points.renderOrder = 2
  return points
}
