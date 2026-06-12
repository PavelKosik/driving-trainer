import { describe, it, expect } from 'vitest'
import {
  DEFAULT_POLYGON,
  EXPLORE_KEY,
  NETWORK_KEY,
  defaultExploreState,
  exportableExploreState,
  isExploreState,
  loadExploreState,
  loadNetworkCache,
  saveExploreState,
  saveNetworkCache,
} from './exploreStore'
import type { KeyValue } from './store'

function fakeStorage(initial: Record<string, string> = {}): KeyValue {
  const m = new Map(Object.entries(initial))
  return {
    getItem: (k) => (m.has(k) ? m.get(k)! : null),
    setItem: (k, v) => void m.set(k, v),
    removeItem: (k) => void m.delete(k),
  }
}

describe('isExploreState', () => {
  it('accepts a valid state', () => {
    expect(isExploreState({ polygon: DEFAULT_POLYGON, visited: ['1:0'] })).toBe(true)
  })
  it('rejects garbage', () => {
    expect(isExploreState(null)).toBe(false)
    expect(isExploreState({ polygon: [], visited: [] })).toBe(false) // <3 vertices
    expect(isExploreState({ polygon: DEFAULT_POLYGON, visited: [1] })).toBe(false)
    expect(isExploreState({ polygon: [{ lat: 'x', lng: 0 }], visited: [] })).toBe(false)
  })
  it('rejects non-finite coordinates', () => {
    expect(
      isExploreState({
        polygon: [{ lat: NaN, lng: 0 }, { lat: 0, lng: 1 }, { lat: 1, lng: 1 }],
        visited: [],
      }),
    ).toBe(false)
    expect(
      isExploreState({
        polygon: [{ lat: Infinity, lng: 0 }, { lat: 0, lng: 1 }, { lat: 1, lng: 1 }],
        visited: [],
      }),
    ).toBe(false)
  })
})

describe('explore state persistence', () => {
  it('returns the default when storage is empty', () => {
    expect(loadExploreState(fakeStorage())).toEqual(defaultExploreState())
  })
  it('round-trips', () => {
    const s = fakeStorage()
    const state = { polygon: DEFAULT_POLYGON, visited: ['1:0', '1:1'] }
    saveExploreState(state, s)
    expect(loadExploreState(s)).toEqual(state)
  })
  it('falls back to default on invalid JSON', () => {
    const s = fakeStorage({ [EXPLORE_KEY]: '{nope' })
    expect(loadExploreState(s)).toEqual(defaultExploreState())
  })
  it('falls back to default on valid JSON with wrong shape', () => {
    const s = fakeStorage({ [EXPLORE_KEY]: JSON.stringify({ foo: 1 }) })
    expect(loadExploreState(s)).toEqual(defaultExploreState())
  })
  it('migrates the legacy Nusle default polygon to the new default, keeping visited', () => {
    const legacy = [
      { lat: 50.071, lng: 14.408 },
      { lat: 50.071, lng: 14.45 },
      { lat: 50.052, lng: 14.455 },
      { lat: 50.043, lng: 14.443 },
      { lat: 50.043, lng: 14.414 },
      { lat: 50.057, lng: 14.405 },
    ]
    const s = fakeStorage({ [EXPLORE_KEY]: JSON.stringify({ polygon: legacy, visited: ['1:0'] }) })
    expect(loadExploreState(s)).toEqual({ polygon: DEFAULT_POLYGON, visited: ['1:0'] })
  })
  it('does not touch a user-edited polygon', () => {
    const custom = [
      { lat: 50.06, lng: 14.41 },
      { lat: 50.06, lng: 14.46 },
      { lat: 50.04, lng: 14.44 },
    ]
    const s = fakeStorage({ [EXPLORE_KEY]: JSON.stringify({ polygon: custom, visited: [] }) })
    expect(loadExploreState(s)).toEqual({ polygon: custom, visited: [] })
  })
})

describe('exportableExploreState', () => {
  it('returns null for an untouched default state (nothing worth exporting)', () => {
    expect(exportableExploreState(fakeStorage())).toBeNull()
    const s = fakeStorage()
    saveExploreState(defaultExploreState(), s)
    expect(exportableExploreState(s)).toBeNull()
  })
  it('returns the state once something was visited', () => {
    const s = fakeStorage()
    const state = { polygon: DEFAULT_POLYGON, visited: ['1:0'] }
    saveExploreState(state, s)
    expect(exportableExploreState(s)).toEqual(state)
  })
  it('returns the state once the polygon was edited, even with nothing visited', () => {
    const s = fakeStorage()
    const edited = DEFAULT_POLYGON.map((p, i) => (i === 0 ? { lat: p.lat + 0.01, lng: p.lng } : p))
    const state = { polygon: edited, visited: [] }
    saveExploreState(state, s)
    expect(exportableExploreState(s)).toEqual(state)
  })
})

describe('network cache', () => {
  const cache = {
    hash: 'abc',
    chunks: [
      {
        id: '1:0',
        wayId: 1,
        name: 'X',
        a: { lat: 0, lng: 0 },
        b: { lat: 0, lng: 0.0003 },
        mid: { lat: 0, lng: 0.00015 },
      },
    ],
  }
  it('round-trips', () => {
    const s = fakeStorage()
    saveNetworkCache(cache, s)
    expect(loadNetworkCache(s)).toEqual(cache)
  })
  it('returns null when empty or malformed', () => {
    expect(loadNetworkCache(fakeStorage())).toBeNull()
    expect(loadNetworkCache(fakeStorage({ [NETWORK_KEY]: '{bad' }))).toBeNull()
    expect(loadNetworkCache(fakeStorage({ [NETWORK_KEY]: JSON.stringify({ hash: 1 }) }))).toBeNull()
  })
  it('swallows quota errors on save', () => {
    const throwing: KeyValue = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError')
      },
      removeItem: () => undefined,
    }
    expect(() => saveNetworkCache(cache, throwing)).not.toThrow()
  })
  it('returns null for chunks containing null elements', () => {
    expect(
      loadNetworkCache(fakeStorage({ [NETWORK_KEY]: JSON.stringify({ hash: 'x', chunks: [null] }) })),
    ).toBeNull()
  })
  it('returns null for chunks missing mid', () => {
    expect(
      loadNetworkCache(
        fakeStorage({
          [NETWORK_KEY]: JSON.stringify({
            hash: 'x',
            chunks: [{ id: '1:0', wayId: 1, name: 'X', a: { lat: 0, lng: 0 }, b: { lat: 0, lng: 0 } }],
          }),
        }),
      ),
    ).toBeNull()
  })
})

describe('explore state persistence — quota safety', () => {
  it('swallows quota errors on saveExploreState', () => {
    const throwing: KeyValue = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError')
      },
      removeItem: () => undefined,
    }
    expect(() => saveExploreState(defaultExploreState(), throwing)).not.toThrow()
  })
})
