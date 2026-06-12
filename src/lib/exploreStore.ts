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

/**
 * Default exam polygon: Bohdalec / Vršovice / Michle / Záběhlice around the
 * exam starting point (Nad Vršovskou horou 88/4).
 */
export const DEFAULT_POLYGON: LatLng[] = [
  { lat: 50.075, lng: 14.445 },
  { lat: 50.075, lng: 14.495 },
  { lat: 50.062, lng: 14.505 },
  { lat: 50.045, lng: 14.495 },
  { lat: 50.045, lng: 14.445 },
  { lat: 50.058, lng: 14.435 },
]

/** Pre-2026-06-12 default (Nusle/Pankrác guess) — silently upgraded to the new default on load. */
const LEGACY_POLYGON: LatLng[] = [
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
    s.polygon.every((p) => Number.isFinite(p?.lat) && Number.isFinite(p?.lng)) &&
    Array.isArray(s.visited) &&
    s.visited.every((id) => typeof id === 'string')
  )
}

export function loadExploreState(storage: KeyValue): ExploreState {
  const raw = storage.getItem(EXPLORE_KEY)
  if (!raw) return defaultExploreState()
  try {
    const parsed = JSON.parse(raw)
    if (!isExploreState(parsed)) return defaultExploreState()
    if (JSON.stringify(parsed.polygon) === JSON.stringify(LEGACY_POLYGON)) {
      return { ...parsed, polygon: DEFAULT_POLYGON.map((p) => ({ ...p })) }
    }
    return parsed
  } catch {
    return defaultExploreState()
  }
}

/** Progress persists best-effort; next successful save catches up. */
export function saveExploreState(state: ExploreState, storage: KeyValue): void {
  try {
    storage.setItem(EXPLORE_KEY, JSON.stringify(state))
  } catch {
    // quota exceeded — skip; state is still live in memory
  }
}

/**
 * Explore state worth bundling into an export, or null when it's still the
 * untouched default — so importing a file from a machine that never opened
 * Průzkum doesn't wipe the importer's progress.
 */
export function exportableExploreState(storage: KeyValue): ExploreState | null {
  const state = loadExploreState(storage)
  if (state.visited.length > 0) return state
  return JSON.stringify(state.polygon) === JSON.stringify(DEFAULT_POLYGON) ? null : state
}

function isNetworkCache(value: unknown): value is NetworkCache {
  const c = value as NetworkCache | null
  return (
    !!c &&
    typeof c.hash === 'string' &&
    Array.isArray(c.chunks) &&
    c.chunks.every(
      (k) => typeof k?.id === 'string' && typeof k?.mid?.lat === 'number' && typeof k?.mid?.lng === 'number',
    )
  )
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

/**
 * Manages explore-mode state (polygon + visited chunks) with localStorage persistence.
 *
 * Single-consumer per-instance state: external writers (e.g. import) must force a
 * remount to resync; in-memory state is not updated by direct storage mutations.
 */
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
