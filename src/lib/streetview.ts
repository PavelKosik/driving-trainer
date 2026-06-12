import type { Junction } from '../types/model'

type SvFields = Pick<Junction, 'lat' | 'lng' | 'heading' | 'pitch' | 'fov' | 'panoId'>

/**
 * Build a Google Maps *Embed API* Street View URL for an iframe.
 * The Embed API is free, unlimited, and needs no billing account.
 * Docs: https://developers.google.com/maps/documentation/embed/embedding-map
 */
export function streetViewEmbedUrl(j: SvFields, key: string): string {
  const params = new URLSearchParams({ key })
  if (j.panoId) params.set('pano', j.panoId)
  else params.set('location', `${j.lat},${j.lng}`)
  params.set('heading', String(j.heading ?? 0))
  params.set('pitch', String(j.pitch ?? 0))
  params.set('fov', String(j.fov ?? 90))
  return `https://www.google.com/maps/embed/v1/streetview?${params.toString()}`
}

/**
 * A keyless fallback: open the spot in Google Maps Street View in a new tab.
 * Uses the public Maps URL scheme — no API key required.
 * Docs: https://developers.google.com/maps/documentation/urls/get-started
 */
export function streetViewExternalUrl(j: Pick<Junction, 'lat' | 'lng' | 'heading'>): string {
  const params = new URLSearchParams({
    api: '1',
    map_action: 'pano',
    viewpoint: `${j.lat},${j.lng}`,
    heading: String(j.heading ?? 0),
  })
  return `https://www.google.com/maps/@?${params.toString()}`
}
