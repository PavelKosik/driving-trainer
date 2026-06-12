import { useEffect, useRef } from 'react'
import {
  CircleMarker,
  MapContainer,
  Marker,
  Polyline,
  TileLayer,
  Tooltip,
  useMap,
  useMapEvents,
} from 'react-leaflet'
import L from 'leaflet'
import type { Junction } from '../types/model'
import type { LatLng, StreetChunk } from '../lib/streets'
import { labelIcon } from './AreaMap'

const VISITED_STYLE: L.PolylineOptions = { color: '#22c55e', weight: 3, opacity: 0.9 }
const UNVISITED_STYLE: L.PolylineOptions = { color: '#ef4444', weight: 2, opacity: 0.5 }

/** All chunks as canvas polylines; visits restyle in place instead of rebuilding. */
function StreetLayer({ chunks, visited }: { chunks: StreetChunk[]; visited: ReadonlySet<string> }) {
  const map = useMap()
  const linesRef = useRef<Map<string, L.Polyline>>(new Map())
  const appliedRef = useRef<Set<string>>(new Set())

  useEffect(() => {
    const group = L.layerGroup()
    const lines = new Map<string, L.Polyline>()
    for (const c of chunks) {
      const line = L.polyline(
        [
          [c.a.lat, c.a.lng],
          [c.b.lat, c.b.lng],
        ],
        { ...(visited.has(c.id) ? VISITED_STYLE : UNVISITED_STYLE), interactive: false },
      )
      lines.set(c.id, line)
      group.addLayer(line)
    }
    group.addTo(map)
    linesRef.current = lines
    appliedRef.current = new Set([...visited].filter((id) => lines.has(id)))
    return () => {
      group.remove()
    }
    // `visited` is deliberately not a dependency: handled incrementally below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chunks, map])

  useEffect(() => {
    if (visited.size < appliedRef.current.size) {
      // progress was reset — restyle everything
      for (const [id, line] of linesRef.current) {
        line.setStyle(visited.has(id) ? VISITED_STYLE : UNVISITED_STYLE)
      }
      appliedRef.current = new Set([...visited].filter((id) => linesRef.current.has(id)))
      return
    }
    for (const id of visited) {
      if (appliedRef.current.has(id)) continue
      const line = linesRef.current.get(id)
      if (line) {
        line.setStyle(VISITED_STYLE)
        appliedRef.current.add(id)
      }
    }
  }, [visited])

  return null
}

/** Blue dot + rotating heading cone that follows the panorama. */
function LiveMarker({ pos, heading, follow }: { pos: LatLng | null; heading: number; follow: boolean }) {
  const map = useMap()
  const markerRef = useRef<L.Marker | null>(null)

  useEffect(() => {
    if (!pos) return
    if (!markerRef.current) {
      markerRef.current = L.marker([pos.lat, pos.lng], {
        icon: L.divIcon({
          className: 'p4-marker',
          html: '<span class="p4-live"><span class="p4-cone"></span></span>',
          iconSize: [22, 22],
          iconAnchor: [11, 11],
        }),
        interactive: false,
        zIndexOffset: 1000,
      }).addTo(map)
    }
    markerRef.current.setLatLng([pos.lat, pos.lng])
    if (follow) map.panTo([pos.lat, pos.lng])
  }, [pos, follow, map])

  useEffect(() => {
    const el = markerRef.current?.getElement()?.querySelector<HTMLElement>('.p4-live')
    if (el) el.style.transform = `rotate(${heading}deg)`
  }, [heading, pos])

  useEffect(
    () => () => {
      markerRef.current?.remove()
      markerRef.current = null
    },
    [],
  )
  return null
}

/** Teleport on single click only — delayed so a double-click zoom can cancel it. */
function ClickTeleport({ enabled, onTeleport }: { enabled: boolean; onTeleport: (p: LatLng) => void }) {
  const timerRef = useRef<number | null>(null)
  useMapEvents({
    click(e) {
      if (!enabled) return
      if (timerRef.current) window.clearTimeout(timerRef.current)
      const p = { lat: e.latlng.lat, lng: e.latlng.lng }
      timerRef.current = window.setTimeout(() => onTeleport(p), 250)
    },
    dblclick() {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current)
        timerRef.current = null
      }
    },
  })
  useEffect(
    () => () => {
      if (timerRef.current) window.clearTimeout(timerRef.current)
    },
    [],
  )
  return null
}

function vertexIcon(): L.DivIcon {
  return L.divIcon({
    className: 'p4-marker',
    html: '<span class="p4-vertex"></span>',
    iconSize: [12, 12],
    iconAnchor: [6, 6],
  })
}

