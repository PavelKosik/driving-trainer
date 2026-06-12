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
          <p>🔑 Průzkum potřebuje Google API klíč s „Maps JavaScript API".</p>
          <p className="muted">
            {authError
              ? 'Klíč byl odmítnut. Zkontroluj, že má povolené „Maps JavaScript API" a že projekt má aktivní billing (free tier 10 000 zobrazení/měsíc bohatě stačí).'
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
