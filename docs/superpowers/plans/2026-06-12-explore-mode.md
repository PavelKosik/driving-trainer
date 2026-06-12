# Explore Mode ("Průzkum") Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A new split-screen exploration tab — interactive Google Street View (left) + Leaflet coverage map (right) — that auto-tracks which streets of the exam area the learner has seen and shows a coverage percentage.

**Architecture:** Street network comes from the Overpass API, chopped into ~30 m chunks and cached in localStorage keyed by a polygon hash. A `StreetViewPanorama` (Google Maps JS API, lazy-loaded) reports `position_changed`; chunks whose midpoint is within 30 m get marked visited. All geometry/coverage logic is pure and unit-tested; the Google/Leaflet wrappers stay thin.

**Tech Stack:** React 18, TypeScript (strict), Vite, vitest, react-leaflet 4 / Leaflet 1.9, `@googlemaps/js-api-loader` + `@types/google.maps`, Overpass API, OpenStreetMap tiles.

**Spec:** `docs/superpowers/specs/2026-06-12-explore-mode-design.md`

---

## File structure

| File | Action | Responsibility |
| --- | --- | --- |
| `src/lib/streets.ts` | Create | Pure geometry + Overpass: point-in-polygon, polygon hash, way chopping, snapping, coverage math, query/parse/fetch |
| `src/lib/streets.test.ts` | Create | Tests for everything above |
| `src/lib/exploreStore.ts` | Create | Persistence (polygon + visited set, network cache) and `useExplore()` hook |
| `src/lib/exploreStore.test.ts` | Create | Tests for the pure persistence parts |
| `src/lib/store.ts` | Modify | Add `exportAll` / `importAll` (export gains optional `explore` block) |
| `src/lib/store.test.ts` | Modify | Tests for `exportAll` / `importAll` |
| `src/components/PanoView.tsx` | Create | Thin `StreetViewPanorama` wrapper (lazy JS API load, position/heading events, teleport, auth failure) |
| `src/components/CoverageMap.tsx` | Create | Leaflet map: street chunks (canvas), live marker + heading cone, polygon editor, click-teleport |
| `src/components/AreaMap.tsx` | Modify | Export the existing `labelIcon` helper for reuse |
| `src/modes/Explore.tsx` | Create | The tab: wires store ↔ network ↔ pano ↔ map, stats bar, unfinished-streets list, setup/error cards |
| `src/App.tsx` | Modify | Sixth tab, export/import wiring |
| `src/index.css` | Modify | Explore layout + marker styles |
| `README.md`, `.env.local.example` | Modify | JS API + billing setup notes |
| `package.json` | Modify | New deps |

Conventions to follow (from existing code): Czech UI strings, dark-theme CSS variables, pure logic in `lib/` with vitest + `fakeStorage` pattern, thin untested wrapper components, localStorage keys `p4dt.*.v1`.

---

### Task 1: Add dependencies

**Files:**
- Modify: `package.json` (via npm)

- [ ] **Step 1: Install**

```bash
npm install @googlemaps/js-api-loader
npm install -D @types/google.maps
```

- [ ] **Step 2: Verify existing tests still pass**

Run: `npm run test:run`
Expected: all existing suites (geo / store / drills / streetview) PASS.

- [ ] **Step 3: Commit**

```bash
git add package.json package-lock.json
git commit -m "chore: add Google Maps JS API loader + types for explore mode"
```

---

### Task 2: Street geometry — point-in-polygon, hash, chopping (`lib/streets.ts` part 1)

**Files:**
- Create: `src/lib/streets.ts`
- Create: `src/lib/streets.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `src/lib/streets.test.ts`:

```ts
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/lib/streets.test.ts`
Expected: FAIL — `Cannot find module './streets'` (or missing exports).

- [ ] **Step 3: Write the implementation**

Create `src/lib/streets.ts`:

```ts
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
```


- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/lib/streets.test.ts`
Expected: PASS (all `pointInPolygon` / `polygonHash` / `chopWay` tests).

- [ ] **Step 5: Typecheck and commit**

```bash
npm run typecheck
git add src/lib/streets.ts src/lib/streets.test.ts
git commit -m "feat: street network geometry — point-in-polygon, polygon hash, way chopping"
```

---

### Task 3: Snapping, coverage & Overpass (`lib/streets.ts` part 2)

**Files:**
- Modify: `src/lib/streets.ts`
- Modify: `src/lib/streets.test.ts`

- [ ] **Step 1: Write the failing tests**

Append to `src/lib/streets.test.ts` (extend the existing import from `./streets` with the new names):

```ts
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
    expect(q).toContain('poly:"0 0 0 1 1 1 1 0"')
    expect(q).toContain('residential')
    expect(q).toContain('out geom')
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/lib/streets.test.ts`
Expected: FAIL — missing exports (`findNearbyChunkIds` etc.).

- [ ] **Step 3: Write the implementation**

First update the geo import at the top of `src/lib/streets.ts` (the new code needs `toRad`):

```ts
import { distanceMeters, toRad } from './geo'
```

Then append to `src/lib/streets.ts`:

