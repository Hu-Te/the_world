import {facadeVertex,facadeFragment} from '../../shaders/harbour'
import {gridSize,gridMetres,panelSize} from './envelope.worker-data'
import { aerial, type Atlas } from './atlas'
import namesUrl from '../../data/victoria-harbour.json?url'
import * as T from 'three'
import footprints from '../../data/victoria-harbour.bin?url'
import type { Flight } from './orbits'

// Schematic harbour edges in the same local metre grid as the footprints.
// The coast, mountain profile and piers are illustrative, not survey data.
const island = [
  [-6300, 520],
  [-3500, 570],
  [-2900, 650],
  [-2600, 410],
  [-2250, 330],
  [-2160, 60],
  [-1880, -32],
  [-1750, -451],
  [-1950, -500],
  [-1560, -695],
  [-1280, -650],
  [-890, -500],
  [-776, -670],
  [-520, -690],
  [-453, -522],
  [-210, -532],
  [-150, -745],
  [200, -755],
  [530, -582],
  [885, -511],
  [865, -211],
  [1140, -99],
  [1310, -73],
  [1610, 100],
  [2220, 205],
  [3240, 171],
  [3570, 185],
  [4200, 80],
  [6400, 160],
]
const kowloon = [
  [-6400, 1750],
  [-3500, 2040],
  [-2810, 1750],
  [-2380, 1510],
  [-1880, 1100],
  [-1760, 955],
  [-945, 865],
  [-740, 453],
  [-110, 211],
  [278, 195],
  [509, 440],
  [523, 873],
  [960, 888],
  [1490, 975],
  [1650, 1240],
  [1940, 1830],
  [2200, 2950],
  [6400, 3900],
]

function shoreline(parent: T.Group, path: number[][], sign: number) {
  const shape = new T.Shape([...path, [6400, sign * 6000], [-6400, sign * 6000]].map(([x, z]) => new T.Vector2(x, -z)))
  const ground = new T.Mesh(
    new T.ShapeGeometry(shape),
    new T.ShaderMaterial({
      vertexShader: `varying vec2 land;
      void main(){land=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 land;
    void main(){
      vec2 p=mat2(.96,.28,-.28,.96)*land;
      float noise=fract(sin(dot(floor(p*.35),vec2(3.8,25.2)))*826.21);
      float park=sin(land.x*.011+sin(land.y*.014))*cos(land.y*.012)+noise*.54;
      float mountain=smoothstep(1320.,2220.,land.y*.99+sin(p.x*.002)*260.)+smoothstep(2300.,3300.,-land.y);
      float canopy=sin(land.x*.31+sin(land.y*.27))*cos(land.y*.32);
      vec3 stone=vec3(.52,.52,.48)+.08*noise;
      vec3 trees=vec3(.13,.27,.205)+.14*noise+.05*canopy+.055*sin(p.x*.025)*cos(p.y*.031);
      vec3 col=mix(stone,trees,smoothstep(.54,.8,park+mountain*2.));
      float road=abs(p.y-940.+sin(p.x*.0028)*94.+sin(p.x*.005)*35.);
      col=mix(vec3(.28,.31,.32),col,smoothstep(10.,13.,road));
      col+=.2*exp(-abs(road-8.))+.12*exp(-abs(road));
      col=mix(col,vec3(.74,.83,.86),smoothstep(10.,32.,1./gl_FragCoord.w));
      gl_FragColor=vec4(col,1.);
    }`,
    }),
  )
  ground.rotation.x = -Math.PI / 2
  ground.position.y = 0.6
  parent.add(ground)
}

