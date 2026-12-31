// How one growing region compares with every other region the app knows. Everything here is counted from regionfacts.js.
import { FACTS } from './regionfacts.js';
import { GROW } from './growregions.js';
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** 'October to January' -> [9, 10, 11, 0]. Null when the harvest is unknown or not given as months. */
const monthsOf = (t) => { const m = /^([A-Z][a-z]+) to ([A-Z][a-z]+)/.exec(t || ''), a = m ? MONTHS.indexOf(m[1]) : -1, b = m ? MONTHS.indexOf(m[2]) : -1; return a < 0 || b < 0 ? null : Array.from({ length: ((b - a + 12) % 12) + 1 }, (_, i) => (a + i) % 12); };
// What a variety is and how widespread, in place of counts: the app lists only a few main varieties per region, so counting them would mislead.
// First match wins, so the most telling variety comes first. `rare` ones count as something that sets a region apart.
const VARIETIES = [
  [/landraces/, 'Thousands of local types found almost nowhere else. Arabica comes from Ethiopia.', 1], [/Udaini/, 'Old Yemeni types that are rarely grown anywhere else.', 1],
  [/Gesha/, 'Gesha came from Ethiopia but became famous in Panama. It is now planted in small amounts worldwide.', 1], [/Pink Bourbon/, 'Pink Bourbon is mostly a Colombian specialty.', 1],
  [/Sidra/, 'Sidra is mostly an Ecuadorian specialty.', 1], [/SL34/, 'SL28 and SL34 were selected in Kenya and are rare outside East Africa.', 1], [/SL14/, 'SL14 and SL28 were selected in Kenya and are rare outside East Africa.', 1],
  [/Pacamara/, 'Pacas and Pacamara both come from El Salvador.', 1], [/Villa Sarchi/, 'Villa Sarchi was discovered in Costa Rica and is not common elsewhere.', 1], [/Parainema/, 'Parainema was developed in Honduras to resist disease.', 1], [/Lempira/, 'Lempira was developed in Honduras to resist leaf rust.', 1],
  [/Castillo/, 'Castillo was bred in Colombia to resist leaf rust and is grown mainly there.', 1], [/Ateng/, 'Ateng and Tim Tim are local names for hardy hybrids, common in Indonesia.', 0], [/S274/, 'Robusta types bred or long grown in India.', 0], [/S795/, 'S795 was bred in India and is also common in Indonesia.', 0],
  [/Mibirizi/, 'Older Bourbon relatives, mostly kept in Burundi and Rwanda.', 1], [/Maracaturra/, 'Maracaturra has very large beans and is grown in small amounts in Central America.', 1], [/Mokka/, 'Mokka has tiny beans and is rare worldwide.', 1],
  [/Conilon/, 'Conilon is the Brazilian name for robusta.', 0], [/^Robusta$/, 'Robusta has more caffeine and a stronger, more bitter taste than arabica.', 0], [/Mundo Novo/, 'Mundo Novo was discovered in Brazil, a natural cross of Typica and Bourbon.', 0],
  [/Catimor/, 'Catimor is a hardy hybrid that resists leaf rust, common across Asia.', 0], [/^Red Bourbon$/, 'Many countries replaced Bourbon with higher-yielding types. Here it is still the main one.', 1], [/Kent/, 'Kent was discovered in India and later planted in East Africa.', 0],
  [/^Typica/, 'Typica is one of the oldest types. Most countries have moved to higher-yielding ones.', 1], [/Blue Mountain/, 'Blue Mountain is a Typica that started in Jamaica.', 0], [/Catu|Caturra|Bourbon/, 'Widely grown types, common across Latin America.', 0]
];
const processOf = (t) => (/hulled/i.test(t) ? 'wet-hulled' : /honey/i.test(t) ? 'honey' : /pulped/i.test(t) ? 'pulped natural' : /^(Mostly n|N)atural$/.test(t) ? 'natural' : /^(Mostly w|W)ashed$/.test(t) ? 'washed' : 'both');
const grownOf = (t) => (/^Arabica$/.test(t) ? 'arabica' : /robusta/i.test(t) && /^Mostly/.test(t) ? 'robusta' : 'both');
const ALL = Object.entries(FACTS).flatMap(([country, m]) => [...m].map(([id, f]) => ({ country, id, mid: (f.lo + f.hi) / 2, lat: Math.abs(GROW[country].regions.find((r) => r.id === id).at[1]), months: monthsOf(f.harvest), varieties: f.varieties, process: processOf(f.process), grown: grownOf(f.grown) })));
export const TOTAL = ALL.length;
const mids = ALL.map((r) => r.mid).sort((a, b) => a - b);
export const MIDDLE = mids[Math.floor(TOTAL / 2)];
const PICKING = MONTHS.map((_, m) => ALL.filter((r) => r.months?.includes(m)).length);
const PROCESS = { 'wet-hulled': 'Wet-hulled', honey: 'Uses honey process', 'pulped natural': 'Uses pulped natural process', natural: 'Mostly dried whole as natural coffee' };
const share = (n, of) => `about ${Math.max(5, Math.min(95, Math.round((n / of) * 20) * 5))}%`; // rounded, since many altitudes are estimates
const like = (n) => (n === 1 ? 'like 1 other region' : `like ${n} other regions`);

