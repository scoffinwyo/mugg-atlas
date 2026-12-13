// Finding where a coffee shop is. Two routes, per the brief:
//  1. OpenStreetMap (Nominatim) search: no account or key. Usage rules followed: only after typing stops (caller debounces),
//     at most one request per second, no bulk lookups, one request at a time, results cached for the session.
//  2. A bundled list of cities (Natural Earth populated places) for when search finds nothing or there is no signal.
import cities from './geo/cities.json';
import knownShops from './geo/known-shops.json';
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
export const OSM_CREDIT = '© OpenStreetMap contributors, search by Photon';

const gap = async (signal) => { // at most one request a second, whichever service
  const wait = Math.max(0, lastRequest + 1100 - Date.now());
  if (wait) await new Promise((r) => setTimeout(r, wait));
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
  lastRequest = Date.now();
};

/** Lowercase, no accents, no apostrophes or punctuation, so "Peet's", "Peets" and "peet s" all compare alike. */
const norm = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/['’`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const near = (a, b) => { // edit distance of at most one or two, by word length
  if (a === b) return true;
  const max = a.length >= 7 ? 2 : a.length >= 4 ? 1 : 0;
  if (!max || Math.abs(a.length - b.length) > max) return false;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0]; prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const t = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = t;
    }
  }
  return prev[b.length] <= max;
};
/** How well a result matches what was typed: each typed word counts if it appears, starts a word, or is a near miss. */
function score(q, r) {
  const want = norm(q).split(' ').filter(Boolean), have = norm([r.name, r.city, r.address, r.country].join(' ')).split(' ');
  let s = 0;
  for (const w of want) {
    if (have.includes(w)) s += 1;
    else if (w.length >= 3 && have.some((h) => h.startsWith(w))) s += 0.8;
    else if (have.some((h) => near(w, h))) s += 0.6;
  }
  const nameWords = norm(r.name).split(' ');
  const nameHits = want.filter((w) => nameWords.some((n) => n === w || (w.length >= 3 && n.startsWith(w)) || near(w, n))).length;
  return s + nameHits * 0.5 + (r.cafe ? 1 : 0);
}

const SKIP_KEYS = new Set(['highway', 'place', 'boundary', 'natural', 'waterway', 'landuse', 'railway', 'building']);
const isCafe = (p) => p.osm_value === 'cafe' || p.osm_value === 'coffee' || p.osm_value === 'tea' || /coffee|cafe|caf[eé]|roast/i.test(p.name || '');

/** Photon (OpenStreetMap data, forgiving search): finds misspellings, missing apostrophes, partial names. */
async function searchPhoton(q, signal) {
  await gap(signal);
  const params = new URLSearchParams({ q, limit: '15', lang: 'en' });
  const res = await fetch('https://photon.komoot.io/api/?' + params, { signal, headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error('Search unavailable');
  const out = [];
  for (const f of (await res.json()).features || []) {
    const p = f.properties || {}, c = f.geometry?.coordinates;
    if (!p.name || !c || SKIP_KEYS.has(p.osm_key)) continue;
    const city = p.city || p.town || p.village || p.district || p.locality || p.county || p.state || '';
    const street = [p.housenumber, p.street].filter(Boolean).join(' ');
    out.push({ name: p.name, city, country: placeCountry(p.country), address: [street, city].filter(Boolean).join(', '), lat: +c[1], lon: +c[0], cafe: isCafe(p) });
  }
  return out;
}

/** Nominatim, the plain OpenStreetMap search: strict, so it is only the back-up. */
async function searchNominatim(q, signal) {
  await gap(signal);
  const params = new URLSearchParams({ q, format: 'jsonv2', addressdetails: '1', limit: '8', 'accept-language': 'en' });
  const res = await fetch('https://nominatim.openstreetmap.org/search?' + params, { signal, headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error('Search unavailable');
  return (await res.json()).map(fromOSM).filter((r) => r.name && isFinite(r.lat) && isFinite(r.lon));
}

/** Shop search. Typing the name does not have to be exact. Throws on network failure so the caller can say "search needs internet". */
export async function searchOSM(query, signal) {
  const q = query.trim().replace(/\s+/g, ' ');
  if (q.length < 3) return [];
  const key = norm(q);
  if (cache.has(key)) return cache.get(key);
  let list = [], failed = null;
  try { list = await searchPhoton(q, signal); } catch (e) { if (e.name === 'AbortError') throw e; failed = e; }
  if (!list.length) { // back-up: plain OpenStreetMap search, with the apostrophe spelled out
    try { list = await searchNominatim(q, signal); if (!list.length && /['’]/.test(q)) list = await searchNominatim(q.replace(/['’]/g, ' '), signal); if (list.length) failed = null; } catch (e) { if (e.name === 'AbortError') throw e; /* Photon answered with no matches, so a failed back-up is just "no match" */ }
  }
  if (failed && !list.length) throw failed;
  const seen = new Set();
  const out = list.map((r) => ({ ...r, s: score(q, r) })).sort((a, b) => b.s - a.s)
    .filter((r) => r.s >= 1 && !seen.has(norm(r.name) + '|' + r.lat.toFixed(3) + r.lon.toFixed(3)) && seen.add(norm(r.name) + '|' + r.lat.toFixed(3) + r.lon.toFixed(3)))
    .slice(0, 6).map(({ s: _s, cafe: _c, ...r }) => r);
  cache.set(key, out);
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

/** Shops already saved on this phone, plus a short list of known shops that the map data does not have.
 *  Works offline and instantly. Known shops that have no exact spot pin at the center of their city. */
export function localShops(query, saved = []) {
  const q = String(query || '').trim();
  if (q.length < 3) return [];
  const pool = [
    ...saved.filter((s) => s.name && s.city).map((s) => ({ name: s.name, city: s.city, country: s.country || '', address: s.address || '', lat: s.lat, lon: s.lon, approx: s.locSource === 'city', cafe: true })),
    ...knownShops.map((s) => ({ ...s, address: '', cafe: true }))
  ].filter((r) => isFinite(r.lat) && isFinite(r.lon));
  const seen = new Set();
  return pool.map((r) => ({ ...r, s: score(q, r) })).filter((r) => r.s >= 2).sort((a, b) => b.s - a.s)
    .filter((r) => { const k = norm(r.name) + '|' + norm(r.city); return !seen.has(k) && seen.add(k); })
    .slice(0, 3).map(({ s: _s, cafe: _c, ...r }) => r);
}
