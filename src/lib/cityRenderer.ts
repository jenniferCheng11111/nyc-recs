import { heightPx, project, type LonLat, type Pt } from './projection';

/**
 * Draws one baked map tile from real geography (scripts/build_map.py writes the tile data,
 * scripts/bake_tiles.mjs runs this in a headless browser and saves the images). Every random
 * detail is keyed to world-pixel coordinates, so neighbouring tiles join seamlessly.
 */
export interface TileData {
  water: LonLat[][][];
  landuse: { k: string; p: LonLat[][] }[];
  woods: LonLat[][][];
  trees: LonLat[];
  roads: { w: number; bridge?: string; pts: LonLat[] }[];
  buildings: { h: number; r: LonLat[] }[];
}

type Enc = number[];
export interface RawTileData {
  origin: LonLat; // SW reference for the delta-encoded ints (1e-5 degrees)
  water: Enc[][];
  landuse: { k: string; p: Enc[] }[];
  woods: Enc[][];
  trees: number[];
  roads: { w: number; bridge?: string; pts: Enc }[];
  buildings: number[][];
}

export function decodeTile(raw: RawTileData): TileData {
  const [w0, s0] = raw.origin;
  const line = (e: Enc, start = 0): LonLat[] => {
    const out: LonLat[] = [];
    let x = 0;
    let y = 0;
    for (let i = start; i < e.length; i += 2) {
      x += e[i];
      y += e[i + 1];
      out.push([w0 + x / 1e5, s0 + y / 1e5]);
    }
    return out;
  };
  const poly = (rings: Enc[]) => rings.map((r) => line(r));
  const trees: LonLat[] = [];
  for (let i = 0; i < raw.trees.length; i += 2) trees.push([w0 + raw.trees[i] / 1e5, s0 + raw.trees[i + 1] / 1e5]);
  return {
    water: raw.water.map(poly),
    landuse: raw.landuse.map((l) => ({ k: l.k, p: poly(l.p) })),
    woods: raw.woods.map(poly),
    trees,
    roads: raw.roads.map((r) => ({ w: r.w, bridge: r.bridge, pts: line(r.pts) })),
    buildings: raw.buildings.map((b) => ({ h: b[0], r: line(b, 1) })),
  };
}

// Palette — tuned against references/main-ui.png.
const C = {
  land: '#b5ab88',
  street: '#dcd6c4',
  streetEdge: '#8c856f',
  water: '#2f6fa8',
  waterDark: '#22568a',
  waterLight: '#5f9fd2',
  foam: '#a8d0ea',
  shore: '#7d7258',
  park: '#6f9a45',
  grass: '#80a752',
  garden: '#78a04b',
  pitch: '#5e9443',
  plaza: '#d8ceb0',
  lot: '#b5a27c',
  rail: '#9a917a',
  wood: '#557f37',
};

const LANDUSE_FILL: Record<string, string> = {
  park: C.park, grass: C.grass, garden: C.garden, pitch: C.pitch,
  plaza: C.plaza, lot: C.lot, rail: C.rail,
};

