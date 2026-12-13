/**
 * Places shown on the map and in the Explorer Journal.
 *  - Jen's Picks (and later approved community picks) live in src/data/places.json. Edit that file by hand, or use
 *    "Add my place" while running `npm run dev` (it writes the file for you).
 *  - Discover places come from public/data/discover.json (open data / imported lists, scripts/import_places.py).
 * Every pin opens Google Maps: the place's own Google Maps link if it has one, otherwise a Google Maps search.
 */
import MY_PLACES from '../data/places.json';

export type Source = 'jen' | 'community' | 'discover';
export type Category = 'food' | 'places' | 'experiences';
export type SourceFilter = 'curated' | 'jen' | 'community' | 'discover';
export type CategoryFilter = 'all' | Category;

export interface Group {
  label: string;
  category: Category;
  icon: string; // PixelIcon sprite or flag key
}

const food = (label: string, icon: string): Group => ({ label, category: 'food', icon });
const place = (label: string, icon: string): Group => ({ label, category: 'places', icon });
const exp = (label: string, icon: string): Group => ({ label, category: 'experiences', icon });

/** Keys are stored in the data files; keep them stable. Food pins show the cuisine's flag. */
export const GROUPS: Record<string, Group> = {
  american: food('American', 'flag-us'),
  chinese: food('Chinese', 'flag-cn'),
  french: food('French', 'flag-fr'),
  greek: food('Greek', 'flag-gr'),
  indian: food('Indian & South Asian', 'flag-in'),
  italian: food('Italian', 'flag-it'),
  japanese: food('Japanese', 'flag-jp'),
  korean: food('Korean', 'flag-kr'),
  mexican: food('Mexican', 'flag-mx'),
  spanish: food('Spanish & Tapas', 'flag-es'),
  taiwanese: food('Taiwanese', 'flag-tw'),
  thai: food('Thai', 'flag-th'),
  vietnamese: food('Vietnamese', 'flag-vn'),
  asian: food('Other Asian', 'bowl'),
  'middle-eastern': food('Middle Eastern & Mediterranean', 'bowl'),
  latin: food('Latin American', 'bowl'),
  caribbean: food('Caribbean', 'bowl'),
  african: food('African', 'bowl'),
  pizza: food('Pizza', 'pizza'),
  seafood: food('Seafood', 'fish'),
  vegetarian: food('Vegetarian & Vegan', 'sprout'),
  bakery: food('Bakery & Desserts', 'cake'),
  cafes: food('Cafés & Matcha', 'cup'),
  bars: food('Bars & Drinks', 'glass'),
  museums: place('Museums & Art', 'museum'),
  parks: place('Parks & Nature', 'tree'),
  waterfront: place('Waterfront & Views', 'pier'),
  landmarks: place('Landmarks', 'star'),
  markets: place('Markets & Seasonal', 'market'),
  ferries: exp('Ferry & Tramway', 'ferry'),
  shows: exp('Shows & Music', 'sparkle'),
  dating: exp('Dating & Social Events', 'heart'),
};

export const SECTIONS: Record<Category, { title: string; icon: string }> = {
  food: { title: 'Food & Drinks', icon: 'bowl' },
  places: { title: 'Places to Visit', icon: 'tree' },
  experiences: { title: 'Experiences', icon: 'ferry' },
};

export interface Place {
  id: string;
  name: string;
  address: string;
  lon: number;
  lat: number;
  region: string; // clickable area id ('' if outside every area)
  group: string; // key of GROUPS
  source: Source;
  note?: string;
  credit?: string;
  /** Google Maps link for this exact place (short maps.app.goo.gl links are fine). */
  link?: string;
}

const GOOGLE_MAPS = /^https:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps|(www\.)?google\.[a-z.]+\/maps|maps\.google\.[a-z.]+)\//;
export const isGoogleMapsLink = (s: string) => GOOGLE_MAPS.test(s.trim());

export const mapsUrl = (p: Pick<Place, 'name' | 'address' | 'link'>) =>
  p.link && isGoogleMapsLink(p.link)
    ? p.link
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.name}, ${p.address}`)}`;

export const groupOf = (p: Pick<Place, 'group'>): Group => GROUPS[p.group] ?? GROUPS.landmarks;

export const PLACES: Place[] = (MY_PLACES as Place[]).filter((p) => p.name && Number.isFinite(p.lat) && Number.isFinite(p.lon));

/** Coordinates from a long Google Maps link (…/@40.74,-73.98,17z or …!3d40.74!4d-73.98). Short links can't be read. */
export function coordsFromLink(link: string): { lat: number; lon: number } | null {
  for (const rx of [/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/, /@(-?\d+\.\d+),(-?\d+\.\d+)/, /[?&](?:q|query|ll)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/]) {
    const m = link.match(rx);
    if (m) return { lat: +m[1], lon: +m[2] };
  }
  return null;
}

/** Place name from a long link (…/maps/place/Her+Name+is+Han/…). */
export function nameFromLink(link: string): string {
  const m = link.match(/\/maps\/place\/([^/@?]+)/);
  return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : '';
}

export function matchesSource(p: Place, f: SourceFilter) {
  if (f === 'curated') return p.source === 'jen' || p.source === 'community';
  return p.source === f;
}

export function matchesCategory(p: Place, f: CategoryFilter) {
  return f === 'all' || groupOf(p).category === f;
}

export const SOURCE_LABEL: Record<SourceFilter, string> = {
  curated: 'Curated',
  jen: "Jen's Picks",
  community: 'Community',
  discover: 'Discover',
};
