import type { CompassDir } from '../types/model'

export function toRad(deg: number): number {
  return (deg * Math.PI) / 180
}
export function toDeg(rad: number): number {
  return (rad * 180) / Math.PI
}

/**
 * Initial bearing from point A to point B, in degrees in [0, 360).
 * 0 = north, 90 = east, 180 = south, 270 = west.
 */
export function bearing(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const phi1 = toRad(aLat)
  const phi2 = toRad(bLat)
  const dLambda = toRad(bLng - aLng)
  const y = Math.sin(dLambda) * Math.cos(phi2)
  const x = Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda)
  return (toDeg(Math.atan2(y, x)) + 360) % 360
}

const DIRS: CompassDir[] = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']

/** Snap a bearing in degrees to one of 8 compass directions. */
export function bearingToCompass(deg: number): CompassDir {
  const normalized = ((deg % 360) + 360) % 360
  return DIRS[Math.round(normalized / 45) % 8]
}

/** Compass direction you'd travel going from A to B. */
export function compassFromTo(aLat: number, aLng: number, bLat: number, bLng: number): CompassDir {
  return bearingToCompass(bearing(aLat, aLng, bLat, bLng))
}

/** Great-circle distance between two points, in metres. */
export function distanceMeters(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const R = 6371000
  const dPhi = toRad(bLat - aLat)
  const dLambda = toRad(bLng - aLng)
  const h =
    Math.sin(dPhi / 2) ** 2 +
    Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLambda / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

export const COMPASS_LABEL_CS: Record<CompassDir, string> = {
  N: 'sever',
  NE: 'severovýchod',
  E: 'východ',
  SE: 'jihovýchod',
  S: 'jih',
  SW: 'jihozápad',
  W: 'západ',
  NW: 'severozápad',
}

export const COMPASS_ORDER: CompassDir[] = DIRS