// Façade palettes: [wall lit, wall shade, roof, window, window-lit]
const BRICK = [
  ['#c0603f', '#8a4232', '#9a8e7a', '#4e2c24', '#f2d892'],
  ['#d07a4c', '#98543a', '#a8705a', '#5a3526', '#f4e0a0'],
  ['#b04c3a', '#7c3228', '#8a7f70', '#45241e', '#f2d892'],
  ['#ddb37e', '#a88456', '#c9a074', '#6b5436', '#f6e6b0'],
  ['#ead6a4', '#b9a072', '#b7ae98', '#6d6350', '#f6e6b0'],
  ['#c98d5e', '#97653f', '#7f9a92', '#5a3f2a', '#f4e0a0'],
  ['#a86a52', '#7a4a3a', '#5f8a86', '#4a2e24', '#f4e0a0'],
  ['#e2c9a0', '#b09670', '#c46a4e', '#6b5a43', '#f6e6b0'],
];
const STONE = [
  ['#c9c3b0', '#9c968a', '#aaa596', '#4f5a66', '#f3e7b4'],
  ['#b9b4a6', '#8d897e', '#9f9b8f', '#46525e', '#f3e7b4'],
  ['#d8cfb8', '#a9a08b', '#b8b09c', '#55606a', '#f6e9bb'],
];
const GLASS = [
  ['#6b9fd0', '#3f6f9e', '#a8c4da', '#cfe6f6', '#f4f0c8'],
  ['#5a8cc0', '#355f8c', '#93b2cc', '#bcdaf0', '#f4f0c8'],
  ['#7fb0c8', '#4d7f98', '#b4cdd8', '#e0f0f8', '#f4f0c8'],
  ['#4a78a8', '#2f527c', '#7f9cba', '#a9c9e6', '#f4f0c8'],
  ['#5fa3a0', '#3a6f6d', '#9cc5c0', '#cdeeea', '#f4f0c8'],
];

const TREE_GREEN = { hi: '#a6cc5e', mid: '#62a03e', lo: '#3d6f2b', trunk: '#6b4a2a' };
const TREE_BLOSSOM = { hi: '#fbd3e2', mid: '#eaa2bf', lo: '#c27396', trunk: '#6b4a2a' };

