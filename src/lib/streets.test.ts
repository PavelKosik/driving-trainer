import { describe, it, expect } from 'vitest'
import {
  pointInPolygon,
  polygonHash,
  chopWay,
  CHUNK_LEN,
  UNNAMED,
  type LatLng,
  type RawWay,
} from './streets'
import { distanceMeters } from './geo'

const square: LatLng[] = [
  { lat: 0, lng: 0 },
  { lat: 0, lng: 1 },
  { lat: 1, lng: 1 },
  { lat: 1, lng: 0 },
]

describe('pointInPolygon', () => {
  it('detects a point inside', () => {
    expect(pointInPolygon({ lat: 0.5, lng: 0.5 }, square)).toBe(true)
  })
  it('detects a point outside', () => {
    expect(pointInPolygon({ lat: 0.5, lng: 1.5 }, square)).toBe(false)
    expect(pointInPolygon({ lat: -0.5, lng: 0.5 }, square)).toBe(false)
  })
})

describe('polygonHash', () => {
  it('is stable for the same polygon', () => {
    expect(polygonHash(square)).toBe(polygonHash(square.map((p) => ({ ...p }))))
  })
  it('changes when a vertex moves', () => {
    const moved = square.map((p, i) => (i === 0 ? { lat: 0.001, lng: 0 } : p))
    expect(polygonHash(moved)).not.toBe(polygonHash(square))
  })
})

// A straight way running north along a meridian. 0.00135° lat ≈ 150 m.
const way150 = (id = 7, name?: string): RawWay => ({
  id,
  tags: name ? { name } : undefined,
  geometry: [
    { lat: 0, lon: 14.4 },
    { lat: 0.00135, lon: 14.4 },
  ],
})

describe('chopWay', () => {
  it('chops a 150 m way into 5 chunks of ~CHUNK_LEN', () => {
    const chunks = chopWay(way150())
    expect(chunks).toHaveLength(5)
    for (const c of chunks) {
      const len = distanceMeters(c.a.lat, c.a.lng, c.b.lat, c.b.lng)
      expect(len).toBeGreaterThan(CHUNK_LEN - 1)
      expect(len).toBeLessThan(CHUNK_LEN + 1)
    }
  })
  it('gives chunks stable sequential ids and the way name', () => {
    const chunks = chopWay(way150(7, 'Táborská'))
    expect(chunks.map((c) => c.id)).toEqual(['7:0', '7:1', '7:2', '7:3', '7:4'])
    expect(chunks.every((c) => c.name === 'Táborská' && c.wayId === 7)).toBe(true)
  })
  it('falls back to UNNAMED when the way has no name tag', () => {
    expect(chopWay(way150())[0].name).toBe(UNNAMED)
  })
  it('keeps a tail longer than 5 m as a final short chunk', () => {
    // 0.0009° lat ≈ 100 m → 3 × 30 m + ~10 m tail
    const way: RawWay = { id: 1, geometry: [{ lat: 0, lon: 0 }, { lat: 0.0009, lon: 0 }] }
    const chunks = chopWay(way)
    expect(chunks).toHaveLength(4)
    const tail = chunks[3]
    expect(distanceMeters(tail.a.lat, tail.a.lng, tail.b.lat, tail.b.lng)).toBeLessThan(15)
  })
  it('puts the midpoint between a and b', () => {
    const c = chopWay(way150())[0]
    expect(c.mid.lat).toBeCloseTo((c.a.lat + c.b.lat) / 2, 10)
    expect(c.mid.lng).toBeCloseTo((c.a.lng + c.b.lng) / 2, 10)
  })
  it('returns [] for degenerate ways', () => {
    expect(chopWay({ id: 1, geometry: [{ lat: 0, lon: 0 }] })).toEqual([])
  })
  it('tolerates duplicate consecutive points (zero-length segments)', () => {
    const way: RawWay = {
      id: 4,
      geometry: [{ lat: 0, lon: 0 }, { lat: 0, lon: 0 }, { lat: 0.00135, lon: 0 }],
    }
    const chunks = chopWay(way)
    expect(chunks).toHaveLength(5)
    for (const c of chunks) {
      expect(Number.isFinite(c.mid.lat)).toBe(true)
      expect(Number.isFinite(c.mid.lng)).toBe(true)
    }
  })
  it('returns [] for an all-duplicate way', () => {
    expect(chopWay({ id: 5, geometry: [{ lat: 0, lon: 0 }, { lat: 0, lon: 0 }] })).toEqual([])
  })
  it('returns [] for a non-positive chunkLen instead of looping forever', () => {
    expect(chopWay(way150(), 0)).toEqual([])
  })
})

import {
  buildNetwork,
  coverage,
  fetchStreetNetwork,
  findNearbyChunkIds,
  overpassQuery,
  parseOverpass,
  streetBreakdown,
  VISIT_RADIUS,
} from './streets'