export function createHarbour(atlas: Atlas) {
  const city = new T.Group(),
    bank = new T.Group()
  city.add(bank)
  shoreline(bank, island, -1)
  shoreline(bank, kowloon, 1)
  const imagery = aerial(city, atlas)
  const selected = { value: -1 }
  const water = new T.Mesh(
    new T.PlaneGeometry(40000, 40000),
    new T.ShaderMaterial({
      vertexShader: `varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 p;void main(){
      float wave=sin(p.y*.62+sin(.08*p.x)+sin(p.y*.039))*sin(p.x*.17+p.y*.28);
      float haze=smoothstep(10.,38.,1./gl_FragCoord.w);
      vec3 sea=vec3(.095,.315,.376)+.026*wave+.022*sin(.005*p.x+.01*p.y);
      gl_FragColor=vec4(mix(sea,vec3(.74,.83,.86),haze),1.);
    }`,
    }),
  )
  water.rotation.x = -Math.PI / 2
  city.add(water)
  const sky = new T.Mesh(
    new T.SphereGeometry(58, 24, 12),
    new T.MeshBasicMaterial({ color: 0xbcd4db, side: T.BackSide, depthWrite: false }),
  )
  sky.renderOrder = -10
  city.add(sky)
  const eye=new T.Vector3()
  const maps:T.DataTexture[]=[]
  const facade = new T.ShaderMaterial({
    side:T.DoubleSide, uniforms:{selected,eye:{value:eye},span:{value:gridMetres}},
    vertexShader:facadeVertex,fragmentShader:facadeFragment,
  })
  function bindMaterials(layers:Uint8Array<ArrayBuffer>[],heights:Uint8Array<ArrayBuffer>){
    const field=new T.DataTexture(heights,gridSize,gridSize,T.RedFormat)
    field.magFilter=field.minFilter=T.LinearFilter
    field.needsUpdate=true
    maps.push(field)
    facade.uniforms.skyline={value:field}
    const names=['unitised','stone','flats','ribbon','balconies','deck']
    layers.forEach((bytes,index)=>{
      const map=new T.DataTexture(bytes,panelSize,panelSize)
      map.wrapS=map.wrapT=T.RepeatWrapping
      map.magFilter=T.LinearFilter
      map.minFilter=T.LinearMipmapLinearFilter
      map.generateMipmaps=true
      map.anisotropy=4
      map.needsUpdate=true
      maps.push(map)
      facade.uniforms[names[index]]={value:map}
    })
  }
  let buildings: number[][] = [],
    mesh: T.Mesh | undefined,
    names: [string, number][] = []
  let labels: Promise<[string, number][]> | undefined
  let distance = 2750,
    previous = -999,
    tilt = 0.8
  const ray = new T.Raycaster(),
    point = new T.Vector3()
  let view: T.Camera
  atlas.pan = (dx, dy) => {
    const angle = heading + rotation
    const unit = (distance * 0.89) / innerHeight
    atlas.east = T.MathUtils.clamp(atlas.east + unit * (dx * Math.cos(angle) + dy * Math.sin(angle)), -3900, 3900)
    atlas.north = T.MathUtils.clamp(atlas.north + unit * (dx * Math.sin(angle) - dy * Math.cos(angle)), -2500, 3100)
    atlas.revision++
  }
  let rotation = 0
  atlas.pick = (u, v) => {
    if (!mesh || !view) return false
    ray.setFromCamera(new T.Vector2(u * 2 - 1, 1 - v * 2), view)
    const hit = ray.intersectObject(mesh, false)[0]
    if (!hit?.face) return false
    const picked = mesh.geometry.attributes.building.getX(hit.face.a)
    atlas.target = picked
    atlas.zoom = atlas.east = atlas.north = 0
    atlas.revision++
    return true
  }
  function describe(record?: number[]) {
    if (!record) {
      atlas.describe(-1, '香港 · 维多利亚港', '点击建筑查看详情　·　拖动环绕')
      return
    }
    const [x, top, z, base, key, id] = record
    const [name, floors] = names[id] || []
    const label = ['', '国际金融中心二期', '中银大厦', '中环广场', '环球贸易广场'][key] || name || '建筑 ' + (id + 1)
    atlas.describe(
      key - 1,
      label,
      [
        (top - base).toFixed(1) + ' m',
        floors > 0 ? floors + ' 层' : '',
        (22.29 + z / 110740).toFixed(5) + '°N',
        (114.17 - x / 103050).toFixed(5) + '°E',
      ]
        .filter(Boolean)
        .join('  ·  '),
    )
  }
  const aim = new T.Vector3(),
    goal = new T.Vector3()
  let heading = 0
  let landmarks: number[][] = []
  const abort = new AbortController()
  const worker = new Worker(new URL('./harbour.worker.ts', import.meta.url), { type: 'module' })
  const ready = new Promise<void>((resolve, reject) => {
    worker.onerror = reject
    worker.onmessage = ({ data }) => {
      bindMaterials(data.layers,data.heights)
      const geometry = new T.BufferGeometry()
      geometry.setAttribute('position', new T.BufferAttribute(data.vertices, 3))
      geometry.setAttribute('extent', new T.BufferAttribute(data.bounds, 2))
      geometry.setAttribute('face', new T.BufferAttribute(data.facade, 4))
      geometry.setIndex(new T.BufferAttribute(data.faces, 1))
      geometry.setAttribute('building', new T.BufferAttribute(data.building, 1))
      buildings = data.buildings
      mesh = new T.Mesh(geometry, facade)
      bank.add(mesh)
      // Orthographic solar projection. One depth layer avoids stacking opacity.
      const shade = new T.Mesh(
        geometry,
        new T.ShaderMaterial({
          side: T.DoubleSide,
          transparent: true,
          depthFunc: T.LessDepth,
          forceSinglePass: true,
          vertexShader: `void main(){
          vec2 ground=position.xz+vec2(.52,-.38)*position.y;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(ground.x,1.95,ground.y,1.);
        }`,
          fragmentShader: `void main(){gl_FragColor=vec4(.045,.104,.16,.36);}`,
        }),
      )
      bank.add(shade)
      landmarks = data.landmarks
      const [x, y, z] = landmarks[1]
      const antenna = new T.CylinderGeometry(0.7, 1.2, 56, 6)
      const light = new T.MeshBasicMaterial({ color: 0xb9efff })
      for (const offset of [-6, 6]) {
        const needle = new T.Mesh(antenna, light)
        needle.position.set(x + offset, y + 28, z)
        bank.add(needle)
      }
      worker.terminate()
      resolve()
    }
    fetch(footprints, { signal: abort.signal })
      .then((response) => {
        if (!response.ok) throw Error('香港建筑数据加载失败')
        return response.arrayBuffer()
      })
      .then((buffer) => worker.postMessage(buffer, [buffer]))
      .catch(reject)
  })
  function draw(
    f: Flight,
    follow: number,
    reveal: number,

    camera: T.Camera,
  ) {
    if (!landmarks.length) return
    view = camera
    const id = atlas.target
    const record = id >= 0 ? buildings[id] : landmarks[-id - 2]
    if (previous !== id) {
      previous = id
      describe(record)
      if (record && !names.length) {
        labels ??= fetch(namesUrl, { signal: abort.signal }).then((r) => r.json() as Promise<[string, number][]>)
        labels
          .then((data) => {
            names = data
            if (!abort.signal.aborted && atlas.target === id) describe(record)
          })
          .catch(() => {
            labels = undefined
          })
      }
    }
    const [x, y, z, base, key, index, radius] = record || [510, 100, -520, 0, 0, -1, 0]
    selected.value = index
    goal.set(
      T.MathUtils.clamp(x - atlas.east, -3900, 4050),
      record ? (y + base) * (key ? 0.5 : 0.72) : 90,
      T.MathUtils.clamp(z + atlas.north, -2530, 3250),
    )
    if (aim.lengthSq() === 0) aim.copy(goal)
    else aim.lerp(goal, follow)
    city.position.copy(aim).multiplyScalar(-1)
    const root = city.parent!
    const bearing = [-0.38, -0.31, -0.19, 0.36, Math.PI - 0.33][key]
    heading += (bearing - heading) * follow
    tilt += ((record ? (key ? 0.35 : 1.19) : 0.79) - tilt) * follow
    const range = record ? Math.max(260, (y - base) * 2.26, radius * 3.8) : 2750
    distance += (T.MathUtils.clamp(range * Math.pow(2, -atlas.zoom), 180, 5300) - distance) * follow
    rotation = f.rotation
    root.position.y = 0
    root.rotation.set(T.MathUtils.clamp(tilt + f.pitch, 0.23, 1.56), heading + f.rotation, 0, 'XYZ')
    root.scale.setScalar((reveal * 9) / distance)
    sky.position.copy(aim)
    sky.scale.setScalar(1 / root.scale.x)
    root.updateMatrixWorld(true)
    camera.updateMatrixWorld()
    city.worldToLocal(eye.setFromMatrixPosition(camera.matrixWorld))
    imagery.update(aim.x, aim.z, distance)
    const used: number[][] = []
    for (const [i, pin] of atlas.pins.entries()) {
      if (!pin) continue
      const [px, py, pz] = landmarks[i]
      point
        .set(px, py + (i === 1 ? 57 : 0), pz)
        .applyMatrix4(city.matrixWorld)
        .project(camera)
      const sx = ((1 + point.x) * innerWidth) / 2,
        sy = ((1 - point.y) * innerHeight) / 2
      const visible =
        point.z < 1 &&
        point.z > 0 &&
        sy > 120 &&
        sy < innerHeight * 0.72 &&
        sx > 54 &&
        sx < innerWidth - 54 &&
        reveal > 0.9 &&
        !used.some(([a, b]) => Math.abs(sx - a) < 113 && Math.abs(sy - b) < 49)
      pin.hidden = !visible
      if (visible) {
        used.push([sx, sy])
        pin.style.transform = 'translate(' + sx + 'px,' + sy + 'px) translate(-50%,-100%)'
      }
    }
  }
  function dispose() {
    worker.terminate()
    abort.abort()
    imagery.dispose()
    atlas.pan = undefined
    atlas.pick = undefined
    maps.forEach(map=>map.dispose())
    facade.dispose()
  }
  return { city, draw, dispose, ready }
}
