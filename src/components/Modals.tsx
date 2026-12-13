import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Region } from '../lib/mapData';
import { loadDirectory, regionAt, searchDirectory, searchWider, type Found } from '../lib/directory';
import {
  GROUPS, PLACES, SECTIONS, SOURCE_LABEL, coordsFromLink, groupOf, isGoogleMapsLink, mapsUrl, nameFromLink,
  type Category, type Place,
} from '../lib/places';
import { PixelIcon } from './PixelIcon';

export function PixelModal({ title, icon, onClose, children, wide }: {
  title: string;
  icon: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>('input, textarea, select, button:not(.modal-close)')?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      prev?.focus();
    };
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} className={`modal frame${wide ? ' wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="journal-head modal-head">
          <PixelIcon name={icon} size={3} />
          <span className="journal-head-title">{title}</span>
          <button className="modal-close" onClick={onClose} aria-label="Close">
            <PixelIcon name="close" size={3} color="#f5e7c4" />
          </button>
        </div>
        <div className="parchment">
          <div className="parchment-scroll">{children}</div>
        </div>
      </div>
    </div>
  );
}

/** Category picker with the cuisines grouped under Food. */
function GroupSelect({ value, onChange }: { value: string; onChange: (g: string) => void }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)}>
      {(Object.keys(SECTIONS) as Category[]).map((cat) => (
        <optgroup key={cat} label={SECTIONS[cat].title}>
          {Object.entries(GROUPS)
            .filter(([, g]) => g.category === cat)
            .map(([k, g]) => (
              <option key={k} value={k}>
                {g.label}
              </option>
            ))}
        </optgroup>
      ))}
    </select>
  );
}

/**
 * Search box that finds places like a map app, for free: Jen's own places, then ~84k open-data places in the map
 * area, and (on request) a wider OpenStreetMap search.
 */
function PlaceFinder({ regions, picked, onPick, label = 'Find a place' }: {
  regions: Region[];
  picked: Found | null;
  onPick: (f: Found | null) => void;
  label?: string;
}) {
  const [query, setQuery] = useState('');
  const [all, setAll] = useState<Found[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [wider, setWider] = useState<Found[] | null>(null);
  const [widerState, setWiderState] = useState<'idle' | 'busy' | 'error'>('idle');
  useEffect(() => {
    loadDirectory().then(setAll, () => setLoadError(true));
  }, []);
  const mine: Found[] = useMemo(
    () =>
      PLACES.map((p) => ({ key: `j-${p.id}`, name: p.name, address: p.address, lon: p.lon, lat: p.lat, group: p.group, region: p.region, from: 'directory' as const })),
    [],
  );
  const results = useMemo(() => (all ? searchDirectory([...mine, ...all], query) : []), [all, mine, query]);
  const areaName = (id: string) => regions.find((r) => r.id === id)?.short;

  const searchOsm = async () => {
    setWiderState('busy');
    try {
      setWider(await searchWider(query, regions));
      setWiderState('idle');
    } catch {
      setWiderState('error');
    }
  };

  const row = (f: Found) => (
    <li key={f.key}>
      <button type="button" role="option" aria-selected={picked?.key === f.key} className={picked?.key === f.key ? 'on' : ''} onClick={() => onPick(f)}>
        <PixelIcon name={f.group ? groupOf(f).icon : 'pin'} size={2} />
        <span>
          <b>{f.name}</b>
          <small>
            {f.address || 'No address listed'}
            {f.region && areaName(f.region) ? ` · ${areaName(f.region)}` : ''}
          </small>
        </span>
      </button>
    </li>
  );

  return (
    <>
      <label className="field">
        <span>{label}</span>
        <span className="input-wrap">
          <PixelIcon name="search" size={2} />
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setWider(null);
              onPick(null);
            }}
            placeholder="Name or address, like Her Name is Han or 17 E 31st St"
            maxLength={80}
          />
        </span>
      </label>
      {query.trim().length >= 2 && (
        <ul className="results" role="listbox" aria-label="Matching places">
          {!all && !loadError && <li className="hint">Loading the place directory…</li>}
          {loadError && <li className="hint">The place directory could not be loaded.</li>}
          {results.map(row)}
          {all && results.length === 0 && <li className="hint">No match in the map's directory.</li>}
          {wider?.map(row)}
          {wider && wider.length === 0 && <li className="hint">OpenStreetMap found nothing either.</li>}
        </ul>
      )}
      {query.trim().length >= 3 && !wider && (
        <button type="button" className="link-btn" onClick={searchOsm} disabled={widerState === 'busy'}>
          {widerState === 'busy' ? 'Searching OpenStreetMap…' : widerState === 'error' ? 'OpenStreetMap search failed, try again' : 'Not listed? Search OpenStreetMap too'}
        </button>
      )}
    </>
  );
}

/** Reads what it can from a pasted Google Maps link. */
function linkInfo(link: string) {
  const l = link.trim();
  if (!l) return { ok: true, text: '' };
  if (!isGoogleMapsLink(l)) return { ok: false, text: 'That doesn’t look like a Google Maps link (it should start with https://maps.app.goo.gl/ or https://www.google.com/maps/).' };
  const at = coordsFromLink(l);
  if (at) return { ok: true, at, name: nameFromLink(l), text: 'Location found in the link.' };
  return { ok: true, text: 'Short links can’t be opened from here, so the link is kept as is and the pin will open it. Search for the place above to set its spot on the map.' };
}

export function SuggestModal({ regions, onClose }: { regions: Region[]; onClose: () => void }) {
  const [picked, setPicked] = useState<Found | null>(null);
  const [manual, setManual] = useState(false);
  const [form, setForm] = useState({ name: '', address: '', group: 'japanese', link: '', reason: '', credit: '' });
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm({ ...form, [k]: e.target.value });
  const link = linkInfo(form.link);

  const pick = (f: Found | null) => {
    setPicked(f);
    if (f?.group) setForm((v) => ({ ...v, group: f.group }));
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!picked && !manual) return setError('Pick a place from the list, or add one manually.');
    if (manual && !form.name.trim()) return setError('A name is needed for a new place.');
    if (manual && !form.address.trim() && !form.link.trim()) return setError('Add an address or a Google Maps link.');
    if (!link.ok) return setError(link.text);
    if (form.reason.trim().length < 5) return setError('Tell Jen briefly why you recommend it.');
    // No backend yet. Be honest: nothing is sent.
    setResult('Preview only: submissions are not connected yet (coming with the private review queue). Nothing was sent.');
  };

  return (
    <PixelModal title="Suggest a Place" icon="sparkle" onClose={onClose}>
      <p className="region-desc">
        Recommend a spot to Jen. Suggestions stay private until Jen reviews and approves them. No account needed.
      </p>
      <form className="form" onSubmit={submit}>
        {!manual && (
          <>
            <PlaceFinder regions={regions} picked={picked} onPick={pick} />
            <button type="button" className="link-btn" onClick={() => setManual(true)}>
              Can't find it? Add it manually or paste a Google Maps link
            </button>
          </>
        )}
        {manual && (
          <>
            <label className="field">
              <span>Google Maps link (optional)</span>
              <input
                value={form.link}
                onChange={(e) => {
                  const v = e.target.value;
                  const info = linkInfo(v);
                  setForm((f) => ({ ...f, link: v, name: f.name || ('name' in info && info.name) || '' }));
                }}
                maxLength={500}
                placeholder="Paste a link from Google Maps → Share"
                inputMode="url"
              />
              {link.text && <small className={link.ok ? 'hint' : 'form-error'}>{link.text}</small>}
            </label>
            <label className="field">
              <span>Place name *</span>
              <input value={form.name} onChange={set('name')} maxLength={100} />
            </label>
            <label className="field">
              <span>Address</span>
              <input value={form.address} onChange={set('address')} maxLength={160} />
            </label>
            <button type="button" className="link-btn" onClick={() => setManual(false)}>
              Back to search
            </button>
          </>
        )}
        {(picked || manual) && (
          <label className="field">
            <span>Category *</span>
            <GroupSelect value={form.group} onChange={(g) => setForm({ ...form, group: g })} />
          </label>
        )}
        <label className="field">
          <span>Why do you recommend it? *</span>
          <textarea value={form.reason} onChange={set('reason')} maxLength={500} rows={3} />
        </label>
        <label className="field">
          <span>Display name for credit (optional)</span>
          <input value={form.credit} onChange={set('credit')} maxLength={40} />
        </label>
        {error && <p className="form-error" role="alert">{error}</p>}
        {result && <p className="notice" role="status">{result}</p>}
        <div className="form-actions">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn gold">
            Send to Jen
          </button>
        </div>
      </form>
    </PixelModal>
  );
}

/**
 * Jen's own editor, only while running `npm run dev`: adds, updates or removes entries in src/data/places.json
 * through the small dev-server helper in vite.config.ts. The page reloads with the new pin.
 */
export function MyPlacesModal({ regions, onClose }: { regions: Region[]; onClose: () => void }) {
  const empty = { id: '', name: '', address: '', group: 'japanese', link: '', note: '', coords: '' };
  const [form, setForm] = useState(empty);
  const [picked, setPicked] = useState<Found | null>(null);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm({ ...form, [k]: e.target.value });
  const link = linkInfo(form.link);

  const pick = (f: Found | null) => {
    setPicked(f);
    if (f)
      setForm((v) => ({
        ...v,
        name: f.name,
        address: f.address,
        group: f.group || v.group,
        coords: `${f.lat.toFixed(6)}, ${f.lon.toFixed(6)}`,
      }));
  };

  // location: typed/picked "lat, lon", else from a long Google link
  const typed = form.coords.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
  const at = typed ? { lat: +typed[1], lon: +typed[2] } : 'at' in link ? link.at : null;
  const area = at ? regionAt(regions, at.lon, at.lat) : '';
  const areaName = regions.find((r) => r.id === area)?.name;

  const call = async (method: 'POST' | 'DELETE', body: unknown) => {
    const r = await fetch('/__atlas/places', { method, headers: { 'content-type': 'application/json', 'x-atlas': '1' }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error(await r.text());
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return setStatus({ ok: false, text: 'Give the place a name.' });
    if (!link.ok) return setStatus({ ok: false, text: link.text });
    if (!at) return setStatus({ ok: false, text: 'Set the location: pick it from the search, paste a long Google Maps link, or type “lat, lon”.' });
    const id = form.id || form.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || `place-${Date.now()}`;
    try {
      await call('POST', {
        place: { id, name: form.name, address: form.address, lat: at.lat, lon: at.lon, region: area, group: form.group, source: 'jen', link: form.link, note: form.note },
      });
      setStatus({ ok: true, text: `Saved “${form.name}” to src/data/places.json. The map reloads with your pin.` });
      setForm(empty);
      setPicked(null);
    } catch (err) {
      setStatus({ ok: false, text: `Couldn't save: ${(err as Error).message}. Is this running with npm run dev?` });
    }
  };

  const remove = async (p: Place) => {
    try {
      await call('DELETE', { id: p.id });
      setStatus({ ok: true, text: `Removed “${p.name}”.` });
    } catch (err) {
      setStatus({ ok: false, text: `Couldn't remove: ${(err as Error).message}` });
    }
  };

  const edit = (p: Place) =>
    setForm({ id: p.id, name: p.name, address: p.address, group: p.group, link: p.link ?? '', note: p.note ?? '', coords: `${p.lat}, ${p.lon}` });

  return (
    <PixelModal title="Add my place" icon="pin" onClose={onClose} wide>
      <p className="region-desc">
        Your picks are saved in <code>src/data/places.json</code> on this computer. Commit and push that file to publish
        them. This button only shows while you run <code>npm run dev</code>.
      </p>
      <form className="form" onSubmit={save}>
        <PlaceFinder regions={regions} picked={picked} onPick={pick} label="1. Find the place" />
        <label className="field">
          <span>2. Google Maps link (optional, the pin will open it)</span>
          <input value={form.link} onChange={set('link')} maxLength={500} placeholder="https://maps.app.goo.gl/…" inputMode="url" />
          {link.text && <small className={link.ok ? 'hint' : 'form-error'}>{link.text}</small>}
        </label>
        <div className="field-row">
          <label className="field">
            <span>Name *</span>
            <input value={form.name} onChange={set('name')} maxLength={100} />
          </label>
          <label className="field">
            <span>Category *</span>
            <GroupSelect value={form.group} onChange={(g) => setForm({ ...form, group: g })} />
          </label>
        </div>
        <label className="field">
          <span>Address</span>
          <input value={form.address} onChange={set('address')} maxLength={160} />
        </label>
        <label className="field">
          <span>Location (lat, lon) *</span>
          <input value={form.coords} onChange={set('coords')} maxLength={60} placeholder="Filled in when you pick a place. In Google Maps, right-click a spot to copy it." />
          <small className="hint">{at ? (areaName ? `On the map in ${areaName}.` : 'Outside the clickable areas: it shows on the map but not in an area’s journal.') : ''}</small>
        </label>
        <label className="field">
          <span>Note (optional)</span>
          <input value={form.note} onChange={set('note')} maxLength={200} placeholder="e.g. Holiday market is seasonal" />
        </label>
        {status && <p className={status.ok ? 'notice' : 'form-error'} role="status">{status.text}</p>}
        <div className="form-actions">
          {form.id && (
            <button type="button" className="btn" onClick={() => setForm(empty)}>
              New place
            </button>
          )}
          <button type="submit" className="btn gold">
            {form.id ? 'Update place' : 'Save place'}
          </button>
        </div>
      </form>
      <h3 className="about-h">My places ({PLACES.length})</h3>
      <ul className="directory">
        {PLACES.map((p) => (
          <li key={p.id}>
            <PixelIcon name={groupOf(p).icon} size={2} />
            <div>
              <b>{p.name}</b>
              <small>
                {groupOf(p).label} · {p.address}
              </small>
            </div>
            <button type="button" className="btn small" onClick={() => edit(p)}>
              Edit
            </button>
            <button type="button" className="btn small" onClick={() => remove(p)}>
              Remove
            </button>
          </li>
        ))}
      </ul>
    </PixelModal>
  );
}

