import { useState } from 'react'

interface Item {
  id: string
  text: string
  emphasis?: boolean
}

const ITEMS: Item[] = [
  { id: 'seat', text: 'Sedadlo — vzdálenost a výška' },
  { id: 'headrest', text: 'Opěrka hlavy' },
  { id: 'mirror-in', text: 'Vnitřní zrcátko' },
  { id: 'mirror-left', text: 'Levé boční zrcátko — vidět kousek auta + co nejvíc silnice', emphasis: true },
  { id: 'mirror-right', text: 'Pravé boční zrcátko — vidět kousek auta + co nejvíc silnice', emphasis: true },
  { id: 'belt', text: 'Pás — sebe i kontrola, že jsou připoutaní ostatní' },
  { id: 'doors', text: 'Dveře zavřené' },
  { id: 'lights', text: 'Světla (za deště potkávací) + odmlžování, pokud je vlhko' },
  { id: 'handbrake', text: 'Ruční brzda dolů, blinkr před vyjetím' },
]

export function PreDriveChecklist() {
  const [done, setDone] = useState<Record<string, boolean>>({})
  const allDone = ITEMS.every((i) => done[i.id])

  return (
    <div className="mode checklist">
      <h2>Rutina před jízdou</h2>
      <p className="muted">
        Tvoje slabina dnes byla nastavení zrcátek — projížděj to jako rutinu, dokud nebude automatická.
      </p>
      <ul>
        {ITEMS.map((it) => (
          <li key={it.id} className={it.emphasis ? 'emph' : ''}>
            <label className="chk">
              <input
                type="checkbox"
                checked={Boolean(done[it.id])}
                onChange={(e) => setDone((d) => ({ ...d, [it.id]: e.target.checked }))}
              />
              {it.text}
            </label>
          </li>
        ))}
      </ul>
      {allDone && <p className="good-banner">✅ Vše připraveno — můžeš vyjet.</p>}
      <button className="btn ghost" onClick={() => setDone({})}>
        Reset
      </button>
    </div>
  )
}
