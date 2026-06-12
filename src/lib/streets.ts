import { distanceMeters, toRad } from './geo'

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
  /**
   * `${wayId}:${index}` — stable for a given way geometry. Upstream OSM edits
   * (way splits, added nodes) can shift indices on a later refetch; stale
   * visited ids degrade gracefully because coverage() iterates chunks, not ids.
   */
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
/** Way tails shorter than this are dropped instead of becoming a tiny chunk. */
const MIN_TAIL_M = 5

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

/** Chop a way's polyline into ~chunkLen-metre chunks. Tails under MIN_TAIL_M are dropped.
 *  Returns [] immediately for non-positive chunkLen to avoid an infinite loop. */
export function chopWay(way: RawWay, chunkLen: number = CHUNK_LEN): StreetChunk[] {
  if (chunkLen <= 0) return []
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
  if (acc > MIN_TAIL_M) push(chunkStart, pts[pts.length - 1])
  return chunks
}

// --- Snapping & coverage --------------------------------------------------

/** Same Earth model as distanceMeters (R = 6371 km): π·R/180 ≈ 111 195 m/°. */
const METERS_PER_DEG_LAT = (Math.PI * 6371000) / 180
/** Inflate the bounding box so it can never reject a point the exact check accepts. */
const BBOX_SLACK = 1.05

/**
 * Ids of chunks whose midpoint lies within `radius` metres of `pos`.
 * Cheap bounding-box pre-filter first, exact great-circle distance second.
 */
export function findNearbyChunkIds(
  chunks: StreetChunk[],
  pos: LatLng,
  radius: number = VISIT_RADIUS,
): string[] {
  const dLat = (radius * BBOX_SLACK) / METERS_PER_DEG_LAT
  const dLng = (radius * BBOX_SLACK) / (METERS_PER_DEG_LAT * Math.max(0.2, Math.cos(toRad(pos.lat))))
  const out: string[] = []
  for (const c of chunks) {
    if (Math.abs(c.mid.lat - pos.lat) > dLat || Math.abs(c.mid.lng - pos.lng) > dLng) continue
    if (distanceMeters(c.mid.lat, c.mid.lng, pos.lat, pos.lng) <= radius) out.push(c.id)
  }
  return out
}

export interface Coverage {
  visited: number
  total: number
  pct: number
}

export function coverage(chunks: StreetChunk[], visited: ReadonlySet<string>): Coverage {
  const total = chunks.length
  let seen = 0
  for (const c of chunks) if (visited.has(c.id)) seen++
  return { visited: seen, total, pct: total ? Math.round((seen / total) * 100) : 0 }
}

export interface StreetCoverage {
  name: string
  visited: number
  total: number
  pct: number
}

/** Per-street-name coverage, least-finished first (then alphabetical). */
export function streetBreakdown(
  chunks: StreetChunk[],
  visited: ReadonlySet<string>,
): StreetCoverage[] {
  const byName = new Map<string, { visited: number; total: number }>()
  for (const c of chunks) {
    const row = byName.get(c.name) ?? { visited: 0, total: 0 }
    row.total++
    if (visited.has(c.id)) row.visited++
    byName.set(c.name, row)
  }
  return [...byName.entries()]
    .map(([name, r]) => ({ name, ...r, pct: Math.round((r.visited / r.total) * 100) }))
    .sort((a, b) => a.pct - b.pct || a.name.localeCompare(b.name, 'cs'))
}

// --- Overpass -------------------------------------------------------------

export const OVERPASS_URL = 'https://overpass-api.de/api/interpreter'

const DRIVABLE =
  'motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street' +
  '|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link'

export function overpassQuery(polygon: LatLng[]): string {
  // toFixed keeps coordinates in plain decimal — JS default stringification
  // turns values like 1e-7 into exponential notation, which Overpass rejects.
  const poly = polygon.map((p) => `${p.lat.toFixed(6)} ${p.lng.toFixed(6)}`).join(' ')
  return `[out:json][timeout:60];way["highway"~"^(${DRIVABLE})$"](poly:"${poly}");out geom;`
}

export function parseOverpass(data: unknown): RawWay[] {
  const body = data as { elements?: unknown[]; remark?: string } | null
  if (typeof body?.remark === 'string' && /timed?[ _]?out|runtime error/i.test(body.remark)) {
    throw new Error('Overpass dotaz vypršel — zkus to znovu, případně zmenši oblast.')
  }
  const elements = body?.elements
  if (!Array.isArray(elements)) throw new Error('Neplatná odpověď Overpass API.')
  return elements.filter((e): e is RawWay => {
    const w = e as RawWay & { type?: string }
    return w?.type === 'way' && Array.isArray(w.geometry) && w.geometry.length >= 2
  })
}

/** Chop all ways and keep only chunks inside the polygon. */
export function buildNetwork(ways: RawWay[], polygon: LatLng[]): StreetChunk[] {
  return ways.flatMap((w) => chopWay(w)).filter((c) => pointInPolygon(c.mid, polygon))
}

/** Client-side cap slightly above the server-side `[timeout:60]` in the query. */
const FETCH_TIMEOUT_MS = 70_000

export async function fetchStreetNetwork(
  polygon: LatLng[],
  fetchFn: typeof fetch = fetch,
): Promise<StreetChunk[]> {
  const res = await fetchFn(OVERPASS_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'data=' + encodeURIComponent(overpassQuery(polygon)),
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  })
  if (!res.ok) throw new Error(`Overpass HTTP ${res.status}`)
  return buildNetwork(parseOverpass(await res.json()), polygon)
}
