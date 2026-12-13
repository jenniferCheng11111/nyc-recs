# NYC Atlas

A pixel-art map of New York with Jen's picks and approved community suggestions.
React + TypeScript + Vite + plain CSS. No backend yet.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run typecheck  # strict TypeScript
npm run build      # production build in dist/
```

## What exists (Phase 1)

- Opens straight onto the map, no start screen. Map ~70% / Explorer Journal ~30% on desktop; full map with a collapsible journal on phones.
- **Detailed map of Manhattan, Hoboken/Jersey City, the South Bronx, North and Central Brooklyn and western Queens**
  (bbox −74.09, 40.63 → −73.80, 40.88), drawn from real geography: ~700k Overture building footprints extruded by
  their real heights, water, land use, mapped trees, streets and bridges. Street trees, extra park canopy, window
  patterns, water tanks and the boats are decorative.
- The city art is **pre-drawn into 238 image tiles** (`public/tiles/{x}_{y}.webp`, 512 px each, plus a quarter-size
  `mid.webp`) so the site doesn't draw anything heavy at load. Zoomed out you see `mid.webp`; zoomed in, only the
  tiles on screen load. The art's edges fade softly into the overview so there's no hard rectangle.
- One shared projection (`src/lib/projection.ts`) for artwork, clickable areas, labels and pins.
- 154 clickable areas: NYC neighborhoods from the official 2020 NTA polygons and the New Jersey towns (Hoboken,
  Jersey City, Weehawken…) from Overture. Every area is outlined and named without clicking; names that would
  overlap are hidden until you zoom in.
- Map-app navigation: drag to pan, scroll or pinch to zoom toward the cursor, double-click to zoom in
  (shift+double-click out), +/−/reset buttons, arrow keys. The map always fills the frame.
- Zoom far out to a calm, low-detail overview of all of New York State and its neighbours
  (`public/data/region.json`, `scripts/build_region.py`): coastlines, lakes, state borders, regions, boroughs and
  cities. Legend starts collapsed.
- Pins show their category icon, or the cuisine's flag for food, and open Google Maps in a new tab.
- Journal: breadcrumb, banner, description, source filter (Curated / Jen's Picks / Community / Discover) and
  category tabs (All / Food / Places / Experiences), grouped with flags and pixel icons.
- All Places search, About, and Suggest a Place modal in the same parchment style.
  **Suggest a Place does not send anything yet**; it says so on submit.

## Publishing for free (Cloudflare Pages)

The site is static files only, so Cloudflare Pages' free plan hosts it (limits: 25 MB per file, 20,000 files;
the biggest file here is ~7 MB and there are ~250 files).

1. Push this repo to GitHub (`git push`).
2. Go to <https://dash.cloudflare.com>, sign up or log in (free), open **Workers & Pages** → **Create** →
   **Pages** → **Connect to Git**, allow access to GitHub and pick **nyc-recs**.
3. Settings: project name **nyc-jensrecs**, production branch **main**, framework preset **React (Vite)** (or None),
   build command **`npm run build`**, build output directory **`dist`**. (Node 22 is picked up from `.node-version`.)
4. Press **Save and Deploy**. After a couple of minutes it's live at **https://nyc-jensrecs.pages.dev**.

From then on, every `git push` to main redeploys automatically. The "Add my place" button is not on the
published site; add places locally, then commit and push `src/data/places.json`.

## Adding your own places (Jen's Picks)

Your picks live in **`src/data/places.json`**. Two ways to add one:

1. **Easiest: the "Add my place" button.** Run `npm run dev`, open the site, click **Add my place** (top bar).
   Search the place by name or address (or paste a Google Maps link), choose the category / cuisine, add a note
   if you like, and press **Save place**. It's written into `src/data/places.json` and the map reloads with your pin.
   You can also edit or remove picks there. The button only exists in `npm run dev`, never on the published site.
2. **By hand:** copy one of the entries in `src/data/places.json` and change it. `group` is one of the keys in
   `GROUPS` in `src/lib/places.ts` (e.g. `korean`, `pizza`, `parks`, `waterfront`). `link` is optional: if set,
   the pin opens that exact Google Maps link; otherwise it opens a Google Maps search for the name and address.

When you're happy, commit and push `src/data/places.json`.

## Discover and place search

- **Discover** (`public/data/discover.json`) is a sample of ~4,000 open-data places from Overture Maps
  (well-documented, non-chain places, a few per neighborhood and category). They're labelled "not reviewed".
- **Search** (Suggest a Place, Add my place) looks through `public/data/directory.tsv`: ~84,000 named places in the
  detailed map area. If a place isn't there, "Search OpenStreetMap too" asks Photon (photon.komoot.io), a free
  OpenStreetMap search. It's a shared service with a fair-use limit, so it only runs when you press the button.
- **Import your own list** into Discover (or straight into your picks) from a spreadsheet saved as CSV with columns
  `name, address, lat, lon, group, link, note`:

  ```bash
  python scripts/import_places.py csv my-list.csv            # → Discover
  python scripts/import_places.py csv my-list.csv --as jen   # → Jen's Picks
  ```
- Refresh the open data: `python scripts/import_places.py fetch` then `python scripts/import_places.py overture`.

## Rebuilding the map data

```bash
pip install pyarrow shapely
python scripts/build_map.py fetch                # reads only the map's bbox from Overture's public S3
python scripts/build_map.py build --nta path/to/nynta2020.geojson   # clickable areas + per-tile drawing data
python scripts/build_map.py regions             # only the clickable areas (fast)
node scripts/bake_tiles.mjs                     # draws public/tiles/*.webp with headless Chrome (~1 min)
python scripts/build_region.py fetch            # overview layer
python scripts/build_region.py build
```

`bake_tiles.mjs` uses `puppeteer-core` with your installed Chrome (set `CHROME_PATH` if it isn't found). The drawing
code is `src/lib/cityRenderer.ts`; `bake.html` is only used by that script.

The NTA GeoJSON is the NYC Open Data export of dataset `9nt8-h7nd`.

## Data sources & licences

| What | Source | Licence |
| --- | --- | --- |
| Buildings, water, land use, trees, roads | Overture Maps release 2026-11-18.0 | ODbL (© OpenStreetMap contributors) |
| Place names/addresses/coordinates | Overture Maps places | CDLA-Permissive-2.0 |
| Neighborhood polygons | NYC DCP 2020 Neighborhood Tabulation Areas (NYC Open Data 9nt8-h7nd) | NYC Open Data terms |
| Fonts | Alegreya, Alegreya SC, Alegreya Sans via @fontsource (self-hosted) | SIL OFL 1.1 |
| Icons, banners, sprites | Original, drawn in code in this repo | — |

`references/` holds design references only; none of those images are used in the site.

## Project brief

The spec lives in `CLAUDE.md`, `START_HERE.md` and `docs/` (PRODUCT, DESIGN, ARCHITECTURE, SEED).
Phases 2–5 (full map, place directory, Supabase moderation, Cloudflare Pages deployment as `nyc-jensrecs`)
are described in `docs/ARCHITECTURE.md`.
