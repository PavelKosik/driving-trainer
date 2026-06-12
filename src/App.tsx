import { useRef, useState } from 'react'
import { seedArea } from './data/seed'
import { exportAll, importAll, useArea } from './lib/store'
import { exportableExploreState, saveExploreState } from './lib/exploreStore'
import { progress } from './lib/drills'
import { AreaMap } from './components/AreaMap'
import { JunctionDetail } from './components/JunctionDetail'
import { Orientation } from './modes/Orientation'
import { RouteWalkthrough } from './modes/RouteWalkthrough'
import { Drill } from './modes/Drill'
import { PreDriveChecklist } from './modes/PreDriveChecklist'
import { Explore } from './modes/Explore'

type View = 'map' | 'explore' | 'route' | 'drill' | 'orient' | 'checklist'

const TABS: { id: View; label: string }[] = [
  { id: 'map', label: '🗺️ Mapa' },
  { id: 'explore', label: '🔍 Průzkum' },
  { id: 'route', label: '🛣️ Trasa' },
  { id: 'drill', label: '🎯 Dril' },
  { id: 'orient', label: '🧭 Orientace' },
  { id: 'checklist', label: '✅ Před jízdou' },
]

export default function App() {
  const store = useArea(seedArea)
  const { area } = store
  const [view, setView] = useState<View>('map')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [exploreEpoch, setExploreEpoch] = useState(0)
  const fileRef = useRef<HTMLInputElement>(null)
  const prog = progress(area)
  const selected = area.junctions.find((j) => j.id === selectedId) ?? null

  const doExport = () => {
    const blob = new Blob([exportAll(area, exportableExploreState(window.localStorage))], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'exam-area.json'
    a.click()
    URL.revokeObjectURL(url)
  }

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

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">🚗 Trenažér zkušebních tras — Praha 4</div>
        <nav className="tabs">
          {TABS.map((t) => (
            <button key={t.id} className={view === t.id ? 'tab active' : 'tab'} onClick={() => setView(t.id)}>
              {t.label}
            </button>
          ))}
        </nav>
        <div className="data-actions">
          <button className="btn small ghost" onClick={doExport}>
            Export
          </button>
          <button className="btn small ghost" onClick={() => fileRef.current?.click()}>
            Import
          </button>
          <button
            className="btn small ghost"
            onClick={() => {
              if (confirm('Obnovit výchozí data? Tvoje úpravy se ztratí.')) store.resetToSeed()
            }}
          >
            Reset
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) void doImport(f)
              e.target.value = ''
            }}
          />
        </div>
      </header>

      <div className="progress">
        <div className="bar">
          <div className="fill" style={{ width: `${prog.pct}%` }} />
        </div>
        <span className="muted">
          {prog.learned}/{prog.total} křižovatek umím · {prog.review} opakovat · {prog.fresh} nových
        </span>
      </div>

      <main className="content">
        {view === 'map' && (
          <div className="map-layout">
            <AreaMap area={area} selectedId={selectedId} onSelect={setSelectedId} />
            <aside className="panel">
              {selected ? (
                <JunctionDetail junction={selected} onPatch={(p) => store.updateJunction(selected.id, p)} />
              ) : (
                <div className="empty">
                  <h3>Vyber křižovatku na mapě</h3>
                  <p className="muted">
                    Klikni na puntík. Červená = nové, oranžová = opakovat, zelená = umím. Červený kroužek = chyba na
                    zkoušce.
                  </p>
                </div>
              )}
            </aside>
          </div>
        )}
        {view === 'explore' && <Explore key={exploreEpoch} area={area} />}
        {view === 'route' && <RouteWalkthrough area={area} />}
        {view === 'drill' && <Drill area={area} onPatch={store.updateJunction} />}
        {view === 'orient' && <Orientation area={area} />}
        {view === 'checklist' && <PreDriveChecklist />}
      </main>
    </div>
  )
}
