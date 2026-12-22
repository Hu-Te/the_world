import { skyline, paintEnvelopes } from './envelope.worker-data'
import { ShapeUtils, Vector2 } from 'three'

// Each wall has its own horizontal coordinate so the window grid follows
// the bearing of the real frontage, including oblique and curved façades.
self.onmessage = ({ data }: MessageEvent<ArrayBuffer>) => {
  const field=skyline()
  const raw = new Int16Array(data)
  const positions: number[] = [],
    attributes: number[] = [],
    extents: number[] = [],
    indices: number[] = []
  const landmarks: number[][] = [],
    buildings: number[][] = [],
    ids: number[] = []
  let offset = 0
  while (offset < raw.length) {
    const count = raw[offset++],
      key = raw[offset++],
      base = raw[offset++] / 10,
      top = raw[offset++] / 10
    const footprint: Vector2[] = []
    let x = 0,
      z = 0
    for (let j = 0; j < count; j++) {
      const pt = new Vector2(raw[offset++], raw[offset++])
      x += pt.x
      z += pt.y
      footprint.push(pt)
    }
    field.add(footprint,top)
    const id = buildings.length
    const record = [
      x / count,
      top,
      z / count,
      base,
      key,
      id,
      Math.max(...footprint.map((pt) => Math.hypot(pt.x - x / count, pt.y - z / count))),
    ]
    buildings.push(record)
    if (key) landmarks[key - 1] = record
    // Stylised setbacks and crown profiles, keeping the surveyed top elevation.
    const profile =
      key === 1
        ? [
            [top - 83, 0.98],
            [top - 29, 0.89],
            [top - 10, 0.78],
            [top, 0.53],
          ]
        : key === 2
          ? [
              [top - 95, 1],
              [top - 48, 0.79],
              [top, 0.49],
            ]
          : key === 3
            ? [
                [top - 73, 1],
                [top - 41, 0.18],
                [top - 40, 0.045],
                [top, 0.015],
              ]
            : key === 4
              ? [
                  [top - 48, 0.94],
                  [top, 1],
                ]
              : [[top, 1]]
    let lower = footprint,
      bottom = 0
    const center = new Vector2(x / count, z / count)
    const start = positions.length / 3
    const seed = (offset % 997) / 997
    for (const pt of footprint) {
      const roof = key ? pt.clone().lerp(center, 1 - profile[profile.length - 1][1]) : pt
      positions.push(roof.x, top, roof.y)
      extents.push(0, top)
      attributes.push(-1, 0, seed, key)
    }
    for (const [a, b, c] of ShapeUtils.triangulateShape(footprint, [])) indices.push(start + a, start + b, start + c)
    for (const [height, scale] of profile) {
      const upper = scale === 1 ? footprint : footprint.map((pt) => pt.clone().lerp(center, 1 - scale))
      for (let j = 0; j < count; j++) {
        const next = (j + 1) % count
        const p = lower[j],
          q = lower[next]
        const width = p.distanceTo(q)
        if (!width) continue
        const n = positions.length / 3
        const facing = Math.abs(p.x - q.x) / width
        positions.push(
          p.x,
          bottom,
          p.y,
          q.x,
          bottom,
          q.y,
          upper[next].x,
          height,
          upper[next].y,
          upper[j].x,
          height,
          upper[j].y,
        )
        const shade = key + facing * 0.5
        attributes.push(
          0,
          bottom - base,
          seed,
          shade,
          width,
          bottom - base,
          seed,
          shade,
          width,
          height - base,
          seed,
          shade,
          0,
          height - base,
          seed,
          shade,
        )
        indices.push(n, n + 1, n + 2, n, n + 2, n + 3)
        for (let k = 0; k < 4; k++) extents.push(width, top)
      }
      lower = upper
      bottom = height
    }
    for (let j = start; j < positions.length / 3; j++) ids.push(id)
  }
  const vertices = new Float32Array(positions),
    facade = new Float32Array(attributes),
    bounds = new Float32Array(extents),
    building = new Float32Array(ids),
    faces = new Uint32Array(indices)
  const layers=paintEnvelopes(),heights=field.heights
  self.postMessage(
    { layers,heights,vertices, facade, faces, bounds, landmarks, buildings, building },
    { transfer: [heights.buffer,...layers.map(layer=>layer.buffer),building.buffer, bounds.buffer, vertices.buffer, facade.buffer, faces.buffer] },
  )
}
