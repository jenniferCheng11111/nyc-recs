import type { Region } from '../lib/mapData';
import {
  SECTIONS, SOURCE_LABEL, groupOf, mapsUrl, matchesCategory, matchesSource,
  type Category, type CategoryFilter, type Place, type SourceFilter,
} from '../lib/places';
import { regionInfo } from '../lib/regions';
import { Banner } from './Banner';
import { PixelIcon } from './PixelIcon';

const CATEGORY_TABS: { id: CategoryFilter; label: string; icon?: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'food', label: 'Food', icon: 'fork' },
  { id: 'places', label: 'Places', icon: 'tree' },
  { id: 'experiences', label: 'Experiences', icon: 'sparkle' },
];

export function Journal({ region, places, source, category, onSource, onCategory, onToggle, open }: {
  region: Region;
  places: Place[];
  source: SourceFilter;
  category: CategoryFilter;
  onSource: (s: SourceFilter) => void;
  onCategory: (c: CategoryFilter) => void;
  onToggle: () => void;
  open: boolean;
}) {
  const info = regionInfo(region);
  const visible = places.filter((p) => p.region === region.id && matchesSource(p, source) && matchesCategory(p, category));
  const sections = (Object.keys(SECTIONS) as Category[])
    .map((cat) => {
      const inCat = visible.filter((p) => groupOf(p).category === cat);
      const groups = [...new Set(inCat.map((p) => p.group))].map((g) => ({ g, items: inCat.filter((p) => p.group === g) }));
      return { cat, groups };
    })
    .filter((s) => s.groups.length > 0);

  return (
    <aside className={`journal${open ? ' open' : ''}`} aria-label="Explorer Journal">
      <button className="journal-head" onClick={onToggle} aria-expanded={open}>
        <PixelIcon name="book" size={3} />
        <span className="journal-head-title">Explorer Journal</span>
        <span className="journal-head-orn" aria-hidden="true">
          ✦✦✦✦✦
        </span>
        <span className="journal-knot" aria-hidden="true" />
      </button>
      <div className="parchment">
        <div className="parchment-scroll">
          <p className="crumb">
            {region.borough} / {region.short}
          </p>
          <h2 className="region-title">{region.name}</h2>
          <div className="banner-frame">
            <Banner seed={info.banner} label={region.name} />
          </div>
          <p className="region-desc">{info.description}</p>
          {info.partial && <p className="hint">Only part of this area is drawn on the preview map so far.</p>}

          <div className="source-row" role="radiogroup" aria-label="Recommendation source">
            {(Object.keys(SOURCE_LABEL) as SourceFilter[]).map((s) => (
              <button key={s} role="radio" aria-checked={source === s} className={`chip${source === s ? ' on' : ''}`} onClick={() => onSource(s)}>
                {SOURCE_LABEL[s]}
              </button>
            ))}
          </div>

          <div className="tabs" role="tablist" aria-label="Category">
            {CATEGORY_TABS.map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={category === t.id}
                className={`tab${category === t.id ? ' on' : ''}`}
                onClick={() => onCategory(t.id)}
              >
                {t.icon && <PixelIcon name={t.icon} size={2} />}
                {t.label}
              </button>
            ))}
          </div>

          {source === 'discover' && (
            <p className="notice">Discover lists places from open data that Jen hasn't reviewed. They are not recommendations.</p>
          )}

          {sections.length === 0 && (
            <div className="empty">
              <p>
                {source === 'community'
                  ? 'No community recommendations have been approved here yet.'
                  : 'Nothing here yet for this filter.'}
              </p>
              <p className="hint">Know a good spot? Use “Suggest a Place”.</p>
            </div>
          )}

          {sections.map(({ cat, groups }) => (
            <section key={cat} className="section">
              <header className="section-head">
                <PixelIcon name={SECTIONS[cat].icon} size={3} />
                <h3>{SECTIONS[cat].title}</h3>
                <span className="squiggle" aria-hidden="true" />
              </header>
              {groups.map(({ g, items }) => (
                <div key={g} className="entry">
                  <span className="vine" aria-hidden="true" />
                  <p className="entry-group">
                    <PixelIcon name={groupOf({ group: g }).icon} size={2} />
                    {groupOf({ group: g }).label}
                  </p>
                  <ul>
                    {items.map((p) => (
                      <li key={p.id}>
                        <span className="entry-name">
                          {p.name}
                          {p.source === 'community' && p.credit && <span className="credit"> · suggested by {p.credit}</span>}
                          {p.source === 'discover' && <span className="tag">not reviewed</span>}
                          {p.note && <span className="entry-note">{p.note}</span>}
                        </span>
                        <a className="pin-btn" href={mapsUrl(p)} target="_blank" rel="noopener noreferrer" aria-label={`Open ${p.name} in Google Maps`} title="Open in Google Maps">
                          <PixelIcon name="pin" size={3} />
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </section>
          ))}

          <p className="fine">Preview · Jen's Picks from src/data/places.json · Discover from Overture Maps open data (Nov 2026)</p>
        </div>
      </div>
    </aside>
  );
}
