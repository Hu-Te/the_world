// Coordinates are in viewport heights so orbital trails stay round at any aspect.
export const showroom = `
varying vec2 v;
uniform vec3 centers[3],hues[3];
uniform float time,aspect,winter;
uniform vec3 focus;
float hash(vec2 p) {
  vec3 q=fract(p.xyx*vec3(.1031,.11369,.13787));
  q+=dot(q,q.yzx+19.19);
  return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
             mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float stars(vec2 p){
  vec2 cell=floor(p);
  float k=hash(cell);
  vec2 d=fract(p)-.15-.7*vec2(hash(cell+2.),hash(cell+7.));
  return smoothstep(.77,1.,k)*exp(-dot(d,d)*116.)*(.67+.33*sin(time*1.2+231.*k));
}
void main(){
  float y=1.-v.y;
  vec2 p=vec2((v.x-.5)*aspect,y);
  float t=time*.065;
  float horizon=.50+.064*p.x*p.x;
  float depth=y-horizon;
  vec3 color=vec3(.008,.017,.057);
  if(depth<.04){
    vec2 uv=p*vec2(2.1,3.2);
    float gas=noise(uv+t);
    gas+=.52*noise(uv*2.7+gas*1.9-t);
    gas+=.24*noise(uv*6.8+gas*2.1);
    gas+=.12*noise(uv*17.+gas*2.3+t);
    float veil=pow(max(.0,gas-.56),2.);
    vec3 nebula=mix(vec3(.14,.075,.46),vec3(.036,.42,.68),smoothstep(-.32,.32,p.x+.16*sin(uv.y+t)));
    color+=nebula*veil*.69;
    color+=vec3(.62,.8,1.)*(stars(p*69.)+.65*stars(p*124.));
    color+=focus*.15*exp(-abs(depth)*8.);
    // A distant arc of atmosphere, lit just above the horizon.
    float arc=length(vec2(p.x,p.y-1.46))-1.17;
    color+=vec3(.19,.35,.75)*(.14*exp(-abs(arc)*17.)+.46*exp(-abs(arc)*292.));
    color*=1.-.6*smoothstep(0.,.19,arc);
  }
  float water=noise(vec2(p.x*16.,y*240.-time*.9))-.5;
  float ripple=water*.032+.003*sin(395.*y+3.*sin(p.x*18.)-time*2.);
  vec3 sea=vec3(.014,.027,.081)+(.14+.14*water)*focus*exp(-abs(depth)*10.);
  color=mix(color,sea,smoothstep(-.014,.017,depth));
  color+=vec3(.16,.32,.64)*exp(-abs(depth)*140.)*.55;
  // Fine strands weave between the stations, with sparks moving along their crests.
  for(int j=0;j<5;j++){
    float k=float(j);
    float a=p.x*5.+.26*k+time*.36;
    float strand=p.y-.49-.089*cos(a)-.034*sin(p.x*11.+k*.5-t)-.009*k;
    float pulse=pow(max(0.,sin(p.x*4.-time+k*.3)),28.);
    color+=mix(vec3(.17,.28,.96),focus,.5)*(.15+pulse*.56)*exp(-abs(strand)*530.);
  }
  for(int i=0;i<3;i++){
    vec3 c=centers[i];
    if(c.z<=0.)continue;
    vec2 d=vec2((v.x-c.x)*aspect,y-c.y)/c.z;
    float aura=exp(-1.18*dot(d*vec2(.97,.73)+vec2(0.,.73),d*vec2(.97,.73)+vec2(0.,.73)));
    color+=hues[i]*.13*aura;
    float reflection=exp(-abs(d.x+ripple*5.)*3.-max(0.,d.y)*2.9)*smoothstep(.0,.16,d.y);
    color+=hues[i]*reflection*(.43+water*.6);
    vec2 q=vec2(d.x,d.y*5.8);
    float r=length(q), a=atan(q.y,q.x);
    float edge=abs(r-1.);
    float glint=pow(max(.0,cos(a*2.-time*1.2)),26.);
    float caustic=exp(-edge*16.)*.22+exp(-edge*92.)*(.66+glint);
    caustic+=exp(-abs(r-1.13)*100.)*(.25+.21*sin(4.*a+time));
    caustic+=exp(-abs(r-.83)*125.)*.36*smoothstep(0.,.4,sin(a*26.-time));
    color+=hues[i]*(caustic+.4*exp(-r*r*2.5));
  }
  float alpha=mix(1.,smoothstep(-.04,.025,depth),winter);
  gl_FragColor=vec4(color+(hash(gl_FragCoord.xy)-.5)*.007,alpha);
}`
