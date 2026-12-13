import { project, type LonLat } from './projection';

/** Low-detail New York State layer (public/data/region.json, scripts/build_region.py) for zoomed-out views. */
export interface RegionLabel {
  t: string;
  ll: LonLat;
  k: 'area' | 'borough' | 'city';
  p: number;
}

export interface RegionData {
  bbox: number[];
  unit: number;
  source: string;
  land: number[][][];
  city: number[][][];
  borders: number[][];
  labels: RegionLabel[];
}

/** World px per overview canvas px: the overview is drawn 64x coarser than the city. */
export const REGION_K = 64;

export function regionBounds(d: RegionData) {
  const [w, s, e, n] = d.bbox;
  const [x0, y0] = project([w, n]);
  const [x1, y1] = project([e, s]);
  return { x0, y0, x1, y1 };
}

function hash(n: number): number {
  let x = (n | 0) ^ 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

export function renderRegion(canvas: HTMLCanvasElement, d: RegionData) {
  const b = regionBounds(d);
  const W = Math.ceil((b.x1 - b.x0) / REGION_K);
  const H = Math.ceil((b.y1 - b.y0) / REGION_K);
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const [w0, s0] = d.bbox;
  const decode = (e: number[]) => {
    const pts: [number, number][] = [];
    let x = 0;
    let y = 0;
    for (let i = 0; i < e.length; i += 2) {
      x += e[i];
      y += e[i + 1];
      const [px, py] = project([w0 + x / d.unit, s0 + y / d.unit]);
      pts.push([(px - b.x0) / REGION_K, (py - b.y0) / REGION_K]);
    }
    return pts;
  };
  const path = (polys: number[][][]) => {
    ctx.beginPath();
    for (const poly of polys)
      for (const ring of poly) {
        decode(ring).forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.closePath();
      }
  };
  const dot = (x: number, y: number, c: string, w = 1) => {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, 1);
  };

  // Calm, flat colours that match the averaged tones of the detailed city tiles, with only a
  // light sprinkle of pixels so it reads as the same hand-drawn map from far away.
  ctx.fillStyle = '#3a74a8';
  ctx.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y += 4)
    for (let x = (y / 4) % 2 ? 0 : 6; x < W; x += 12) {
      const h = hash(x * 31 + y * 7717);
      if (h < 0.12) dot(x, y, '#5a92c4', 2 + Math.floor(h * 20));
    }

  // shoreline foam, then land
  path(d.land);
  ctx.strokeStyle = 'rgba(168,208,234,0.7)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#7c9f52';
  ctx.fill('evenodd');

  // soft woodland texture
  ctx.save();
  ctx.clip('evenodd');
  for (let y = 0; y < H; y += 2)
    for (let x = y % 4 ? 1 : 0; x < W; x += 2) {
      const h = hash(x * 7919 + y * 104729);
      if (h < 0.1) dot(x, y, '#6f9449');
      else if (h > 0.97) dot(x, y, '#8cb062');
    }
  ctx.restore();

  // city areas: the muted rooftop brown of the detailed tiles
  path(d.city);
  ctx.fillStyle = '#8f8669';
  ctx.fill('evenodd');
  ctx.save();
  ctx.clip('evenodd');
  for (let y = 0; y < H; y += 2)
    for (let x = 0; x < W; x += 2) {
      const h = hash(x * 131 + y * 9173);
      if (h < 0.08) dot(x, y, '#9d6a52');
      else if (h > 0.95) dot(x, y, '#a49c80');
    }
  ctx.restore();

  // state borders: dashed gold
  ctx.setLineDash([3, 2]);
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(245,231,196,0.8)';
  for (const ring of d.borders) {
    ctx.beginPath();
    decode(ring).forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  }
  ctx.setLineDash([]);
}
