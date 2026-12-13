// Finding where a coffee shop is. Two routes, per the brief:
//  1. OpenStreetMap (Nominatim) search: no account or key. Usage rules followed: only after typing stops (caller debounces),
//     at most one request per second, no bulk lookups, one request at a time, results cached for the session.
//  2. A bundled list of cities (Natural Earth populated places) for when search finds nothing or there is no signal.
import cities from './geo/cities.json';
import { placeCountry } from './countries.js';

const fold = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const index = cities.map(([name, country, lat, lon]) => ({ name, country: placeCountry(country), lat, lon, key: fold(name) }));

/** Bundled cities, biggest first. Prefix matches beat word-prefix matches. */
export function searchCities(query, limit = 8) {
  const q = fold(query);
  if (!q) return [];
  const starts = [], words = [];
  for (const c of index) {
    if (c.key.startsWith(q)) starts.push(c);
    else if (c.key.split(' ').some((w) => w.startsWith(q))) words.push(c);
    if (starts.length >= limit) break;
  }
  return [...starts, ...words].slice(0, limit);
}

let lastRequest = 0;
const cache = new Map();
export const OSM_CREDIT = '© OpenStreetMap contributors';

/** Nominatim search. Throws on network failure so the caller can say "search needs internet". */
export async function searchOSM(query, signal) {
  const q = query.trim();
  if (q.length < 3) return [];
  if (cache.has(q)) return cache.get(q);
  const wait = Math.max(0, lastRequest + 1100 - Date.now()); // at most one request per second
  if (wait) await new Promise((r) => setTimeout(r, wait));
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
  lastRequest = Date.now();
  const params = new URLSearchParams({ q, format: 'jsonv2', addressdetails: '1', limit: '6', 'accept-language': 'en' });
  const res = await fetch('https://nominatim.openstreetmap.org/search?' + params, { signal, headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error('Search unavailable');
  const out = (await res.json()).map(fromOSM).filter((r) => r.name && isFinite(r.lat) && isFinite(r.lon));
  // Nominatim finds nothing for very specific names ("Monmouth Coffee Borough Market London"), so try the first two words plus the city
  const words = q.split(/\s+/);
  if (!out.length && words.length > 3 && !signal?.aborted) {
    const shorter = [...words.slice(0, 2), words[words.length - 1]].join(' ');
    const again = await searchOSM(shorter, signal);
    cache.set(q, again);
    return again;
  }
  cache.set(q, out);
  return out;
}

const boundsCache = new Map();
/** The extent of a city as [[south, west], [north, east]], or null. One request per city, cached. */
export async function cityBounds(city, country) {
  const q = [city, country].filter(Boolean).join(', ');
  if (boundsCache.has(q)) return boundsCache.get(q);
  const wait = Math.max(0, lastRequest + 1100 - Date.now());
  if (wait) await new Promise((r) => setTimeout(r, wait));
  lastRequest = Date.now();
  const params = new URLSearchParams({ q, format: 'jsonv2', limit: '1', 'accept-language': 'en' });
  const res = await fetch('https://nominatim.openstreetmap.org/search?' + params, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error('Search unavailable');
  const bb = (await res.json())[0]?.boundingbox?.map(parseFloat);
  const out = bb && bb.length === 4 && bb.every(isFinite) ? [[bb[0], bb[2]], [bb[1], bb[3]]] : null;
  boundsCache.set(q, out);
  return out;
}

function fromOSM(r) {
  const a = r.address || {};
  const city = a.city || a.town || a.village || a.municipality || a.suburb || a.county || a.state || '';
  const street = [a.house_number, a.road].filter(Boolean).join(' ');
  return {
    name: r.name || String(r.display_name || '').split(',')[0].trim(),
    city,
    country: placeCountry(a.country),
    address: [street, city].filter(Boolean).join(', '),
    lat: parseFloat(r.lat),
    lon: parseFloat(r.lon)
  };
}
