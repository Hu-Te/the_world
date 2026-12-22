// Linear memory, top row first. RGB stores paint / interiors in display space,
// A stores glass coverage, so mip filtering preserves the frame-to-pane ratio.
export const panelSize = 768
export const gridSize = 2048
export const gridMetres = 8704

export function paintEnvelopes() {
  let state = 193
  function random() {
    state = (state * 16807) % 2147483647
    return state / 2147483647
  }
  const size = panelSize
  const layers: Uint8Array[] = []
  let pixels: Uint8Array
  function rect(x:number,y:number,w:number,h:number,color:number,reflect=0) {
    const endX=Math.min(x+w,size),endY=Math.min(y+h,size)
    for(let j=Math.max(0,y);j<endY;j++){
      let p=(j*size+Math.max(0,x))*4
      for(let i=Math.max(0,x);i<endX;i++){
        pixels[p++]=color>>16
        pixels[p++]=color>>8
        pixels[p++]=color
        pixels[p++]=reflect
      }
    }
  }
  function vent(x:number,y:number,w:number,h:number){
    rect(x+3,y+4,w,h,0x464745)
    rect(x,y,w,h,0xdbd9ca)
    rect(x+1,y+2,w-2,h-3,0x6c7271)
    for(let i=3;i<h-2;i+=2)rect(x+2,y+i,w-4,1,0xa2a5a1)
  }
  // Unitised glazing, stone piers, apartments, ribbon windows, balconies.
  for(let style=0;style<5;style++){
    pixels=new Uint8Array(size*size*4)
    layers.push(pixels)
    const width=[32,48,64,48,96][style]
    for(let y=0;y<size;y+=64){
      const floorShade=random()
      for(let x=0;x<size;x+=width){
        const curtain=style===0, balcony=style===4
        const margin=[1,7,6,1,5][style]
        const top=[3,7,10,5,5][style],bottom=[56,57,50,46,53][style]
        const w=width-2*margin
        rect(x,y,width,64,curtain?0x293f4c:0xd6d1c5)
        rect(x,y,width,2,0x736f67)
        rect(x,y+2,width,1,0xebe6d8)
        rect(x+margin-1,y+top-1,w+2,bottom-top+3,0x20292d)
        const glass=curtain?205:110
        rect(x+margin,y+top,w,bottom-top,random()<.53?0x182731:0x253843,glass)
        const drop=Math.floor((bottom-top-4)*Math.max(0,random()*.83+floorShade*.51-.43))
        rect(x+margin,y+top,w,drop,random()<.65?0xa79f8c:0x767c79,glass*.61)
        for(let k=2;k<drop;k+=3)rect(x+margin,y+top+k,w,1,0x666767,glass*.64)
        if(!curtain&&random()<.45)rect(x+margin+1,y+top,Math.floor(w*.24),bottom-top,0xafa89b,76)
        if(!curtain){
          for(let k=margin+Math.floor(w/2);k<width-margin;k+=Math.floor(w/2)){
            rect(x+k,y+top,2,bottom-top,0x889191)
            rect(x+k+1,y+top,1,bottom-top,0x353f41)
          }
          rect(x+margin,y+top,w,4,0x1a2329,65)
          rect(x+margin-1,y+bottom+2,w+2,2,0xf3ebd8)
          rect(x+margin,y+bottom+4,w,2,0x888277)
        }else{
          rect(x,y,1,64,0x92a2a7)
          rect(x+1,y+57,w,6,0x38505e,105)
          rect(x,y+62,width,1,0x0e1f29)
        }
        if(style===2&&random()>.32)vent(x+9,y+50,18,10)
        if(style===1)rect(x+1,y,3,64,0xb3aa98)
        if(balcony){
          rect(x+4,y+35,width-8,18,0x55727a,115)
          rect(x+4,y+34,width-8,2,0xb9c2be)
          for(let k=6;k<width-5;k+=14)rect(x+k,y+35,1,18,0x26373c)
          rect(x,y+53,width,4,0xece7da)
          rect(x,y+57,width,7,0x79756d)
          rect(x+2,y,5,64,0xa4a198)
        }
      }
    }
  }
  pixels=new Uint8Array(size*size*4)
  layers.push(pixels)
  rect(0,0,size,size,0x98978e)
  for(let i=0;i<size;i+=48){
    rect(i,0,1,size,0x7c7c74)
    rect(0,i,size,1,0x868780)
  }
  for(let y=0;y<size;y+=192){
    rect(0,y+42,size,5,0x64635f)
    rect(0,y+40,size,3,0xd1cdc0)
    for(let x=0;x<size;x+=192){
      if(random()<.36)continue
      rect(x+13,y+77,103,67,0x565852)
      rect(x+24,y+67,103,67,0xd4d0c4)
      for(let k=0;k<3;k++)vent(x+29+k*31,y+73,26,52)
      if(random()<.5)vent(x+141,y+58,32,80)
    }
  }
  for(let i=0;i<pixels.length;i+=4){
    const delta=random()*17-8
    for(let c=0;c<3;c++)pixels[i+c]+=delta
  }
  return layers
}

// Rasterise the very same footprints as the picking mesh into a local height
// field. Each texel stores the tallest surface in two-metre increments.
export function skyline(){
  const heights=new Uint8Array(gridSize*gridSize)
  const scale=gridSize/gridMetres
  function add(points:{x:number;y:number}[],height:number){
    const ring=points.map(p=>[p.x*scale+gridSize/2-.5,p.y*scale+gridSize/2-.5])
    const rows=ring.map(p=>p[1])
    const top=Math.min(gridSize,Math.ceil(Math.max(...rows)))
    for(let y=Math.max(0,Math.ceil(Math.min(...rows)));y<top;y++){
      const xs:number[]=[]
      for(let j=0,k=ring.length-1;j<ring.length;k=j++){
        const [a,b]=ring[k], [c,d]=ring[j]
        if((b>y)!==(d>y))xs.push(a+(c-a)*(y-b)/(d-b))
      }
      xs.sort((a,b)=>a-b)
      for(let j=0;j+1<xs.length;j+=2){
        for(let x=Math.max(0,Math.ceil(xs[j]));x<Math.min(gridSize,xs[j+1]);x++){
          const i=y*gridSize+x
          heights[i]=Math.max(heights[i],Math.min(255,Math.round(height/2)))
        }
      }
    }
  }
  return {add,heights}
}
