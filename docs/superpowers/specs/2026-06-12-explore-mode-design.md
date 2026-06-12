# Explore mode ("Průzkum") — design

Date: 2026-06-12
Status: approved

## Goal

Let the learner freely "drive" the Prague 4 exam area in Street View before the
exam, see on a map which ways they can go, and track which streets they have
already seen — so they can verify full coverage of the exam area. Must work in
a normal desktop browser and in a VR headset browser (Meta Quest Browser) as a
responsive web page; no WebXR (Google does not license panorama imagery
outside its own viewer).

## Decisions made

| Question | Decision |
| --- | --- |
| VR support | Same web app opened in the Quest headset browser; fullscreen-able panorama. No WebXR. |
| Street View tech | Google Maps **JavaScript API** `StreetViewPanorama` (billing-enabled key; free tier 10k loads/month is ample). Existing free Embed-API iframe stays for the junction-detail views. |
| Coverage model | Street-coverage % against the real OSM street network, not breadcrumbs or junction-only. |
| Area boundary | Custom editable polygon, seeded with a sensible default around the autoškola. |
| Approach | Additive: new sixth tab. No changes to existing modes. |

## Architecture

```
src/
  modes/Explore.tsx            – new tab: split layout, wires panorama ↔ map ↔ stores
  components/PanoView.tsx      – thin React wrapper around google.maps.StreetViewPanorama
  components/CoverageMap.tsx   – Leaflet map: street overlay, live marker, polygon editor
  lib/streets.ts               – Overpass fetch, way→chunk chopping, snapping, coverage math (pure)
  lib/exploreStore.ts          – persistence: network cache, visited chunk ids, polygon
```

- `App.tsx` gains a `🔍 Průzkum` tab.
- Google key remains `VITE_GOOGLE_MAPS_KEY`; the JS API additionally requires
  the key to have "Maps JavaScript API" enabled and billing active. README and
  `.env.local.example` get an updated note.
- The JS API is loaded lazily (`@googlemaps/js-api-loader`) only when the
  Explore tab is opened, so other tabs never trigger billable loads.

## Data model & flow

- **Street network.** Overpass API query for drivable ways
  (`highway` ∈ motorway…residential, living_street, unclassified) intersecting
  the exam polygon. Each way's geometry is chopped into ~30 m **chunks** with
  stable ids (`wayId:index`). Cached in localStorage under `p4dt.streets.v1`,
  keyed by a hash of the polygon — editing the polygon invalidates the cache
  and refetches.
- **Visited set.** `Set<chunkId>` persisted under `p4dt.visited.v1`. On every
  panorama `position_changed`, chunks whose **midpoint** lies within ~30 m of
  the new position are marked visited (midpoint distance is sufficient given
  the ~30 m chunk length; no segment-distance math needed). Uses existing `distanceMeters` from `lib/geo.ts` with a
  bounding-box pre-filter for performance over thousands of chunks.
- **Coverage.** visited / total chunks, plus a per-street-name breakdown
  ("Nedokončené ulice") sorted by how unfinished each street is.
- **Polygon.** Persisted in localStorage; seeded default around the autoškola.
  Edited via draggable vertex markers and click-to-insert on edges — no extra
  Leaflet plugin.
- **Export/Import.** Existing JSON export gains an optional `explore` block
  (polygon + visited ids). Files without it import unchanged (backwards
  compatible).

## UI / layout

- Desktop: 50/50 split — Street View left, map right — plus a slim stats bar
  (coverage %, remaining street count, reset-progress button).
- Narrow screens / Quest browser: stacked panes with a toggle for which pane
  dominates; fullscreen button on the panorama.
- Map layers: unvisited streets red, visited green; blue live-position marker
  with a heading cone synced to the panorama; existing junction dots faded in
  the background for orientation.
- Clicking the map teleports the panorama to the nearest panorama at that
  point (resume where you left off).
- Branch awareness: the street overlay shows possible ways on the map; the
  panorama's native navigation arrows show branches at street level.

## Error handling

- Missing key, or key without JS API + billing: the tab renders a setup
  explainer card (mirrors the existing `sv-fallback` pattern). No crash.
- Overpass unreachable/slow: retry button; previously cached network keeps
  working.
- No panorama at a clicked map point: toast "Tady Street View není"; no state
  change.

## Testing

`lib/streets.ts` and `lib/exploreStore.ts` are pure and covered by vitest,
consistent with existing `geo`/`store` tests:

- chunking produces ~30 m pieces with stable ids
- point-in-polygon and bounding-box pre-filter correctness
- snapping marks only chunks within threshold
- coverage math and per-street breakdown
- cache invalidation when the polygon changes
- importing pre-explore export files still works

The Google Maps and Leaflet wrapper components stay thin and untested,
consistent with `AreaMap` today.

## Out of scope

- WebXR / immersive rendering
- Migrating the junction-detail iframe Street View to the JS API
- Routing/navigation suggestions ("which street should I do next" beyond the
  unfinished-streets list)
