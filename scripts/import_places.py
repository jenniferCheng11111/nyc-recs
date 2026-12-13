"""Import places for Discover and for the place search.

Two sources:

  1) Overture Maps places (open data, free):
       python scripts/import_places.py fetch           # downloads places in the map area from Overture's public S3
       python scripts/import_places.py overture        # writes the two files below

     public/data/directory.tsv   every named food / drink / shop / sight in the detailed map area, used by the
                                 search boxes (Suggest a Place, Add my place, All Places).
     public/data/discover.json   a small, high-confidence sample per neighbourhood and category, shown under
                                 the Discover filter. Discover places are NOT reviewed or endorsed.

  2) Your own spreadsheet (CSV with a header row):
       python scripts/import_places.py csv my-list.csv               # adds the rows to Discover
       python scripts/import_places.py csv my-list.csv --as jen      # adds the rows to Jen's Picks (src/data/places.json)

     Columns: name, address, lat, lon, group, link, note   (only name + a location are required)
       - group is one of the keys in src/lib/places.ts GROUPS (korean, pizza, parks, waterfront, …)
       - lat/lon can be left empty if `link` is a long Google Maps link that contains @lat,lon
       - the neighbourhood is worked out from the location

Needs: pip install pyarrow shapely
"""
import argparse, csv, json, os, re, sys

RELEASE = "2026-11-18.0"
BBOX = (-74.09, 40.63, -73.80, 40.88)  # same as scripts/build_map.py
CACHE = ".cache/places.parquet"
NYC = "public/data/nyc.json"
DIRECTORY = "public/data/directory.tsv"
DISCOVER = "public/data/discover.json"
JEN = "src/data/places.json"
PER_REGION_GROUP = 3  # Discover sample size per neighbourhood per category

# Overture taxonomy "primary" (without the _restaurant suffix) -> our group key (src/lib/places.ts GROUPS)
TAXO = {}
for group, keys in {
    "japanese": "japanese sushi ramen izakaya udon_noodles teppanyaki yakitori japanese_curry",
    "korean": "korean korean_bbq",
    "chinese": "chinese dim_sum dumpling cantonese szechuan shanghainese hong_kong_style_cafe hot_pot",
    "taiwanese": "taiwanese",
    "thai": "thai",
    "vietnamese": "vietnamese pho",
    "asian": "asian asian_fusion pan_asian filipino malaysian indonesian burmese singaporean poke",
    "indian": "indian bangladeshi nepalese pakistani himalayan_nepalese sri_lankan",
    "middle-eastern": "middle_eastern lebanese turkish falafel halal persian moroccan afghani israeli egyptian "
                      "mediterranean kebab georgian uzbek",
    "greek": "greek",
    "italian": "italian",
    "pizza": "pizza",
    "french": "french bistro",
    "spanish": "spanish tapas_bar",
    "mexican": "mexican taco texmex",
    "latin": "latin_american dominican colombian peruvian cuban ecuadorian salvadoran puerto_rican brazilian "
             "argentine venezuelan guatemalan south_american",
    "caribbean": "caribbean jamaican haitian trinidadian",
    "african": "african ethiopian senegalese nigerian ghanaian",
    "american": "american burger diner barbecue steakhouse southern_american soul_food chicken chicken_wings "
                "hot_dog comfort_food cajun_and_creole new_american bar_and_grill gastropub",
    "seafood": "seafood fish_and_chips oyster_bar",
    "vegetarian": "vegetarian vegan salad_bar health_food",
    "bakery": "bakery dessert_shop ice_cream_shop donut_shop cupcake_shop gelato_shop bagel_shop "
              "frozen_yogurt_shop chocolatier patisserie_cake_shop",
    "cafes": "coffee_shop cafe tea_room bubble_tea_shop smoothie_juice_bar",
    "bars": "bar cocktail_bar wine_bar pub irish_pub sports_bar beer_bar beer_garden speakeasy dive_bar whiskey_bar",
    "museums": "museum art_museum history_museum childrens_museum science_museum contemporary_art_museum "
               "design_museum art_gallery",
    "parks": "park botanical_garden garden dog_park",
    "waterfront": "pier beach marina boardwalk",
    "landmarks": "monument landmark_and_historical_building tourist_attraction memorial_park observatory",
    "markets": "farmers_market flea_market public_market market night_market food_court",
    "ferries": "ferry_service ferry_terminal boat_tour",
    "shows": "music_venue theatre_venue comedy_club jazz_and_blues_venue movie_theater performing_arts_theater "
             "karaoke_venue concert_hall",
}.items():
    for k in keys.split():
        TAXO[k] = group

