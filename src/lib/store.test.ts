import { describe, it, expect } from 'vitest'
import {
  loadArea,
  saveArea,
  exportArea,
  importArea,
  exportAll,
  importAll,
  patchJunction,
  patchDestination,
  upsertJunction,
  STORAGE_KEY,
  type KeyValue,
} from './store'
import type { ExamArea, Junction } from '../types/model'
import { DEFAULT_POLYGON } from './exploreStore'

function fakeStorage(initial: Record<string, string> = {}): KeyValue {
  const m = new Map(Object.entries(initial))
  return {
    getItem: (k) => (m.has(k) ? m.get(k)! : null),
    setItem: (k, v) => void m.set(k, v),
    removeItem: (k) => void m.delete(k),
  }
}

const j = (id: string, over: Partial<Junction> = {}): Junction => ({
  id,
  name: id,
  lat: 0,
  lng: 0,
  priority: 'neznama',
  signs: [],
  lanes: [],
  hazards: [],
  commands: [],
  mistakeFlag: false,
  status: 'new',
  verified: false,
  ...over,
})

const area = (): ExamArea => ({
  name: 'T',
  school: { name: 'S', lat: 1, lng: 2 },
  center: { lat: 1, lng: 2 },
  zoom: 14,
  junctions: [j('a'), j('b')],
  routes: [],
  destinations: [{ id: 'd1', name: 'X', lat: 3, lng: 4, directionFromSchool: 'N', verified: false }],
})

describe('loadArea', () => {
  it('returns the seed when storage is empty', () => {
    expect(loadArea(area(), fakeStorage())).toEqual(area())
  })
  it('returns the saved area when valid', () => {
    const saved = area()
    saved.name = 'Saved'
    const s = fakeStorage({ [STORAGE_KEY]: JSON.stringify(saved) })
    expect(loadArea(area(), s).name).toBe('Saved')
  })
  it('falls back to seed on invalid JSON', () => {
    const s = fakeStorage({ [STORAGE_KEY]: '{not json' })
    expect(loadArea(area(), s)).toEqual(area())
  })
  it('falls back to seed on wrong shape', () => {
    const s = fakeStorage({ [STORAGE_KEY]: JSON.stringify({ foo: 1 }) })
    expect(loadArea(area(), s)).toEqual(area())
  })
})

describe('save / load roundtrip', () => {
  it('persists through storage', () => {
    const s = fakeStorage()
    const a = area()
    a.name = 'RT'
    saveArea(a, s)
    expect(loadArea(area(), s).name).toBe('RT')
  })
})

describe('export / import', () => {
  it('roundtrips an area', () => {
    const a = area()
    expect(importArea(exportArea(a))).toEqual(a)
  })
  it('throws on malformed input', () => {
    expect(() => importArea('{}')).toThrow()
    expect(() => importArea('not json')).toThrow()
  })
})

describe('immutable updates', () => {
  it('patchJunction updates only the target and leaves the original untouched', () => {
    const a = area()
    const b = patchJunction(a, 'a', { status: 'learned' })
    expect(b.junctions[0].status).toBe('learned')
    expect(b.junctions[1].status).toBe('new')
    expect(a.junctions[0].status).toBe('new')
    expect(b).not.toBe(a)
  })
  it('patchDestination updates the target destination', () => {
    const b = patchDestination(area(), 'd1', { directionFromSchool: 'S' })
    expect(b.destinations[0].directionFromSchool).toBe('S')
  })
  it('upsertJunction adds when new and replaces when existing', () => {
    const added = upsertJunction(area(), j('c'))
    expect(added.junctions).toHaveLength(3)
    const replaced = upsertJunction(area(), j('a', { name: 'A2' }))
    expect(replaced.junctions).toHaveLength(2)
    expect(replaced.junctions[0].name).toBe('A2')
  })
})

describe('exportAll / importAll', () => {
  const explore = { polygon: DEFAULT_POLYGON, visited: ['1:0'] }

  it('round-trips area + explore', () => {
    const json = exportAll(area(), explore)
    const result = importAll(json)
    expect(result.area).toEqual(area())
    expect(result.explore).toEqual(explore)
  })
  it('exports without an explore block when null', () => {
    const json = exportAll(area(), null)
    expect(JSON.parse(json)).not.toHaveProperty('explore')
  })
  it('imports legacy files without explore', () => {
    const result = importAll(exportArea(area()))
    expect(result.area).toEqual(area())
    expect(result.explore).toBeNull()
  })
  it('drops an invalid explore block instead of failing', () => {
    const json = JSON.stringify({ ...area(), explore: { polygon: 'nope' } })
    expect(importAll(json).explore).toBeNull()
  })
  it('does not leak the explore key into the imported area', () => {
    const result = importAll(exportAll(area(), explore))
    expect(result.area).not.toHaveProperty('explore')
  })
  it('still rejects files that are not an ExamArea', () => {
    expect(() => importAll('{"explore": {}}')).toThrow()
  })
})
