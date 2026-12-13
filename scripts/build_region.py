"""Build public/data/region.json: the low-detail tri-state layer shown when you zoom out.

Land = US state land polygons, minus large rivers/lakes/reservoirs; NYC boroughs and Hudson
County are tinted as city. Source: Overture Maps release 2026-11-18.0 (divisions theme:
ODbL; base water: ODbL, © OpenStreetMap contributors).

Usage (pip install pyarrow shapely):
  python scripts/build_region.py fetch
  python scripts/build_region.py build --nta path/to/nynta2020.geojson
"""
import argparse, json, os, sys

RELEASE = "2026-11-18.0"
BBOX = (-80.0, 38.8, -71.8, 45.1)  # W S E N: all of New York State, New Jersey, Long Island, Connecticut
UNIT = 1e4  # coordinates stored as ints in 1e-4 degrees (~10 m)

CITY_COUNTIES = {"New York County", "Kings County", "Queens County", "Bronx County", "Richmond County", "Hudson County"}

# Label anchors. Places come from Overture locality points; area names are placed by hand inside their area.
CITIES = ["Philadelphia", "Newark", "Jersey City", "Yonkers", "Paterson", "Trenton", "New Haven",
          "Stamford", "Bridgeport", "Allentown", "Poughkeepsie", "New Brunswick", "Hoboken", "White Plains",
          "Albany", "Buffalo", "Rochester", "Syracuse", "Ithaca", "Binghamton", "Utica", "Saratoga Springs",
          "Kingston", "Hartford", "Scranton", "Atlantic City", "Montauk", "Lake Placid", "Plattsburgh"]
BOROUGHS = {"Manhattan": 2, "Brooklyn": 1, "Queens": 1, "The Bronx": 1, "Staten Island": 1}
AREAS = [
    ("New York", -75.3, 42.75, 0), ("New Jersey", -74.62, 40.28, 0), ("Connecticut", -72.75, 41.65, 0),
    ("Pennsylvania", -77.6, 41.3, 0), ("Massachusetts", -72.35, 42.45, 0), ("Vermont", -72.75, 44.0, 0),
    ("Long Island", -73.05, 40.83, 1), ("Atlantic Ocean", -73.2, 39.9, 0), ("Long Island Sound", -73.05, 41.08, 1),
    ("Lake Ontario", -77.6, 43.65, 0), ("Lake Erie", -79.6, 42.5, 1), ("Adirondacks", -74.3, 44.0, 1),
    ("Catskills", -74.35, 42.1, 1), ("Hudson Valley", -73.95, 41.55, 1),
]


def fetch(cache):
    import pyarrow.dataset as ds, pyarrow.fs as pfs, pyarrow.compute as pc, pyarrow.parquet as pq
    os.makedirs(cache, exist_ok=True)
    fs = pfs.S3FileSystem(anonymous=True, region="us-west-2")
    root = f"overturemaps-us-west-2/release/{RELEASE}"
    W, S, E, N = BBOX
    b = lambda k: pc.field(("bbox", k))
    f = (b("xmax") > W) & (b("xmin") < E) & (b("ymax") > S) & (b("ymin") < N)
    jobs = {
        "areas": ("theme=divisions/type=division_area", ["id", "subtype", "class", "names", "geometry"],
                  pc.field("subtype").isin(["region", "county"])),
        "places": ("theme=divisions/type=division", ["id", "subtype", "names", "population", "geometry"],
                   pc.field("subtype").isin(["locality"]) & (pc.field("population") > 3000)),
        "water": ("theme=base/type=water", ["id", "subtype", "class", "geometry"],
                  ((b("xmax") - b("xmin")) > 0.03) & pc.field("subtype").isin(["river", "lake", "reservoir", "water"])),
    }
    for name, (path, cols, extra) in jobs.items():
        t = ds.dataset(f"{root}/{path}", filesystem=fs, format="parquet").to_table(columns=cols, filter=f & extra)
        pq.write_table(t, os.path.join(cache, f"{name}.parquet"))
        print(name, t.num_rows, file=sys.stderr)


