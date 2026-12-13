import { useEffect, useMemo, useState } from 'react';
import { Journal } from './components/Journal';
import { MapView, type Focus } from './components/MapView';
import { AboutModal, MyPlacesModal, PlacesModal, SuggestModal } from './components/Modals';
import { PixelIcon } from './components/PixelIcon';
import { decodeMapData, type MapData } from './lib/mapData';
import { loadDiscover } from './lib/directory';
import { PLACES, matchesCategory, matchesSource, type CategoryFilter, type Place, type SourceFilter } from './lib/places';
import type { RegionData } from './lib/regionRenderer';

type Modal = null | 'suggest' | 'places' | 'about' | 'mine';

/** "Add my place" only exists while running `npm run dev` on Jen's computer (it edits src/data/places.json). */
const CAN_EDIT = import.meta.env.DEV;

export function App() {
  const [data, setData] = useState<MapData | null>(null);
  const [region, setRegion] = useState<RegionData | null>(null);
  const [failed, setFailed] = useState(false);
  const [selected, setSelected] = useState('lic');
  const [source, setSource] = useState<SourceFilter>('curated');
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [modal, setModal] = useState<Modal>(null);
  const [journalOpen, setJournalOpen] = useState(true);

  useEffect(() => {
    const get = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : Promise.reject(r.status)));
    Promise.all([get(`${import.meta.env.BASE_URL}data/nyc.json`), get(`${import.meta.env.BASE_URL}data/region.json`)])
      .then(([city, reg]) => {
        setData(decodeMapData(city));
        setRegion(reg);
      })
      .catch(() => setFailed(true));
  }, []);

  // Discover (open data, not reviewed) loads the first time it's needed.
  const [discover, setDiscover] = useState<Place[]>([]);
  const [focus, setFocus] = useState<Focus | null>(null);
  useEffect(() => {
    if (source === 'discover' || modal === 'places') loadDiscover().then(setDiscover, () => setDiscover([]));
  }, [source, modal]);
  const places = useMemo(() => [...PLACES, ...discover], [discover]);
  const pins = places.filter((p) => matchesSource(p, source) && matchesCategory(p, category));
  const selectedRegion = data?.regions.find((r) => r.id === selected);

  const select = (id: string) => {
    setSelected(id);
    setJournalOpen(true);
  };

  return (
    <div className="app">
      <header className="topbar">
        <div className="logo">
          <PixelIcon name="skyline" size={2} />
          <h1>NYC Atlas</h1>
        </div>
        <nav className="nav" aria-label="Main">
          <button className="nav-btn on" aria-current="page" onClick={() => setModal(null)}>
            <PixelIcon name="book" size={2} />
            <span>Explore</span>
          </button>
          <span className="nav-sep" aria-hidden="true" />
          <button className="nav-btn" onClick={() => setModal('places')}>
            <PixelIcon name="search" size={2} color="#f5e7c4" />
            <span>All Places</span>
          </button>
          <span className="nav-sep" aria-hidden="true" />
          <button className="nav-btn" onClick={() => setModal('about')}>
            <PixelIcon name="star" size={2} />
            <span>About</span>
          </button>
        </nav>
        {CAN_EDIT && (
          <button className="btn mine" onClick={() => setModal('mine')} title="Only visible while running npm run dev">
            <PixelIcon name="pin" size={2} /> <span>Add my place</span>
          </button>
        )}
        <button className="btn gold suggest" onClick={() => setModal('suggest')}>
          + <span>Suggest a Place</span>
        </button>
      </header>

      <main className="main">
        <div className="frame map-frame">
          <span className="corner tl" />
          <span className="corner tr" />
          <span className="corner bl" />
          <span className="corner br" />
          {data && region ? (
            <MapView data={data} region={region} selected={selected} onSelect={select} pins={pins} focus={focus} />
          ) : (
            <p className="map-status">{failed ? 'The map could not be loaded. Please refresh.' : 'Unrolling the map…'}</p>
          )}
        </div>
        {selectedRegion && (
          <div className="frame journal-frame">
            <Journal
              region={selectedRegion}
              places={places}
              source={source}
              category={category}
              onSource={setSource}
              onCategory={setCategory}
              open={journalOpen}
              onToggle={() => setJournalOpen((o) => !o)}
            />
          </div>
        )}
      </main>

      {modal === 'suggest' && data && <SuggestModal regions={data.regions} onClose={() => setModal(null)} />}
      {modal === 'mine' && data && <MyPlacesModal regions={data.regions} onClose={() => setModal(null)} />}
      {modal === 'places' && data && (
        <PlacesModal
          regions={data.regions}
          places={places}
          onClose={() => setModal(null)}
          onShowPlace={(f) => {
            if (f.region) select(f.region);
            setFocus((old) => ({ name: f.name, address: f.address, lon: f.lon, lat: f.lat, link: f.link, n: (old?.n ?? 0) + 1 }));
            setModal(null);
          }}
        />
      )}
      {modal === 'about' && data && (
        <AboutModal sources={{ ...data.sources, region: region?.source ?? '' }} onClose={() => setModal(null)} />
      )}
    </div>
  );
}
