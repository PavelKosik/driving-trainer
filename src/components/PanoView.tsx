import { useEffect, useLayoutEffect, useRef } from 'react'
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
  // Latest-ref for the callbacks, updated in an effect (not during render)
  // so the panorama's long-lived listeners always see the current props.
  const cb = useRef({ onMove, onNoPano, onAuthError })
  useLayoutEffect(() => {
    cb.current = { onMove, onNoPano, onAuthError }
  })
  const initialRef = useRef(initial)
  const pendingTargetRef = useRef<PanoTarget | null>(null)

  const goTo = (svc: google.maps.StreetViewService, t: PanoTarget) => {
    svc
      .getPanorama({
        location: { lat: t.lat, lng: t.lng },
        radius: 60,
        sources: [google.maps.StreetViewSource.OUTDOOR],
      })
      .then(({ data }) => {
        const id = data.location?.pano
        if (id && panoRef.current) panoRef.current.setPano(id)
        else cb.current.onNoPano()
      })
      .catch(() => cb.current.onNoPano())
  }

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
        if (pendingTargetRef.current) {
          goTo(svcRef.current, pendingTargetRef.current)
          pendingTargetRef.current = null
        } else {
          // Snap the initial position to the nearest real panorama — a raw
          // position with no imagery nearby renders an all-black panorama.
          goTo(svcRef.current, { ...initialRef.current, seq: 0 })
        }
      })
      .catch(() => cb.current.onAuthError())
    return () => {
      cancelled = true
      if (panoRef.current && typeof google !== 'undefined') {
        google.maps.event.clearInstanceListeners(panoRef.current)
        panoRef.current.setVisible(false)
      }
      panoRef.current = null
      svcRef.current = null
      delete window.gm_authFailure
    }
    // goTo is stable in behavior (uses refs); deliberately not a dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiKey])

  useEffect(() => {
    if (!target) return
    if (!svcRef.current || !panoRef.current) {
      pendingTargetRef.current = target
      return
    }
    goTo(svcRef.current, target)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target])

  return <div ref={divRef} className="pano" />
}
