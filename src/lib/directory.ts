/**
 * Free place search, no Google API:
 *  1) the local directory (public/data/directory.tsv, ~84k Overture places in the detailed map area), loaded the
 *     first time a search box opens;
 *  2) "Search wider": Photon (photon.komoot.io), a free OpenStreetMap search. It's a shared community service
 *     with a fair-use limit, so it only runs when someone presses the button, never on every keystroke.
 */
import type { Region } from './mapData';
import type { Place } from './places';

export interface Found {
  key: string;
  name: string;
  address: string;
  lon: number;
  lat: number;
  group: string; // '' if unknown
  region: string; // '' if outside the clickable areas
  from: 'directory' | 'osm';
}

let directory: Promise<Found[]> | null = null;

export function loadDirectory(): Promise<Found[]> {
  directory ??= fetch(`${import.meta.env.BASE_URL}data/directory.tsv`)
    .then((r) => (r.ok ? r.text() : Promise.reject(r.status)))
    .then((t) =>
      t.split('\n').flatMap((line, i) => {
        if (!line || line.startsWith('#')) return [];
        const [name, address, lon, lat, group, region] = line.split('\t');
        return [{ key: `d${i}`, name, address, lon: +lon, lat: +lat, group, region, from: 'directory' as const }];
      }),
    )
    .catch((e) => {
      directory = null; // allow a retry
      throw e;
    });
  return directory;
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’'`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** Every word must appear in the name or address; names that start with the query rank first. */
export function searchDirectory(all: Found[], query: string, limit = 25): Found[] {
  const q = norm(query);
  if (q.length < 2) return [];
  const words = q.split(' ');
  const scored: [number, Found][] = [];
  for (const f of all) {
    const n = norm(f.name);
    const hay = n + ' ' + norm(f.address);
    if (!words.every((w) => hay.includes(w))) continue;
    const score = n === q ? 0 : n.startsWith(q) ? 1 : n.includes(q) ? 2 : words.every((w) => n.includes(w)) ? 3 : 4;
    scored.push([score + (f.group ? 0 : 0.5), f]);
  }
  return scored
    .sort((a, b) => a[0] - b[0] || a[1].name.length - b[1].name.length)
    .slice(0, limit)
    .map((s) => s[1]);
}

interface PhotonFeature {
  geometry: { coordinates: [number, number] };
  properties: Record<string, string | undefined>;
}

/** OpenStreetMap search via Photon, biased to New York. */
export async function searchWider(query: string, regions: Region[]): Promise<Found[]> {
  const url =
    'https://photon.komoot.io/api/?limit=10&lang=en&lat=40.75&lon=-73.95&bbox=-74.6,40.4,-73.4,41.2&q=' +
    encodeURIComponent(query.trim());
  const r = await fetch(url);
  if (!r.ok) throw new Error(`search failed (${r.status})`);
  const data: { features: PhotonFeature[] } = await r.json();
  return data.features
    .filter((f) => f.properties.name)
    .map((f, i) => {
      const p = f.properties;
      const [lon, lat] = f.geometry.coordinates;
      const street = [p.housenumber, p.street].filter(Boolean).join(' ');
      const address = [street, p.district ?? p.city, p.state === 'New York' ? 'NY' : p.state].filter(Boolean).join(', ');
      return { key: `o${i}`, name: p.name!, address, lon, lat, group: '', region: regionAt(regions, lon, lat), from: 'osm' as const };
    });
}

/** Which clickable area contains this point ('' if none). */
export function regionAt(regions: Region[], lon: number, lat: number): string {
  for (const r of regions)
    for (const poly of r.rings) {
      let inside = false;
      poly.forEach((ring, k) => {
        let hit = false;
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
          const [xi, yi] = ring[i];
          const [xj, yj] = ring[j];
          if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) hit = !hit;
        }
        if (hit) inside = k === 0 ? true : false;
      });
      if (inside) return r.id;
    }
  return '';
}

let discover: Promise<Place[]> | null = null;

/** Discover places (open data, not reviewed), loaded the first time the Discover filter is used. */
export function loadDiscover(): Promise<Place[]> {
  discover ??= fetch(`${import.meta.env.BASE_URL}data/discover.json`)
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then((d: { places: Place[] }) => d.places.map((p) => ({ ...p, source: 'discover' as const })))
    .catch((e) => {
      discover = null;
      throw e;
    });
  return discover;
}
