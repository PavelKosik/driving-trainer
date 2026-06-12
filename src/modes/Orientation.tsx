import { useMemo, useState } from 'react'
import type { CompassDir, ExamArea } from '../types/model'
import { COMPASS_LABEL_CS, COMPASS_ORDER, compassFromTo } from '../lib/geo'

const POS: Record<CompassDir, [number, number]> = {
  NW: [1, 1],
  N: [1, 2],
  NE: [1, 3],
  W: [2, 1],
  E: [2, 3],
  SW: [3, 1],
  S: [3, 2],
  SE: [3, 3],
}

export function Orientation({ area }: { area: ExamArea }) {
  const dests = area.destinations
  const [i, setI] = useState(0)
  const [picked, setPicked] = useState<CompassDir | null>(null)
  const [score, setScore] = useState({ ok: 0, total: 0 })

  const dest = dests[i]
  const correct = useMemo<CompassDir>(
    () => (dest ? compassFromTo(area.school.lat, area.school.lng, dest.lat, dest.lng) : 'N'),
    [dest, area.school],
  )

  if (!dest) return <div className="mode"><p className="muted">Žádné cíle. Přidej je na mapě.</p></div>

  const answer = (dir: CompassDir) => {
    if (picked) return
    setPicked(dir)
    setScore((s) => ({ ok: s.ok + (dir === correct ? 1 : 0), total: s.total + 1 }))
  }
  const next = () => {
    setPicked(null)
    setI((prev) => (prev + 1) % dests.length)
  }

  return (
    <div className="mode orient">
      <h2>
        Kterým směrem je <span className="hl">{dest.name}</span> od autoškoly?
      </h2>
      <p className="muted">Komisař často říká cíl („směr Vyšehrad"), ne „doleva/doprava". Tohle si zafixuj.</p>

      <div className="compass-grid">
        {COMPASS_ORDER.map((d) => {
          const [r, c] = POS[d]
          const cls = picked ? (d === correct ? 'good' : d === picked ? 'bad' : '') : ''
          return (
            <button
              key={d}
              className={`compass-btn ${cls}`}
              style={{ gridRow: r, gridColumn: c }}
              onClick={() => answer(d)}
              disabled={Boolean(picked)}
            >
              <strong>{d}</strong>
              <span>{COMPASS_LABEL_CS[d]}</span>
            </button>
          )
        })}
        <div className="compass-center" style={{ gridRow: 2, gridColumn: 2 }}>
          {dest.name}
        </div>
      </div>

      {picked && (
        <div className="reveal">
          <p className="action">
            {picked === correct ? '✅ Správně!' : `❌ Správně je ${correct} (${COMPASS_LABEL_CS[correct]}).`}
          </p>
          {dest.note && <p className="muted">{dest.note}</p>}
          {!dest.verified && <p className="muted">⚠️ Poloha cíle je zatím neověřená — uprav ji na mapě, pokud nesedí.</p>}
          <button className="btn" onClick={next}>
            Další →
          </button>
        </div>
      )}

      <p className="muted score">
        Skóre: {score.ok}/{score.total}
      </p>
    </div>
  )
}
