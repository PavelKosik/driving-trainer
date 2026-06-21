# CLAUDE.md

> This project was built with [Claude Code](https://claude.com/claude-code).
> This file is the project handbook for both humans and AI assistants working in this repo.

## What this is

**Trenažér zkušebních tras — Praha 4** is a desktop study & rehearsal tool for the
Prague 4 practical driving exam area (Autoškola Tacca Car, Nusle). It helps a learner
become familiar with the exam area *before* a retake: an OpenStreetMap area map,
real Google Street View at each junction, route rehearsal, drills, a compass
orientation game, and a pre-drive checklist.

The core idea: **filling the app with junction knowledge is the studying.** The
software is complete; the value grows as the user studies each junction in Street View
and corrects the seed data.

## Tech stack

- **React 18** + **TypeScript** + **Vite 5** (ESM, `"type": "module"`)
- **Leaflet** + **react-leaflet** for the area / coverage maps
- **@googlemaps/js-api-loader** + **@types/google.maps** for interactive Street View
- **three** (used by the experimental `vr-spike/` only)
- **Vitest** + **@testing-library/react** + **jsdom** for tests

## Layout

```
src/
  main.tsx            React entry
  App.tsx             tab shell (Mapa / Průzkum / Trasa / Dril / Orientace / Před jízdou)
  index.css           global styles
  types/model.ts      domain model (Junction / Route / Destination / ExamArea)
  data/seed.ts        Prague 4 seed content (route + failure points); a scaffold to refine
  lib/                pure, unit-tested logic (see convention below)
    geo.ts            bearing + 8-point compass + distance
    streetview.ts     Google Embed / external Street View URL builders
    streets.ts        OSM street network: Overpass fetch, 30 m chunking, coverage
    store.ts          load / save / export / import + useArea() hook (localStorage)
    exploreStore.ts   explore progress (polygon, visited streets) + cache
    drills.ts         status transitions, weighted picker, progress
    route.ts          route stepping logic
  components/         AreaMap, CoverageMap, StreetView, PanoView, JunctionDetail
  modes/             Explore, RouteWalkthrough, Drill, Orientation, PreDriveChecklist
docs/superpowers/    plans & specs authored during development
vr-spike/            throwaway 360 VR experiment (separate vite.vr.config.ts)
```

## Core convention: pure logic lives in `src/lib/`

- **`src/lib/` holds pure, framework-agnostic logic** — geometry, data transforms,
  store load/save, drill scheduling, route stepping. No React, no DOM coupling.
- **Every `lib/` module has a colocated Vitest unit test** (`*.test.ts`). Current
  coverage: `geo`, `store`, `drills`, `streetview`, `streets`, `exploreStore`, `route`.
- React lives in `components/` (presentational/map pieces) and `modes/` (the per-tab
  screens). Keep computation in `lib/` and call it from components — when adding new
  behavior, put the logic in `lib/` with a test first, then wire it into the UI.
- Domain types live in `src/types/model.ts`; seed content in `src/data/seed.ts`.

## How to run

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # Vitest in watch mode
npm run test:run   # run tests once
npm run typecheck  # tsc --noEmit
npm run build      # typecheck + production build
```

## Configuration

The only config is the Google Maps key, read from the Vite env var
**`VITE_GOOGLE_MAPS_KEY`**:

1. `cp .env.local.example .env.local`
2. Paste a Google Maps API key after `VITE_GOOGLE_MAPS_KEY=`.
3. Restart `npm run dev`.

Without a key the app still works — junctions fall back to an "Open in Google Maps"
link. Inline Street View needs the **Maps Embed API** (free, no billing). The
**🔍 Průzkum** tab additionally needs the **Maps JavaScript API** + billing active
(free tier 10,000 dynamic loads/month). The street network comes from the free
Overpass API (OpenStreetMap) and is cached locally.

## Guardrails

- **Never commit `.env.local`** (or any `.env*` with a real key) — it is gitignored.
- **Never commit `dist/`** or `node_modules/` — both are gitignored.
- **Never hardcode the Google Maps API key** in source. Always read it from
  `import.meta.env.VITE_GOOGLE_MAPS_KEY`. The committed `.env.local.example` must
  keep the value empty.
- `vr-spike/token.js` is gitignored; do not commit local tokens.
- Keep new pure logic in `src/lib/` with a colocated Vitest test.
