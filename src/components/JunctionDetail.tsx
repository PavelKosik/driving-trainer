import type { ExaminerCommand, Hazard, Junction, LaneRule, Priority, SpeedZone } from '../types/model'
import { HAZARD_LABELS, PRIORITY_LABELS } from '../types/model'
import { StreetView } from './StreetView'

const PRIORITIES = Object.keys(PRIORITY_LABELS) as Priority[]
const HAZARDS = Object.keys(HAZARD_LABELS) as Hazard[]
const SPEEDS: SpeedZone[] = [20, 30, 50, 70, 80, 90, 130]

function statusLabel(s: Junction['status']): string {
  return s === 'learned' ? 'umím' : s === 'review' ? 'opakovat' : 'nové'
}

interface Props {
  junction: Junction
  onPatch: (patch: Partial<Junction>) => void
}

export function JunctionDetail({ junction: j, onPatch }: Props) {
  const setSigns = (text: string) =>
    onPatch({ signs: text.split('\n').map((s) => s.trim()).filter(Boolean) })

  const setLanes = (text: string) => {
    const lanes: LaneRule[] = text
      .split('\n')
      .map((line): LaneRule => {
        const idx = line.indexOf(':')
        return idx === -1
          ? { lane: line.trim(), directions: '' }
          : { lane: line.slice(0, idx).trim(), directions: line.slice(idx + 1).trim() }
      })
      .filter((l) => l.lane)
    onPatch({ lanes })
  }

  const toggleHazard = (h: Hazard) =>
    onPatch({ hazards: j.hazards.includes(h) ? j.hazards.filter((x) => x !== h) : [...j.hazards, h] })

  const setCommand = (i: number, patch: Partial<ExaminerCommand>) =>
    onPatch({ commands: j.commands.map((c, idx) => (idx === i ? { ...c, ...patch } : c)) })
  const addCommand = () =>
    onPatch({ commands: [...j.commands, { command: '', correctAction: '', why: '' }] })
  const removeCommand = (i: number) => onPatch({ commands: j.commands.filter((_, idx) => idx !== i) })

  return (
    <div className="detail">
      <div className="detail-head">
        <input className="title-input" value={j.name} onChange={(e) => onPatch({ name: e.target.value })} />
        <div className="badges">
          {j.mistakeFlag && <span className="badge red">chyba</span>}
          <span className={`badge ${j.status}`}>{statusLabel(j.status)}</span>
        </div>
      </div>

      <StreetView junction={j} />
      <label className="slider-row">
        Otočení Street View: {j.heading ?? 0}°
        <input
          type="range"
          min={0}
          max={359}
          value={j.heading ?? 0}
          onChange={(e) => onPatch({ heading: Number(e.target.value) })}
        />
      </label>

      <div className="grid2">
        <label>
          Přednost
          <select value={j.priority} onChange={(e) => onPatch({ priority: e.target.value as Priority })}>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {PRIORITY_LABELS[p]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Rychlost (km/h)
          <select
            value={j.speedZone ?? ''}
            onChange={(e) =>
              onPatch({ speedZone: e.target.value ? (Number(e.target.value) as SpeedZone) : undefined })
            }
          >
            <option value="">—</option>
            {SPEEDS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label>
        Značky (každá na řádek)
        <textarea rows={2} value={j.signs.join('\n')} onChange={(e) => setSigns(e.target.value)} />
      </label>

      <label>
        Pruhy (formát „pruh: směry")
        <textarea
          rows={2}
          value={j.lanes.map((l) => `${l.lane}: ${l.directions}`).join('\n')}
          onChange={(e) => setLanes(e.target.value)}
        />
      </label>

      <fieldset className="hazards">
        <legend>Na co pozor</legend>
        {HAZARDS.map((h) => (
          <label key={h} className="chk">
            <input type="checkbox" checked={j.hazards.includes(h)} onChange={() => toggleHazard(h)} />
            {HAZARD_LABELS[h]}
          </label>
        ))}
      </fieldset>

      <label>
        Poznámky
        <textarea rows={3} value={j.notes ?? ''} onChange={(e) => onPatch({ notes: e.target.value })} />
      </label>

      <div className="commands">
        <div className="commands-head">
          <strong>Pokyny komisaře</strong>
          <button className="btn small" onClick={addCommand}>
            + pokyn
          </button>
        </div>
        {j.commands.map((c, i) => (
          <div className="command-card" key={i}>
            <input placeholder="Co komisař řekne" value={c.command} onChange={(e) => setCommand(i, { command: e.target.value })} />
            <input placeholder="Co udělám" value={c.correctAction} onChange={(e) => setCommand(i, { correctAction: e.target.value })} />
            <input placeholder="Proč" value={c.why ?? ''} onChange={(e) => setCommand(i, { why: e.target.value })} />
            <button className="btn small ghost" onClick={() => removeCommand(i)} title="Smazat pokyn">
              ×
            </button>
          </div>
        ))}
      </div>

      <fieldset className="mistake">
        <legend>Chyba na zkoušce</legend>
        <label className="chk">
          <input type="checkbox" checked={j.mistakeFlag} onChange={(e) => onPatch({ mistakeFlag: e.target.checked })} />
          Tady jsem chyboval
        </label>
        {j.mistakeFlag && (
          <textarea
            rows={2}
            placeholder="Co se stalo a co příště"
            value={j.mistakeNote ?? ''}
            onChange={(e) => onPatch({ mistakeNote: e.target.value })}
          />
        )}
      </fieldset>

      <div className="detail-actions">
        <span className="muted">Stav:</span>
        <button className={`btn small ${j.status === 'new' ? 'active' : 'ghost'}`} onClick={() => onPatch({ status: 'new' })}>
          Nové
        </button>
        <button className={`btn small ${j.status === 'review' ? 'active' : 'ghost'}`} onClick={() => onPatch({ status: 'review' })}>
          Opakovat
        </button>
        <button className={`btn small ${j.status === 'learned' ? 'active' : 'ghost'}`} onClick={() => onPatch({ status: 'learned' })}>
          Umím
        </button>
        <label className="chk verified">
          <input type="checkbox" checked={j.verified} onChange={(e) => onPatch({ verified: e.target.checked })} />
          Ověřeno
        </label>
      </div>
    </div>
  )
}