function midIcon(): L.DivIcon {
  return L.divIcon({
    className: 'p4-marker',
    html: '<span class="p4-mid"></span>',
    iconSize: [9, 9],
    iconAnchor: [5, 5],
  })
}

/**
 * Exam-area polygon. When editing: drag vertices, click an edge midpoint to
 * insert one, right-click a vertex to delete it (min 3 stay).
 */
function PolygonEditor({
  polygon,
  editing,
  onChange,
}: {
  polygon: LatLng[]
  editing: boolean
  onChange: (p: LatLng[]) => void
}) {
  const map = useMap()
  useEffect(() => {
    const group = L.layerGroup().addTo(map)
    L.polygon(
      polygon.map((p) => [p.lat, p.lng] as [number, number]),
      { color: '#6366f1', weight: 2, fill: false, dashArray: '4 6', interactive: false },
    ).addTo(group)
    if (editing) {
      polygon.forEach((p, i) => {
        const vertex = L.marker([p.lat, p.lng], { draggable: true, icon: vertexIcon() }).addTo(group)
        vertex.on('dragend', () => {
          const ll = vertex.getLatLng()
          onChange(polygon.map((q, j) => (j === i ? { lat: ll.lat, lng: ll.lng } : q)))
        })
        vertex.on('contextmenu', () => {
          if (polygon.length > 3) onChange(polygon.filter((_, j) => j !== i))
        })
        const next = polygon[(i + 1) % polygon.length]
        const midPoint = { lat: (p.lat + next.lat) / 2, lng: (p.lng + next.lng) / 2 }
        const mid = L.marker([midPoint.lat, midPoint.lng], { icon: midIcon() }).addTo(group)
        mid.on('click', () => {
          const copy = [...polygon]
          copy.splice(i + 1, 0, midPoint)
          onChange(copy)
        })
      })
    }
    return () => {
      group.remove()
    }
  }, [polygon, editing, map, onChange])
  return null
}

export interface CoverageMapProps {
  chunks: StreetChunk[]
  visited: ReadonlySet<string>
  polygon: LatLng[]
  editing: boolean
  onPolygonChange: (p: LatLng[]) => void
  pos: LatLng | null
  heading: number
  follow: boolean
  onTeleport: (p: LatLng) => void
  junctions: Junction[]
  school: { name: string; lat: number; lng: number }
  start: { name: string; lat: number; lng: number }
  fuel: { name: string; lat: number; lng: number }[]
  onFuelClick: (f: { name: string; lat: number; lng: number }) => void
  /** Highlighted driving route (exam start → selected station). */
  route: LatLng[] | null
  center: LatLng
  zoom: number
}

export function CoverageMap(props: CoverageMapProps) {
  return (
    <MapContainer
      center={[props.center.lat, props.center.lng]}
      zoom={props.zoom}
      className="map"
      scrollWheelZoom
      preferCanvas
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <StreetLayer chunks={props.chunks} visited={props.visited} />
      <PolygonEditor polygon={props.polygon} editing={props.editing} onChange={props.onPolygonChange} />
      <ClickTeleport enabled={!props.editing} onTeleport={props.onTeleport} />
      <LiveMarker pos={props.pos} heading={props.heading} follow={props.follow} />
      {props.junctions.map((j) => (
        <CircleMarker
          key={j.id}
          center={[j.lat, j.lng]}
          radius={3}
          pathOptions={{ color: '#94a3b8', opacity: 0.4, fillOpacity: 0.3 }}
        >
          <Tooltip>{j.name}</Tooltip>
        </CircleMarker>
      ))}
      <Marker
        position={[props.school.lat, props.school.lng]}
        icon={labelIcon('🏫 Autoškola', 'school')}
      />
      <Marker
        position={[props.start.lat, props.start.lng]}
        icon={labelIcon('🏁 Start zkoušky', 'school')}
      />
      {props.route && (
        <Polyline
          positions={props.route.map((p) => [p.lat, p.lng] as [number, number])}
          pathOptions={{ color: '#3b82f6', weight: 5, opacity: 0.8 }}
          interactive={false}
        />
      )}
      {props.fuel.map((f) => (
        <Marker
          key={f.name}
          position={[f.lat, f.lng]}
          icon={labelIcon('⛽', 'dest')}
          eventHandlers={{ click: () => props.onFuelClick(f) }}
        >
          <Tooltip>{f.name} — klikni pro trasu</Tooltip>
        </Marker>
      ))}
    </MapContainer>
  )
}
