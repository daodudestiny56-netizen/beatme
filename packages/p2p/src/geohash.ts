/**
 * Geohash, for "players near you". A 5-character cell is about 4.9 km × 4.9 km: a phone shares
 * only its cell, never its position, and looks for players in its own cell and the 8 around it.
 */
const BASE32 = "0123456789bcdefghjkmnpqrstuvwxyz";

/** The ~5 km area a phone announces. */
export const NEARBY_PRECISION = 5;

export function encodeGeohash(lat: number, lon: number, precision = NEARBY_PRECISION): string {
  let latMin = -90;
  let latMax = 90;
  let lonMin = -180;
  let lonMax = 180;
  let hash = "";
  let bits = 0;
  let value = 0;
  let evenBit = true;
  while (hash.length < precision) {
    if (evenBit) {
      const mid = (lonMin + lonMax) / 2;
      if (lon >= mid) {
        value = (value << 1) | 1;
        lonMin = mid;
      } else {
        value <<= 1;
        lonMax = mid;
      }
    } else {
      const mid = (latMin + latMax) / 2;
      if (lat >= mid) {
        value = (value << 1) | 1;
        latMin = mid;
      } else {
        value <<= 1;
        latMax = mid;
      }
    }
    evenBit = !evenBit;
    if (++bits === 5) {
      hash += BASE32[value];
      bits = 0;
      value = 0;
    }
  }
  return hash;
}

/** The cell's centre and size, in degrees. */
export function decodeGeohash(hash: string): {
  lat: number;
  lon: number;
  latErr: number;
  lonErr: number;
} {
  let latMin = -90;
  let latMax = 90;
  let lonMin = -180;
  let lonMax = 180;
  let evenBit = true;
  for (const char of hash) {
    const index = BASE32.indexOf(char);
    if (index < 0) throw new Error(`Not a geohash: ${hash}`);
    for (let bit = 4; bit >= 0; bit--) {
      const on = (index >> bit) & 1;
      if (evenBit) {
        const mid = (lonMin + lonMax) / 2;
        if (on) lonMin = mid;
        else lonMax = mid;
      } else {
        const mid = (latMin + latMax) / 2;
        if (on) latMin = mid;
        else latMax = mid;
      }
      evenBit = !evenBit;
    }
  }
  return {
    lat: (latMin + latMax) / 2,
    lon: (lonMin + lonMax) / 2,
    latErr: (latMax - latMin) / 2,
    lonErr: (lonMax - lonMin) / 2,
  };
}

/** The cell and its 8 neighbours: everyone within roughly 5 to 10 km. */
export function nearbyCells(hash: string): string[] {
  const { lat, lon, latErr, lonErr } = decodeGeohash(hash);
  const cells = new Set<string>();
  for (const dLat of [-1, 0, 1]) {
    for (const dLon of [-1, 0, 1]) {
      const nLat = Math.max(-89.999, Math.min(89.999, lat + dLat * latErr * 2));
      let nLon = lon + dLon * lonErr * 2;
      if (nLon > 180) nLon -= 360;
      if (nLon < -180) nLon += 360;
      cells.add(encodeGeohash(nLat, nLon, hash.length));
    }
  }
  return [...cells];
}
