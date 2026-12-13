/**
 * The ONE transform shared by every map layer (overview, baked city tiles, clickable areas,
 * labels and pins). Ground: equirectangular metres at a fixed latitude, north up, with the
 * ground plane tilted (y squashed) for the bird's-eye view. Building height is extruded
 * straight up the screen, so a footprint, an area outline and a pin at the same lon/lat always
 * land on the same world pixel. The origin is fixed (NW of New York State) so tiles never move.
 */
export type LonLat = [number, number];
export type Pt = [number, number];

export const METRES_PER_PX = 3;
export const TILT = 0.72; // ground-plane foreshortening
export const HEIGHT_SCALE = 1.15; // vertical exaggeration so low-rise blocks still read as 3D
export const LAT0 = 40.75;
export const ORIGIN: LonLat = [-80.0, 45.1];
export const TILE = 512; // world px per baked tile

export const KX = (111320 * Math.cos((LAT0 * Math.PI) / 180)) / METRES_PER_PX; // px per degree lon
export const KY = (110574 / METRES_PER_PX) * TILT; // px per degree lat

export function project([lon, lat]: LonLat): Pt {
  return [(lon - ORIGIN[0]) * KX, (ORIGIN[1] - lat) * KY];
}

/** Metres of real height → world px of vertical extrusion. */
export function heightPx(metres: number): number {
  return (metres / METRES_PER_PX) * HEIGHT_SCALE * TILT;
}
