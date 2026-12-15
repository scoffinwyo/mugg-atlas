// Finding where a coffee shop is. Two routes, per the brief:
//  1. OpenStreetMap (Nominatim) search: no account or key. Usage rules followed: only after typing stops (caller debounces),
//     at most one request per second, no bulk lookups, one request at a time, results cached for the session.
//  2. A bundled list of cities (Natural Earth populated places) for when search finds nothing or there is no signal.
import cities from './geo/cities.json';
import knownShops from './geo/known-shops.json';
import { placeCountry, canonicalCountry } from './countries.js';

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
  const wait = Math.max(0, lastRequest + 1000 - Date.now());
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
// Words that say "coffee shop" but not which one. They barely count, so "Air Roastery" cannot pass for "Earth Roastery".
const GENERIC = new Set(['coffee', 'cafe', 'caffe', 'roaster', 'roasters', 'roastery', 'roasting', 'co', 'company', 'the', 'and', 'of', 'shop', 'house', 'bar', 'espresso', 'tea']);
// What people type for a city on the end of a shop name.
const ABBR = { sf: 'san francisco', nyc: 'new york', la: 'los angeles', dc: 'washington', pdx: 'portland', atx: 'austin', stl: 'st louis', slc: 'salt lake city' };
const expand = (q) => q.replace(/(\S+)$/, (w) => ABBR[w.toLowerCase().replace(/\./g, '')] || w);
const cityByKey = new Map();
for (const c of index) if (!cityByKey.has(norm(c.name))) cityByKey.set(norm(c.name), c); // list is biggest first

/** "earth roastery kuwait" -> the shop words and the place on the end (a country or one of the bundled cities), if there is one. */
function splitPlace(q) {
  const words = norm(q).split(' ').filter(Boolean);
  for (let n = Math.min(3, words.length - 1); n >= 1; n--) {
    const tail = words.slice(-n).join(' '), country = canonicalCountry(tail), city = cityByKey.get(tail);
    if (!country && !city) continue;
    const name = words.slice(0, -n);
    if (name.every((w) => GENERIC.has(w))) break; // "Cafe Colombia" is a shop name, not a place
    return { name, place: { tail, country: country || city.country, isCountry: !!country } };
  }
  return { name: words, place: null };
}
const wordHit = (w, words) => words.includes(w) ? 1 : w.length >= 3 && words.some((n) => n.startsWith(w)) ? 0.85 : words.some((n) => near(w, n)) ? 0.7 : 0;

/** How well a result fits what was typed, or null if it does not fit.
 *  The shop's own name has to match (misspellings, missing apostrophes and half-typed words are fine); the place on the end
 *  only moves a result up or down. Words like "coffee" barely count. */
function rank(q, r) {
  const { name, place } = splitPlace(q);
  if (!name.length) return null;
  const nameW = norm(r.name).split(' '), placeW = norm([r.city, r.address, r.country].join(' ')).split(' ');
  let hit = 0, total = 0, nameHits = 0, strongHits = 0, distinctive = 0, strong = 0;
  for (const w of name) {
    const wt = GENERIC.has(w) ? 0.3 : 1;
    total += wt;
    if (wt === 1) { distinctive++; if (w.length >= 3) strong++; }
    const n = wordHit(w, nameW);
    if (n) { hit += wt * n; if (wt === 1) { nameHits++; if (w.length >= 3) strongHits++; } } else hit += wt * wordHit(w, placeW) * 0.5; // a street or neighborhood typed after the name
  }
  const cover = hit / total;
  // the name has to match on a real word: "SF" alone must not pull in "SF Minimart"
  if (cover < 0.5 || (strong ? !strongHits : distinctive && !nameHits)) return null;
  const inPlace = place && (norm(r.name).includes(place.tail) || (place.isCountry ? canonicalCountry(r.country) === place.country : norm([r.city, r.address].join(' ')).includes(place.tail)));
  return { s: cover * 10 + (r.cafe ? 2 : 0) + (place ? (inPlace ? 3 : -3) : 0), inPlace };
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
  const q = expand(query.trim().replace(/\s+/g, ' '));
  if (q.length < 3) return [];
  const key = norm(q);
  if (cache.has(key)) return cache.get(key);
  const keep = (list) => { // drop what does not fit, best first, one of each
    const seen = new Set();
    const ranked = list.map((r) => ({ r, k: rank(q, r) })).filter((x) => x.k).sort((a, b) => b.k.s - a.k.s)
      .filter(({ r }) => { const id = norm(r.name) + '|' + r.lat.toFixed(3) + r.lon.toFixed(3); return !seen.has(id) && seen.add(id); });
    const inPlace = ranked.filter((x) => x.k.inPlace);
    const pool = inPlace.length ? inPlace : ranked;
    const cafes = pool.filter((x) => x.r.cafe);
    const shown = cafes.length ? cafes : pool;
    return shown.slice(0, splitPlace(q).place && !inPlace.length ? 3 : 6).map(({ r }) => { const { cafe: _c, ...rest } = r; return rest; });
  };
  let raw = [], failed = null;
  try { raw = await searchPhoton(q, signal); } catch (e) { if (e.name === 'AbortError') throw e; failed = e; }
  let out = keep(raw);
  const words = q.split(' ');
  if (!out.length && !failed && words.length >= 2) { // a place the map does not know ("Mission", "SF"): try the shop words alone
    try { out = keep(await searchPhoton(words.slice(0, -1).join(' '), signal)); } catch (e) { if (e.name === 'AbortError') throw e; }
  }
  if (!out.length && !raw.length) { // Photon found nothing at all: plain OpenStreetMap search as the back-up, apostrophe spelled out
    try {
      let list = await searchNominatim(q, signal);
      if (!list.length && /['’]/.test(q)) list = await searchNominatim(q.replace(/['’]/g, ' '), signal);
      out = keep(list); if (list.length) failed = null;
    } catch (e) { if (e.name === 'AbortError') throw e; /* Photon answered with no matches, so a failed back-up is just "no match" */ }
  }
  if (failed && !out.length) throw failed;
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
  return pool.map((r) => ({ r, k: rank(q, r) })).filter((x) => x.k && x.k.s >= 9).sort((a, b) => b.k.s - a.k.s)
    .filter(({ r }) => { const id = norm(r.name) + '|' + norm(r.city); return !seen.has(id) && seen.add(id); })
    .slice(0, 3).map(({ r }) => { const { cafe: _c, ...rest } = r; return rest; });
}
