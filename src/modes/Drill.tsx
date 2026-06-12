import { useMemo, useState } from 'react'
import type { ExamArea, Junction } from '../types/model'
import { PRIORITY_LABELS } from '../types/model'
import { allCommandCards, nextStatus, pickWeighted } from '../lib/drills'
import { StreetView } from '../components/StreetView'

function randInt(n: number): number {
  return Math.floor(Math.random() * Math.max(1, n))
}

interface Props {
  area: ExamArea
  onPatch: (id: string, patch: Partial<Junction>) => void
}

export function Drill({ area, onPatch }: Props) {
  const [mode, setMode] = useState<'command' | 'junction'>('command')
  return (
    <div className="mode drill">
      <div className="seg">
        <button className={mode === 'command' ? 'active' : ''} onClick={() => setMode('command')}>
          Pokyny komisaře
        </button>
        <button className={mode === 'junction' ? 'active' : ''} onClick={() => setMode('junction')}>
          Křižovatky
        </button>
      </div>
      {mode === 'command' ? <CommandDrill area={area} /> : <JunctionDrill area={area} onPatch={onPatch} />}
    </div>
  )
}

function CommandDrill({ area }: { area: ExamArea }) {
  const cards = useMemo(() => allCommandCards(area), [area])
  const [idx, setIdx] = useState(() => randInt(cards.length))
  const [show, setShow] = useState(false)

  if (cards.length === 0) return <p className="muted">Zatím žádné pokyny. Doplň je u křižovatek.</p>

  const card = cards[Math.min(idx, cards.length - 1)]
  const next = () => {
    setIdx(randInt(cards.length))
    setShow(false)
  }

  return (
    <div className="card">
      <div className="command-banner">🗣️ „{card.command.command}"</div>
      <p className="muted">{card.junctionName}</p>
      {!show ? (
        <button className="btn big" onClick={() => setShow(true)}>
          Ukázat řešení
        </button>
      ) : (
        <div className="reveal-block">
          <p className="action">
            <strong>→ {card.command.correctAction}</strong>
          </p>
          {card.command.why && <p className="muted">{card.command.why}</p>}
          <button className="btn" onClick={next}>
            Další →
          </button>
        </div>
      )}
    </div>
  )
}

function JunctionDrill({ area, onPatch }: Props) {
  const [current, setCurrent] = useState<Junction | null>(() => pickWeighted(area.junctions, Math.random()))
  const [show, setShow] = useState(false)

  if (!current) return <p className="muted">Žádné křižovatky.</p>

  const grade = (correct: boolean) => {
    onPatch(current.id, { status: nextStatus(current.status, correct) })
    setCurrent(pickWeighted(area.junctions, Math.random()))
    setShow(false)
  }

  return (
    <div className="card">
      <StreetView junction={current} height={300} />
      <h3>{current.name}</h3>
      {!show ? (
        <>
          <p className="muted">Kdo má přednost? Jaká rychlost? Co po tobě komisař chce?</p>
          <button className="btn big" onClick={() => setShow(true)}>
            Ukázat řešení
          </button>
        </>
      ) : (
        <div className="reveal-block">
          <p>
            <strong>Přednost:</strong> {PRIORITY_LABELS[current.priority]}
          </p>
          {current.speedZone && (
            <p>
              <strong>Rychlost:</strong> {current.speedZone} km/h
            </p>
          )}
          {current.commands[0] && <p className="action">→ {current.commands[0].correctAction}</p>}
          {current.mistakeFlag && current.mistakeNote && <p className="warn">⚠️ {current.mistakeNote}</p>}
          <div className="grade">
            <button className="btn bad" onClick={() => grade(false)}>
              Nevěděl jsem
            </button>
            <button className="btn good" onClick={() => grade(true)}>
              Věděl jsem
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
