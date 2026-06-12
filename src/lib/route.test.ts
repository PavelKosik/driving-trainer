import { describe, it, expect } from 'vitest'
import { fetchRoute, osrmUrl, parseOsrm } from './route'

const ok = {
  code: 'Ok',
  routes: [
    {
      distance: 1234.5,
      geometry: {
        coordinates: [
          [14.474, 50.0612],
          [14.4712, 50.0611],
        ],
      },
    },
  ],
}

describe('osrmUrl', () => {
  it('formats lng,lat pairs in plain decimal', () => {
    const url = osrmUrl({ lat: 50.06122, lng: 14.47397 }, { lat: 50.06036, lng: 14.47015 })
    expect(url).toBe(
      'https://router.project-osrm.org/route/v1/driving/14.473970,50.061220;14.470150,50.060360?overview=full&geometries=geojson',
    )
  })
})

describe('parseOsrm', () => {
  it('extracts points (lng,lat → lat,lng) and distance', () => {
    expect(parseOsrm(ok)).toEqual({
      points: [
        { lat: 50.0612, lng: 14.474 },
        { lat: 50.0611, lng: 14.4712 },
      ],
      distanceM: 1234.5,
    })
  })
  it('throws when code is not Ok', () => {
    expect(() => parseOsrm({ ...ok, code: 'NoRoute' })).toThrow()
  })
  it('throws on missing or short geometry', () => {
    expect(() => parseOsrm({ code: 'Ok', routes: [] })).toThrow()
    expect(() =>
      parseOsrm({ code: 'Ok', routes: [{ geometry: { coordinates: [[14, 50]] } }] }),
    ).toThrow()
    expect(() => parseOsrm(null)).toThrow()
  })
  it('throws on non-finite coordinates', () => {
    expect(() =>
      parseOsrm({
        code: 'Ok',
        routes: [{ distance: 1, geometry: { coordinates: [[14, 50], ['x', 50]] } }],
      }),
    ).toThrow()
  })
})

describe('fetchRoute', () => {
  it('fetches and parses a route', async () => {
    const fetchFn = (async () => ({ ok: true, json: async () => ok })) as unknown as typeof fetch
    const r = await fetchRoute({ lat: 50, lng: 14 }, { lat: 50.1, lng: 14.1 }, fetchFn)
    expect(r.points).toHaveLength(2)
    expect(r.distanceM).toBe(1234.5)
  })
  it('throws on HTTP errors', async () => {
    const fetchFn = (async () => ({ ok: false, status: 429 })) as unknown as typeof fetch
    await expect(fetchRoute({ lat: 50, lng: 14 }, { lat: 50.1, lng: 14.1 }, fetchFn)).rejects.toThrow(
      'OSRM HTTP 429',
    )
  })
})