```ts
// --- Snapping & coverage --------------------------------------------------

const METERS_PER_DEG_LAT = 111_320

/**
 * Ids of chunks whose midpoint lies within `radius` metres of `pos`.
 * Cheap bounding-box pre-filter first, exact great-circle distance second.
 */
export function findNearbyChunkIds(
  chunks: StreetChunk[],
  pos: LatLng,
  radius: number = VISIT_RADIUS,
): string[] {
  const dLat = radius / METERS_PER_DEG_LAT
  const dLng = radius / (METERS_PER_DEG_LAT * Math.max(0.2, Math.cos(toRad(pos.lat))))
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
  const poly = polygon.map((p) => `${p.lat} ${p.lng}`).join(' ')
  return `[out:json][timeout:60];way["highway"~"^(${DRIVABLE})$"](poly:"${poly}");out geom;`
}

export function parseOverpass(data: unknown): RawWay[] {
  const elements = (data as { elements?: unknown[] } | null)?.elements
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

export async function fetchStreetNetwork(
  polygon: LatLng[],
  fetchFn: typeof fetch = fetch,
): Promise<StreetChunk[]> {
  const res = await fetchFn(OVERPASS_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'data=' + encodeURIComponent(overpassQuery(polygon)),
  })
  if (!res.ok) throw new Error(`Overpass HTTP ${res.status}`)
  return buildNetwork(parseOverpass(await res.json()), polygon)
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/lib/streets.test.ts`
Expected: PASS — all suites in the file.

- [ ] **Step 5: Typecheck and commit**

```bash
npm run typecheck
git add src/lib/streets.ts src/lib/streets.test.ts
git commit -m "feat: chunk snapping, coverage math and Overpass street-network fetch"
```

---

### Task 4: Persistence + hook (`lib/exploreStore.ts`)

**Files:**
- Create: `src/lib/exploreStore.ts`
- Create: `src/lib/exploreStore.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `src/lib/exploreStore.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import {
  DEFAULT_POLYGON,
  EXPLORE_KEY,
  NETWORK_KEY,
  defaultExploreState,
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
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/lib/exploreStore.test.ts`
Expected: FAIL — `Cannot find module './exploreStore'`.

- [ ] **Step 3: Write the implementation**

Create `src/lib/exploreStore.ts`:

```ts
import { useCallback, useEffect, useState } from 'react'
import type { KeyValue } from './store'
import type { LatLng, StreetChunk } from './streets'

// ---------------------------------------------------------------------------
// Persistence for the explore mode: the exam polygon + visited chunk ids
// (small, lives next to the area data) and the fetched street network
// (large, cache keyed by polygon hash).
// ---------------------------------------------------------------------------

export const EXPLORE_KEY = 'p4dt.explore.v1'
export const NETWORK_KEY = 'p4dt.streets.v1'

export interface ExploreState {
  polygon: LatLng[]
  visited: string[]
}

export interface NetworkCache {
  hash: string
  chunks: StreetChunk[]
}

/** Default exam polygon: Nusle / Pankrác around the autoškola. */
export const DEFAULT_POLYGON: LatLng[] = [
  { lat: 50.071, lng: 14.408 },
  { lat: 50.071, lng: 14.45 },
  { lat: 50.052, lng: 14.455 },
  { lat: 50.043, lng: 14.443 },
  { lat: 50.043, lng: 14.414 },
  { lat: 50.057, lng: 14.405 },
]

export function defaultExploreState(): ExploreState {
  return { polygon: DEFAULT_POLYGON.map((p) => ({ ...p })), visited: [] }
}

export function isExploreState(value: unknown): value is ExploreState {
  const s = value as ExploreState | null
  return (
    !!s &&
    Array.isArray(s.polygon) &&
    s.polygon.length >= 3 &&
    s.polygon.every((p) => typeof p?.lat === 'number' && typeof p?.lng === 'number') &&
    Array.isArray(s.visited) &&
    s.visited.every((id) => typeof id === 'string')
  )
}

export function loadExploreState(storage: KeyValue): ExploreState {
  const raw = storage.getItem(EXPLORE_KEY)
  if (!raw) return defaultExploreState()
  try {
    const parsed = JSON.parse(raw)
    return isExploreState(parsed) ? parsed : defaultExploreState()
  } catch {
    return defaultExploreState()
  }
}

export function saveExploreState(state: ExploreState, storage: KeyValue): void {
  storage.setItem(EXPLORE_KEY, JSON.stringify(state))
}

function isNetworkCache(value: unknown): value is NetworkCache {
  const c = value as NetworkCache | null
  return !!c && typeof c.hash === 'string' && Array.isArray(c.chunks)
}

export function loadNetworkCache(storage: KeyValue): NetworkCache | null {
  const raw = storage.getItem(NETWORK_KEY)
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw)
    return isNetworkCache(parsed) ? parsed : null
  } catch {
    return null
  }
}

/** Best-effort: a large network can exceed the localStorage quota — then we just refetch next time. */
export function saveNetworkCache(cache: NetworkCache, storage: KeyValue): void {
  try {
    storage.setItem(NETWORK_KEY, JSON.stringify(cache))
  } catch {
    // quota exceeded — skip caching
  }
}

// --- React hook ---------------------------------------------------------------

export interface ExploreStore {
  state: ExploreState
  markVisited: (ids: string[]) => void
  setPolygon: (polygon: LatLng[]) => void
  resetVisited: () => void
}

