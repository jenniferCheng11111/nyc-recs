// Renders the map tiles to images: public/tiles/{x}_{y}.webp plus public/tiles/mid.webp.
// Needs Google Chrome (or set CHROME_PATH). Run after `python scripts/build_map.py build`:
//   node scripts/bake_tiles.mjs
import fs from 'node:fs';
import path from 'node:path';
import { createServer } from 'vite';
import puppeteer from 'puppeteer-core';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const dataDir = path.join(root, '.cache/tiledata');
const outDir = path.join(root, 'public/tiles');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'public/data/nyc.json'), 'utf8')).tiles;
const chrome =
  process.env.CHROME_PATH ||
  ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) =>
    fs.existsSync(p),
  );

const server = await createServer({ root, logLevel: 'error', server: { port: 5199 } });
await server.listen();
const browser = await puppeteer.launch({ executablePath: chrome, args: ['--no-sandbox'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.error(e));
await page.goto('http://localhost:5199/bake.html', { waitUntil: 'networkidle0' });

fs.mkdirSync(outDir, { recursive: true });
const [tx0, tx1] = manifest.x;
const [ty0, ty1] = manifest.y;
await page.evaluate((a, b, c, d) => window.startMid(a, b, c, d), tx0, ty0, tx1 - tx0 + 1, ty1 - ty0 + 1);
const save = (file, url) => fs.writeFileSync(path.join(outDir, file), Buffer.from(url.split(',')[1], 'base64'));
let n = 0;
const t0 = Date.now();
for (let ty = ty0; ty <= ty1; ty++)
  for (let tx = tx0; tx <= tx1; tx++) {
    const raw = JSON.parse(fs.readFileSync(path.join(dataDir, `${tx}_${ty}.json`), 'utf8'));
    save(`${tx}_${ty}.webp`, await page.evaluate((r, x, y) => window.bakeTile(r, x, y), raw, tx, ty));
    if (++n % 20 === 0) console.log(`${n} tiles, ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
save('mid.webp', await page.evaluate(() => window.finishMid()));
console.log(`baked ${n} tiles + mid.webp in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
await browser.close();
await server.close();
