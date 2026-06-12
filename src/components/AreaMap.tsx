import { MapContainer, Marker, Polyline, TileLayer, Tooltip } from 'react-leaflet'
import L from 'leaflet'
import type { ExamArea, Junction } from '../types/model'

function junctionColor(j: Junction): string {
  if (j.status === 'learned') return '#22c55e'
  if (j.status === 'review') return '#f59e0b'
  return '#ef4444'
}

function junctionIcon(j: Junction, selected: boolean): L.DivIcon {
  const cls = ['p4-dot', j.mistakeFlag ? 'mistake' : '', selected ? 'selected' : '']
    .filter(Boolean)
    .join(' ')
  return L.divIcon({
    className: 'p4-marker',
    html: `<span class="${cls}" style="--c:${junctionColor(j)}"></span>`,
    iconSize: [16, 16],
    iconAnchor: [8, 8],
  })
}

export function labelIcon(text: string, variant: 'school' | 'dest'): L.DivIcon {
  return L.divIcon({
    className: 'p4-label-marker',
    html: `<span class="p4-label ${variant}">${text}</span>`,
    iconSize: [1, 1],
    iconAnchor: [0, 0],
  })
}

interface Props {
  area: ExamArea
  selectedId: string | null
  onSelect: (id: string) => void
}

export function AreaMap({ area, selectedId, onSelect }: Props) {
  const realRoute = area.routes.find((r) => r.isRealExamRoute)
  const routeLine: [number, number][] = realRoute
    ? realRoute.steps
        .map((s) => area.junctions.find((j) => j.id === s.junctionId))
        .filter((j): j is Junction => Boolean(j))
        .map((j) => [j.lat, j.lng])
    : []

  return (
    <MapContainer center={[area.center.lat, area.center.lng]} zoom={area.zoom} className="map" scrollWheelZoom>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      {routeLine.length > 1 && (
        <Polyline positions={routeLine} pathOptions={{ color: '#6366f1', weight: 3, dashArray: '6 8', opacity: 0.7 }} />
      )}

      <Marker position={[area.school.lat, area.school.lng]} icon={labelIcon('🏫 Autoškola', 'school')} />

      {area.destinations.map((d) => (
        <Marker key={d.id} position={[d.lat, d.lng]} icon={labelIcon(`📍 ${d.name}`, 'dest')}>
          <Tooltip>{d.note ?? d.name}</Tooltip>
        </Marker>
      ))}

      {area.junctions.map((j) => (
        <Marker
          key={j.id}
          position={[j.lat, j.lng]}
          icon={junctionIcon(j, j.id === selectedId)}
          eventHandlers={{ click: () => onSelect(j.id) }}
        >
          <Tooltip>{j.name}</Tooltip>
        </Marker>
      ))}
    </MapContainer>
  )
}