export interface ShowPlace {
  name: string;
  address: string;
  lon: number;
  lat: number;
  region: string;
  link?: string;
}

/**
 * All Places: search like a map app. Jen's Picks and approved places come first, then Discover, then every place in
 * the open-data directory, and (on request) OpenStreetMap. "Show on map" flies the map there.
 */
export function PlacesModal({ regions, places, onClose, onShowPlace }: {
  regions: Region[];
  places: Place[];
  onClose: () => void;
  onShowPlace: (p: ShowPlace) => void;
}) {
  const [query, setQuery] = useState('');
  const [all, setAll] = useState<Found[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [wider, setWider] = useState<Found[] | null>(null);
  const [widerState, setWiderState] = useState<'idle' | 'busy' | 'error'>('idle');
  useEffect(() => {
    loadDirectory().then(setAll, () => setLoadError(true));
  }, []);
  const areaName = (id: string) => regions.find((r) => r.id === id)?.short ?? '';

  const q = query.trim();
  // curated + Discover places that match (searchDirectory ranks them), Jen's first
  const known = useMemo(() => {
    const asFound = places.map((p) => ({ key: p.id, name: p.name, address: p.address, lon: p.lon, lat: p.lat, group: p.group, region: p.region, from: 'directory' as const }));
    const byKey = new Map(places.map((p) => [p.id, p]));
    const hits = q ? searchDirectory(asFound, q, 400).map((f) => byKey.get(f.key)!) : places.filter((p) => p.source !== 'discover');
    const rank = (p: Place) => (p.source === 'discover' ? 1 : 0);
    return hits.sort((a, b) => rank(a) - rank(b)).slice(0, 40);
  }, [q, places]);
  // everything else in the open-data directory, minus places already listed above
  const more = useMemo(() => {
    if (!all || q.length < 2) return [];
    const seen = new Set(known.map((p) => `${p.name.toLowerCase()}|${p.address.toLowerCase().slice(0, 12)}`));
    return searchDirectory(all, q, 60)
      .filter((f) => !seen.has(`${f.name.toLowerCase()}|${f.address.toLowerCase().slice(0, 12)}`))
      .slice(0, 40);
  }, [all, q, known]);

  const searchOsm = async () => {
    setWiderState('busy');
    try {
      setWider(await searchWider(q, regions));
      setWiderState('idle');
    } catch {
      setWiderState('error');
    }
  };

  const row = (key: string, icon: string, name: string, sub: string, tag: ReactNode, show: ShowPlace) => (
    <li key={key}>
      <PixelIcon name={icon} size={2} />
      <div>
        <b>{name}</b>
        <small>{sub}</small>
        {tag}
      </div>
      <button type="button" className="btn small" onClick={() => onShowPlace(show)}>
        Show on map
      </button>
      <a className="pin-btn" href={mapsUrl(show)} target="_blank" rel="noopener noreferrer" aria-label={`Open ${name} in Google Maps`} title="Open in Google Maps">
        <PixelIcon name="pin" size={3} />
      </a>
    </li>
  );
  const found = (f: Found) =>
    row(
      f.key,
      f.group ? groupOf(f).icon : 'pin',
      f.name,
      [f.group ? groupOf(f).label : '', f.address, areaName(f.region)].filter(Boolean).join(' · '),
      <span className="source-tag discover">{f.from === 'osm' ? 'OpenStreetMap' : 'Open data'} · not reviewed</span>,
      f,
    );

  return (
    <PixelModal title="All Places" icon="book" onClose={onClose} wide>
      <label className="field">
        <span>Search any place</span>
        <span className="input-wrap">
          <PixelIcon name="search" size={2} />
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setWider(null);
              setWiderState('idle');
            }}
            placeholder="Name, address, cuisine or neighborhood"
            maxLength={80}
          />
        </span>
      </label>
      {!q && <p className="hint">Jen's Picks are listed below. Type to search every place on the map.</p>}
      <ul className="directory">
        {known.map((p) =>
          row(
            p.id,
            groupOf(p).icon,
            p.name,
            [groupOf(p).label, p.address, areaName(p.region)].filter(Boolean).join(' · '),
            <span className={`source-tag ${p.source}`}>{p.source === 'discover' ? 'Discover · not reviewed' : SOURCE_LABEL[p.source]}</span>,
            p,
          ),
        )}
        {more.map(found)}
        {wider?.map(found)}
        {q.length >= 2 && !all && !loadError && <li className="hint">Loading the place directory…</li>}
        {loadError && <li className="hint">The place directory could not be loaded.</li>}
        {q.length >= 2 && all && known.length + more.length === 0 && !wider && <li className="hint">No match on the map.</li>}
        {wider && wider.length === 0 && <li className="hint">OpenStreetMap found nothing either.</li>}
      </ul>
      {q.length >= 3 && !wider && (
        <button type="button" className="link-btn" onClick={searchOsm} disabled={widerState === 'busy'}>
          {widerState === 'busy' ? 'Searching OpenStreetMap…' : widerState === 'error' ? 'OpenStreetMap search failed, try again' : 'Not listed? Search OpenStreetMap too'}
        </button>
      )}
    </PixelModal>
  );
}

