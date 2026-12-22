import * as T from 'three'

// A camera-facing corona behind a real 3D accretion disk. Both layers use the
// same pulse clock so the shock front travels with the ejected particles.
export function nebula(compact: boolean) {
  const uniforms = { time: { value: 0 }, pixels: { value: 1 }, pulse: { value: 0 } }
  const corona = new T.Mesh(
    new T.PlaneGeometry(18, 18),
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `
      varying vec2 p;
      void main(){
        p=position.xy;
        vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
        gl_Position=projectionMatrix*(center+vec4(p,0.,0.));
      }`,
      fragmentShader: `
      varying vec2 p;
      uniform float time, pulse;
      float hash(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.11369,.13787));
        q+=dot(q,q.yzx+19.19);
        return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
                   mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
      }
      void main(){
        float r=length(p);
        float a=atan(p.y,p.x);
        float shock=1.-pulse;
        float kick=pulse*sin(shock*3.14159);
        float R=1.23+.09*sin(time*.74)+kick*.73;
        vec2 q=vec2(cos(a+r*.58-time*.14),sin(a+r*.58-time*.14));
        float smoke=noise(q*4.+r*1.2)*.55+noise(q*11.-r*3.+time*.18)*.3+noise(q*29.+r*5.)*.15;
        float rays=pow(noise(q*97.+time*.16),3.);
        float d=r-R;
        float rim=abs(d+.042*sin(a*9.+time)+.08*(smoke-.5));
        float flame=exp(-max(0.,d)*2.3)*(smoke*smoke*2.4+rays*.56);
        vec3 fire=mix(vec3(.55,.14,1.),vec3(1.,.36,.075),smoothstep(-.85,.65,sin(a*2.+time*.23+smoke)));
        vec3 col=fire*(flame+exp(-rim*9.)+.38*exp(-rim*2.));
        col+=vec3(1.,.8,.58)*(1.62*exp(-rim*49.)+.68*exp(-abs(r-R+.12)*75.));
        col*=smoothstep(-.2,.015,d);
        float flare=abs(p.y-.28*p.x);
        col+=vec3(1.,.42,.16)*exp(-flare*22.-abs(d)*.79)*smoothstep(.5,1.3,r);
        col+=vec3(.13,.27,1.)*smoke*exp(-abs(d)*.66)*smoothstep(.05,.6,d);
        float ring=abs(r-(R+shock*7.));
        col+=vec3(.42,.76,1.)*pulse*(1.6*exp(-ring*19.)+.5*exp(-ring*3.));
        col+=vec3(1.,.67,.35)*pow(pulse,7.)*2.2*exp(-r*.74);
        float alpha=max(1.-smoothstep(R,R+2.2,r),min(1.,max(col.r,max(col.g,col.b))*3.));
        gl_FragColor=vec4(col,alpha*(1.-smoothstep(7.,9.,r)));
      }`,
    }),
  )
  const coords = new Float32Array((compact ? 27000 : 64000) * 3)
  for (let i = 0; i < coords.length; i++) coords[i] = Math.random()
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.BufferAttribute(coords, 3))
  const material = new T.ShaderMaterial({
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    uniforms,
    vertexShader: `
      uniform float time, pixels, pulse;
      varying vec3 tint;
      void main() {
        float a=position.x*6.283185;
        float r=1.48+pow(position.y,1.8)*4.8;
        float s=position.z-.5;
        float t=a+time*1.15/(r*.72);
        float band=sin(r*9.-t*3.+time*.17);
        float h=s*(.13+.38*pow(abs(band),3.))+.12*sin(t*2.+r+time*.18);
        vec3 p=vec3(cos(t)*r,h,sin(t)*r);
        float kick=sin((1.-pulse)*3.14159)*pulse;
        p+=kick*normalize(vec3(p.x,s*9.,p.z))*(3.+position.z*11.);
        vec4 view=modelViewMatrix*vec4(p,1.);
        float spark=pow(abs(s)*2.,30.);
        tint=mix(vec3(1.,.52,.18),vec3(.68,.23,1.),smoothstep(1.5,3.,r));
        tint=mix(tint,vec3(.16,.64,1.),smoothstep(2.9,4.7,r));
        float front=step((modelViewMatrix*vec4(0.,0.,0.,1.)).z,view.z);
        tint*=mix(smoothstep(1.15,1.47,length(view.xy)),1.,front);
        tint*= (.14+.35*spark+.13*band+kick*.5)*(1.-smoothstep(4.1,6.4,r));
        gl_Position=projectionMatrix*view;
        gl_PointSize=clamp((.046+.11*spark+.1*kick)*pixels/max(1.,-view.z),1.4,16.);
      }`,
    fragmentShader: `
      varying vec3 tint;
      void main() {
        vec2 d=2.*gl_PointCoord-1.;
        float r=dot(d,d);
        gl_FragColor=vec4(tint*(exp(-r*7.)+.18*exp(-r*3.)),1.);
      }`,
  })
  const cloud = new T.Points(geometry, material)
  cloud.frustumCulled = false
  cloud.renderOrder = 3
  return { cloud, corona, uniforms }
}
