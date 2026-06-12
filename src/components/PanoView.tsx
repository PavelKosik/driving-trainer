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
