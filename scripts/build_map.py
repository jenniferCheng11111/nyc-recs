"""Build the geographic data the map is drawn from (tile data + public/data/nyc.json).

Sources (see README "Data sources & licences"):
  * Overture Maps release 2026-11-18.0 — buildings, base/water, base/land_use,
    base/land (tree points), transportation/segment.  ODbL (OpenStreetMap-derived).
  * NYC 2020 Neighborhood Tabulation Areas (NYC Dept. of City Planning, NYC Open Data
    dataset 9nt8-h7nd), saved locally as GeoJSON.

Usage (Python 3.11+, `pip install pyarrow shapely`):
  python scripts/build_map.py fetch  --cache .cache/overture
  python scripts/build_map.py build  --cache .cache/overture --nta path/to/nynta2020.geojson

`fetch` reads only the row groups inside the bounding box from Overture's public S3
bucket (anonymous, free). `build` writes per-tile drawing data (for scripts/bake_tiles.mjs, which renders the
map images) plus the small public/data/nyc.json with the clickable areas. Coordinates stay in lon/lat; the browser applies the one shared
projection in src/lib/projection.ts to artwork, regions and pins alike.
"""
import argparse, json, math, os, sys

RELEASE = "2026-11-18.0"
# West, South, East, North — Manhattan, Hoboken/Jersey City, South Bronx, most of Brooklyn and western Queens.
BBOX = (-74.09, 40.63, -73.80, 40.88)

# Visitor-defined areas, built from official NTA polygons (clipped to the extract).
# Visitor-defined areas, built from official NTA polygons (clipped to the extract).
# p = label priority: 1 always shown, 2 from mid zoom, 3 only close up.
# Auto-added neighbourhoods whose labels show from mid zoom (the rest only close up).
WELL_KNOWN = {"Crown Heights", "Sunset Park", "Flatbush", "Prospect Heights", "Woodside", "Forest Hills", "Gramercy",
              "Concourse", "Yankee Stadium", "Clinton Hill", "Corona", "Maspeth", "East New York", "Hunts Point"}