describe('findNearbyChunkIds', () => {
  const chunks = chopWay(way150(7, 'Táborská')) // midpoints along lng 14.4, lat 0…0.00135
  it('finds the chunk whose midpoint is within VISIT_RADIUS', () => {
    // 0.00009° lat ≈ 10 m from the first chunk midpoint (lat 0.000135)
    const ids = findNearbyChunkIds(chunks, { lat: 0.000135 + 0.00009, lng: 14.4 })
    expect(ids).toContain('7:0')
  })
  it('ignores chunks beyond VISIT_RADIUS', () => {
    // 0.0009° lat ≈ 100 m north of the last midpoint
    const ids = findNearbyChunkIds(chunks, { lat: 0.00135 + 0.0009, lng: 14.4 })
    expect(ids).toEqual([])
  })
  it('respects a custom radius', () => {
    const ids = findNearbyChunkIds(chunks, { lat: 0.000135, lng: 14.4 }, 1)
    expect(ids).toEqual(['7:0'])
    expect(VISIT_RADIUS).toBe(30)
  })
  it('includes a midpoint sitting just inside the radius (prefilter must be conservative)', () => {
    // The 7:0 midpoint is at lat ≈ 0.0001349°; this point is ≈ 29.98 m from it —
    // inside the 30 m radius, but a non-conservative bounding box (the old
    // 111 320 m/° constant) rejects it before the exact distance check runs.
    const ids = findNearbyChunkIds(chunks, { lat: 0.000135 + 0.0002695, lng: 14.4 })
    expect(ids).toContain('7:0')
  })
})

describe('coverage', () => {
  const chunks = chopWay(way150()) // 5 chunks: 7:0 … 7:4
  it('computes visited/total/pct', () => {
    expect(coverage(chunks, new Set(['7:0']))).toEqual({ visited: 1, total: 5, pct: 20 })
  })
  it('ignores stale visited ids not in the network', () => {
    expect(coverage(chunks, new Set(['99:0'])).visited).toBe(0)
  })
  it('handles an empty network', () => {
    expect(coverage([], new Set())).toEqual({ visited: 0, total: 0, pct: 0 })
  })
})

describe('streetBreakdown', () => {
  it('groups by street name and sorts least-finished first', () => {
    const a = chopWay(way150(1, 'Hotová')) // 5 chunks
    const b = chopWay(way150(2, 'Nezačatá'))
    const visited = new Set(a.map((c) => c.id)) // all of Hotová
    const rows = streetBreakdown([...a, ...b], visited)
    expect(rows[0]).toEqual({ name: 'Nezačatá', visited: 0, total: 5, pct: 0 })
    expect(rows[1]).toEqual({ name: 'Hotová', visited: 5, total: 5, pct: 100 })
  })
})

describe('overpassQuery', () => {
  it('embeds the polygon and drivable highway filter', () => {
    const q = overpassQuery(square)
    expect(q).toContain('poly:"0.000000 0.000000 0.000000 1.000000 1.000000 1.000000 1.000000 0.000000"')
    expect(q).toContain('residential')
    expect(q).toContain('out geom')
  })
  it('formats coordinates in plain decimal, never exponential notation', () => {
    // 1e-7 stringifies as "1e-7" by default, which Overpass's poly parser rejects
    const q = overpassQuery([
      { lat: 1e-7, lng: 0 },
      { lat: 0, lng: 1 },
      { lat: 1, lng: 1 },
    ])
    expect(q).not.toMatch(/[0-9]e-/i)
  })
})

describe('parseOverpass', () => {
  it('extracts ways with geometry', () => {
    const data = {
      elements: [
        { type: 'way', id: 1, tags: { name: 'X' }, geometry: [{ lat: 0, lon: 0 }, { lat: 1, lon: 1 }] },
        { type: 'node', id: 2 },
        { type: 'way', id: 3 }, // no geometry → dropped
      ],
    }
    const ways = parseOverpass(data)
    expect(ways).toHaveLength(1)
    expect(ways[0].id).toBe(1)
  })
  it('throws on a malformed response', () => {
    expect(() => parseOverpass({ remark: 'timeout' })).toThrow()
  })
  it('throws when the response carries a timeout remark, even with elements', () => {
    const data = {
      remark: 'runtime error: Query timed out in "query" at line 1 after 60 seconds.',
      elements: [{ type: 'way', id: 1, geometry: [{ lat: 0, lon: 0 }, { lat: 1, lon: 1 }] }],
    }
    expect(() => parseOverpass(data)).toThrow()
  })
  it('ignores harmless remarks', () => {
    const data = {
      remark: 'note: something informational',
      elements: [{ type: 'way', id: 1, geometry: [{ lat: 0, lon: 0 }, { lat: 1, lon: 1 }] }],
    }
    expect(parseOverpass(data)).toHaveLength(1)
  })
})

describe('buildNetwork', () => {
  it('drops chunks whose midpoint is outside the polygon', () => {
    // square is lat/lng 0…1; this way sits far away at lat 5
    const outside: RawWay = { id: 9, geometry: [{ lat: 5, lon: 0.5 }, { lat: 5.00135, lon: 0.5 }] }
    const inside: RawWay = { id: 8, geometry: [{ lat: 0.5, lon: 0.5 }, { lat: 0.50135, lon: 0.5 }] }
    const chunks = buildNetwork([outside, inside], square)
    expect(chunks.length).toBeGreaterThan(0)
    expect(chunks.every((c) => c.wayId === 8)).toBe(true)
  })
})

describe('fetchStreetNetwork', () => {
  it('POSTs the query and returns chopped chunks', async () => {
    const fakeFetch = (async (_url: RequestInfo | URL, init?: RequestInit) => {
      expect(String(init?.body)).toContain('data=')
      return {
        ok: true,
        json: async () => ({
          elements: [{ type: 'way', id: 8, geometry: [{ lat: 0.5, lon: 0.5 }, { lat: 0.50135, lon: 0.5 }] }],
        }),
      } as Response
    }) as typeof fetch
    const chunks = await fetchStreetNetwork(square, fakeFetch)
    expect(chunks).toHaveLength(5)
  })
  it('rejects on a non-OK response', async () => {
    const fakeFetch = (async () => ({ ok: false, status: 504 }) as Response) as typeof fetch
    await expect(fetchStreetNetwork(square, fakeFetch)).rejects.toThrow('504')
  })
})