function hash(n: number): number {
  let x = (n | 0) ^ 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

function pathRings(ctx: CanvasRenderingContext2D, rings: Pt[][]) {
  for (const ring of rings) {
    ring.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
  }
}

function pointInRing([x, y]: Pt, ring: Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function bounds(ring: Pt[]) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of ring) {
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  return { x0, y0, x1, y1 };
}

const px = (ctx: CanvasRenderingContext2D, x: number, y: number, c: string, w = 1, h = 1) => {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
};

function drawTree(ctx: CanvasRenderingContext2D, x: number, y: number, big: boolean, pal = TREE_GREEN) {
  x = Math.round(x);
  y = Math.round(y);
  // ground shadow
  px(ctx, x - 1, y, 'rgba(30,40,20,0.35)', big ? 6 : 5, 2);
  px(ctx, x, y - 1, pal.trunk, 1, 2);
  if (big) {
    px(ctx, x - 2, y - 6, pal.lo, 6, 4);
    px(ctx, x - 1, y - 8, pal.lo, 4, 7);
    px(ctx, x - 2, y - 7, pal.mid, 5, 3);
    px(ctx, x - 1, y - 8, pal.mid, 3, 2);
    px(ctx, x - 1, y - 7, pal.hi, 2, 1);
    px(ctx, x - 2, y - 6, pal.hi, 1, 1);
  } else {
    px(ctx, x - 2, y - 5, pal.lo, 5, 3);
    px(ctx, x - 1, y - 6, pal.lo, 3, 5);
    px(ctx, x - 1, y - 5, pal.mid, 3, 2);
    px(ctx, x - 1, y - 5, pal.hi, 1, 1);
  }
}

interface Drawable {
  y: number;
  draw: () => void;
}

const ph = (x: number, y: number, salt = 0) => hash(Math.round(x) * 73856093 + Math.round(y) * 19349663 + salt);

/** Paints the world-pixel square [x0, x0+size) × [y0, y0+size) into the canvas. */
export function renderTile(canvas: HTMLCanvasElement, data: TileData, x0: number, y0: number, size: number) {
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.translate(-x0, -y0);
  const x1 = x0 + size;
  const y1 = y0 + size;
  const P = project;
  const proj = (rings: LonLat[][]) => rings.map((r) => r.map(P));
  const layer = () => {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d')!;
    g.translate(-x0, -y0);
    return [c, g] as const;
  };

  // 1. Ground with fine paving noise
  ctx.fillStyle = C.land;
  ctx.fillRect(x0, y0, size, size);
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      const h = ph(x, y, 1);
      if (h < 0.03) px(ctx, x, y, h < 0.015 ? '#b8ad89' : '#cdc3a2');
    }

  // 2. Streets: dark edge then light surface (drawn before parks so parks read as blocks)
  const roads = data.roads.filter((r) => !r.bridge).map((r) => ({ w: r.w, pts: r.pts.map(P) }));
  ctx.lineJoin = 'round';
  ctx.lineCap = 'square';
  for (const pass of [0, 1]) {
    for (const r of roads) {
      ctx.beginPath();
      r.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.strokeStyle = pass ? C.street : C.streetEdge;
      ctx.lineWidth = r.w + (pass ? 0 : 2);
      ctx.stroke();
    }
  }

  // 3. Land use (parks, lawns, plazas…) with dithered texture on a world-aligned grid
  const parkRings: Pt[][] = [];
  for (const lu of data.landuse) {
    const rings = proj(lu.p);
    ctx.beginPath();
    pathRings(ctx, rings);
    ctx.fillStyle = LANDUSE_FILL[lu.k] ?? C.grass;
    ctx.fill('evenodd');
    const b = bounds(rings[0]);
    const by0 = Math.max(b.y0, y0 - 2);
    const by1 = Math.min(b.y1, y1 + 2);
    const bx0 = Math.max(b.x0, x0 - 3);
    const bx1 = Math.min(b.x1, x1 + 3);
    if (lu.k === 'park' || lu.k === 'grass' || lu.k === 'garden') {
      ctx.save();
      ctx.clip('evenodd');
      for (let y = Math.floor(by0 / 2) * 2; y < by1; y += 2) {
        for (let x = Math.floor(bx0 / 3) * 3 + (y % 4 ? 1 : 0); x < bx1; x += 3) {
          const h = ph(x, y, 2);
          if (h < 0.18) px(ctx, x, y, '#5a8636');
          else if (h > 0.9) px(ctx, x, y, '#97bd62');
        }
      }
      ctx.restore();
      if (lu.k === 'park' || lu.k === 'garden') parkRings.push(rings[0]);
    }
    if (lu.k === 'rail') {
      ctx.save();
      ctx.clip('evenodd');
      ctx.strokeStyle = '#6a604f';
      ctx.lineWidth = 1;
      for (let y = Math.floor((by0 - (bx1 - bx0)) / 3) * 3; y < by1 + 10; y += 3) {
        ctx.beginPath();
        ctx.moveTo(bx0, y + (bx1 - bx0) * 0.25);
        ctx.lineTo(bx1, y);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  for (const w of data.woods) {
    ctx.beginPath();
    pathRings(ctx, proj(w));
    ctx.fillStyle = C.wood;
    ctx.fill('evenodd');
  }

  // 4. Water on its own layer so ripples and shore foam stay inside it
  const [wc, w] = layer();
  w.beginPath();
  for (const poly of data.water) pathRings(w, proj(poly));
  w.fillStyle = C.water;
  w.fill('evenodd');
  w.globalCompositeOperation = 'source-atop';
  for (let y = Math.floor(y0 / 3) * 3; y < y1; y += 3) {
    for (let x = Math.floor(x0 / 8) * 8 + ((y / 3) % 2 ? 0 : 4); x < x1; x += 8) {
      const h = ph(x, y, 3);
      if (h < 0.35) {
        w.fillStyle = C.waterLight;
        w.fillRect(x, y, 2 + Math.floor(h * 8), 1);
      } else if (h > 0.75) {
        w.fillStyle = C.waterDark;
        w.fillRect(x + 2, y + 1, 3, 1);
      }
    }
  }
  w.beginPath();
  for (const poly of data.water) pathRings(w, proj(poly));
  w.strokeStyle = C.foam;
  w.lineWidth = 3;
  w.stroke();
  w.strokeStyle = C.waterLight;
  w.lineWidth = 6;
  w.globalAlpha = 0.35;
  w.stroke();
  w.globalAlpha = 1;
  ctx.beginPath();
  for (const poly of data.water) pathRings(ctx, proj(poly));
  ctx.lineWidth = 5;
  ctx.strokeStyle = C.shore;
  ctx.stroke();
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(wc, 0, 0);
  ctx.restore();

  // 5. Building shadows (one opaque layer, composited at partial alpha)
  const buildings = data.buildings.map((b) => {
    const pts = b.r.map(P);
    const i = Math.floor(ph(pts[0][0], pts[0][1], 4) * 1e9);
    const seed = hash(i + 17);
    const metres = b.h > 0 ? b.h : 7 + Math.floor(seed * 4) * 3.3;
    return { pts, hp: Math.max(2, Math.round(heightPx(metres))), metres, seed, i };
  });
  const [sc, s] = layer();
  s.fillStyle = '#1f2a18';
  for (const b of buildings) {
    const dx = b.hp * 0.55;
    const dy = b.hp * 0.12;
    for (let t = 0; t <= 1.001; t += 0.25) {
      s.beginPath();
      b.pts.forEach(([x, y], k) => (k ? s.lineTo(x + dx * t, y + dy * t) : s.moveTo(x + dx * t, y + dy * t)));
      s.fill();
    }
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 0.3;
  ctx.drawImage(sc, 0, 0);
  ctx.restore();

  // 6. Trees + buildings, painted back (north) to front (south)
  const items: Drawable[] = [];
  for (const t of data.trees) {
    const [x, y] = P(t);
    const pal = ph(x, y, 5) < 0.1 ? TREE_BLOSSOM : TREE_GREEN;
    items.push({ y, draw: () => drawTree(ctx, x, y, ph(x, y, 6) > 0.5, pal) });
  }
  // illustrative extra canopy inside mapped parks, on a jittered world grid
  for (const ring of parkRings) {
    const b = bounds(ring);
    const G = 7;
    for (let gy = Math.floor(Math.max(b.y0, y0 - 12) / G) * G; gy < Math.min(b.y1, y1 + 12); gy += G)
      for (let gx = Math.floor(Math.max(b.x0, x0 - 8) / G) * G; gx < Math.min(b.x1, x1 + 8); gx += G) {
        if (ph(gx, gy, 7) > 0.6) continue;
        const p: Pt = [gx + Math.floor(ph(gx, gy, 8) * G), gy + Math.floor(ph(gx, gy, 9) * G)];
        if (!pointInRing(p, ring)) continue;
        const pal = ph(gx, gy, 10) < 0.08 ? TREE_BLOSSOM : TREE_GREEN;
        items.push({ y: p[1], draw: () => drawTree(ctx, p[0], p[1], ph(gx, gy, 11) > 0.4, pal) });
      }
  }
  // illustrative street trees along residential streets (the real ones are sparse)
  for (const r of data.roads) {
    if (r.w !== 2 || r.bridge) continue;
    const pts = r.pts.map(P);
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1];
      const [bx, by] = pts[i];
      const len = Math.hypot(bx - ax, by - ay);
      if (len < 1) continue;
      const nx = -(by - ay) / len;
      const ny = (bx - ax) / len;
      for (let d = 3; d < len - 2; d += 5) {
        const x = ax + ((bx - ax) * d) / len;
        const y = ay + ((by - ay) * d) / len;
        if (x < x0 - 10 || x > x1 + 10 || y < y0 - 10 || y > y1 + 12) continue;
        if (ph(x, y, 12) > 0.65) continue;
        const side = ph(x, y, 13) < 0.5 ? -3 : 3;
        const pal = ph(x, y, 14) < 0.07 ? TREE_BLOSSOM : TREE_GREEN;
        const tx = x + nx * side;
        const ty = y + ny * side;
        items.push({ y: ty, draw: () => drawTree(ctx, tx, ty, false, pal) });
      }
    }
  }
  for (const b of buildings) {
    const yMax = Math.max(...b.pts.map((p) => p[1]));
    items.push({ y: yMax, draw: () => drawBuilding(ctx, b) });
  }
  items.sort((a, b) => a.y - b.y);
  for (const it of items) it.draw();

  // 7. Bridge decks over everything at ground level
  for (const r of data.roads.filter((r) => r.bridge)) drawBridge(ctx, r.pts.map(P), r.w);

  // 8. Decorative boats (illustrative, not live vessel positions)
  for (const [ll, flip] of BOATS) {
    const [x, y] = P(ll);
    if (x > x0 - 30 && x < x1 + 30 && y > y0 - 30 && y < y1 + 30) drawBoat(ctx, x, y, flip);
  }
}

const BOATS: [LonLat, boolean][] = [
  [[-74.0195, 40.7245], false],
  [[-74.0300, 40.6950], true],
  [[-73.9652, 40.7445], false],
  [[-73.9668, 40.7372], true],
  [[-73.9598, 40.7535], true],
];

function drawBoat(ctx: CanvasRenderingContext2D, x: number, y: number, flip: boolean) {
  const rows = [
    '......kk......',
    '....kkWWkk....',
    '..kkWBWBWBkk..',
    'kkWWWWWWWWWWkk',
    '.kWWWWWWWWWWk.',
    '..kRRRRRRRRk..',
    '...kkkkkkkk...',
  ];
  const colors: Record<string, string> = { k: '#2a2e33', W: '#f6f3ea', B: '#3d6ea8', R: '#b94f52' };
  const ox = Math.round(x) - 7;
  const oy = Math.round(y) - 7;
  // wake
  for (let i = 0; i < 12; i++) px(ctx, ox + (flip ? 14 + i : -i - 1), oy + 5 + (i % 3 === 0 ? 1 : 0), i % 2 ? '#a8d0ea' : '#e8f4fb', 1, 1);
  rows.forEach((row, ry) =>
    [...row].forEach((ch, rx) => {
      if (ch !== '.') px(ctx, ox + (flip ? 13 - rx : rx), oy + ry, colors[ch]);
    }),
  );
}

function drawBuilding(
  ctx: CanvasRenderingContext2D,
  b: { pts: Pt[]; hp: number; metres: number; seed: number; i: number },
) {
  const { pts, hp, metres, seed } = b;
  const pal =
    metres > 70
      ? GLASS[Math.floor(seed * GLASS.length)]
      : metres > 30
        ? seed < 0.45
          ? GLASS[Math.floor(seed * 7) % GLASS.length]
          : STONE[Math.floor(seed * 11) % STONE.length]
        : seed < 0.15
          ? STONE[Math.floor(seed * 13) % STONE.length]
          : BRICK[Math.floor(seed * 37) % BRICK.length];
  const [lit, shade, roof, win, winLit] = pal;
  const n = pts.length;
  let cx = 0;
  let cy = 0;
  for (const [x, y] of pts) {
    cx += x;
    cy += y;
  }
  cx /= n;
  cy /= n;
  const glass = GLASS.includes(pal);

  // walls facing the viewer
  for (let k = 0; k < n; k++) {
    const a = pts[k];
    const c = pts[(k + 1) % n];
    const dx = c[0] - a[0];
    const dy = c[1] - a[1];
    let nx = dy;
    let ny = -dx;
    const mx = (a[0] + c[0]) / 2 - cx;
    const my = (a[1] + c[1]) / 2 - cy;
    if (nx * mx + ny * my < 0) {
      nx = -nx;
      ny = -ny;
    }
    if (ny <= 0) continue;
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(c[0], c[1]);
    ctx.lineTo(c[0], c[1] - hp);
    ctx.lineTo(a[0], a[1] - hp);
    ctx.closePath();
    ctx.fillStyle = nx > 0 ? shade : lit;
    ctx.fill();
    if (hp >= 3) {
      px(ctx, a[0], a[1] - hp, 'rgba(40,28,20,0.35)', 1, hp);
    }
    // windows
    const len = Math.hypot(dx, dy);
    if (hp >= 4 && len >= 3) {
      const ux = dx / len;
      const uy = dy / len;
      const stepX = glass ? 2 : 2;
      const stepY = glass ? 2 : 3;
      for (let s = 1; s < len - 1; s += stepX) {
        for (let v = 2; v < hp - 1; v += stepY) {
          const h = hash(b.i * 7919 + Math.round(s) * 131 + v);
          const color = h < 0.07 ? winLit : nx > 0 ? shadeOf(win) : win;
          px(ctx, a[0] + ux * s, a[1] + uy * s - v, color);
        }
      }
    }
    // dark crease at the base
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(c[0], c[1]);
    ctx.strokeStyle = 'rgba(40,30,20,0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // roof
  ctx.beginPath();
  pts.forEach(([x, y], k) => (k ? ctx.lineTo(x, y - hp) : ctx.moveTo(x, y - hp)));
  ctx.closePath();
  ctx.fillStyle = roof;
  ctx.fill();
  ctx.strokeStyle = 'rgba(35,30,22,0.55)';
  ctx.lineWidth = 1;
  ctx.stroke();

  const rb = bounds(pts);
  const roofW = rb.x1 - rb.x0;
  // rooftop details: NYC water tanks on mid-rises, mechanical boxes on towers
  if (metres >= 15 && metres < 70 && roofW > 7 && seed > 0.55) {
    const x = Math.round(cx - 1);
    const y = Math.round(cy - hp - 2);
    px(ctx, x - 1, y + 3, 'rgba(30,25,20,0.4)', 4, 1);
    px(ctx, x, y + 1, '#5a3f2a', 1, 2);
    px(ctx, x + 2, y + 1, '#5a3f2a', 1, 2);
    px(ctx, x, y - 3, '#8a5a36', 3, 4);
    px(ctx, x, y - 3, '#a8734a', 1, 4);
    px(ctx, x, y - 4, '#4b3324', 3, 1);
  } else if (metres >= 70 && roofW > 6) {
    px(ctx, Math.round(cx - 2), Math.round(cy - hp - 2), '#8d969c', 4, 2);
    px(ctx, Math.round(cx - 2), Math.round(cy - hp - 2), '#b8c2c8', 4, 1);
    if (metres > 150) px(ctx, Math.round(cx), Math.round(cy - hp - 7), '#6f7a80', 1, 5);
  }
}

function shadeOf(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.round(v * 0.78));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

function drawBridge(ctx: CanvasRenderingContext2D, pts: Pt[], w: number) {
  const E = 9; // deck elevation in px
  const line = (dy: number, color: string, width: number) => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y - dy) : ctx.moveTo(x, y - dy)));
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  };
  ctx.lineCap = 'butt';
  line(-2, 'rgba(20,40,60,0.35)', w + 2); // shadow on the water
  // piers every ~24px
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const seg = Math.hypot(x1 - x0, y1 - y0);
    for (let s = (24 - acc) % 24; s < seg; s += 24) {
      const x = x0 + ((x1 - x0) * s) / seg;
      const y = y0 + ((y1 - y0) * s) / seg;
      px(ctx, x - 1, y - E, '#6b5440', 3, E + 1);
      px(ctx, x - 1, y - E, '#8a6f55', 1, E + 1);
    }
    acc = (acc + seg) % 24;
  }
  line(E, '#5d4634', w + 2);
  line(E, '#b0a48a', w);
  line(E + 0.5, '#d7ccb0', 1);
  // steel truss above the deck
  line(E + 6, '#7c5f48', 1);
  acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const seg = Math.hypot(x1 - x0, y1 - y0);
    for (let s = (5 - acc) % 5; s < seg; s += 5) {
      const x = x0 + ((x1 - x0) * s) / seg;
      const y = y0 + ((y1 - y0) * s) / seg;
      px(ctx, x, y - E - 6, '#7c5f48', 1, 6);
    }
    acc = (acc + seg) % 5;
  }
}
