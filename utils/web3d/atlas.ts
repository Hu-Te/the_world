import * as T from 'three'

export interface Atlas {
  target: number
  zoom: number
  east: number
  north: number
  revision: number
  pan?: (dx: number, dy: number) => void
  pick?: (u: number, v: number) => boolean
  describe: (id: number, label: string, details: string) => void
  imagery: (state: string) => void
  pins: HTMLElement[]
}

// XYZ Web Mercator -> the west/up/north metre frame used by the building worker.
export function aerial(city: T.Group, atlas: Atlas) {
  const originX = (114.17 + 180) / 360

  const lat = (y: number) => (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI
  const tiles = new Map<string, T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>>()
  const pending = new Set<string>()
  const failures = new Set<string>()
  let disposed = false,
    next = 0,
    retry = 0
  const abort = new AbortController()
  async function request(key: string) {
    const response = await fetch('https://mapapi.hkmapservice.gov.hk/gs/api/v1.0.0/xyz/imagery/WGS84/' + key + '.png', {
      signal: AbortSignal.any([abort.signal, AbortSignal.timeout(8500)]),
    })
    if (!response.ok) throw Error('Imagery unavailable')
    const bitmap = await createImageBitmap(await response.blob(), { imageOrientation: 'flipY' })
    const texture = new T.Texture(bitmap)
    texture.addEventListener('dispose', () => bitmap.close())
    texture.needsUpdate = true
    return texture
  }
  function update(x: number, z: number, distance: number) {
    const now = performance.now()
    // Keep reduced-motion rendering awake only while a request is due.
    if (next > now && pending.size < 2 && now >= retry) atlas.revision++
    if (now < next || now < retry || pending.size >= 2) return
    for (const zoom of [14, 16, 18]) {
      if ((zoom === 16 && distance > 2600) || (zoom === 18 && distance > 950)) break
      const n = 2 ** zoom
      const tx = Math.floor((originX - x / (103050 * 360)) * n)
      const ty = Math.floor(((1 - Math.asinh(Math.tan(((22.29 + z / 110740) * Math.PI) / 180)) / Math.PI) * n) / 2)
      for (const [dx, dy] of [
        [0, 0],
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
        [-1, 1],
        [1, 1],
        [-1, -1],
        [1, -1],
      ]) {
        const i = tx + dx,
          j = ty + dy,
          key = zoom + '/' + i + '/' + j
        if (tiles.has(key) || pending.has(key) || failures.has(key)) continue
        pending.add(key)
        next = now + 320
        request(key).then(
          (texture) => {
            pending.delete(key)
            if (disposed) {
              texture.dispose()
              return
            }
            const west = (originX - i / n) * 360 * 103050
            const width = (360 * 103050) / n
            const north = (lat(j / n) - 22.29) * 110740,
              south = (lat((j + 1) / n) - 22.29) * 110740
            texture.anisotropy = 4
            texture.colorSpace = T.SRGBColorSpace
            const tile = new T.Mesh(
              new T.PlaneGeometry(width, north - south),
              new T.MeshBasicMaterial({ map: texture }),
            )
            tile.rotation.set(-Math.PI / 2, 0, Math.PI)
            tile.position.set(west - width / 2, 1 + (zoom - 14) * 0.12, (north + south) / 2)
            city.add(tile)
            tiles.set(key, tile)
            if (tiles.size > 40) {
              const [old, mesh] = tiles.entries().next().value!
              remove(mesh)
              tiles.delete(old)
            }
            atlas.imagery('航拍影像')
            atlas.revision++
          },

          () => {
            pending.delete(key)
            if (disposed) return
            atlas.revision++
            failures.add(key)
            if (failures.size >= 2) {
              retry = performance.now() + 60000
              failures.clear()
              if (!tiles.size) atlas.imagery('离线地形')
            }
          },
        )
        return
      }
    }
    next = 0
  }
  function remove(mesh: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>) {
    city.remove(mesh)
    mesh.geometry.dispose()
    mesh.material.map?.dispose()
    mesh.material.dispose()
  }
  return {
    update,
    dispose() {
      abort.abort()
      disposed = true
      tiles.forEach(remove)
      tiles.clear()
    },
  }
}