R_ = lambda id, short, name, borough, nta, p, **kw: dict(id=id, short=short, name=name, borough=borough, nta=nta, p=p, **kw)
REGIONS = [
    R_("lic", "LIC", "Long Island City (LIC)", "Queens", ["QN0201", "QN0105"], 1, label_at=(-73.9500, 40.7468)),
    R_("astoria", "Astoria", "Astoria", "Queens", ["QN0101", "QN0102", "QN0103", "QN0191"], 1),
    R_("sunnyside", "Sunnyside", "Sunnyside", "Queens", ["QN0202"], 2),
    R_("roosevelt-island", "Roosevelt Island", "Roosevelt Island", "Manhattan", ["MN0801"], 1, keep_east_of=-73.9585),
    R_("upper-east-side", "Upper East Side", "Upper East Side", "Manhattan", ["MN0801", "MN0802", "MN0803"], 1, minus="roosevelt-island"),
    R_("upper-west-side", "Upper West Side", "Upper West Side", "Manhattan", ["MN0701", "MN0702", "MN0703"], 1),
    R_("central-park", "Central Park", "Central Park", "Manhattan", ["MN6491"], 1),
    R_("hells-kitchen", "Hell's Kitchen", "Hell's Kitchen", "Manhattan", ["MN0402"], 3),
    R_("midtown", "Midtown", "Midtown & Times Square", "Manhattan", ["MN0502"], 1),
    R_("midtown-east", "Midtown East", "Midtown East & Turtle Bay", "Manhattan", ["MN0604", "MN0661"], 2),
    R_("murray-hill", "Murray Hill", "Murray Hill & Kips Bay", "Manhattan", ["MN0603"], 3),
    R_("flatiron", "K-Town", "K-Town, NoMad & Flatiron", "Manhattan", ["MN0501"], 2, label_at=(-73.9870, 40.7478)),
    R_("chelsea", "Chelsea", "Chelsea", "Manhattan", ["MN0401"], 1),
    R_("west-village", "West Village", "West Village", "Manhattan", ["MN0203"], 2),
    R_("greenwich-village", "Greenwich Village", "Greenwich Village", "Manhattan", ["MN0202"], 3),
    R_("east-village", "East Village", "East Village", "Manhattan", ["MN0303"], 2),
    R_("soho", "SoHo", "SoHo & Hudson Square", "Manhattan", ["MN0201"], 1),
    R_("chinatown", "Chinatown", "Chinatown & Two Bridges", "Manhattan", ["MN0301"], 2),
    R_("lower-east-side", "Lower East Side", "Lower East Side", "Manhattan", ["MN0302"], 3),
    R_("tribeca", "Tribeca", "Tribeca & Civic Center", "Manhattan", ["MN0102"], 3),
    R_("fidi", "FiDi", "Financial District", "Manhattan", ["MN0101"], 1),
    R_("greenpoint", "Greenpoint", "Greenpoint", "Brooklyn", ["BK0101"], 1),
    R_("williamsburg", "Williamsburg", "Williamsburg", "Brooklyn", ["BK0102", "BK0103"], 1),
    R_("dumbo", "DUMBO", "DUMBO & Downtown Brooklyn", "Brooklyn", ["BK0202"], 2),
    R_("brooklyn-heights", "Brooklyn Heights", "Brooklyn Heights", "Brooklyn", ["BK0201"], 3),
    R_("harlem", "Harlem", "Harlem", "Manhattan", ["MN1001", "MN1002", "MN0902"], 1),
    R_("east-harlem", "East Harlem", "East Harlem", "Manhattan", ["MN1101", "MN1102"], 2),
    R_("morningside", "Morningside Hts", "Morningside Heights", "Manhattan", ["MN0901"], 3),
    R_("washington-heights", "Washington Hts", "Washington Heights", "Manhattan", ["MN1201", "MN1202", "MN0903"], 2),
    R_("inwood", "Inwood", "Inwood", "Manhattan", ["MN1203", "MN1292"], 3),
    R_("mott-haven", "Mott Haven", "Mott Haven & Port Morris", "Bronx", ["BX0101"], 2),
    R_("bushwick", "Bushwick", "Bushwick", "Brooklyn", ["BK0401", "BK0402"], 1),
    R_("bed-stuy", "Bed-Stuy", "Bedford-Stuyvesant", "Brooklyn", ["BK0301", "BK0302"], 2),
    R_("fort-greene", "Fort Greene", "Fort Greene", "Brooklyn", ["BK0203"], 3),
    R_("park-slope", "Park Slope", "Park Slope", "Brooklyn", ["BK0602"], 1),
    R_("prospect-park", "Prospect Park", "Prospect Park", "Brooklyn", ["BK5591"], 2),
    R_("carroll-gardens", "Carroll Gardens", "Carroll Gardens, Cobble Hill & Red Hook", "Brooklyn", ["BK0601"], 3),
    R_("ridgewood", "Ridgewood", "Ridgewood", "Queens", ["QN0502"], 3),
    R_("jackson-heights", "Jackson Heights", "Jackson Heights", "Queens", ["QN0301"], 2),
    R_("elmhurst", "Elmhurst", "Elmhurst", "Queens", ["QN0401"], 3),
    R_("flushing", "Flushing", "Flushing", "Queens", ["QN0707", "QN0704"], 1),
    R_("flushing-meadows", "Corona Park", "Flushing Meadows–Corona Park", "Queens", ["QN8191"], 2),
]

