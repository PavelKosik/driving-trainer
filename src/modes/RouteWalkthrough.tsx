import { useState } from 'react'
import type { ExamArea } from '../types/model'
import { StreetView } from '../components/StreetView'

export function RouteWalkthrough({ area }: { area: ExamArea }) {
  const [routeId, setRouteId] = useState(area.routes[0]?.id ?? '')
  const [step, setStep] = useState(0)
  const [revealed, setRevealed] = useState(false)

  const route = area.routes.find((r) => r.id === routeId)
  if (!route) return <div className="mode"><p className="muted">Žádná trasa.</p></div>

  const current = route.steps[step]
  const junction = area.junctions.find((x) => x.id === current?.junctionId)

  const go = (delta: number) => {
    setStep((p) => Math.min(route.steps.length - 1, Math.max(0, p + delta)))
    setRevealed(false)
  }

  return (
    <div className="mode walk">
      <div className="walk-head">
        <select
          value={routeId}
          onChange={(e) => {
            setRouteId(e.target.value)
            setStep(0)
            setRevealed(false)
          }}
        >
          {area.routes.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
        <span className="muted">
          Krok {step + 1} / {route.steps.length}
        </span>
      </div>

      {route.notes && step === 0 && <p className="muted">{route.notes}</p>}

      <div className="command-banner">🗣️ „{current?.command ?? junction?.name}"</div>

      {!revealed ? (
        <div className="think">
          <p className="muted">Co uděláš? Rozmysli si pruh, přednost, rychlost… pak ukaž řešení.</p>
          <button className="btn big" onClick={() => setRevealed(true)}>
            Ukázat řešení
          </button>
        </div>
      ) : (
        <div className="reveal-block">
          {junction && (
            <>
              <StreetView junction={junction} height={300} />
              <h3>{junction.name}</h3>
              {junction.commands[0] && (
                <p className="action">
                  <strong>→ {junction.commands[0].correctAction}</strong>
                </p>
              )}
              {junction.commands[0]?.why && <p className="muted">{junction.commands[0].why}</p>}
              {junction.mistakeFlag && junction.mistakeNote && <p className="warn">⚠️ {junction.mistakeNote}</p>}
            </>
          )}
        </div>
      )}

      <div className="walk-nav">
        <button className="btn ghost" onClick={() => go(-1)} disabled={step === 0}>
          ← Zpět
        </button>
        <button className="btn" onClick={() => go(1)} disabled={step === route.steps.length - 1}>
          Další →
        </button>
      </div>
    </div>
  )
}
