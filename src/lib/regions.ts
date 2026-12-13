import type { Region } from './mapData';

/** Journal copy for each visitor-defined area. Short, factual, no opinions. */
export const REGION_INFO: Record<string, { description: string; icon?: string; partial?: boolean; banner: number }> = {
  lic: {
    description:
      'Queens waterfront facing Midtown across the East River, with riverside parks, piers and NYC Ferry landings.',
    icon: 'museum',
    banner: 1,
  },
  'roosevelt-island': {
    description: 'A narrow East River island between Manhattan and Queens, reached by aerial tram, NYC Ferry and the F train.',
    icon: 'ferry',
    banner: 2,
  },
  'midtown-east': {
    description: 'East Side Manhattan around Turtle Bay and the United Nations headquarters.',
    banner: 3,
  },
  midtown: {
    description: 'Central Manhattan from Times Square to Bryant Park, home to the Theater District.',
    icon: 'star',
    banner: 7,
  },
  flatiron: {
    description: 'Koreatown on West 32nd Street, NoMad and the Flatiron District down to Union Square.',
    icon: 'flag-kr',
    banner: 8,
  },
  chelsea: {
    description: 'West Side neighborhood with the High Line, galleries and Chelsea Market.',
    icon: 'tree',
    banner: 9,
  },
  'murray-hill': {
    description: 'East Side residential area between Midtown and Kips Bay.',
    banner: 10,
  },
  'hells-kitchen': {
    description: 'West Midtown neighborhood beside the Theater District and the Hudson.',
    banner: 11,
  },
  greenpoint: {
    description: 'North Brooklyn neighborhood across Newtown Creek from LIC, linked by the Pulaski Bridge.',
    icon: 'tree',
    banner: 4,
  },
  astoria: {
    description: 'Northwest Queens neighborhood just north of LIC, along the East River.',
    icon: 'cup',
    banner: 5,
  },
  sunnyside: {
    description: 'Queens neighborhood east of LIC, beyond Sunnyside Yard.',
    banner: 6,
  },
  'upper-east-side': { description: 'Residential East Side between Central Park and the East River, along Museum Mile.', icon: 'museum', banner: 12 },
  'upper-west-side': { description: 'Residential West Side between Central Park and Riverside Park, including Lincoln Center.', banner: 13 },
  'central-park': { description: 'The 843-acre park in the middle of Manhattan, from 59th to 110th Street.', icon: 'tree', banner: 14 },
  'west-village': { description: 'Low-rise streets west of Seventh Avenue, near the Hudson River Park piers.', banner: 15 },
  'greenwich-village': { description: 'Neighborhood around Washington Square Park and NYU.', banner: 16 },
  'east-village': { description: 'East of the Bowery between Houston and 14th Street, home to Tompkins Square Park.', banner: 17 },
  soho: { description: 'Cast-iron buildings and shopping streets south of Houston Street, with Hudson Square to the west.', icon: 'market', banner: 18 },
  chinatown: { description: 'Manhattan Chinatown and Two Bridges, below Canal Street to the Manhattan Bridge.', banner: 19 },
  'lower-east-side': { description: 'Neighborhood east of the Bowery and south of Houston Street.', banner: 20 },
  tribeca: { description: 'Former warehouse district south of Canal Street, with the Civic Center beside City Hall.', banner: 21 },
  fidi: { description: 'Lower Manhattan around Wall Street and Battery Park City, with ferries from the tip of the island.', icon: 'ferry', banner: 22 },
  williamsburg: { description: 'North Brooklyn waterfront neighborhood across the Williamsburg Bridge from the Lower East Side.', icon: 'museum', banner: 23 },
  dumbo: { description: 'Waterfront between the Brooklyn and Manhattan bridges, plus Downtown Brooklyn.', banner: 24 },
  'brooklyn-heights': { description: 'Historic brownstone neighborhood above the Brooklyn Bridge Park waterfront.', banner: 25 },
  harlem: { description: 'Upper Manhattan neighborhood around 125th Street, home to the Apollo Theater.', icon: 'star', banner: 26 },
  'east-harlem': { description: 'Also called El Barrio, east of Fifth Avenue between 96th Street and the Harlem River.', banner: 27 },
  morningside: { description: 'Hilltop neighborhood around Columbia University and Riverside Church.', icon: 'book', banner: 28 },
  'washington-heights': {
    description: 'Northern Manhattan above 155th Street, with Fort Washington Park and the George Washington Bridge.',
    partial: true,
    banner: 29,
  },
  inwood: { description: 'The northern tip of Manhattan, next to Inwood Hill Park.', icon: 'tree', partial: true, banner: 30 },
  'mott-haven': { description: 'South Bronx waterfront neighborhood just across the Harlem River from Manhattan.', banner: 31 },
  bushwick: { description: 'North Brooklyn neighborhood east of Williamsburg, known for its street murals.', banner: 32 },
  'bed-stuy': { description: 'Central Brooklyn neighborhood of brownstone blocks east of Fort Greene.', banner: 33 },
  'fort-greene': { description: 'Brownstone neighborhood around Fort Greene Park, next to Downtown Brooklyn.', icon: 'tree', banner: 34 },
  'park-slope': { description: 'Brownstone neighborhood on the western edge of Prospect Park.', banner: 35 },
  'prospect-park': { description: 'The 526-acre park in the middle of Brooklyn.', icon: 'tree', partial: true, banner: 36 },
  'carroll-gardens': { description: 'South Brooklyn neighborhoods along the Gowanus Canal and the Red Hook waterfront.', icon: 'pier', banner: 37 },
  ridgewood: { description: 'Queens neighborhood on the Brooklyn border, next to Bushwick.', banner: 38 },
  'jackson-heights': { description: 'Queens neighborhood around Roosevelt Avenue and 74th Street.', icon: 'bowl', banner: 39 },
  elmhurst: { description: 'Queens neighborhood along Broadway and Queens Boulevard.', icon: 'bowl', banner: 40 },
  flushing: { description: 'Northeast Queens neighborhood centered on Main Street.', icon: 'bowl', partial: true, banner: 41 },
  'flushing-meadows': {
    description: 'Large Queens park with the Unisphere, the Queens Museum and the USTA tennis center.',
    icon: 'tree',
    partial: true,
    banner: 42,
  },
  'hoboken-nj': {
    description: 'Mile-square city on the Hudson across from Chelsea and the West Village, linked by PATH trains and NY Waterway ferries.',
    icon: 'ferry',
    banner: 43,
  },
  'jersey-city-nj': {
    description: "New Jersey's second-largest city, facing Lower Manhattan across the Hudson, with PATH trains to the World Trade Center.",
    banner: 44,
  },
  'weehawken-nj': { description: 'Hudson River town on the Palisades, at the New Jersey end of the Lincoln Tunnel.', icon: 'pier', banner: 45 },
  'union-city-nj': { description: 'Dense Hudson County city on the Palisades, known for Bergenline Avenue.', banner: 46 },
  'the-battery': { description: 'The park at the tip of Manhattan, with ferries to Governors Island, Liberty Island and Ellis Island.', icon: 'ferry', banner: 47 },
  'yankee-stadium': { description: 'The Bronx around Yankee Stadium and Macombs Dam Park.', icon: 'star', banner: 48 },
};

/** Info for an area, with a plain fallback for areas that don't have written copy yet. */
export function regionInfo(r: Region) {
  const info = REGION_INFO[r.id];
  let seed = 0;
  for (const c of r.id) seed = (seed * 31 + c.charCodeAt(0)) % 997;
  const fallback =
    r.borough === 'New Jersey' ? `${r.name}, New Jersey.` : `Neighborhood in ${r.borough === 'Bronx' ? 'the Bronx' : r.borough}.`;
  return {
    description: info?.description ?? fallback,
    icon: info?.icon,
    partial: info?.partial || r.edge,
    banner: info?.banner ?? seed,
  };
}