def build(cache, out, nta_path):
    import pyarrow.parquet as pq
    from shapely import wkb
    from shapely.geometry import box, Polygon
    from shapely.ops import unary_union

    clip = box(*BBOX)
    W0, S0 = BBOX[0], BBOX[1]
    read = lambda n: pq.read_table(os.path.join(cache, f"{n}.parquet")).to_pylist()

    def enc(coords):
        out, px, py = [], 0, 0
        for x, y in coords:
            ix, iy = round((x - W0) * UNIT), round((y - S0) * UNIT)
            if out and ix == px and iy == py:
                continue
            out += [ix - px, iy - py]
            px, py = ix, iy
        return out

    def polys(g, tol):
        g = g.simplify(tol, preserve_topology=True)
        parts = [g] if isinstance(g, Polygon) else list(getattr(g, "geoms", []))
        return [[enc(p.exterior.coords[:-1])] + [enc(i.coords[:-1]) for i in p.interiors]
                for p in parts if isinstance(p, Polygon) and p.area > 2e-6]

    areas = read("areas")
    states = [wkb.loads(r["geometry"]) for r in areas if r["subtype"] == "region" and r["class"] == "land"]
    water = [wkb.loads(r["geometry"]) for r in read("water") if r["class"] not in ("fairway", "tidal_channel")]
    water = unary_union([w for w in water if w.geom_type in ("Polygon", "MultiPolygon")]).intersection(clip)
    # The state outlines are generalised; NYC's own NTA polygons give a much better shoreline there.
    from shapely.geometry import shape
    nyc = unary_union([shape(f["geometry"]) for f in json.load(open(nta_path))["features"]]).buffer(0)
    land = unary_union([unary_union(states).intersection(clip).difference(water), nyc])
    city = unary_union([wkb.loads(r["geometry"]) for r in areas if r["subtype"] == "county" and r["class"] == "land"
                        and (r["names"] or {}).get("primary") in CITY_COUNTIES]).intersection(land)
    city = unary_union([city, nyc])
    borders = []
    for g in states:
        g = g.intersection(clip)
        for p in ([g] if isinstance(g, Polygon) else getattr(g, "geoms", [])):
            if isinstance(p, Polygon) and p.area > 1e-4:
                borders.append(enc(p.simplify(0.001).exterior.coords))

    labels = [{"t": n, "ll": [x, y], "k": "area", "p": p} for n, x, y, p in AREAS]
    seen = set()
    for r in sorted(read("places"), key=lambda r: -(r["population"] or 0)):
        n = (r["names"] or {}).get("primary")
        g = wkb.loads(r["geometry"])
        if n in seen or not clip.contains(g):
            continue
        if n in BOROUGHS:
            labels.append({"t": n, "ll": [round(g.x, 4), round(g.y, 4)], "k": "borough", "p": BOROUGHS[n]})
        elif n in CITIES:
            big = (r["population"] or 0) > 180000 or n in ("Albany",)
            labels.append({"t": n, "ll": [round(g.x, 4), round(g.y, 4)], "k": "city", "p": 1 if big else 2})
        else:
            continue
        seen.add(n)

    data = {
        "bbox": list(BBOX), "unit": UNIT,
        "source": f"Overture Maps Foundation release {RELEASE} (ODbL; © OpenStreetMap contributors)",
        "land": polys(land, 0.0006), "city": polys(city, 0.0004), "borders": borders, "labels": labels,
    }
    with open(out, "w") as fh:
        json.dump(data, fh, separators=(",", ":"))
    print(f"wrote {out}: {os.path.getsize(out)/1e6:.2f} MB, {len(labels)} labels", file=sys.stderr)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd", choices=["fetch", "build"])
    ap.add_argument("--cache", default=".cache/region2")
    ap.add_argument("--out", default="public/data/region.json")
    ap.add_argument("--nta", default=".cache/nynta2020.geojson")
    a = ap.parse_args()
    fetch(a.cache) if a.cmd == "fetch" else build(a.cache, a.out, a.nta)
