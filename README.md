# Trenažér zkušebních tras — Praha 4

A desktop study & rehearsal tool for the **Prague 4 practical driving exam area**
(Autoškola Tacca Car, Nusle). It makes the exam area familiar *before* the retake —
the area map, real Street View at each junction, route rehearsal, drills, an
orientation game ("which way is Vyšehrad?"), and a pre-drive checklist.

> Built with [Claude Code](https://claude.com/claude-code).

The point: **filling it with junction knowledge is the studying.** Software is done;
the area-knowledge grows as you study each junction in Street View.

> Scope: this builds route knowledge + decision reflexes — the things that went wrong
> on the exam. It does **not** replace real lessons (clutch feel, car size, parking, nerves).

## Run it

```bash
npm install
npm run dev        # opens http://localhost:5173
```

Other scripts:

```bash
npm run test       # watch unit tests (geo / store / drills / street-view / streets / explore-store)
npm run test:run   # run tests once
npm run typecheck  # tsc --noEmit
npm run build      # typecheck + production build
```

## Street View (optional but recommended)

Without a key the app fully works — junctions just show an "Open in Google Maps"
link instead of an inline panorama. To get inline Street View:

1. https://console.cloud.google.com → create a project
2. APIs & Services → Library → enable **Maps Embed API**
3. APIs & Services → Credentials → create an **API key**
4. Restrict it: Websites → `http://localhost:5173/*`; API → "Maps Embed API"
5. `cp .env.local.example .env.local`, paste the key, restart `npm run dev`

The **Maps Embed API is free and unlimited and needs no billing account / credit card.**
Embedding via the official API is allowed; only bulk-downloading/caching panoramas or
rebuilding them into other engines is not.

The **🔍 Průzkum** tab additionally needs the **Maps JavaScript API** enabled on the
same key **and billing active** on the Google Cloud project (free tier: 10 000
dynamic Street View loads/month — far more than studying needs). Everything else
works without billing. The street network itself comes from the free
[Overpass API](https://overpass-api.de) (OpenStreetMap) and is cached locally.

## How it works

- **🗺️ Mapa** — area map (OpenStreetMap). Click a junction pin to study/edit it.
  Red = new, amber = review, green = learned; a red ring = a spot you got wrong on the exam.
- **🔍 Průzkum** — free-roam Street View next to a coverage map: drive the area with
  the panorama arrows, streets you've seen turn green, a coverage % shows what's left.
  Click the map to teleport; edit the exam-area polygon to fit your school's routes.
- **🛣️ Trasa** — step through a route; the examiner command shows first, you decide, then reveal.
- **🎯 Dril** — random examiner commands or random junctions; self-grade ("věděl/nevěděl").
- **🧭 Orientace** — "which compass direction is <destination>?" — the exact thing that tripped you up.
- **✅ Před jízdou** — the seat/mirror/belt/lights routine (mirrors emphasised).

## Data

All content lives in `src/data/seed.ts`. Your edits are saved to the browser's
`localStorage`; use **Export** / **Import** in the top bar to back the data up to a
JSON file (and to hand it to Claude for help filling in junctions). **Reset** restores
the seed.

The seed is a *scaffold* — coordinates and rules are approximate and marked
`verified: false` until confirmed in Street View. Fixing them is the study work.

## Layout

```
src/
  types/model.ts      domain model (Junction / Route / Destination / ExamArea)
  data/seed.ts        the Prague 4 seed content (today's route + failure points)
  lib/                pure, unit-tested logic
    geo.ts            bearing + 8-point compass + distance
    streetview.ts     Google Embed / external Street View URLs
    streets.ts        OSM street network: Overpass fetch, 30 m chunks, coverage
    store.ts          load / save / export / import + useArea() hook
    exploreStore.ts   explore progress (polygon, visited streets) + cache
    drills.ts         status transitions, weighted picker, progress
  components/         AreaMap, StreetView, JunctionDetail, PanoView, CoverageMap
  modes/              Explore, RouteWalkthrough, Drill, Orientation, PreDriveChecklist
```
