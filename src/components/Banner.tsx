import { useEffect, useRef } from 'react';

/**
 * Original pixel-art landscape banner, generated from a seed so every area gets its
 * own skyline. Illustrative only, not a photo of the place.
 */
const W = 160;
const H = 56;

function rng(seed: number) {
  let s = seed * 9301 + 49297;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

export function Banner({ seed, label }: { seed: number; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const g = c.getContext('2d')!;
    const r = rng(seed);
    const rect = (x: number, y: number, w: number, h: number, col: string) => {
      g.fillStyle = col;
      g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    };
    // sky bands
    const sky = ['#4f95d6', '#5da2dd', '#6cafe4', '#7dbbe9', '#93c8ee', '#a9d5f2'];
    sky.forEach((col, i) => rect(0, i * 7, W, 7, col));
    // clouds
    for (let i = 0; i < 5; i++) {
      const x = r() * W;
      const y = 3 + r() * 14;
      const w = 10 + r() * 14;
      rect(x, y + 2, w, 3, '#ffffff');
      rect(x + 3, y, w - 7, 2, '#ffffff');
      rect(x + 1, y + 5, w - 2, 1, '#d6e8f5');
    }
    const ground = 44;
    // distant skyline
    for (let x = 0; x < W; ) {
      const w = 4 + r() * 7;
      const h = 8 + r() * 12;
      rect(x, ground - h, w, h, '#9fb3c4');
      x += w;
    }
    // main towers
    const towerCols = [
      ['#4e7fae', '#86b3d8', '#2f5a85'],
      ['#3f6f9c', '#9cc6e6', '#294d72'],
      ['#6c8fa8', '#c3dcec', '#47677e'],
      ['#3a8a8f', '#8fd0cf', '#25605f'],
      ['#c7b79b', '#f0e5c8', '#8f7f66'],
      ['#a8644a', '#e7b98d', '#6e3f2f'],
    ];
    for (let x = 2; x < W - 4; ) {
      const w = 7 + Math.floor(r() * 8);
      const tall = r() < 0.45;
      const h = tall ? 24 + r() * 16 : 10 + r() * 12;
      const [base, win, dark] = towerCols[Math.floor(r() * towerCols.length)];
      const top = ground - h;
      rect(x, top, w, h, base);
      rect(x + w - 2, top, 2, h, dark);
      for (let yy = top + 2; yy < ground - 2; yy += 3)
        for (let xx = x + 1; xx < x + w - 2; xx += 2) rect(xx, yy, 1, 2, r() < 0.12 ? '#f6e7a6' : win);
      if (tall && r() < 0.5) rect(x + Math.floor(w / 2), top - 4, 1, 4, dark);
      x += w + Math.floor(r() * 5);
    }
    // tree line + promenade
    for (let x = 0; x < W; x += 3 + Math.floor(r() * 3)) {
      const pink = r() < 0.15;
      rect(x, ground - 4, 4, 4, pink ? '#e7a0bd' : '#4f8a34');
      rect(x + 1, ground - 5, 2, 1, pink ? '#f8cfe0' : '#86bb52');
    }
    rect(0, ground, W, 2, '#d9c9a0');
    rect(0, ground + 2, W, 1, '#8a7656');
    // water
    rect(0, ground + 3, W, H - ground - 3, '#2f6ea3');
    for (let i = 0; i < 70; i++) rect(r() * W, ground + 4 + r() * 8, 2 + r() * 4, 1, r() < 0.6 ? '#6aa6d6' : '#a9d0ee');
  }, [seed]);
  return <canvas ref={ref} width={W} height={H} className="banner" role="img" aria-label={`Illustration: ${label} skyline`} />;
}