LANDUSE_KEEP = {
    "park": "park", "dog_park": "park", "garden": "garden", "grass": "grass",
    "pitch": "pitch", "playground": "pitch", "recreation_ground": "grass",
    "cemetery": "grass", "construction": "lot", "brownfield": "lot", "greenfield": "lot",
    "pedestrian": "plaza", "railway": "rail",
}
ROAD_WIDTH = {"motorway": 4, "trunk": 4, "primary": 3, "secondary": 3, "tertiary": 2,
              "residential": 2, "unclassified": 2, "living_street": 2, "service": 1,
              "pedestrian": 1}


def fetch(cache):
    import pyarrow.dataset as ds, pyarrow.fs as pfs, pyarrow.compute as pc, pyarrow.parquet as pq
    os.makedirs(cache, exist_ok=True)
    fs = pfs.S3FileSystem(anonymous=True, region="us-west-2")
    W, S, E, N = BBOX
    root = f"overturemaps-us-west-2/release/{RELEASE}"
    jobs = {
        "buildings": ("theme=buildings/type=building", ["id", "height", "num_floors", "class", "geometry"], None),
        "water": ("theme=base/type=water", ["id", "subtype", "class", "geometry"], None),
        "hoods": ("theme=divisions/type=division_area", ["id", "subtype", "class", "names", "region", "geometry"],
                  pc.field("subtype") == "locality"),
        "landuse": ("theme=base/type=land_use", ["id", "subtype", "class", "names", "geometry"], None),
        "land": ("theme=base/type=land", ["id", "subtype", "class", "geometry"], None),
        "roads": ("theme=transportation/type=segment",
                  ["id", "subtype", "class", "names", "road_flags", "geometry"], pc.field("subtype") == "road"),
    }
    b = lambda k: pc.field(("bbox", k))
    for name, (path, cols, extra) in jobs.items():
        f = (b("xmax") > W) & (b("xmin") < E) & (b("ymax") > S) & (b("ymin") < N)
        if extra is not None:
            f = f & extra
        t = ds.dataset(f"{root}/{path}", filesystem=fs, format="parquet").to_table(columns=cols, filter=f)
        pq.write_table(t, os.path.join(cache, f"{name}.parquet"))
        print(name, t.num_rows, file=sys.stderr)


# Must match src/lib/projection.ts
ORIGIN = (-80.0, 45.1)
KX = 111320 * math.cos(math.radians(40.75)) / 3
KY = 110574 / 3 * 0.72
TILE = 512
# extra world px around each tile so tall buildings, shadows and trees that cross tile edges are drawn whole
MARGIN = dict(left=95, right=12, top=12, bottom=170)


