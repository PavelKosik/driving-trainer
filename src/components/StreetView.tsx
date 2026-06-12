import type { Junction } from '../types/model'
import { streetViewEmbedUrl, streetViewExternalUrl } from '../lib/streetview'

interface Props {
  junction: Junction
  height?: number
}

export function StreetView({ junction, height = 320 }: Props) {
  const key = import.meta.env.VITE_GOOGLE_MAPS_KEY

  if (!key) {
    return (
      <div className="sv-fallback" style={{ height }}>
        <p>🔑 Street View se zobrazí po přidání Google API klíče.</p>
        <p className="muted">
          Zkopíruj <code>.env.local.example</code> → <code>.env.local</code>, vlož klíč
          (Maps Embed API — zdarma, bez platby) a restartuj <code>npm run dev</code>.
        </p>
        <a className="btn" href={streetViewExternalUrl(junction)} target="_blank" rel="noreferrer">
          Otevřít v Google Maps ↗
        </a>
      </div>
    )
  }

  return (
    <iframe
      title={`Street View — ${junction.name}`}
      className="sv-frame"
      style={{ height }}
      src={streetViewEmbedUrl(junction, key)}
      loading="lazy"
      referrerPolicy="no-referrer-when-downgrade"
      allowFullScreen
    />
  )
}
