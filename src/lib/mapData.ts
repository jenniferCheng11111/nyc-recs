import type { LonLat } from './projection';

/** public/data/nyc.json (scripts/build_map.py): clickable areas and the baked tile grid. */
export interface Region {
  id: string;
  p: number; // label priority: 1 always, 2 mid zoom, 3 close up
  short: string;
  name: string;
  borough: string;
  nta: string[];
  label: LonLat;
  /** reaches the edge of the detailed art, where it fades out */
  edge?: boolean;
  rings: LonLat[][][];
}

export interface MapData {
  bbox: number[]; // W S E N of the detailed (tiled) area
  tiles: { size: number; x: [number, number]; y: [number, number] };
  sources: Record<string, string>;
  regions: Region[];
}

type Raw = Omit<MapData, 'regions'> & { regions: (Omit<Region, 'rings'> & { rings: number[][][] })[] };

export function decodeMapData(raw: Raw): MapData {
  const [w0, s0] = raw.bbox;
  const line = (e: number[]): LonLat[] => {
    const out: LonLat[] = [];
    let x = 0;
    let y = 0;
    for (let i = 0; i < e.length; i += 2) {
      x += e[i];
      y += e[i + 1];
      out.push([w0 + x / 1e5, s0 + y / 1e5]);
    }
    return out;
  };
  return { ...raw, regions: raw.regions.map((r) => ({ ...r, rings: r.rings.map((poly) => poly.map(line)) })) };
}
