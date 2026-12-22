// Shared WGSL subset used by both renderers. Portal coordinates are measured
// from the waterline. Reflect the coordinates before evaluating the worlds.
export const gates = `
fn skyline(p: vec2f, seed: f32, t: f32) -> vec3f {
  let cell: f32 = floor(p.x);
  let chance: f32 = hash(vec2f(cell,seed));
  let dx: f32 = abs(fract(p.x)-.5);
  let h: f32 = .13+pow(chance,2.)*.47+.08*sin(cell);
  let y: f32 = p.y-h;
  let w: f32 = .27+.20*hash(vec2f(cell,seed+3.));
  let inset: f32 = dx/w+step(-.046,y)*.21+step(-.017,y)*.33;
  let solid: f32 = (1.-step(1.,inset))*(1.-step(0.,y));
  let facade: vec2f = vec2f(p.x*7.,p.y*134.);
  let windows: f32 = hash(floor(facade)+vec2f(seed));
  let light: f32 = step(.69,windows)*step(.53,fract(facade.y))*step(.25,fract(facade.x));
  let edge: f32 = step(.926,inset)+.6*step(-.005,y);
  let beacon: f32 = exp(-length(vec2f(dx,y*14.))*13.)*(.6+.4*sin(t*3.+seed+cell));
  return vec3f(solid,(light*.48+edge*.32)*solid,beacon);
}
fn metropolis(p: vec2f, t: f32, drift: f32) -> vec3f {
  let ice: vec3f = vec3f(.18,.8,1.);
  let vapor: f32 = plasma(p*vec2f(3.,6.)+vec2f(t*.03,0.));
  let solar: f32 = length(p-vec2f(drift,.63));
  var sky: vec3f = vec3f(.009,.057,.135)+ice*(vapor*.38+1.16*exp(-solar*3.3));
  sky += vec3f(.8,1.,1.)*(.22*exp(-solar*6.)+.54*exp(-abs(solar-.22)*270.));
  sky += vec3f(dust(p*56.))*.78;
  let farCity: vec3f = skyline(vec2f(p.x*39.+drift*23.,p.y-.17),2.,t);
  sky = mix(sky,ice*(.49+farCity.y*.46),farCity.x);
  let midCity: vec3f = skyline(vec2f(p.x*24.+drift*13.,p.y-.06),17.,t);
  sky = mix(sky,vec3f(.024,.13,.22)+ice*(midCity.y+.12),midCity.x);
  // The spire is assembled from stepped setbacks and illuminated service shafts.
  let x: f32 = abs(p.x-drift*.37);
  let width: f32 = .008+.047*(1.-p.y)+.017*step(p.y,.61)+.017*step(p.y,.48);
  let spire: f32 = step(x,width)*step(p.y,.807)+step(x,.003)*step(.807,p.y)*step(p.y,.925);
  let slit: f32 = step(.72,fract(x*157.))*(.2+.7*step(.3,fract(p.y*119.)));
  sky = mix(sky,vec3f(.011,.052,.086)+ice*(slit+.76*exp(-abs(x-width)*420.)),spire);
  sky += vec3f(.6,.91,1.)*.67*exp(-x*230.)*smoothstep(.62,.93,p.y)*(1.-smoothstep(.926,.99,p.y));
  let nearCity: vec3f = skyline(vec2f(p.x*13.+drift*3.,p.y+.1),35.,t);
  sky = mix(sky,vec3f(.002,.018,.046)+ice*nearCity.y,nearCity.x);
  sky += ice*(.38*exp(-abs(p.y-.34)*11.)+midCity.z+nearCity.z+exp(-abs(p.y-.92)*370.-x*9.));
  sky += vec3f(.97,.54,.23)*pow(dust(p*28.),2.)*step(p.y,.54);
  return sky;
}
fn eclipse(p: vec2f,t: f32) -> vec3f {
  let q: vec2f = p-vec2f(0.,.636);
  let r: f32 = length(q);
  let theta: f32 = atan2(q.y,q.x);
  let sun: vec3f = vec3f(1.,.44,.13);
  let d: f32 = abs(r-.202);
  let fire: f32 = plasma(vec2f(theta*13.+.23*t,log(d+.002)-.23*t));
  var sky: vec3f = sun*(.15+.69*fire+.27*exp(-d*6.))*smoothstep(.195,.207,r);
  sky += vec3f(.063,.021,.024)+sun*pow(fire*1.21,3.)*exp(-d*26.);
  sky += vec3f(1.,.84,.46)*(1.26*exp(-d*310.)+.52*exp(-length(q-vec2f(-.164,.118))*23.));
  sky += vec3f(dust(p*51.))*.73;
  let h: f32 = .342+.063*sin(p.x*7.+t*.32)+.042*sin(p.x*17.-t*.47);
  let y: f32 = h-p.y;
  let lines: f32 = pow(.5+.5*cos(484.*y+8.*sin(y*28.+p.x*4.)),8.);
  let ridges: f32 = plasma(vec2f(p.x*4.-t*.11,y*28.));
  sky = mix(sky,sun*(.08+lines*(.3+ridges)+.76*exp(-y*44.)),smoothstep(-.003,.003,y));
  sky += vec3f(1.,.83,.4)*exp(-abs(y)*192.);
  return sky;
}
fn nebula(p: vec2f,t: f32) -> vec3f {
  let q: vec2f = p-vec2f(.0,.588);
  let a: f32 = atan2(q.y,q.x);
  let r: f32 = length(q);
  let spin: f32 = a+r*12.-t*.32;
  let arms: vec2f = vec2f(cos(spin),sin(spin))*r*8.;
  let clouds: f32 = plasma(arms+vec2f(t*.06,0.));
  let power: f32 = pow(1.29*clouds,4.)*exp(-r*2.9);
  let hue: vec3f = mix(vec3f(.26,.26,1.),vec3f(.92,.24,1.),.5+.5*sin(spin*2.));
  var sky: vec3f = vec3f(.026,.007,.084)+hue*(power*2.+.32*clouds);
  sky += vec3f(1.,.84,1.)*(dust(arms*6.)*.77+dust(q*126.)*.5+1.9*exp(-r*18.));
  let ring: f32 = length(vec2f(q.x+q.y*.51,(q.y-q.x*.5)*3.1));
  sky += vec3f(.64,.5,1.)*(.72*exp(-abs(ring-.29)*181.)+.34*exp(-abs(ring-.32)*93.));
  sky += vec3f(.65,.81,1.)*exp(-abs(q.y)*239.-abs(q.x)*8.);
  return sky;
}
fn signature(seed: f32) -> vec3f {
  return vec3f(.55)+.44*cos(vec3f(0.,2.094,4.189)+vec3f(seed*6.283));
}
fn aurora(p: vec2f,t: f32,seed: f32) -> vec3f {
  let tint: vec3f = signature(seed);
  let phase: f32 = seed*62.+t*.17;
  let variant: f32 = fract(seed*17.);
  if(variant<.333){
    let q: vec2f = p-vec2f(.0,.56);
    let radius: f32 = length(q);
    let disc: f32 = length(vec2f(q.x+q.y*.43,(q.y-q.x*.45)*4.2));
    let halo: f32 = exp(-abs(radius-.171)*69.);
    let rings: f32 = smoothstep(.21,.22,disc)*(1.-smoothstep(.28,.39,disc))*noise(vec2f(disc*210.,t*.14));
    let terrain: f32 = plasma(q*vec2f(6.,19.)+vec2f(t*.09,0.));
    let globe: f32 = (1.-smoothstep(.166,.172,radius))*(.2+terrain)*smoothstep(-.11,.17,q.y-q.x);
    return vec3f(.014,.021,.049)+tint*(halo+globe+rings+.17*terrain)+vec3f(.6*halo+rings*.32+dust(q*56.)*.62);
  }
  if(variant<.666){
    let h: f32 = p.y-.53-.105*cos(7.*p.x+phase)-.092*sin(11.*p.x-t*.31);
    let filament: f32 = abs(sin(156.*h+8.*cos(h*31.+phase)));
    let beam: f32 = exp(-abs(h)*7.)*(.37+1.2*pow(filament,12.));
    return vec3f(.014,.016,.045)+tint*beam+signature(seed+.25)*.57*exp(-abs(h+.146)*26.)+vec3f(.52*dust(p*57.));
  }
  let offset: f32 = p.y-.56+.14*sin(p.x*6.+phase)+.044*cos(p.x*13.+phase*2.);
  let veil: f32 = plasma(vec2f(p.x*21.+phase,offset*2.));
  let rays: f32 = noise(vec2f(p.x*150.+phase,offset*.75));
  let curtain: f32 = exp(-abs(offset+.14*veil)*6.)*(.2+veil+rays*.7);
  return vec3f(.015,.022,.057)+tint*curtain+vec3f(dust(p*64.)*.6)+signature(seed+.18)*.8*exp(-abs(offset-.12*veil)*31.);
}
fn gallery(uv: vec2f, res: vec2f, motion: vec4f, flight: vec4f, pointer: vec4f, scenes: vec4f, t: f32) -> vec3f {
  let aspect: f32 = res.x/res.y;
  let mobile: f32 = motion.w;
  let gap: f32 = mix(min(.286*aspect,.48),.71*aspect,mobile);
  let halfWidth: f32 = mix(min(.107*aspect,.185),min(.30*aspect,.19),mobile);
  let scale: f32 = mix(min(1.,aspect*.84+.07),min(1.,aspect*.62+.56),mobile);
  let waterline: f32 = .263;
  let anchor: f32 = -pointer.w*gap;
  let dive: f32 = smoothstep(.0,.78,flight.y);
  let zoom: f32 = (1.-.94*dive)*(1.+flight.x*.28*(1.-dive));
  var p: vec2f = (uv-vec2f(.5,.5))*vec2f(aspect,1.)*zoom+vec2f(anchor,.5-waterline+.083*dive);
  let lake: f32 = max(0.,-p.y);
  let wet: f32 = smoothstep(0.,.004,lake);
  let foot: f32 = length(vec2f((p.x-anchor)*.39,lake-.066));
  let wake: f32 = sin(foot*290.-t*5.)*exp(-foot*20.);
  let cursor: f32 = length((uv-pointer.xy)*vec2f(aspect*.38,1.));
  let ripples: f32 = pointer.z*sin(cursor*305.-t*9.)*exp(-cursor*24.);
  let waves: f32 = plasma(vec2f(p.x*26.,log(.036+lake)*78.+t*.74))+.33*wake+.36*ripples;
  let distortion: f32 = (waves-.5)*wet*(.037+lake*.64);
  p += vec2f(distortion*.63,lake*2.+distortion);
  let skyPos: vec2f = p+motion.xy*.035;
  let mist: f32 = plasma(skyPos*vec2f(2.9,5.3)+vec2f(t*.017,0.));
  let night: vec3f = vec3f(.25,.43,.64);
  var color: vec3f = vec3f(.006,.012,.024)+night*(.26*mist*mist+.56*exp(-abs(p.y-.11)*6.)+.22*exp(-length(p-vec2f(0.,.36))*3.));
  color += vec3f(dust(skyPos*39.)*.79+dust(skyPos*96.)*.44);
  let cliffs: f32 = plasma(vec2f(skyPos.x*6.,5.1))*(.17+.22*abs(p.x));
  color *= .14+.86*smoothstep(.0,.003,p.y-cliffs+.054);
  color *= .12+.88*smoothstep(.0,.004,p.y-.13*plasma(vec2f(skyPos.x*13.,8.)));
  color += night*.28*exp(-p.y*29.);
  let slot: f32 = clamp(floor(p.x/gap+.5),-1.,1.);
  let sceneId: f32 = mix(mix(scenes.x,scenes.y,step(-.5,slot)),scenes.z,step(.5,slot));
  if(sceneId<0.){return color*mix(1.,.39*exp(-lake*9.),wet);}
  let prominence: f32 = max(0.,1.-abs(slot+pointer.w));
  let height: f32 = scale*(.485+.105*prominence);
  let width: f32 = halfWidth*(.86+.14*prominence);
  let q: vec2f = vec2f((p.x-slot*gap)/width*.311,p.y/height);
  let edge: vec2f = abs(q-vec2f(0.,.5))-vec2f(.311,.5);
  let dist: f32 = max(edge.x,edge.y);
  var tint: vec3f = mix(mix(vec3f(.14,.84,1.),vec3f(1.,.41,.095),step(.5,sceneId)),vec3f(.72,.27,1.),step(1.5,sceneId));
  if(sceneId>=3.){tint=signature(sceneId);}
  let falloff: f32 = 1.-smoothstep(.37,.5,abs(p.x/gap-slot));
  let drift: f32 = motion.x*.054+.012*sin(t*.29);
  let cursorGlow: f32 = pointer.z*exp(-length((uv-pointer.xy)*vec2f(aspect,1.))*8.);
  if(dist<0.){
    if(sceneId>=3.){ color=aurora(q+vec2f(drift,0.),t,sceneId)*vec3f(.16); }
    else if(sceneId==1.){ color=eclipse(q+vec2f(drift,0.),t); }
    else if(sceneId==2.){ color=nebula(q+vec2f(drift,.025*motion.y),t); }
    else { color=metropolis(q,t,drift); }
    color *= (.14+.86*smoothstep(.04,.42,q.y))*(.78+prominence*.22);
  }
  color += tint*cursorGlow*.24;
  color += falloff*tint*(.33*exp(-abs(dist)*32.)+.74*exp(-abs(dist)*180.)+.42*exp(-abs(q.y)*24.-abs(q.x)*3.));
  color += falloff*vec3f(.95,.99,1.)*exp(-abs(dist)*580.);
  color += falloff*tint*exp(-abs(p.y)*380.-abs(q.x)*2.);
  color *= mix(1.,(.45+.68*waves)*exp(-lake*9.),wet);
  color += falloff*wet*tint*pow(max(0.,waves),5.)*1.45*exp(-abs(q.x)*3.-lake*4.);
  return color;
}
`
