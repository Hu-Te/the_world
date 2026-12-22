import { gates } from './gates'
// Both renderers use this small common subset of WGSL. Coordinates are measured
// in event-horizon radii, with +Y pointing up.
const field = `
fn hash(p: vec2f) -> f32 {
  var q: vec3f = fract(vec3f(p.x,p.y,p.x)*0.1031);
  q += vec3f(dot(q,q.yzx+vec3f(33.33)));
  return fract((q.x+q.y)*q.z);
}
fn noise(p: vec2f) -> f32 {
  let i: vec2f = floor(p);
  let f: vec2f = fract(p);
  let u: vec2f = f*f*(vec2f(3.)-2.*f);
  return mix(mix(hash(i),hash(i+vec2f(1.,0.)),u.x),
             mix(hash(i+vec2f(0.,1.)),hash(i+vec2f(1.)),u.x),u.y);
}
fn dust(p: vec2f) -> f32 {
  let id: vec2f = floor(p);
  let seed: f32 = hash(id);
  let d: vec2f = fract(p)-vec2f(0.14)-0.72*vec2f(hash(id+vec2f(7.)),hash(id-vec2f(17.)));
  return smoothstep(0.83,1.,seed)*exp(-dot(d,d)*(950.-seed*710.));
}
fn plasma(p: vec2f) -> f32 {
  let a: f32 = noise(p);
  let q: vec2f = p*2.13+vec2f(0.,a*1.7);
  return a*0.39+noise(q)*0.26+noise(q*2.7)*0.18+noise(q*6.3)*0.11+noise(q*13.)*0.06;
}
${gates}
fn shade(pixel: vec2f, frame: vec4f, motion: vec4f, flight: vec4f, pointer: vec4f, scenes: vec4f) -> vec3f {
  let res: vec2f = frame.xy;
  let uv: vec2f = pixel/res;
  let t: f32 = frame.z;
  let mode: f32 = frame.w;
  let warp: f32 = flight.x;
  let focus: f32 = flight.y;
  let transition: f32 = smoothstep(.44,.76,focus);
  var lobby: vec3f = vec3f(0.);
  if(transition<1.){
    lobby=gallery(uv,res,motion,flight,pointer,scenes,t);
    if(transition==0. && warp<.001){return lobby+vec3f((hash(pixel)-.5)*.025);}
  }
  let unit: f32 = min(res.y,res.x*1.43);
  let p: vec2f = (uv-vec2f(.5,.58))*res/unit;
  let mouse: vec2f = (uv-pointer.xy)*res/unit;
  let lens: f32 = pointer.z*exp(-dot(mouse,mouse)*39.);
  let radius: f32 = length(p);
  let polar: f32 = atan2(p.y,p.x);
  let hue: vec3f = mix(mix(vec3f(.40,.81,.94),vec3f(.88,.73,.53),smoothstep(0.,1.,mode)),vec3f(.21,.48,1.),smoothstep(1.,2.,mode));
  let q: vec2f = p+mouse*lens*.21;
  let drift: f32 = motion.x*.08+.051*sin(t*.17);
  var color: vec3f = vec3f(.0);
  if(scenes.y>=3.){
    color = aurora(q*.62+vec2f(0.,.56),t,scenes.y)*.18;
  } else if(mode<.5){
    color = vec3f(.008,.018,.061)+vec3f(.08,.34,.62)*exp(-abs(uv.y-.68)*6.)*(.5+plasma(q*4.+vec2f(t*.017,0.)));
    color += vec3f(dust(q*40.)*.53);
    color += vec3f(.06,.43,.55)*exp(-abs(q.y+.04)*9.);
  } else if(mode<1.5){
    color = eclipse(q*.86+vec2f(.0,.57),t)*vec3f(.62,.56,.54);
  } else {
    color = nebula(q*.66+vec2f(.0,.588),t)*vec3f(.47,.39,.72);
  }
  color *= (.22+.78*smoothstep(.08,.43,uv.y))*(1.-.45*smoothstep(.65,1.,uv.y));
  let origin: vec2f = p-motion.xy*.012*res/unit;
  let core: f32 = length(origin);
  let art: f32 = smoothstep(1.25,1.85,mode)*(1.-step(3.,scenes.y));
  let flare: f32 = exp(-abs(origin.y)*590.-abs(origin.x)*6.)+.23*exp(-abs(origin.y)*92.-abs(origin.x)*5.);
  let power: f32 = .88+.12*sin(t*3.)+motion.z*.7+flight.z;
  color *= 1.-art*.57*exp(-radius*1.65);
  color += art*power*(1.-warp)*(vec3f(.035,.41,1.)*(flare+1.28*exp(-core*13.))+vec3f(.74,.95,1.)*2.*exp(-core*72.));
  let burst: f32 = flight.z;
  color += hue*.3*burst*exp(-80.*abs(radius-.68*(1.-burst)));
  let depth: f32 = log(.04+radius)*6.-flight.w;
  let tunnel: f32 = plasma(vec2f(polar*42.,depth*.37));
  let streaks: f32 = pow(tunnel,4.)*6.+.45*pow(.5+.5*cos(depth*4.+tunnel),8.);
  let jet: vec3f = hue*streaks*min(1.,radius*3.)*warp*warp;
  return jet+mix(lobby,color,transition)+vec3f((hash(pixel)-.5)*.031);
}
`

export const wgsl =
  `
struct Parameters { frame: vec4f, motion: vec4f, flight: vec4f, pointer: vec4f, scenes: vec4f }
@group(0) @binding(0) var<uniform> params: Parameters;
@vertex fn vertex(@builtin(vertex_index) id: u32) -> @builtin(position) vec4f {
  return vec4f(f32(id & 1u)*4.-1., f32(id >> 1u)*4.-1.,0.,1.);
}
` +
  field +
  `
@fragment fn fragment(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  return vec4f(shade(vec2f(pos.x,params.frame.y-pos.y),params.frame,params.motion,params.flight,params.pointer,params.scenes),1.);
}`

export const glsl =
  `#version 300 es
precision highp float;
uniform vec4 uFrame, uMotion, uFlight, uPointer, uScenes;
out vec4 result;
` +
  field
    .replace(/fn (\w+)\((.*?)\) -> (\w+)/g, '$3 $1($2)')
    .replace(/(?:let |var )?(\w+): (\w+)/g, '$2 $1')
    .replace(/vec(\d)f/g, 'vec$1')
    .replaceAll('f32', 'float')
    .replaceAll('atan2', 'atan') +
  `
void main(){result=vec4(shade(gl_FragCoord.xy,uFrame,uMotion,uFlight,uPointer,uScenes),1.);}`