# Extra categories that are worth finding in search even if they don't belong to a group.
SEARCHABLE_BASIC = {
    "restaurant", "casual_eatery", "fast_food_restaurant", "cafe", "coffee_shop", "bar", "food_and_beverage_store",
    "shopping", "fashion_and_apparel_store", "specialty_store", "flowers_and_gifts_store", "hotel", "lodging",
    "museum", "park", "art_gallery", "theatre_venue", "music_venue", "movie_theater", "bookstore",
    "books_music_and_video_store", "personal_care_and_beauty_store", "arts_and_entertainment", "gym",
    "sport_or_fitness_facility", "historic_site", "monument", "attraction", "landmark", "beach", "pier",
    "non_alcoholic_beverage_venue", "alcoholic_beverage_venue", "comedy_club", "farmers_market", "market",
}


def group_of(taxonomy):
    if not taxonomy:
        return None
    p = taxonomy.get("primary") or ""
    return TAXO.get(p) or TAXO.get(re.sub(r"_restaurant$", "", p))


def address_of(addrs):
    if not addrs:
        return ""
    a = addrs[0]
    parts = [a.get("freeform"), a.get("locality")]
    return ", ".join(x for x in parts if x)


def load_regions():
    """Clickable areas from public/data/nyc.json as shapely shapes, for 'which neighbourhood is this in'."""
    from shapely.geometry import Polygon, MultiPolygon
    from shapely.strtree import STRtree
    d = json.load(open(NYC))
    w0, s0 = d["bbox"][0], d["bbox"][1]

    def ring(e):
        pts, x, y = [], 0, 0
        for i in range(0, len(e), 2):
            x += e[i]; y += e[i + 1]
            pts.append((w0 + x / 1e5, s0 + y / 1e5))
        return pts
    shapes, ids = [], []
    for r in d["regions"]:
        polys = [Polygon(ring(p[0]), [ring(h) for h in p[1:]]) for p in r["rings"] if len(p[0]) >= 6]
        if polys:
            shapes.append(MultiPolygon(polys).buffer(0))
            ids.append(r["id"])
    tree = STRtree(shapes)

    def find(lon, lat):
        from shapely.geometry import Point
        pt = Point(lon, lat)
        for i in tree.query(pt, predicate="intersects"):
            return ids[i]
        # just off the shoreline: nearest area within ~60 m
        i = tree.query_nearest(pt, max_distance=0.0008)
        return ids[i[0]] if len(i) else None
    return find


def fetch():
    import pyarrow.dataset as ds, pyarrow.fs as pfs, pyarrow.compute as pc, pyarrow.parquet as pq
    fs = pfs.S3FileSystem(anonymous=True, region="us-west-2")
    W, S, E, N = BBOX
    b = lambda k: pc.field(("bbox", k))
    f = (b("xmax") > W) & (b("xmin") < E) & (b("ymax") > S) & (b("ymin") < N)
    d = ds.dataset(f"overturemaps-us-west-2/release/{RELEASE}/theme=places/type=place", filesystem=fs, format="parquet")
    cols = ["id", "geometry", "confidence", "websites", "socials", "phones", "addresses", "names",
            "operating_status", "basic_category", "taxonomy", "brand"]
    t = d.to_table(columns=cols, filter=f)
    os.makedirs(os.path.dirname(CACHE), exist_ok=True)
    pq.write_table(t, CACHE)
    print(f"{t.num_rows} places", file=sys.stderr)


