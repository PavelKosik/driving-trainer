import { useCallback, useEffect, useState } from 'react'
import type { Destination, ExamArea, Junction } from '../types/model'
import { isExploreState, type ExploreState } from './exploreStore'

export const STORAGE_KEY = 'p4dt.area.v1'

/** Minimal storage interface so the pure functions are testable without a DOM. */
export interface KeyValue {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

function isExamArea(value: unknown): value is ExamArea {
  const a = value as ExamArea | null
  return (
    !!a &&
    Array.isArray(a.junctions) &&
    Array.isArray(a.destinations) &&
    Array.isArray(a.routes) &&
    !!a.school
  )
}

/** Load saved edits if present and valid, otherwise fall back to the seed. */
export function loadArea(seed: ExamArea, storage: KeyValue): ExamArea {
  const raw = storage.getItem(STORAGE_KEY)
  if (!raw) return seed
  try {
    const parsed = JSON.parse(raw)
    return isExamArea(parsed) ? parsed : seed
  } catch {
    return seed
  }
}

export function saveArea(area: ExamArea, storage: KeyValue): void {
  storage.setItem(STORAGE_KEY, JSON.stringify(area))
}

export function exportArea(area: ExamArea): string {
  return JSON.stringify(area, null, 2)
}

/** Parse + validate an imported JSON area file. Throws on malformed input. */
export function importArea(json: string): ExamArea {
  const parsed = JSON.parse(json)
  if (!isExamArea(parsed)) {
    throw new Error('Neplatný soubor: chybí junctions / destinations / routes / school.')
  }
  return parsed
}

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

// --- Immutable update helpers -------------------------------------------------

export function patchJunction(area: ExamArea, id: string, patch: Partial<Junction>): ExamArea {
  return {
    ...area,
    junctions: area.junctions.map((j) => (j.id === id ? { ...j, ...patch } : j)),
  }
}

export function patchDestination(
  area: ExamArea,
  id: string,
  patch: Partial<Destination>,
): ExamArea {
  return {
    ...area,
    destinations: area.destinations.map((d) => (d.id === id ? { ...d, ...patch } : d)),
  }
}

export function upsertJunction(area: ExamArea, junction: Junction): ExamArea {
  const exists = area.junctions.some((j) => j.id === junction.id)
  return {
    ...area,
    junctions: exists
      ? area.junctions.map((j) => (j.id === junction.id ? junction : j))
      : [...area.junctions, junction],
  }
}

// --- React hook ---------------------------------------------------------------

export interface AreaStore {
  area: ExamArea
  updateJunction: (id: string, patch: Partial<Junction>) => void
  updateDestination: (id: string, patch: Partial<Destination>) => void
  addJunction: (junction: Junction) => void
  replaceArea: (area: ExamArea) => void
  resetToSeed: () => void
}

export function useArea(seed: ExamArea): AreaStore {
  const storage: KeyValue = window.localStorage
  const [area, setArea] = useState<ExamArea>(() => loadArea(seed, storage))

  useEffect(() => {
    saveArea(area, storage)
  }, [area, storage])

  const updateJunction = useCallback(
    (id: string, patch: Partial<Junction>) => setArea((a) => patchJunction(a, id, patch)),
    [],
  )
  const updateDestination = useCallback(
    (id: string, patch: Partial<Destination>) => setArea((a) => patchDestination(a, id, patch)),
    [],
  )
  const addJunction = useCallback((j: Junction) => setArea((a) => upsertJunction(a, j)), [])
  const replaceArea = useCallback((a: ExamArea) => setArea(a), [])
  const resetToSeed = useCallback(() => setArea(seed), [seed])

  return { area, updateJunction, updateDestination, addJunction, replaceArea, resetToSeed }
}
