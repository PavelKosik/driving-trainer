import { describe, it, expect } from 'vitest'
import {
  loadArea,
  saveArea,
  exportArea,
  importArea,
  patchJunction,
  patchDestination,
  upsertJunction,
  STORAGE_KEY,
  type KeyValue,
} from './store'
import type { ExamArea, Junction } from '../types/model'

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
