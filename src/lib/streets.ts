import { distanceMeters } from './geo'

// ---------------------------------------------------------------------------
// Street network for the explore mode: ways fetched from Overpass, chopped
// into ~30 m chunks. A chunk is "visited" once the Street View position has
// come within VISIT_RADIUS of its midpoint.
// ---------------------------------------------------------------------------

export interface LatLng {
  lat: number
  lng: number
}

export interface StreetChunk {
  /** Stable id: `${wayId}:${index}` */
  id: string
  wayId: number
  name: string
  a: LatLng
  b: LatLng
  mid: LatLng
}

/** Overpass `out geom` way element (geometry uses `lon`, not `lng`). */
export interface RawWay {
  id: number
  tags?: Record<string, string>
  geometry: { lat: number; lon: number }[]
}

export const CHUNK_LEN = 30
export const VISIT_RADIUS = 30
export const UNNAMED = '(beze jména)'

function lerp(a: LatLng, b: LatLng, t: number): LatLng {
  return { lat: a.lat + (b.lat - a.lat) * t, lng: a.lng + (b.lng - a.lng) * t }
}

/** Ray-casting point-in-polygon. Polygon is implicitly closed. */
export function pointInPolygon(p: LatLng, poly: LatLng[]): boolean {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]
    const b = poly[j]
    const crosses =
      a.lng > p.lng !== b.lng > p.lng &&
      p.lat < ((b.lat - a.lat) * (p.lng - a.lng)) / (b.lng - a.lng) + a.lat
    if (crosses) inside = !inside
  }
  return inside
}

/** Cheap stable hash (djb2) of polygon coordinates, for cache invalidation. */
export function polygonHash(poly: LatLng[]): string {
  const s = JSON.stringify(poly.map((p) => [Math.round(p.lat * 1e6), Math.round(p.lng * 1e6)]))
  let h = 5381
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0
  return String(h >>> 0)
}

/** Chop a way's polyline into ~chunkLen-metre chunks. Tails under 5 m are dropped. */
export function chopWay(way: RawWay, chunkLen: number = CHUNK_LEN): StreetChunk[] {
  const pts: LatLng[] = way.geometry.map((g) => ({ lat: g.lat, lng: g.lon }))
  const chunks: StreetChunk[] = []
  if (pts.length < 2) return chunks
  const name = way.tags?.name ?? UNNAMED
  const push = (a: LatLng, b: LatLng) =>
    chunks.push({ id: `${way.id}:${chunks.length}`, wayId: way.id, name, a, b, mid: lerp(a, b, 0.5) })

  let chunkStart = pts[0]
  let acc = 0
  for (let i = 1; i < pts.length; i++) {
    let segStart = pts[i - 1]
    const segEnd = pts[i]
    let segLen = distanceMeters(segStart.lat, segStart.lng, segEnd.lat, segEnd.lng)
    while (acc + segLen >= chunkLen) {
      const t = (chunkLen - acc) / segLen
      const cut = lerp(segStart, segEnd, t)
      push(chunkStart, cut)
      segLen -= chunkLen - acc
      segStart = cut
      chunkStart = cut
      acc = 0
    }
    acc += segLen
  }
  if (acc > 5) push(chunkStart, pts[pts.length - 1])
  return chunks
}
