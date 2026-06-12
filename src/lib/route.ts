import type { LatLng } from './streets'

// ---------------------------------------------------------------------------
// Driving route via the public OSRM demo server (OpenStreetMap data) — used
// to highlight the way from the exam start to a selected gas station.
// ---------------------------------------------------------------------------

export const OSRM_URL = 'https://router.project-osrm.org/route/v1/driving'

export interface Route {
  points: LatLng[]
  distanceM: number
}

export function osrmUrl(from: LatLng, to: LatLng): string {
  // OSRM expects `lng,lat`; toFixed keeps plain decimal notation.
  const c = (p: LatLng) => `${p.lng.toFixed(6)},${p.lat.toFixed(6)}`
  return `${OSRM_URL}/${c(from)};${c(to)}?overview=full&geometries=geojson`
}

export function parseOsrm(data: unknown): Route {
  const body = data as
    | { code?: string; routes?: { distance?: number; geometry?: { coordinates?: unknown[] } }[] }
    | null
  const route = body?.routes?.[0]
  const coords = route?.geometry?.coordinates
  if (body?.code !== 'Ok' || !Array.isArray(coords) || coords.length < 2) {
    throw new Error('Neplatná odpověď směrovací služby.')
  }
  const points = coords.map((c) => {
    const [lng, lat] = c as [number, number]
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      throw new Error('Neplatná odpověď směrovací služby.')
    }
    return { lat, lng }
  })
  return { points, distanceM: route?.distance ?? 0 }
}

const FETCH_TIMEOUT_MS = 15_000

export async function fetchRoute(
  from: LatLng,
  to: LatLng,
  fetchFn: typeof fetch = fetch,
): Promise<Route> {
  const res = await fetchFn(osrmUrl(from, to), { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) })
  if (!res.ok) throw new Error(`OSRM HTTP ${res.status}`)
  return parseOsrm(await res.json())
}
