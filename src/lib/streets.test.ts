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
})
