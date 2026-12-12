// Builds src/geo/cities.json from Natural Earth 10m populated places (public domain), used as the offline fallback
// when OpenStreetMap search finds nothing. Run: node scripts/make-city-list.mjs <path to ne_10m_populated_places_simple.geojson>
import { readFileSync, writeFileSync } from 'node:fs';
const src = process.argv[2];
if (!src) throw new Error('Pass the path to ne_10m_populated_places_simple.geojson (Natural Earth v5.1.2).');
const g = JSON.parse(readFileSync(src, 'utf8'));
const rows = g.features.map((f) => f.properties)
  .filter((p) => p.pop_max >= 100000 || p.adm0cap === 1)
  .map((p) => [p.nameascii && p.name !== p.nameascii && /[^\x00-\x7f]/.test(p.name) ? p.name : p.name, p.adm0name, Math.round(p.latitude * 1e3) / 1e3, Math.round(p.longitude * 1e3) / 1e3, p.pop_max])
  .sort((a, b) => b[4] - a[4]);
// drop duplicate "name + country" entries, keep the biggest
const seen = new Set(), out = [];
for (const r of rows) { const k = r[0] + '|' + r[1]; if (!seen.has(k)) { seen.add(k); out.push(r.slice(0, 4)); } }
writeFileSync('src/geo/cities.json', JSON.stringify(out));
console.log(out.length, 'cities');
