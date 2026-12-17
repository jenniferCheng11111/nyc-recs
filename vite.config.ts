/// <reference types="node" />
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const PLACES_FILE = fileURLToPath(new URL('./src/data/places.json', import.meta.url));
const FIELDS = ['id', 'name', 'address', 'lon', 'lat', 'region', 'group', 'source', 'note', 'link', 'credit'] as const;

/**
 * "Add my place" (only while running `npm run dev` on your own computer): saves Jen's picks into
 * src/data/places.json. Nothing like this exists in the built/published site.
 */
function myPlaces(): Plugin {
  return {
    name: 'atlas-my-places',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__atlas/places', (req, res) => {
        // A custom header means other websites can't send this request (the browser blocks it).
        if (req.headers['x-atlas'] !== '1') {
          res.statusCode = 403;
          return res.end('forbidden');
        }
        let body = '';
        req.on('data', (c) => (body += c.length + body.length < 100_000 ? c : ''));
        req.on('end', () => {
          try {
            const list: Record<string, unknown>[] = JSON.parse(readFileSync(PLACES_FILE, 'utf8'));
            const msg = JSON.parse(body || '{}');
            if (req.method === 'POST') {
              const p = msg.place ?? {};
              const clean: Record<string, unknown> = {};
              for (const k of FIELDS) {
                const v = p[k];
                if (typeof v === 'string' && v.trim()) clean[k] = v.trim().slice(0, 400);
                if (typeof v === 'number' && Number.isFinite(v)) clean[k] = v;
              }
              if (!clean.id || !clean.name || typeof clean.lat !== 'number' || typeof clean.lon !== 'number')
                throw new Error('a place needs an id, a name and a location');
              clean.source = clean.source === 'community' ? 'community' : 'jen';
              const i = list.findIndex((x) => x.id === clean.id);
              if (i >= 0) list[i] = clean;
              else list.push(clean);
            } else if (req.method === 'DELETE') {
              const i = list.findIndex((x) => x.id === msg.id);
              if (i >= 0) list.splice(i, 1);
            } else throw new Error('unsupported');
            writeFileSync(PLACES_FILE, JSON.stringify(list, null, 2) + '\n');
            res.setHeader('content-type', 'application/json');
            res.end(JSON.stringify({ ok: true, count: list.length }));
          } catch (e) {
            res.statusCode = 400;
            res.end(String((e as Error).message));
          }
        });
      });
    },
  };
}

// GitHub Pages serves the site from /nyc-recs/; the deploy workflow sets BASE_PATH. Locally it's just /.
export default defineConfig({ base: process.env.BASE_PATH || '/', plugins: [react(), myPlaces()] });
