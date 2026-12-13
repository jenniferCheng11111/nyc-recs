/** Tile baker entry (bake.html), driven by scripts/bake_tiles.mjs in a headless browser. */
import { decodeTile, renderTile, type RawTileData } from './lib/cityRenderer';
import { TILE } from './lib/projection';

const MID = 4; // the mid-zoom overview image is drawn at 1/4 scale
let mid: HTMLCanvasElement | null = null;
let midTx0 = 0;
let midTy0 = 0;

declare global {
  interface Window {
    startMid: (tx0: number, ty0: number, cols: number, rows: number) => void;
    bakeTile: (raw: RawTileData, tx: number, ty: number) => string;
    finishMid: () => string;
  }
}

window.startMid = (tx0, ty0, cols, rows) => {
  mid = document.createElement('canvas');
  mid.width = (cols * TILE) / MID;
  mid.height = (rows * TILE) / MID;
  midTx0 = tx0;
  midTy0 = ty0;
};

window.bakeTile = (raw, tx, ty) => {
  const c = document.createElement('canvas');
  renderTile(c, decodeTile(raw), tx * TILE, ty * TILE, TILE);
  if (mid) {
    const g = mid.getContext('2d')!;
    g.imageSmoothingQuality = 'high';
    g.drawImage(c, ((tx - midTx0) * TILE) / MID, ((ty - midTy0) * TILE) / MID, TILE / MID, TILE / MID);
  }
  return c.toDataURL('image/webp', 1);
};

window.finishMid = () => mid!.toDataURL('image/webp', 0.9);