def build(cache, nta_path, out, tiles_dir, hoods_path=None, regions_only=False):
    import numpy as np
    import pyarrow.parquet as pq
    import shapely
    from shapely import wkb
    from shapely.geometry import box, shape, Polygon, LineString, Point
    from shapely.ops import unary_union, polylabel, substring

    clip = box(*BBOX)
    R = lambda v: round(v, 5)
    to_lon = lambda x: ORIGIN[0] + x / KX
    to_lat = lambda y: ORIGIN[1] - y / KY

    def encoder(W0, S0):
        def enc(coords):
            out, px, py = [], 0, 0
            for x, y in coords:
                ix, iy = round((x - W0) * 1e5), round((y - S0) * 1e5)
                out += [ix - px, iy - py]
                px, py = ix, iy
            return out

        def rings(g, tol=0.0):
            if tol:
                g = g.simplify(tol, preserve_topology=True)
            polys = [g] if isinstance(g, Polygon) else list(getattr(g, "geoms", []))
            return [[enc(p.exterior.coords[:-1])] + [enc(i.coords[:-1]) for i in p.interiors]
                    for p in polys if isinstance(p, Polygon) and not p.is_empty]
        return enc, rings

    def read(name, cols=None):
        return pq.read_table(os.path.join(cache, f"{name}.parquet"), columns=cols).to_pylist()

    print("loading…", file=sys.stderr)
    water = [wkb.loads(r["geometry"]) for r in read("water")
             if r["subtype"] in ("river", "ocean") and r["class"] in ("river", "ocean")]
    water = unary_union([w for w in water if w.geom_type in ("Polygon", "MultiPolygon")]).intersection(clip.buffer(0.01))
    water = water.simplify(0.00001)

    # tile range covering the bbox
    x0w, x1w = (BBOX[0] - ORIGIN[0]) * KX, (BBOX[2] - ORIGIN[0]) * KX
    y0w, y1w = (ORIGIN[1] - BBOX[3]) * KY, (ORIGIN[1] - BBOX[1]) * KY
    tx0, tx1 = int(x0w // TILE), int(x1w // TILE)
    ty0, ty1 = int(y0w // TILE), int(y1w // TILE)
    total = 0
    if not regions_only:
        total = build_tiles(cache, tiles_dir, clip, water, encoder, read, tx0, tx1, ty0, ty1)
    build_regions(nta_path, hoods_path, out, clip, water, encoder, R, (tx0, tx1, ty0, ty1))
    print(f"wrote {(tx1-tx0+1)*(ty1-ty0+1)} tile data files ({total/1e6:.0f} MB) to {tiles_dir} and {out}", file=sys.stderr)


def build_tiles(cache, tiles_dir, clip, water, encoder, read, tx0, tx1, ty0, ty1):
    import numpy as np
    import pyarrow.parquet as pq
    import shapely
    from shapely import wkb
    from shapely.geometry import box, LineString
    from shapely.ops import substring

    order = ["lot", "rail", "plaza", "grass", "park", "garden", "pitch"]
    lu_geoms, lu_kind = [], []
    for r in read("landuse"):
        k = LANDUSE_KEEP.get(r["class"])
        g = wkb.loads(r["geometry"])
        if k and g.geom_type in ("Polygon", "MultiPolygon") and g.area > 2e-9:
            lu_geoms.append(g.simplify(0.00001))
            lu_kind.append(k)
    land = read("land")
    tree_pts = [wkb.loads(r["geometry"]) for r in land if r["class"] == "tree"]
    tree_pts = [g for g in tree_pts if g.geom_type == "Point"]
    woods = [wkb.loads(r["geometry"]) for r in land if r["class"] in ("wood", "scrub", "grassland", "wetland")]
    woods = [g for g in woods if g.geom_type in ("Polygon", "MultiPolygon")]

    road_geoms, road_meta = [], []
    for r in read("roads"):
        if r["class"] in ("footway", "steps", "path", "cycleway"):
            continue
        full = wkb.loads(r["geometry"])
        if not isinstance(full, LineString):
            continue
        w = ROAD_WIDTH.get(r["class"], 1)
        name = (r["names"] or {}).get("primary") or ""
        road_geoms.append(full.simplify(0.000008))
        road_meta.append({"w": w})
        if w >= 3 and "Bridge" in name:
            for f in (r["road_flags"] or []):
                if "is_bridge" in (f["values"] or []):
                    a, b2 = f.get("between") or [0, 1]
                    deck = substring(full, a, b2, normalized=True)
                    if isinstance(deck, LineString) and deck.length > 0.0004:
                        road_geoms.append(deck)
                        road_meta.append({"w": w, "bridge": name})

    bt = pq.read_table(os.path.join(cache, "buildings.parquet"), columns=["height", "num_floors", "geometry"])
    bgeo = shapely.from_wkb(np.array(bt.column("geometry").to_pylist(), dtype=object))
    bgeo = shapely.simplify(bgeo, 0.000012, preserve_topology=True)
    hs = bt.column("height").to_pylist()
    fl = bt.column("num_floors").to_pylist()
    bh = [round(h or ((f or 0) * 3.3) or 0) for h, f in zip(hs, fl)]
    print(f"{len(bgeo)} buildings, {len(tree_pts)} trees, {len(road_geoms)} roads", file=sys.stderr)

    T = {
        "b": shapely.STRtree(bgeo), "lu": shapely.STRtree(lu_geoms), "t": shapely.STRtree(tree_pts),
        "r": shapely.STRtree(road_geoms), "wd": shapely.STRtree(woods),
    }

    os.makedirs(tiles_dir, exist_ok=True)
    total = 0
    for ty in range(ty0, ty1 + 1):
        for tx in range(tx0, tx1 + 1):
            X0, Y0 = tx * TILE, ty * TILE
            q = box(to_lon(X0 - MARGIN["left"]), to_lat(Y0 + TILE + MARGIN["bottom"]),
                    to_lon(X0 + TILE + MARGIN["right"]), to_lat(Y0 - MARGIN["top"]))
            W0, S0 = q.bounds[0], q.bounds[1]
            enc, rings = encoder(W0, S0)
            tile = {"origin": [round(W0, 6), round(S0, 6)], "water": rings(water.intersection(q.buffer(0.0005))),
                    "landuse": [], "woods": [], "trees": [], "roads": [], "buildings": []}
            for i in sorted(T["lu"].query(q, predicate="intersects"), key=lambda i: order.index(lu_kind[i])):
                tile["landuse"] += [{"k": lu_kind[i], "p": p} for p in rings(lu_geoms[i])]
            for i in T["wd"].query(q, predicate="intersects"):
                tile["woods"] += rings(woods[i].intersection(q.buffer(0.0005)), 0.00001)
            for i in T["t"].query(q, predicate="intersects"):
                g = tree_pts[i]
                tile["trees"] += [round((g.x - W0) * 1e5), round((g.y - S0) * 1e5)]
            for i in T["r"].query(q, predicate="intersects"):
                tile["roads"].append(road_meta[i] | {"pts": enc(road_geoms[i].coords)})
            for i in T["b"].query(q, predicate="intersects"):
                g = bgeo[i]
                for p in rings(g):
                    if len(p[0]) >= 6:
                        tile["buildings"].append([bh[i]] + p[0])
            path = os.path.join(tiles_dir, f"{tx}_{ty}.json")
            with open(path, "w") as fh:
                json.dump(tile, fh, separators=(",", ":"))
            total += os.path.getsize(path)
        print(f"row {ty - ty0 + 1}/{ty1 - ty0 + 1}", file=sys.stderr)

    return total


def build_regions(nta_path, hoods_path, out, clip, water, encoder, R, tiles):
    """Clickable areas: the hand-named REGIONS, then every other NYC NTA and NJ town that is mostly
    inside the detailed map, so every drawn neighbourhood can be selected."""
    import re
    import pyarrow.parquet as pq
    from shapely import wkb
    from shapely.geometry import shape, Point
    from shapely.ops import unary_union, polylabel

    tx0, tx1, ty0, ty1 = tiles
    enc, rings = encoder(BBOX[0], BBOX[1])
    feats = json.load(open(nta_path))["features"]
    nta = {f["properties"]["nta2020"]: shape(f["geometry"]) for f in feats}
    boro = {"MN": "Manhattan", "BK": "Brooklyn", "QN": "Queens", "BX": "Bronx", "SI": "Staten Island"}
    used = {c for r in REGIONS for c in r["nta"]}
    slug = lambda t: re.sub(r"[^a-z0-9]+", "-", t.lower()).strip("-")
    by_short = {r["short"]: r for r in REGIONS}
    extra = []
    for f in feats:
        code, name = f["properties"]["nta2020"], f["properties"]["ntaname"]
        g = nta[code]
        if code in used or g.intersection(clip).area < 0.5 * g.area:
            continue
        if re.search(r"Cemetery|Cemeteries|Rikers|Airport|Jamaica Bay|Brother Islands|Metro Center|Yards", name):
            continue
        # "Crown Heights (North)", "East Flatbush-Rugby" … → one area per neighbourhood name
        short = re.split(r"-(?=[A-Z])|\(", name)[0].strip()
        if short in by_short:
            by_short[short]["nta"] = by_short[short]["nta"] + [code]
            continue
        reg = R_(slug(short), short, short, boro[code[:2]], [code], 2 if short in WELL_KNOWN else 3)
        by_short[short] = reg
        extra.append(reg)
    nj = []
    if hoods_path and os.path.exists(hoods_path):
        for r in pq.read_table(hoods_path).to_pylist():
            name = (r["names"] or {}).get("primary")
            if r["subtype"] != "locality" or r["region"] != "US-NJ" or not name:
                continue
            g = wkb.loads(r["geometry"])
            if g.intersection(clip).area < 0.5 * g.area:
                continue
            p = 1 if name in ("Hoboken", "Jersey City") else 2 if name in ("Weehawken", "Union City") else 3
            nj.append(R_(slug(name) + "-nj", name, name, "New Jersey", [], p, geom=g))
    # edge: the area reaches where the detailed art fades out (MapView FEATHER = 700 world px)
    from shapely.geometry import box
    fx, fy = 700 / KX, 700 / KY
    inner = box(BBOX[0] + fx, BBOX[1] + fy, BBOX[2] - fx, BBOX[3] - fy)
    regions, done = [], {}
    for reg in REGIONS + extra + nj:
        g = reg["geom"] if "geom" in reg else unary_union([nta[c] for c in reg["nta"]])
        g = g.intersection(clip)
        if "keep_east_of" in reg:
            parts = g.geoms if hasattr(g, "geoms") else [g]
            g = unary_union([p for p in parts if p.centroid.x > reg["keep_east_of"]])
        if "minus" in reg:
            g = g.difference(done[reg["minus"]].buffer(0.0002))
        done[reg["id"]] = g
        g = g.difference(water).buffer(0)  # hug the shoreline
        if g.is_empty:
            continue
        biggest = max(g.geoms, key=lambda p: p.area) if hasattr(g, "geoms") else g
        lab = Point(reg["label_at"]) if "label_at" in reg else polylabel(biggest, tolerance=0.00005)
        regions.append({k: reg[k] for k in ("id", "short", "name", "borough", "nta", "p")} | {
            "label": [R(lab.x), R(lab.y)], "edge": not inner.contains(g), "rings": rings(g, 0.00003)})
    data = {
        "bbox": list(BBOX),
        "tiles": {"size": TILE, "x": [tx0, tx1], "y": [ty0, ty1]},
        "encoding": "region rings: flat [x,y,dx,dy,...] ints in 1e-5 deg from bbox SW corner",
        "sources": {
            "overture": f"Overture Maps Foundation release {RELEASE} (ODbL; © OpenStreetMap contributors)",
            "nta": "NYC Dept. of City Planning — 2020 Neighborhood Tabulation Areas (NYC Open Data 9nt8-h7nd)",
            "nj": "New Jersey town boundaries: Overture Maps divisions (ODbL)",
        },
        "regions": regions,
    }
    with open(out, "w") as fh:
        json.dump(data, fh, separators=(",", ":"))
    print(f"{len(regions)} clickable areas", file=sys.stderr)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd", choices=["fetch", "build", "regions"])
    ap.add_argument("--cache", default=".cache/overture")
    ap.add_argument("--nta", default=".cache/nynta2020.geojson")
    ap.add_argument("--out", default="public/data/nyc.json")
    ap.add_argument("--tiles", default=".cache/tiledata", help="per-tile drawing data for scripts/bake_tiles.mjs")
    ap.add_argument("--hoods", default=None, help="Overture division areas for the NJ towns")
    a = ap.parse_args()
    if a.cmd == "fetch":
        fetch(a.cache)
    else:  # "regions" rebuilds only nyc.json (the clickable areas), not the tile drawing data
        build(a.cache, a.nta, a.out, a.tiles, a.hoods or os.path.join(a.cache, "hoods.parquet"), regions_only=a.cmd == "regions")