export function AboutModal({ onClose, sources }: { onClose: () => void; sources: Record<string, string> }) {
  return (
    <PixelModal title="About NYC Atlas" icon="book" onClose={onClose}>
      <h2 className="region-title">NYC Atlas</h2>
      <p className="region-desc">
        A pixel-art map of New York with Jen's personal picks and
        community suggestions she has approved.
      </p>
      <h3 className="about-h">What the labels mean</h3>
      <ul className="about-list">
        <li><b>Jen's Picks</b> — chosen by Jen.</li>
        <li><b>Community</b> — suggested by visitors, approved by Jen, credited to them.</li>
        <li><b>Discover</b> — other places from open data. Not reviewed and not endorsed.</li>
      </ul>
      <h3 className="about-h">Map & data sources</h3>
      <ul className="about-list">
        {Object.values(sources).map((s) => (
          <li key={s}>{s}</li>
        ))}
        <li>Place names and addresses (Discover and search): Overture Maps places (CDLA-Permissive-2.0).</li>
        <li>“Search OpenStreetMap” uses Photon by komoot (OpenStreetMap data, ODbL), only when you press it.</li>
        <li>Pins open Google Maps; no Google API is used. Places can close or change, so check before you go.</li>
        <li>Fonts: Alegreya, Alegreya SC and Alegreya Sans by Huerta Tipográfica (SIL Open Font License).</li>
      </ul>
      <p className="fine">Preview version. Community suggestions are not connected yet.</p>
    </PixelModal>
  );
}