export function useExplore(): ExploreStore {
  const storage: KeyValue = window.localStorage
  const [state, setState] = useState<ExploreState>(() => loadExploreState(storage))

  useEffect(() => {
    saveExploreState(state, storage)
  }, [state, storage])

  const markVisited = useCallback((ids: string[]) => {
    setState((s) => {
      const set = new Set(s.visited)
      let changed = false
      for (const id of ids) {
        if (!set.has(id)) {
          set.add(id)
          changed = true
        }
      }
      return changed ? { ...s, visited: [...set] } : s
    })
  }, [])

  const setPolygon = useCallback(
    (polygon: LatLng[]) => setState((s) => ({ ...s, polygon })),
    [],
  )
  const resetVisited = useCallback(() => setState((s) => ({ ...s, visited: [] })), [])

  return { state, markVisited, setPolygon, resetVisited }
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/lib/exploreStore.test.ts`
Expected: PASS.

- [ ] **Step 5: Typecheck and commit**

```bash
npm run typecheck
git add src/lib/exploreStore.ts src/lib/exploreStore.test.ts
git commit -m "feat: explore-mode persistence (polygon, visited set, network cache) + useExplore hook"
```

---

### Task 5: Export/import with the `explore` block (`lib/store.ts`)

**Files:**
- Modify: `src/lib/store.ts`
- Modify: `src/lib/store.test.ts`

- [ ] **Step 1: Write the failing tests**

Append to `src/lib/store.test.ts` (add `exportAll`, `importAll` to the import from `./store`; add `DEFAULT_POLYGON` import):

```ts
import { exportAll, importAll } from './store'
import { DEFAULT_POLYGON } from './exploreStore'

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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/lib/store.test.ts`
Expected: FAIL — `exportAll` / `importAll` not exported.

- [ ] **Step 3: Write the implementation**

In `src/lib/store.ts`, add below `importArea` (and add the import at the top — this is a value import of `isExploreState`; `exploreStore`'s import from `store` is type-only, so there is no runtime cycle):

```ts
import { isExploreState, type ExploreState } from './exploreStore'
```

```ts
/** Export area + optional explore progress in one file (back-compatible superset). */
export function exportAll(area: ExamArea, explore: ExploreState | null): string {
  return JSON.stringify(explore ? { ...area, explore } : area, null, 2)
}

export interface ImportResult {
  area: ExamArea
  explore: ExploreState | null
}

/** Parse an exported file; tolerates files from before the explore mode existed. */
export function importAll(json: string): ImportResult {
  const parsed = JSON.parse(json)
  if (!isExamArea(parsed)) {
    throw new Error('Neplatný soubor: chybí junctions / destinations / routes / school.')
  }
  const { explore, ...area } = parsed as ExamArea & { explore?: unknown }
  return { area: area as ExamArea, explore: isExploreState(explore) ? explore : null }
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/lib/store.test.ts`
Expected: PASS — old and new tests.

- [ ] **Step 5: Typecheck and commit**

```bash
npm run typecheck
git add src/lib/store.ts src/lib/store.test.ts
git commit -m "feat: export/import carries optional explore progress block"
```

---

### Task 6: Street View panorama wrapper (`components/PanoView.tsx`)

Thin wrapper — no unit tests (consistent with `AreaMap`/`StreetView`). Callbacks live in a ref so the panorama is created exactly once per key.

**Files:**
- Create: `src/components/PanoView.tsx`

- [ ] **Step 1: Write the component**

Create `src/components/PanoView.tsx`:

```tsx
import { useEffect, useRef } from 'react'
import { importLibrary, setOptions } from '@googlemaps/js-api-loader'
import type { LatLng } from '../lib/streets'

declare global {
  interface Window {
    /** Google Maps calls this on auth/billing failure. */
    gm_authFailure?: () => void
  }
}

// js-api-loader v2: options may only be set once, before the first importLibrary.
let optionsSet = false
function loadStreetViewLib(apiKey: string): Promise<google.maps.StreetViewLibrary> {
  if (!optionsSet) {
    setOptions({ key: apiKey, v: 'weekly' })
    optionsSet = true
  }
  return importLibrary('streetView')
}

export interface PanoTarget extends LatLng {
  /** Bump to re-trigger a teleport, even to the same coordinates. */
  seq: number
}

interface Props {
  apiKey: string
  /** Starting position; only read when the panorama is first created. */
  initial: LatLng
  target: PanoTarget | null
  onMove: (pos: LatLng, heading: number) => void
  onNoPano: () => void
  onAuthError: () => void
}

export function PanoView({ apiKey, initial, target, onMove, onNoPano, onAuthError }: Props) {
  const divRef = useRef<HTMLDivElement>(null)
  const panoRef = useRef<google.maps.StreetViewPanorama | null>(null)
  const svcRef = useRef<google.maps.StreetViewService | null>(null)
  const cb = useRef({ onMove, onNoPano, onAuthError })
  cb.current = { onMove, onNoPano, onAuthError }
  const initialRef = useRef(initial)

  useEffect(() => {
    let cancelled = false
    window.gm_authFailure = () => cb.current.onAuthError()
    loadStreetViewLib(apiKey)
      .then((lib) => {
        if (cancelled || !divRef.current) return
        const pano = new lib.StreetViewPanorama(divRef.current, {
          position: initialRef.current,
          pov: { heading: 0, pitch: 0 },
          motionTracking: false,
          addressControl: false,
          fullscreenControl: true,
        })
        svcRef.current = new lib.StreetViewService()
        panoRef.current = pano
        const report = () => {
          const p = pano.getPosition()
          if (p) cb.current.onMove({ lat: p.lat(), lng: p.lng() }, pano.getPov().heading)
        }
        pano.addListener('position_changed', report)
        pano.addListener('pov_changed', report)
        report()
      })
      .catch(() => cb.current.onAuthError())
    return () => {
      cancelled = true
      panoRef.current = null
      svcRef.current = null
    }
  }, [apiKey])

  useEffect(() => {
    if (!target || !svcRef.current || !panoRef.current) return
    svcRef.current
      .getPanorama({
        location: { lat: target.lat, lng: target.lng },
        radius: 60,
        source: google.maps.StreetViewSource.OUTDOOR,
      })
      .then(({ data }) => {
        const id = data.location?.pano
        if (id && panoRef.current) panoRef.current.setPano(id)
      })
      .catch(() => cb.current.onNoPano())
  }, [target])

  return <div ref={divRef} className="pano" />
}
```

Note: the teleport effect depends on `target` (object identity); `Explore` always creates a fresh object with a bumped `seq`, so identity-change ≙ new teleport request.

- [ ] **Step 2: Typecheck**

Run: `npm run typecheck`
Expected: clean. (If `google` namespace is not found, verify `@types/google.maps` is in `devDependencies` — tsconfig has no `types` allow-list, so it's picked up automatically.)

- [ ] **Step 3: Commit**

```bash
git add src/components/PanoView.tsx
git commit -m "feat: PanoView — lazy-loaded interactive Street View panorama wrapper"
```

---

### Task 7: Coverage map (`components/CoverageMap.tsx`)

Leaflet wrapper — no unit tests. Streets render as one canvas polyline per chunk, restyled incrementally (never rebuilt on visit).

**Files:**
- Modify: `src/components/AreaMap.tsx` (export `labelIcon`)
- Create: `src/components/CoverageMap.tsx`

- [ ] **Step 1: Export `labelIcon` from AreaMap**

In `src/components/AreaMap.tsx`, change the declaration on line 23:

```ts
export function labelIcon(text: string, variant: 'school' | 'dest'): L.DivIcon {
```

- [ ] **Step 2: Write the component**

Create `src/components/CoverageMap.tsx`:

```tsx
import { useEffect, useRef } from 'react'
import {
  CircleMarker,
  MapContainer,
  Marker,
  TileLayer,
  Tooltip,
  useMap,
  useMapEvents,
} from 'react-leaflet'
import L from 'leaflet'
import type { Junction } from '../types/model'
import type { LatLng, StreetChunk } from '../lib/streets'
import { labelIcon } from './AreaMap'

const VISITED_STYLE: L.PolylineOptions = { color: '#22c55e', weight: 3, opacity: 0.9 }
const UNVISITED_STYLE: L.PolylineOptions = { color: '#ef4444', weight: 2, opacity: 0.5 }

/** All chunks as canvas polylines; visits restyle in place instead of rebuilding. */
function StreetLayer({ chunks, visited }: { chunks: StreetChunk[]; visited: ReadonlySet<string> }) {
  const map = useMap()
  const linesRef = useRef<Map<string, L.Polyline>>(new Map())
  const appliedRef = useRef<Set<string>>(new Set())

  useEffect(() => {
    const renderer = L.canvas({ padding: 0.3 })
    const group = L.layerGroup()
    const lines = new Map<string, L.Polyline>()
    for (const c of chunks) {
      const line = L.polyline(
        [
          [c.a.lat, c.a.lng],
          [c.b.lat, c.b.lng],
        ],
        { ...(visited.has(c.id) ? VISITED_STYLE : UNVISITED_STYLE), renderer, interactive: false },
      )
      lines.set(c.id, line)
      group.addLayer(line)
    }
    group.addTo(map)
    linesRef.current = lines
    appliedRef.current = new Set([...visited].filter((id) => lines.has(id)))
    return () => {
      group.remove()
    }
    // `visited` is deliberately not a dependency: handled incrementally below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chunks, map])

  useEffect(() => {
    if (visited.size < appliedRef.current.size) {
      // progress was reset — restyle everything
      for (const [id, line] of linesRef.current) {
        line.setStyle(visited.has(id) ? VISITED_STYLE : UNVISITED_STYLE)
      }
      appliedRef.current = new Set([...visited].filter((id) => linesRef.current.has(id)))
      return
    }
    for (const id of visited) {
      if (appliedRef.current.has(id)) continue
      const line = linesRef.current.get(id)
      if (line) {
        line.setStyle(VISITED_STYLE)
        appliedRef.current.add(id)
      }
    }
  }, [visited])

  return null
}

/** Blue dot + rotating heading cone that follows the panorama. */
function LiveMarker({ pos, heading, follow }: { pos: LatLng | null; heading: number; follow: boolean }) {
  const map = useMap()
  const markerRef = useRef<L.Marker | null>(null)

  useEffect(() => {
    if (!pos) return
    if (!markerRef.current) {
      markerRef.current = L.marker([pos.lat, pos.lng], {
        icon: L.divIcon({
          className: 'p4-marker',
          html: '<span class="p4-live"><span class="p4-cone"></span></span>',
          iconSize: [22, 22],
          iconAnchor: [11, 11],
        }),
        interactive: false,
        zIndexOffset: 1000,
      }).addTo(map)
    }
    markerRef.current.setLatLng([pos.lat, pos.lng])
    if (follow) map.panTo([pos.lat, pos.lng])
  }, [pos, follow, map])

  useEffect(() => {
    const el = markerRef.current?.getElement()?.querySelector<HTMLElement>('.p4-live')
    if (el) el.style.transform = `rotate(${heading}deg)`
  }, [heading, pos])

  useEffect(
    () => () => {
      markerRef.current?.remove()
      markerRef.current = null
    },
    [],
  )
  return null
}

function ClickTeleport({ enabled, onTeleport }: { enabled: boolean; onTeleport: (p: LatLng) => void }) {
  useMapEvents({
    click(e) {
      if (enabled) onTeleport({ lat: e.latlng.lat, lng: e.latlng.lng })
    },
  })
  return null
}

function vertexIcon(): L.DivIcon {
  return L.divIcon({
    className: 'p4-marker',
    html: '<span class="p4-vertex"></span>',
    iconSize: [12, 12],
    iconAnchor: [6, 6],
  })
}

function midIcon(): L.DivIcon {
  return L.divIcon({
    className: 'p4-marker',
    html: '<span class="p4-mid"></span>',
    iconSize: [9, 9],
    iconAnchor: [5, 5],
  })
}

/**
 * Exam-area polygon. When editing: drag vertices, click an edge midpoint to
 * insert one, right-click a vertex to delete it (min 3 stay).
 */
function PolygonEditor({
  polygon,
  editing,
  onChange,
}: {
  polygon: LatLng[]
  editing: boolean
  onChange: (p: LatLng[]) => void
}) {
  const map = useMap()
  useEffect(() => {
    const group = L.layerGroup().addTo(map)
    L.polygon(
      polygon.map((p) => [p.lat, p.lng] as [number, number]),
      { color: '#6366f1', weight: 2, fill: false, dashArray: '4 6', interactive: false },
    ).addTo(group)
    if (editing) {
      polygon.forEach((p, i) => {
        const vertex = L.marker([p.lat, p.lng], { draggable: true, icon: vertexIcon() }).addTo(group)
        vertex.on('dragend', () => {
          const ll = vertex.getLatLng()
          onChange(polygon.map((q, j) => (j === i ? { lat: ll.lat, lng: ll.lng } : q)))
        })
        vertex.on('contextmenu', () => {
          if (polygon.length > 3) onChange(polygon.filter((_, j) => j !== i))
        })
        const next = polygon[(i + 1) % polygon.length]
        const midPoint = { lat: (p.lat + next.lat) / 2, lng: (p.lng + next.lng) / 2 }
        const mid = L.marker([midPoint.lat, midPoint.lng], { icon: midIcon() }).addTo(group)
        mid.on('click', () => {
          const copy = [...polygon]
          copy.splice(i + 1, 0, midPoint)
          onChange(copy)
        })
      })
    }
    return () => {
      group.remove()
    }
  }, [polygon, editing, map, onChange])
  return null
}

export interface CoverageMapProps {
  chunks: StreetChunk[]
  visited: ReadonlySet<string>
  polygon: LatLng[]
  editing: boolean
  onPolygonChange: (p: LatLng[]) => void
  pos: LatLng | null
  heading: number
  follow: boolean
  onTeleport: (p: LatLng) => void
  junctions: Junction[]
  school: { name: string; lat: number; lng: number }
  center: LatLng
  zoom: number
}

export function CoverageMap(props: CoverageMapProps) {
  return (
    <MapContainer
      center={[props.center.lat, props.center.lng]}
      zoom={props.zoom}
      className="map"
      scrollWheelZoom
      preferCanvas
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <StreetLayer chunks={props.chunks} visited={props.visited} />
      <PolygonEditor polygon={props.polygon} editing={props.editing} onChange={props.onPolygonChange} />
      <ClickTeleport enabled={!props.editing} onTeleport={props.onTeleport} />
      <LiveMarker pos={props.pos} heading={props.heading} follow={props.follow} />
      {props.junctions.map((j) => (
        <CircleMarker
          key={j.id}
          center={[j.lat, j.lng]}
          radius={3}
          pathOptions={{ color: '#94a3b8', opacity: 0.4, fillOpacity: 0.3 }}
        >
          <Tooltip>{j.name}</Tooltip>
        </CircleMarker>
      ))}
      <Marker
        position={[props.school.lat, props.school.lng]}
        icon={labelIcon('🏫 Autoškola', 'school')}
      />
    </MapContainer>
  )
}
```

(If the project has no ESLint and `tsc` flags nothing, the `eslint-disable` comment is harmless — keep it as documentation of the intentional dependency omission.)

- [ ] **Step 3: Typecheck and verify existing tests still pass**

Run: `npm run typecheck && npm run test:run`
Expected: both clean.

- [ ] **Step 4: Commit**

```bash
git add src/components/CoverageMap.tsx src/components/AreaMap.tsx
git commit -m "feat: CoverageMap — street coverage overlay, live marker, polygon editor"
```

---

### Task 8: The Explore mode + tab wiring + CSS

**Files:**
- Create: `src/modes/Explore.tsx`
- Modify: `src/App.tsx`
- Modify: `src/index.css`

- [ ] **Step 1: Write the mode**

Create `src/modes/Explore.tsx`:

```tsx
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ExamArea } from '../types/model'
import {
  coverage,
  fetchStreetNetwork,
  findNearbyChunkIds,
  polygonHash,
  streetBreakdown,
  type LatLng,
  type StreetChunk,
} from '../lib/streets'
import { loadNetworkCache, saveNetworkCache, useExplore } from '../lib/exploreStore'
import { PanoView, type PanoTarget } from '../components/PanoView'
import { CoverageMap } from '../components/CoverageMap'

type NetStatus = 'loading' | 'error' | 'ready'

interface Props {
  area: ExamArea
}

export function Explore({ area }: Props) {
  const key = import.meta.env.VITE_GOOGLE_MAPS_KEY
  const ex = useExplore()
  const [chunks, setChunks] = useState<StreetChunk[]>([])
  const [netStatus, setNetStatus] = useState<NetStatus>('loading')
  const [pos, setPos] = useState<LatLng | null>(null)
  const [heading, setHeading] = useState(0)
  const [target, setTarget] = useState<PanoTarget | null>(null)
  const [authError, setAuthError] = useState(false)
  const [noPano, setNoPano] = useState(false)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<LatLng[] | null>(null)
  const [follow, setFollow] = useState(true)
  const [mapBig, setMapBig] = useState(false)

  const visited = useMemo(() => new Set(ex.state.visited), [ex.state.visited])

  const loadNetwork = useCallback(async (polygon: LatLng[]) => {
    const hash = polygonHash(polygon)
    const cached = loadNetworkCache(window.localStorage)
    if (cached && cached.hash === hash) {
      setChunks(cached.chunks)
      setNetStatus('ready')
      return
    }
    setNetStatus('loading')
    try {
      const fresh = await fetchStreetNetwork(polygon)
      saveNetworkCache({ hash, chunks: fresh }, window.localStorage)
      setChunks(fresh)
      setNetStatus('ready')
    } catch {
      setNetStatus('error')
    }
  }, [])

  useEffect(() => {
    void loadNetwork(ex.state.polygon)
  }, [ex.state.polygon, loadNetwork])

  const handleMove = useCallback(
    (p: LatLng, h: number) => {
      setPos((prev) => (prev && prev.lat === p.lat && prev.lng === p.lng ? prev : p))
      setHeading((prev) => (Math.abs(prev - h) >= 2 ? h : prev))
      const ids = findNearbyChunkIds(chunks, p)
      if (ids.length) ex.markVisited(ids)
    },
    [chunks, ex.markVisited],
  )

  const teleport = useCallback((p: LatLng) => {
    setNoPano(false)
    setTarget((t) => ({ lat: p.lat, lng: p.lng, seq: (t?.seq ?? 0) + 1 }))
  }, [])

  useEffect(() => {
    if (!noPano) return
    const id = window.setTimeout(() => setNoPano(false), 2500)
    return () => window.clearTimeout(id)
  }, [noPano])

  const cov = useMemo(() => coverage(chunks, visited), [chunks, visited])
  const unfinished = useMemo(
    () => streetBreakdown(chunks, visited).filter((s) => s.pct < 100),
    [chunks, visited],
  )

  if (!key || authError) {
    return (
      <div className="mode">
        <div className="sv-fallback" style={{ minHeight: 220 }}>
          <p>🔑 Průzkum potřebuje Google API klíč s „Maps JavaScript API“.</p>
          <p className="muted">
            {authError
              ? 'Klíč byl odmítnut. Zkontroluj, že má povolené „Maps JavaScript API“ a že projekt má aktivní billing (free tier 10 000 zobrazení/měsíc bohatě stačí).'
              : 'Zkopíruj .env.local.example → .env.local, vlož klíč s povoleným „Maps JavaScript API“ + billingem a restartuj npm run dev.'}
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="explore">
      <div className="explore-bar">
        <div className="bar">
          <div className="fill" style={{ width: `${cov.pct}%` }} />
        </div>
        <span className="muted">
          {netStatus === 'loading' && 'Stahuji síť ulic z OpenStreetMap…'}
          {netStatus === 'error' && 'Stažení sítě ulic selhalo.'}
          {netStatus === 'ready' &&
            `${cov.pct} % pokryto (${cov.visited}/${cov.total} úseků) · ${unfinished.length} nedokončených ulic`}
        </span>
        {netStatus === 'error' && (
          <button className="btn small" onClick={() => void loadNetwork(ex.state.polygon)}>
            Zkusit znovu
          </button>
        )}
        <label className="chk" style={{ marginLeft: 'auto' }}>
          <input type="checkbox" checked={follow} onChange={(e) => setFollow(e.target.checked)} />
          sledovat polohu
        </label>
        {!editing ? (
          <button
            className="btn small ghost"
            onClick={() => {
              setDraft(ex.state.polygon)
              setEditing(true)
            }}
          >
            ✏️ Upravit oblast
          </button>
        ) : (
          <>
            <button
              className="btn small"
              onClick={() => {
                if (draft) ex.setPolygon(draft)
                setEditing(false)
                setDraft(null)
              }}
            >
              Hotovo
            </button>
            <button
              className="btn small ghost"
              onClick={() => {
                setEditing(false)
                setDraft(null)
              }}
            >
              Zrušit
            </button>
          </>
        )}
        <button
          className="btn small ghost"
          onClick={() => {
            if (confirm('Smazat průběh průzkumu (navštívené ulice)?')) ex.resetVisited()
          }}
        >
          Reset průzkumu
        </button>
        <button className="btn small ghost pane-toggle" onClick={() => setMapBig((v) => !v)}>
          ⇅ Prohodit
        </button>
      </div>

      <div className={mapBig ? 'explore-layout map-big' : 'explore-layout'}>
        <div className="explore-pane">
          <PanoView
            apiKey={key}
            initial={{ lat: area.school.lat, lng: area.school.lng }}
            target={target}
            onMove={handleMove}
            onNoPano={() => setNoPano(true)}
            onAuthError={() => setAuthError(true)}
          />
          {noPano && <div className="pano-toast">Tady Street View není</div>}
        </div>
        <div className="explore-pane">
          <CoverageMap
            chunks={chunks}
            visited={visited}
            polygon={draft ?? ex.state.polygon}
            editing={editing}
            onPolygonChange={setDraft}
            pos={pos}
            heading={heading}
            follow={follow}
            onTeleport={teleport}
            junctions={area.junctions}
            school={area.school}
            center={{ lat: area.center.lat, lng: area.center.lng }}
            zoom={area.zoom}
          />
        </div>
      </div>

      {netStatus === 'ready' && unfinished.length > 0 && (
        <details className="streets-list">
          <summary className="muted">Nedokončené ulice ({unfinished.length}) — klikni pro skok</summary>
          <table>
            <tbody>
              {unfinished.map((s) => {
                const first = chunks.find((c) => c.name === s.name && !visited.has(c.id))
                return (
                  <tr key={s.name} onClick={() => first && teleport(first.mid)}>
                    <td>{s.name}</td>
                    <td>{s.pct} %</td>
                    <td>
                      {s.visited}/{s.total}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </details>
      )}
    </div>
  )
}
```

- [ ] **Step 2: Wire the tab in `App.tsx`**

In `src/App.tsx`:

1. Add imports:

```tsx
import { Explore } from './modes/Explore'
import { loadExploreState, saveExploreState } from './lib/exploreStore'
```

2. Replace `exportArea, importArea` in the store import with `exportAll, importAll` (keep `useArea`).

3. Extend the view type and tabs:

```tsx
type View = 'map' | 'explore' | 'route' | 'drill' | 'orient' | 'checklist'

const TABS: { id: View; label: string }[] = [
  { id: 'map', label: '🗺️ Mapa' },
  { id: 'explore', label: '🔍 Průzkum' },
  { id: 'route', label: '🛣️ Trasa' },
  { id: 'drill', label: '🎯 Dril' },
  { id: 'orient', label: '🧭 Orientace' },
  { id: 'checklist', label: '✅ Před jízdou' },
]
```

4. Add an epoch state next to the other `useState` calls (forces `Explore` to re-read localStorage after an import):

```tsx
const [exploreEpoch, setExploreEpoch] = useState(0)
```

5. Update `doExport` to bundle explore progress:

```tsx
const doExport = () => {
  const blob = new Blob([exportAll(area, loadExploreState(window.localStorage))], {
    type: 'application/json',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'exam-area.json'
  a.click()
  URL.revokeObjectURL(url)
}
```

6. Update `doImport`:

```tsx
const doImport = async (file: File) => {
  try {
    const result = importAll(await file.text())
    store.replaceArea(result.area)
    if (result.explore) {
      saveExploreState(result.explore, window.localStorage)
      setExploreEpoch((n) => n + 1)
    }
  } catch (e) {
    alert('Import selhal: ' + (e as Error).message)
  }
}
```

7. Render the mode inside `<main className="content">`:

```tsx
{view === 'explore' && <Explore key={exploreEpoch} area={area} />}
```

- [ ] **Step 3: Add CSS**

Append to `src/index.css`:

```css
/* ---------- explore mode ---------- */
.explore { display: flex; flex-direction: column; height: 100%; min-height: 0; }
.explore-bar {
  display: flex; align-items: center; gap: 0.6rem;
  padding: 0.4rem 1rem; background: var(--bg-2);
  border-bottom: 1px solid var(--border); flex-wrap: wrap;
}
.explore-bar .bar { width: 140px; height: 8px; background: var(--panel-2); border-radius: 999px; overflow: hidden; }
.explore-bar .fill { height: 100%; background: linear-gradient(90deg, var(--good), #4ade80); transition: width 0.3s; }
.explore-layout { flex: 1; display: grid; grid-template-columns: 1fr 1fr; min-height: 0; }
.explore-pane { position: relative; min-height: 0; }
.pano { width: 100%; height: 100%; }
.explore-pane .map { height: 100%; min-height: 0; }
.pano-toast {
  position: absolute; bottom: 12px; left: 50%; transform: translateX(-50%);
  background: rgba(15, 23, 42, 0.9); border: 1px solid var(--warn); color: #fcd34d;
  padding: 0.4rem 0.9rem; border-radius: 8px; z-index: 5; white-space: nowrap;
}
.streets-list { max-height: 180px; overflow-y: auto; border-top: 1px solid var(--border); background: var(--panel); padding: 0.4rem 1rem; }
.streets-list summary { cursor: pointer; }
.streets-list table { width: 100%; border-collapse: collapse; font-size: 0.85rem; }
.streets-list td { padding: 2px 6px; color: var(--muted); }
.streets-list td:first-child { color: var(--text); }
.streets-list tr { cursor: pointer; }
.streets-list tr:hover td { color: #fff; }

.p4-live { display: block; width: 22px; height: 22px; position: relative; }
.p4-live::after {
  content: ''; position: absolute; inset: 5px; border-radius: 50%;
  background: #38bdf8; border: 2px solid #0f172a;
}
.p4-cone {
  position: absolute; left: 50%; top: -7px; transform: translateX(-50%);
  width: 0; height: 0;
  border-left: 7px solid transparent; border-right: 7px solid transparent;
  border-bottom: 10px solid rgba(56, 189, 248, 0.85);
}
.p4-vertex { display: block; width: 12px; height: 12px; border-radius: 50%; background: var(--accent); border: 2px solid #fff; cursor: grab; }
.p4-mid { display: block; width: 9px; height: 9px; border-radius: 50%; background: rgba(99, 102, 241, 0.55); border: 1px dashed #fff; cursor: pointer; }

.pane-toggle { display: none; }
@media (max-width: 900px) {
  .pane-toggle { display: inline-block; }
  .explore-layout { grid-template-columns: 1fr; grid-template-rows: 2fr 1fr; }
  .explore-layout.map-big { grid-template-rows: 1fr 2fr; }
}
```

- [ ] **Step 4: Typecheck + full test run**

Run: `npm run typecheck && npm run test:run`
Expected: both clean.

- [ ] **Step 5: Smoke-test in the browser**

Run: `npm run dev`, open http://localhost:5173, click **🔍 Průzkum** and verify:
- With no key in `.env.local`: the setup card shows (no crash).
- With a JS-API+billing key: panorama loads at the autoškola; the stats bar shows "Stahuji síť ulic…" then a coverage %; red street network appears on the map; moving in Street View turns nearby chunks green, moves the blue marker, and the % climbs; map click teleports the panorama; "✏️ Upravit oblast" shows draggable vertices; "Hotovo" with a changed polygon refetches the network.

- [ ] **Step 6: Commit**

```bash
git add src/modes/Explore.tsx src/App.tsx src/index.css
git commit -m "feat: Průzkum tab — split Street View + coverage map with progress tracking"
```

---

### Task 9: Docs — README and `.env.local.example`

**Files:**
- Modify: `README.md`
- Modify: `.env.local.example`

- [ ] **Step 1: Update `.env.local.example`**

Replace its full content with:

```
# --- Google Street View key (optional but recommended) ---
# 1. Go to https://console.cloud.google.com  ->  create a project
# 2. APIs & Services -> Library -> enable "Maps Embed API"
#    (free + unlimited, no billing needed — used by junction Street View)
# 3. APIs & Services -> Credentials -> Create credentials -> API key
# 4. Restrict the key: Application restrictions -> Websites -> add  http://localhost:5173/*
#                      API restrictions -> "Maps Embed API" (+ "Maps JavaScript API", see below)
# 5. Copy this file to ".env.local" and paste the key below, then restart `npm run dev`.
#
# --- Extra setup for the 🔍 Průzkum (explore) tab ---
# The explore tab uses the interactive Maps JavaScript API, which ALSO requires:
#   a) APIs & Services -> Library -> enable "Maps JavaScript API"
#   b) Billing -> attach a card. Dynamic Street View has a free tier of
#      10 000 panorama loads per month — personal studying won't get close.
#   c) Add "Maps JavaScript API" to the key's API restrictions.
# Without billing, the rest of the app (including junction Street View) still works.

VITE_GOOGLE_MAPS_KEY=
```

- [ ] **Step 2: Update README**

In `README.md`:

1. In the "How it works" list, insert after the **🗺️ Mapa** bullet:

```markdown
- **🔍 Průzkum** — free-roam Street View next to a coverage map: drive the area with
  the panorama arrows, streets you've seen turn green, a coverage % shows what's left.
  Click the map to teleport; edit the exam-area polygon to fit your school's routes.
```

2. In the "Street View" section, append after the Embed API paragraph:

```markdown
The **🔍 Průzkum** tab additionally needs the **Maps JavaScript API** enabled on the
same key **and billing active** on the Google Cloud project (free tier: 10 000
dynamic Street View loads/month — far more than studying needs). Everything else
works without billing. The street network itself comes from the free
[Overpass API](https://overpass-api.de) (OpenStreetMap) and is cached locally.
```

3. In the "Layout" code block, update the `lib/` and `modes/` lines:

```
  lib/                pure, unit-tested logic
    geo.ts            bearing + 8-point compass + distance
    streetview.ts     Google Embed / external Street View URLs
    streets.ts        OSM street network: Overpass fetch, 30 m chunks, coverage
    store.ts          load / save / export / import + useArea() hook
    exploreStore.ts   explore progress (polygon, visited streets) + cache
    drills.ts         status transitions, weighted picker, progress
  components/         AreaMap, StreetView, JunctionDetail, PanoView, CoverageMap
  modes/              Explore, RouteWalkthrough, Drill, Orientation, PreDriveChecklist
```

- [ ] **Step 3: Commit**

```bash
git add README.md .env.local.example
git commit -m "docs: explore tab setup — Maps JavaScript API + billing notes"
```

---

### Task 10: Final verification

- [ ] **Step 1: Full check**

```bash
npm run test:run
npm run build
```

Expected: all tests pass; `tsc --noEmit` + production build succeed.

- [ ] **Step 2: Manual UAT checklist** (requires a billing-enabled key in `.env.local`)

1. 🔍 Průzkum opens with the panorama at the autoškola and the red street network on the map.
2. Click a Street View navigation arrow → blue marker moves, nearby chunk turns green, % climbs.
3. Reload the page → progress persisted.
4. Export → JSON contains an `explore` block; Reset průzkumu → 0 %; Import the file back → progress restored.
5. Edit polygon (drag a vertex outward), Hotovo → "Stahuji síť ulic…" then new streets appear.
6. Click somewhere with no Street View (e.g. inside a park) → "Tady Street View není" toast.
7. Narrow the window below 900 px → panes stack; "⇅ Prohodit" flips proportions.
8. Other five tabs unchanged and functional.

- [ ] **Step 3: Commit any fixes; done**
