// Builds src/geo/country-names.json from the Natural Earth data, so spelling always comes from Natural Earth.
// Run: node scripts/make-country-list.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const geo = JSON.parse(readFileSync('src/geo/countries-50m.json', 'utf8'));
const SKIP = new Set(['ATA', 'ATF', 'HMD', 'SGS', 'KAS', 'ATC', 'IOA', 'USA']); // USA is offered only as "United States (Hawaii)"
const ALIASES = {
  'Democratic Republic of the Congo': ['DR Congo', 'DRC', 'Congo Kinshasa', 'Zaire'],
  'Republic of the Congo': ['Congo', 'Congo Brazzaville'],
  "People's Republic of China": ['China'],
  'Ivory Coast': ["Côte d'Ivoire", "Cote d'Ivoire"],
  'East Timor': ['Timor-Leste', 'Timor Leste'],
  'Myanmar': ['Burma'],
  'The Gambia': ['Gambia'],
  'Czech Republic': ['Czechia'],
  'Eswatini': ['Swaziland'],
  'United Kingdom': ['UK', 'Britain', 'England', 'Scotland'],
  'Laos': ['Lao'],
  'Vietnam': ['Viet Nam'],
  'Cape Verde': ['Cabo Verde'],
  'The Bahamas': ['Bahamas'],
  'Turkey': ['Türkiye', 'Turkiye'],
  'Tanzania': ['Zanzibar'],
  'Saint Helena': ['St Helena'], 'Saint Lucia': ['St Lucia'],
  'Papua New Guinea': ['PNG']
};
const COFFEE = new Set([
  'Brazil', 'Burundi', 'Colombia', 'Costa Rica', 'Cuba', 'Democratic Republic of the Congo', 'Dominican Republic', 'Ecuador',
  'El Salvador', 'Ethiopia', 'Guatemala', 'Haiti', 'Honduras', 'India', 'Indonesia', 'Jamaica', 'Kenya', 'Laos', 'Malawi', 'Mexico',
  'Myanmar', 'Nicaragua', 'Panama', 'Papua New Guinea', 'Peru', 'Philippines', 'Rwanda', 'Tanzania', 'Thailand', 'Uganda', 'Vietnam',
  'Yemen', 'Zambia', 'Zimbabwe', 'Bolivia', 'Venezuela', 'Cameroon', 'Ivory Coast', 'Madagascar', 'Nepal', "People's Republic of China",
  'East Timor', 'Sri Lanka', 'Puerto Rico', 'Togo', 'Angola', 'Taiwan', 'United States (Hawaii)'
]);

const list = geo.features
  .filter((f) => !SKIP.has(f.properties.ADM0_A3))
  .map((f) => f.properties.NAME_EN)
  .concat(['United States (Hawaii)'])
  .sort((a, b) => a.localeCompare(b, 'en'))
  .map((n) => ({ n, ...(ALIASES[n] ? { a: ALIASES[n] } : {}), ...(n === 'United States (Hawaii)' ? { a: ['Hawaii', 'Kona', 'USA', 'United States'] } : {}), ...(COFFEE.has(n) ? { c: 1 } : {}) }));

for (const c of COFFEE) if (!list.some((x) => x.n === c)) throw new Error('Coffee country not in Natural Earth list: ' + c);
writeFileSync('src/geo/country-names.json', JSON.stringify(list));
console.log(list.length, 'countries,', list.filter((x) => x.c).length, 'common coffee origins');

// Coffee regions for the Home treemap (the Map's three zoom views, plus Europe, North America and Other).
const region = (p) => {
  if (p.CONTINENT === 'South America' || ['Central America', 'Caribbean'].includes(p.SUBREGION) || p.NAME_EN === 'Mexico') return 'Latin America';
  if (p.CONTINENT === 'Africa' || ['Yemen', 'Saudi Arabia', 'Oman'].includes(p.NAME_EN)) return 'Africa and Arabia';
  if (p.CONTINENT === 'Asia' || p.CONTINENT === 'Oceania' || p.CONTINENT === 'Seven seas (open ocean)') return 'Asia and Pacific';
  if (p.CONTINENT === 'Europe') return 'Europe';
  if (p.CONTINENT === 'North America') return 'North America';
  return 'Other';
};
const regions = { 'United States (Hawaii)': 'Asia and Pacific', 'United States of America': 'North America' };
for (const f of geo.features) if (!SKIP.has(f.properties.ADM0_A3)) regions[f.properties.NAME_EN] = region(f.properties);
writeFileSync('src/geo/regions.json', JSON.stringify(regions));
console.log(Object.entries(regions).filter(([n]) => ['Ethiopia', 'Kenya', 'Colombia', 'Mexico', 'Yemen', 'Indonesia', 'Panama', 'Tanzania'].includes(n)));
