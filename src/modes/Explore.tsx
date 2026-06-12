import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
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
import { fetchRoute } from '../lib/route'
import { EXAM_START, FUEL_STATIONS } from '../data/seed'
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
  const [route, setRoute] = useState<{ name: string; points: LatLng[]; distanceM: number } | null>(null)
  const [routeStatus, setRouteStatus] = useState<'idle' | 'loading' | 'error'>('idle')
  const routeGenRef = useRef(0)

  const visited = useMemo(() => new Set(ex.state.visited), [ex.state.visited])

  const genRef = useRef(0)

  const loadNetwork = useCallback(async (polygon: LatLng[]) => {
    const gen = ++genRef.current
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
      if (gen !== genRef.current) return // a newer request superseded this one
      saveNetworkCache({ hash, chunks: fresh }, window.localStorage)
      setChunks(fresh)
      setNetStatus('ready')
    } catch {
      if (gen === genRef.current) setNetStatus('error')
    }
  }, [])

  useEffect(() => {
    if (!key) return // setup card is showing — don't hit Overpass for nothing
    void loadNetwork(ex.state.polygon)
  }, [key, ex.state.polygon, loadNetwork])

  const handleMove = useCallback(
    (p: LatLng, h: number) => {
      setPos((prev) => (prev && prev.lat === p.lat && prev.lng === p.lng ? prev : p))
      setHeading((prev) => (Math.abs(prev - h) >= 2 ? h : prev))
      const ids = findNearbyChunkIds(chunks, p)
      if (ids.length) ex.markVisited(ids)
    },
    [chunks, ex.markVisited],
  )

  // Mark the starting position once the street network arrives (the panorama
  // usually reports its first position before the Overpass fetch finishes).
  useEffect(() => {
    if (!pos || chunks.length === 0) return
    const ids = findNearbyChunkIds(chunks, pos)
    if (ids.length) ex.markVisited(ids)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chunks])

  const selectFuel = useCallback(
    async (f: { name: string; lat: number; lng: number }) => {
      const gen = ++routeGenRef.current
      if (route?.name === f.name) {
        // clicking the selected station again clears the route
        setRoute(null)
        setRouteStatus('idle')
        return
      }
      setRouteStatus('loading')
      try {
        const r = await fetchRoute(EXAM_START, f)
        if (gen !== routeGenRef.current) return
        setRoute({ name: f.name, ...r })
        setRouteStatus('idle')
      } catch {
        if (gen === routeGenRef.current) {
          setRoute(null)
          setRouteStatus('error')
        }
      }
    },
    [route],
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
  const unfinished = useMemo(() => {
    const firstUnvisited = new Map<string, StreetChunk>()
    for (const c of chunks) {
      if (!visited.has(c.id) && !firstUnvisited.has(c.name)) firstUnvisited.set(c.name, c)
    }
    return streetBreakdown(chunks, visited)
      .filter((s) => s.pct < 100)
      .map((s) => ({ ...s, jumpTo: firstUnvisited.get(s.name)?.mid ?? null }))
  }, [chunks, visited])

  if (!key || authError) {
    return (
      <div className="mode">
        <div className="sv-fallback" style={{ minHeight: 220 }}>
          <p>🔑 Průzkum potřebuje Google API klíč s „Maps JavaScript API".</p>
          <p className="muted">
            {authError
              ? 'Google Maps se nepodařilo načíst. Zkontroluj připojení a že klíč má povolené „Maps JavaScript API" a projekt aktivní billing (free tier 10 000 zobrazení/měsíc bohatě stačí).'
              : 'Zkopíruj .env.local.example → .env.local, vlož klíč s povoleným „Maps JavaScript API" + billingem a restartuj npm run dev.'}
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
        {routeStatus === 'loading' && <span className="muted">Hledám trasu…</span>}
        {routeStatus === 'error' && <span className="muted">Trasu se nepodařilo načíst — zkus to znovu.</span>}
        {route && (
          <span className="muted">
            🔵 Start → ⛽ {route.name} · {(route.distanceM / 1000).toFixed(1)} km{' '}
            <button
              className="btn small ghost"
              onClick={() => {
                routeGenRef.current++ // invalidate any in-flight fetch
                setRoute(null)
                setRouteStatus('idle')
              }}
            >
              ✕
            </button>
          </span>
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
            initial={{ lat: EXAM_START.lat, lng: EXAM_START.lng }}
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
            start={EXAM_START}
            fuel={FUEL_STATIONS}
            onFuelClick={(f) => void selectFuel(f)}
            route={route?.points ?? null}
            center={{ lat: EXAM_START.lat, lng: EXAM_START.lng }}
            zoom={area.zoom}
          />
        </div>
      </div>

      {netStatus === 'ready' && unfinished.length > 0 && (
        <details className="streets-list">
          <summary className="muted">Nedokončené ulice ({unfinished.length}) — klikni pro skok</summary>
          <table>
            <tbody>
              {unfinished.map((s) => (
                <tr key={s.name} onClick={() => s.jumpTo && teleport(s.jumpTo)}>
                  <td>{s.name}</td>
                  <td>{s.pct} %</td>
                  <td>
                    {s.visited}/{s.total}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
    </div>
  )
}