/** { altitude, grown, varieties, process: sentences; mids: every region's altitude; mid; months; picking; apart: what is unusual, rarest first } */
export function compare(country, id) {
  const me = ALL.find((r) => r.country === country && r.id === id), others = TOTAL - 1, n = (fn) => ALL.filter((r) => r !== me && fn(r)).length, apart = [];
  const below = n((r) => r.mid < me.mid), above = n((r) => r.mid > me.mid), top = Math.max(below, above) / others, high = below >= above;
  const world = above === 0 ? `The highest of all ${TOTAL} regions` : below === 0 ? `The lowest of all ${TOTAL} regions` : top < 0.6 ? `Close to the middle of all ${TOTAL} regions` : `${high ? 'Higher' : 'Lower'} than ${share(Math.max(below, above), others)} of all regions`;
  const home = ALL.filter((r) => r.country === country && r !== me), inCountry = home.length < 2 ? '' : home.every((r) => r.mid < me.mid) ? 'the highest in this country' : home.every((r) => r.mid > me.mid) ? 'the lowest in this country' : '';
  const altitude = `${world}${inCountry && above && below ? `, and ${inCountry}` : ''}.`;
  if (top >= 0.8) apart.push([1 - top, altitude]); else if (inCountry) apart.push([0.3, `${inCountry[0].toUpperCase()}${inCountry.slice(1)}.`]);
  const sameGrown = n((r) => r.grown === me.grown);
  const grown = me.grown === 'arabica' ? `Like ${sameGrown} of the other ${others} regions.` : `Only ${sameGrown} other regions ${me.grown === 'robusta' ? 'are mostly robusta' : 'grow both'}.`;
  if (me.grown !== 'arabica') apart.push([sameGrown / others, me.grown === 'robusta' ? `Mostly robusta, ${like(sameGrown)}.` : `Grows both arabica and robusta, ${like(sameGrown)}.`]);
  const v = VARIETIES.find(([re]) => re.test(me.varieties)), varieties = v ? v[1] : '';
  if (v?.[2]) apart.push([0.05, varieties]);
  const same = n((r) => r.process === me.process), process = me.process === 'washed' ? `Like ${same} of the other ${others} regions.` : `Only ${same} other regions ${me.process === 'both' ? 'use both' : 'do this'}.`;
  if (PROCESS[me.process]) apart.push([same / others, `${PROCESS[me.process]}, ${like(same)}.`]);
  if (me.lat >= 18) { const nearer = n((r) => r.lat < me.lat); apart.push([1 - nearer / others, nearer === others ? 'The farthest region from the equator, so coffee can grow lower down.' : `Farther from the equator than ${share(nearer, others)} of regions, so coffee can grow lower down.`]); }
  apart.sort((a, b) => a[0] - b[0]);
  if (!apart.length) apart.push([1, `Fairly typical. Its height is ${top < 0.6 ? 'close to the middle of' : `${high ? 'above' : 'below'} most of`} all ${TOTAL} regions, and it is ${me.process === 'washed' ? 'washed, like most' : 'arabica, like most'}.`]);
  return { altitude, grown, varieties, process, mids, mid: me.mid, months: me.months, picking: PICKING, apart: apart.slice(0, 3).map((a) => a[1]) };
}
