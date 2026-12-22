export const facadeVertex = `
attribute vec4 face;
attribute vec2 extent;
attribute float building;
varying vec4 info;
varying vec2 bounds;
varying vec3 local;
varying float number;
void main(){
  number=building;
  local=position;
  info=face;
  bounds=extent;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`

export const facadeFragment = `
uniform float selected;
uniform vec3 eye;
uniform sampler2D skyline;
uniform float span;
uniform sampler2D unitised, stone, flats, ribbon, balconies, deck;
varying float number;
varying vec4 info;
varying vec2 bounds;
varying vec3 local;

float heightAt(vec2 p){
  return textureLod(skyline,p/span+.5,0.).r*510.;
}

// The short, near samples prevent neighbouring towers from washing out in
// daylight. The longer steps approximate distant blocks in the glass.
vec3 environment(vec3 pos,vec3 ray){
  vec3 sky=mix(vec3(.79,.855,.88),vec3(.21,.49,.72),smoothstep(.0,.63,ray.y));
  vec3 result=mix(vec3(.16,.225,.242),sky,smoothstep(-.23,.045,ray.y));
  float t=12.;
  float visibility=1.;
  for(int i=0;i<10;i++){
    vec3 q=pos+ray*t;
    float roof=heightAt(q.xz);
    float cover=smoothstep(-2.-.05*t,2.+.05*t,roof-q.y)*step(3.,roof);
    vec3 reflected=mix(vec3(.095,.15,.18),vec3(.49,.56,.58),clamp(q.y/max(roof,1.),0.,1.));
    reflected+=.026*cos(q.y*1.65);
    result+=(reflected-result)*cover*visibility;
    visibility*=1.-cover;
    t*=1.55;
  }
  return result;
}
float sunlight(vec3 pos){
  float t=10.,amount=1.;
  for(int i=0;i<7;i++){
    float other=heightAt(pos.xz+vec2(-.52,.38)*t);
    amount=min(amount,smoothstep(-.13*t,.13*t,pos.y+t-other));
    t*=1.8;
  }
  return amount;
}
void main(){
  float id=floor(info.w);
  float seed=info.z;
  float isSelected=1.-step(.4,abs(selected-number));
  vec3 n=normalize(cross(dFdx(local),dFdy(local)));
  vec3 view=normalize(eye-local);
  float sun=max(0.,dot(n,normalize(vec3(-.52,1.,.38))));
  float lit=sunlight(local+n*3.);
  float h=local.y/max(1.,bounds.y);
  float height=bounds.y-local.y+info.y;
  bool office=id>0.||height>157.||seed>.79;
  bool home=!office&&seed<.48;
  float width=office?1.52:home?3.25:2.65;
  float storey=office?3.97:home?3.05:3.48;
  float bays=max(1.,floor(bounds.x/width+.5));
  float floors=max(1.,floor(height/storey+.5));
  vec2 uv=vec2(info.x*bays/max(.1,bounds.x),-info.y*floors/max(height,1.));
  vec2 scale=vec2(office?32.:home?(seed<.23?96.:64.):48.,64.)/768.;
  vec2 st=(uv+floor(vec2(17.,31.)*seed))*scale;
  vec2 dx=dFdx(st),dy=dFdy(st);
  vec4 roof=texture(deck,local.xz/39.+seed);
  float top=bounds.y-local.y;
  float aa=max(.12,fwidth(top));
  float trim=1.-smoothstep(.18,.38+aa,top);
  vec2 truss=(local.x+local.z)*.012+local.y*vec2(.011,-.011);
  vec2 trussWidth=fwidth(truss);
  vec3 color;
  if(info.x<0.){
    color=roof.rgb*(.81+.28*seed)*mix(vec3(.58,.67,.78),vec3(1.04,1.02,.99),lit);
    color=mix(color,vec3(.16,.61,.69),isSelected*.32);
  }else{
    vec4 mat;
    if(office)mat=textureGrad(unitised,st,dx,dy);
    else if(seed<.23)mat=textureGrad(balconies,st,dx,dy);
    else if(seed<.48)mat=textureGrad(flats,st,dx,dy);
    else if(seed<.65)mat=textureGrad(stone,st,dx,dy);
    else mat=textureGrad(ribbon,st,dx,dy);
    float facing=clamp(.48+dot(n,vec3(-.39,.0,.29)),0.,1.);
    float fresco=fract(seed*13.);
    vec3 paint=mix(vec3(.78,.79,.78),vec3(1.05,.92,.81),fresco);
    if(seed<.12)paint=vec3(.94,.98,1.);
    vec3 light=mix(vec3(.47,.57,.69),vec3(.81,.86,.91),facing)+vec3(.50,.39,.26)*sun*lit;
    color=mat.rgb*(office?vec3(.96):paint)*light;
    vec3 ray=reflect(-view,n);
    vec3 reflected=environment(local+n*3.,ray);
    vec3 tint=mix(vec3(.49,.73,.85),vec3(.87,.94,.93),fresco);
    if(id==1.)tint=vec3(.69,.87,.96);
    if(id==2.)tint=vec3(.36,.60,.74);
    if(id==3.)tint=vec3(1.,.78,.47);
    if(id==4.)tint=vec3(.58,.76,.85);
    float fresnel=pow(1.-clamp(dot(n,view),0.,1.),4.);
    color=mix(color,reflected*tint*(.69+.33*facing+.20*fresnel),mat.a);
    if(office){
      float band=abs(fract(uv.y/16.)-.5);
      color*=.79+.21*smoothstep(.032,.057,band);
      if(id==2.){
        vec2 diagonals=1.-smoothstep(vec2(.008),.019+trussWidth*.63,abs(fract(truss)-.5));
        color=mix(color,vec3(.86,.88,.86)*light,max(diagonals.x,diagonals.y));
      }
      if(id==3.&&h>.8)color=mix(color,vec3(.8,.58,.27)*light,.68);
    }
    color*=mix(.69,1.,lit*.47+.53);
    color*=.66+.34*smoothstep(0.,min(70.,height*.65),info.y);
    color=mix(color,vec3(.75,.77,.74)*light,trim*.75);
    color+=isSelected*(vec3(.0,.055,.071)+trim*vec3(.08,.6,.68));
  }
  float mist=smoothstep(9.,34.,1./gl_FragCoord.w);
  gl_FragColor=vec4(mix(color,vec3(.67,.77,.82),mist*.78),1.);
}`