def overture():
    import pyarrow.parquet as pq
    from shapely import wkb
    find = load_regions()
    cols = ["id", "geometry", "confidence", "websites", "socials", "phones", "addresses", "names",
            "operating_status", "basic_category", "taxonomy", "brand"]
    rows = pq.read_table(CACHE, columns=cols).to_pylist()
    directory, candidates, seen = [], {}, set()
    for r in rows:
        name = ((r["names"] or {}).get("primary") or "").strip().strip('"').strip()
        conf = r["confidence"] or 0
        if not name or not r["basic_category"] or conf < 0.6 or r["operating_status"] in ("permanently_closed", "temporarily_closed"):
            continue
        group = group_of(r["taxonomy"])
        if not group and r["basic_category"] not in SEARCHABLE_BASIC:
            continue
        g = wkb.loads(r["geometry"])
        lon, lat = round(g.x, 6), round(g.y, 6)
        addr = address_of(r["addresses"])
        key = (name.lower(), addr.lower())
        if key in seen:
            continue
        seen.add(key)
        region = find(lon, lat) or ""
        directory.append([name, addr, lon, lat, group or "", region])
        # Discover sample: real, well-documented places only
        # (chains are left out: they're everywhere and easy to find anyway)
        if group and region and conf >= 0.9 and (r["websites"] or r["socials"]) and addr and not r["brand"]:
            candidates.setdefault((region, group), []).append((conf, {
                "id": "ov-" + r["id"][:12], "name": name, "address": addr, "lon": lon, "lat": lat,
                "region": region, "group": group, "source": "discover"}))
    discover = []
    for items in candidates.values():
        items.sort(key=lambda t: -t[0])
        discover += [p for _, p in items[:PER_REGION_GROUP]]
    directory.sort(key=lambda r: r[0].lower())
    # one place per line: name, address, lon, lat, group, area (tab separated; ~2 MB gzipped)
    clean = lambda t: t.replace("\t", " ").replace("\n", " ")
    with open(DIRECTORY, "w", encoding="utf-8") as fh:
        fh.write(f"# Overture Maps places, release {RELEASE} (CDLA-Permissive-2.0)\n")
        for n, a, lon, lat, g, reg in directory:
            a = re.sub(r", (New York|Brooklyn|Queens)$", r", \1", a)
            fh.write(f"{clean(n)}\t{clean(a)}\t{lon:.5f}\t{lat:.5f}\t{g}\t{reg}\n")
    write_discover(discover, keep_csv=True)
    print(f"directory: {len(directory)} places · discover: {len(discover)} places", file=sys.stderr)


def write_discover(places, keep_csv=False):
    old = json.load(open(DISCOVER))["places"] if os.path.exists(DISCOVER) else []
    if keep_csv:  # keep rows that came from your own CSV imports
        places = places + [p for p in old if p.get("imported")]
    with open(DISCOVER, "w") as fh:
        json.dump({"note": "Discover = open data / imported lists. Not reviewed or endorsed.", "places": places},
                  fh, separators=(",", ":"), ensure_ascii=False)


COORDS = [re.compile(r"@(-?\d+\.\d+),(-?\d+\.\d+)"), re.compile(r"!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)"),
          re.compile(r"[?&](?:q|query|ll)=(-?\d+\.\d+),\s*(-?\d+\.\d+)")]


def coords_from_link(link):
    for rx in COORDS[1:] + COORDS[:1]:  # the !3d!4d pin is more exact than the @ map centre
        m = rx.search(link or "")
        if m:
            return float(m.group(1)), float(m.group(2))
    return None


def import_csv(path, as_jen):
    find = load_regions()
    slug = lambda t: re.sub(r"[^a-z0-9]+", "-", t.lower()).strip("-")
    out, skipped = [], 0
    for row in csv.DictReader(open(path, newline="", encoding="utf-8-sig")):
        row = {k.strip().lower(): (v or "").strip() for k, v in row.items() if k}
        name = row.get("name")
        lat, lon = row.get("lat"), row.get("lon") or row.get("lng")
        ll = (float(lat), float(lon)) if lat and lon else coords_from_link(row.get("link"))
        if not name or not ll:
            skipped += 1
            print(f"  skipped (needs a name and lat/lon or a long Google Maps link): {row}", file=sys.stderr)
            continue
        p = {"id": slug(name)[:40], "name": name, "address": row.get("address", ""), "lat": ll[0], "lon": ll[1],
             "region": find(ll[1], ll[0]) or "", "group": row.get("group") or "landmarks",
             "source": "jen" if as_jen else "discover"}
        if row.get("link"):
            p["link"] = row["link"]
        if row.get("note"):
            p["note"] = row["note"]
        if not as_jen:
            p["imported"] = True
        out.append(p)
    if as_jen:
        cur = json.load(open(JEN)) if os.path.exists(JEN) else []
        ids = {p["id"] for p in out}
        json.dump([p for p in cur if p["id"] not in ids] + out, open(JEN, "w"), indent=2, ensure_ascii=False)
    else:
        cur = json.load(open(DISCOVER))["places"] if os.path.exists(DISCOVER) else []
        ids = {p["id"] for p in out}
        write_discover([p for p in cur if p["id"] not in ids] + out)
    print(f"imported {len(out)} rows into {'Jen' + chr(39) + 's Picks' if as_jen else 'Discover'}, skipped {skipped}",
          file=sys.stderr)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("cmd", choices=["fetch", "overture", "csv"])
    ap.add_argument("file", nargs="?")
    ap.add_argument("--as", dest="as_", choices=["discover", "jen"], default="discover")
    a = ap.parse_args()
    if a.cmd == "fetch":
        fetch()
    elif a.cmd == "overture":
        overture()
    else:
        if not a.file:
            ap.error("give the CSV file: python scripts/import_places.py csv my-list.csv")
        import_csv(a.file, a.as_ == "jen")
