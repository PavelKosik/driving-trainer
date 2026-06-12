import { describe, it, expect } from 'vitest'
import { bearing, bearingToCompass, compassFromTo, distanceMeters } from './geo'

describe('bearing', () => {
  it('is ~90 (east) for a due-east destination', () => {
    expect(bearing(0, 0, 0, 1)).toBeCloseTo(90, 0)
  })
  it('is ~0 (north) for a due-north destination', () => {
    expect(bearing(0, 0, 1, 0)).toBeCloseTo(0, 0)
  })
  it('is ~180 (south) and ~270 (west)', () => {
    expect(bearing(0, 0, -1, 0)).toBeCloseTo(180, 0)
    expect(bearing(0, 0, 0, -1)).toBeCloseTo(270, 0)
  })
})

describe('bearingToCompass', () => {
  it('maps the eight cardinal/intercardinal degrees', () => {
    expect(bearingToCompass(0)).toBe('N')
    expect(bearingToCompass(45)).toBe('NE')
    expect(bearingToCompass(90)).toBe('E')
    expect(bearingToCompass(135)).toBe('SE')
    expect(bearingToCompass(180)).toBe('S')
    expect(bearingToCompass(225)).toBe('SW')
    expect(bearingToCompass(270)).toBe('W')
    expect(bearingToCompass(315)).toBe('NW')
  })
  it('wraps negatives and snaps to nearest', () => {
    expect(bearingToCompass(359)).toBe('N')
    expect(bearingToCompass(-90)).toBe('W')
    expect(bearingToCompass(22)).toBe('N')
    expect(bearingToCompass(23)).toBe('NE')
  })
})

describe('compassFromTo', () => {
  it('reports E for a point due east of the school', () => {
    expect(compassFromTo(50, 14, 50, 15)).toBe('E')
  })
})

describe('distanceMeters', () => {
  it('is zero for the same point', () => {
    expect(distanceMeters(50, 14, 50, 14)).toBeCloseTo(0, 3)
  })
  it('is ~111 km per degree of latitude', () => {
    const d = distanceMeters(50, 14, 51, 14)
    expect(d).toBeGreaterThan(110000)
    expect(d).toBeLessThan(112000)
  })
})
