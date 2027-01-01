// What a country's page says about its coffee: usual tasting notes, what shapes the flavor, and when it is picked and arrives.
// Most of it is worked out from regionfacts.js and regiontaste.js; the sentences below are the parts written by hand.
import { FACTS } from './regionfacts.js';
import { tasteOf } from './regiontaste.js';
import { monthsOf } from './compare.js';

// Flavor words that mean much the same thing share one note and one icon. Words about a cup's character (sweet, balanced) are left out.
const NOTES = [
  ['Florals', /floral|flower|jasmine|rose/i], ['Citrus', /citrus|lime|lemon|orange|tangerine|grapefruit/i], ['Berry', /berry|currant/i],
  ['Fruit', /fruit(?!y)|peach|apple|pear|cherry|apricot|nectarine|plum|raisin|guava/i], ['Caramel', /caramel|toffee|brown sugar|molasses/i], ['Chocolate', /chocolate|cocoa/i],
  ['Nuts', /nuts|almond|walnut/i], ['Spice', /spice/i], ['Herbs', /herbs/i], ['Wine', /wine/i], ['Earth', /earth|wood/i], ['Honey', /honey/i]
];
const FIRST = ['Chocolate', 'Citrus', 'Berry', 'Fruit', 'Caramel', 'Spice', 'Herbs', 'Nuts', 'Florals', 'Wine', 'Earth', 'Honey']; // settles ties

const S = '#e0c3bd', M = '#a58088', turn = (n, f) => Array.from({ length: n }, (_, i) => f((360 / n) * i)).join(''), dots = (list, r) => list.map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`).join('');
const leaf = (x, y, a, z, c) => `<path d="M0 0C5-4 6-12 0-19C-6-12-5-4 0 0Z" fill="${c}" transform="translate(${x} ${y}) rotate(${a}) scale(${z})"/>`;
const ICONS = {
  Citrus: `<g transform="rotate(-28 24 26)"><path d="M5 26c2-1 3-2 4.500-4.500C12.500 16 18 13 24 13s11.500 3 14.500 8.500C40 24 41 25 43 26c-2 1-3 2-4.500 4.500C35.500 36 30 39 24 39S12.500 36 9.500 30.500C8 28 7 27 5 26Z" fill="${S}"/><path d="M15 31c2.200 2.600 5.400 4 9 4" stroke="${M}" stroke-width="2.600" stroke-linecap="round" fill="none"/></g><path d="M30 12C30 6 35 3 42 4c0 6-5 9.500-12 8Z" fill="${M}"/>`,
  Fruit: `<path d="M24 12c-3.500 0-5.500 2.700-6 6.500-.5 3.800-2.500 5-4.500 7.500-1.700 2.100-2.500 4.400-2.500 7C11 39.500 16.500 44 24 44s13-4.500 13-11c0-2.600-.8-4.900-2.500-7-2-2.500-4-3.700-4.500-7.500-.5-3.800-2.500-6.500-6-6.500Z" fill="${S}"/><path d="M17 32c-.2 3.200 1.800 5.600 4.800 6.500M24 12.500c0-3 .6-5.500 2-8" stroke="${M}" stroke-width="2.600" stroke-linecap="round" fill="none"/><path d="M26.500 9.500c2-4 6-5 10.500-3.500-2 4-6 5-10.500 3.500Z" fill="${M}"/>`,
  Chocolate: `<g transform="rotate(10 24 24)"><rect x="11" y="4" width="26" height="30" rx="3.500" fill="${S}"/><path d="M24 4v22M11 14.500h26" stroke="${M}" stroke-width="2.600"/><path d="M9.500 24.500l4.800-2.500 4.900 2.500 4.800-2.500 4.800 2.500 4.900-2.500 4.800 2.500V41a3.500 3.500 0 0 1-3.500 3.500H13A3.500 3.500 0 0 1 9.500 41Z" fill="${M}"/></g>`,
  Florals: turn(5, (a) => `<ellipse cx="24" cy="12.500" rx="6.800" ry="9" fill="${S}" transform="rotate(${a} 24 24)"/>`) + dots([[24, 24, M]], 5.5),
  Berry: dots([[15, 19, S], [24, 17, M], [33, 19, S], [19.5, 27, S], [28.5, 27, M], [24, 35.5, S]], 5.6) + `<path d="M24 13c-3-4-7-5-11-4 2 4 6 6 11 4ZM24 13c3-4 7-5 11-4-2 4-6 6-11 4Z" fill="${M}"/>`,
  Herbs: `<path d="M24 46V20" stroke="${M}" stroke-width="3" stroke-linecap="round"/>` + leaf(24, 23, 0, 1.05, S) + leaf(24, 29, -58, 1, S) + leaf(24, 29, 58, 1, S) + leaf(24, 41, -62, 1.1, M) + leaf(24, 41, 62, 1.1, M),
  Spice: turn(6, (a) => `<path d="M24 24C18.500 17 19.500 9 24 3c4.500 6 5.500 14 0 21Z" fill="${S}" transform="rotate(${a} 24 24)"/><ellipse cx="24" cy="12.500" rx="1.700" ry="3.400" fill="${M}" transform="rotate(${a} 24 24)"/>`) + dots([[24, 24, M]], 3),
  Nuts: `<path d="M24 5c9 7 14 15 14 23 0 9-6 15-14 15s-14-6-14-15C10 20 15 12 24 5Z" fill="${S}"/><path d="M24 14v20M17 21c-1.500 4-1.500 8 0 12M31 21c1.500 4 1.500 8 0 12" stroke="${M}" stroke-width="2.600" stroke-linecap="round" fill="none"/>`,
  Caramel: `<path d="M13 17 4 11v26l9-6ZM35 17l9-6v26l-9-6Z" fill="${M}"/><rect x="11" y="13" width="26" height="22" rx="7" fill="${S}"/><path d="M19 19v10M26 19v10" stroke="${M}" stroke-width="2.600" stroke-linecap="round"/>`,
  Wine: `<path d="M13 5h22c2 12-2 22-11 22S11 17 13 5Z" fill="${S}"/><path d="M12.700 13h22.600c.2 8-4 14-11.300 14S12.500 21 12.700 13Z" fill="${M}"/><path d="M24 27v14M15 43h18" stroke="${S}" stroke-width="3.200" stroke-linecap="round"/>`,
  Earth: `<path d="M24 25V16" stroke="${M}" stroke-width="3" stroke-linecap="round"/>` + leaf(24, 18, -50, 0.9, S) + leaf(24, 18, 50, 0.9, S) + `<path d="M5 38c0-8 9-14 19-14s19 6 19 14c0 3-2 5-5 5H10c-3 0-5-2-5-5Z" fill="${M}"/>`,
  Honey: `<path d="M24 4c8 11 13 18 13 26 0 8-5 14-13 14s-13-6-13-14C11 22 16 15 24 4Z" fill="${S}"/><path d="M17 31c0 4 2 7 6 8" stroke="${M}" stroke-width="2.600" stroke-linecap="round" fill="none"/>`
};
export const noteIcon = (note) => `<svg viewBox="0 0 48 48" width="24" height="24" aria-hidden="true">${ICONS[note]}</svg>`;

const tile = (art) => `<svg viewBox="0 0 48 48" width="56" height="56" aria-hidden="true"><rect width="48" height="48" rx="14" fill="#472a34"/>${art}</svg>`;
const ELEVATION = tile(`<path d="M7 37 L20 14 Q22 11 24 14 L30 24 L32.500 20.500 Q34 18.500 35.500 20.500 L42 37 Z" fill="${M}"/><path d="M16.500 20.200 L20 14 Q22 11 24 14 L27.600 20.200 L24.500 23 L22 20.500 L19.500 23 Z" fill="#fbe9e1"/>`);
const PROCESS = tile(`<g transform="translate(24 19) rotate(38)"><ellipse rx="8.5" ry="11.5" fill="#fbe9e1"/><path d="M0 -11.5 C-5.5 -4 5.5 4 0 11.5" fill="none" stroke="#472a34" stroke-width="2"/></g><path d="M9 35.500 q3.750 -4 7.500 0 t7.500 0 t7.500 0 t7.500 0 M9 41 q3.750 -4 7.500 0 t7.500 0 t7.500 0 t7.500 0" fill="none" stroke="${M}" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/>`);
const VARIETIES = tile(`<path d="M24 21 C14 23 8 17 6.500 9 C16 7 23 11 24 21 Z M24 21 C34 23 40 17 41.500 9 C32 7 25 11 24 21 Z" fill="${M}"/><path d="M24 21 L12 12.500 M24 21 L36 12.500" stroke="#472a34" stroke-width="1.400" stroke-linecap="round"/><path d="M24 20 L24 30 M24 21 L17.500 28 M24 21 L30.500 28" stroke="#fbe9e1" stroke-width="2" stroke-linecap="round"/><circle cx="16.500" cy="30.500" r="5.300" fill="#f08a63"/><circle cx="31.500" cy="30.500" r="5.300" fill="#f08a63"/><circle cx="24" cy="36" r="5.300" fill="#f08a63"/>`);

const PROCESSES = {
  'Washed': ['Washed Process', 'Most farms remove the fruit before drying, for a cleaner taste.'],
  'Natural': ['Natural Process', 'The beans dry inside the whole fruit, for a fruitier taste and a fuller body.'],
  'Washed and natural': ['Washed and Natural Processes', 'Washed coffee tastes cleaner. Natural coffee dries inside the fruit and tastes fruitier.'],
  'Washed and honey': ['Washed and Honey Processes', 'Washed coffee tastes cleaner. Honey coffee dries with some of the sticky fruit left on and tastes sweeter.'],
  'Washed, honey and natural': ['Washed, Honey and Natural', 'Washed coffee tastes cleaner. Honey and natural coffees dry with fruit left on and taste sweeter and fruitier.'],
  'Natural and pulped natural': ['Natural and Pulped Natural', 'The beans dry with all or some of the fruit left on, for a sweeter taste and a fuller body.']
};
const VARIETY_NOTES = [[/Gesha/, 'Gesha is known for florals.'], [/SL28/, 'SL28 is known for high acidity and blackcurrant.'], [/(^|, |Red |Yellow )Bourbon/, 'Bourbon is known for sweetness.'], [/^Typica/, 'Typica is known for a clean, sweet taste.']];
// where the general sentences would be wrong or leave out what matters
const OWN = {
  'Ethiopia': { varieties: ['Local Varieties', 'Mostly varieties native to Ethiopia, often sold as “heirloom”.'] },
  'Yemen': { varieties: ['Local Varieties', 'Udaini, Dawairi, Tuffahi and Jaadi, old types rarely grown anywhere else.'] },
  'Indonesia': { elevation: 'on mountains across several islands.', process: ['Wet-Hulled Process', 'Common in Sumatra, Toraja and Flores. It gives a full body and low acidity.'] },
  'Hawaii': { elevation: 'This far from the equator, it is cool enough for arabica lower down.' },
  'Vietnam': { elevation: 'The lower farms are warm, which suits robusta. Arabica grows higher up.', varieties: ['Mostly Robusta', 'Robusta is stronger and more bitter than arabica. Catimor is the main arabica.'] },
  'India': { elevation: 'The lower farms are warm, which suits robusta. Arabica grows higher up.', varieties: ['Arabica and Robusta', 'S795 is a common arabica. Robusta is stronger and more bitter.'] },
  'People\'s Republic of China': { varieties: ['Coffee Varieties', 'Mostly Catimor, a hardy type that resists leaf rust.'] }
};
// When each country's coffee usually reaches US importers. Cafe Imports' origin pages, except Guatemala and Ethiopia (Sweet Maria's). Countries with no published months are left out.
const ARRIVES = {
  'Ethiopia': 'May to September', 'Kenya': 'March to May', 'Rwanda': 'September to December', 'Burundi': 'October to December', 'Tanzania': 'January to April', 'Brazil': 'October to March', 'Costa Rica': 'May to July', 'Panama': 'April to July',
  'Guatemala': 'May to September', 'Honduras': 'May to July', 'El Salvador': 'May to July', 'Nicaragua': 'April to July', 'Mexico': 'May to June', 'Ecuador': 'September to October', 'Peru': 'January to June', 'Bolivia': 'January to April',
  'Jamaica': 'June to September', 'Papua New Guinea': 'October to November', 'India': 'March to December', 'Hawaii': 'December to March'
};
const ALL_YEAR = { 'Colombia': 'Colombian coffee arrives in the US all year.', 'Indonesia': 'Sumatran coffee arrives in the US all year.' };
const PICKED = { 'Jamaica': 'February to June' }; // Cafe Imports, where regionfacts.js has none

const usual = (list) => { const n = new Map(); list.forEach((x) => n.set(x, (n.get(x) || 0) + 1)); return [...n].sort((a, b) => b[1] - a[1])[0][0]; };
const plain = (p) => p.replace(/^Mostly (\w)/, (_, c) => c.toUpperCase());
const meters = (n) => n.toLocaleString('en-US');
const listed = (t) => t.replace(/, ([^,]+)$/, ' and $1');
/** 0 to 100 along a scale whose scores run from 1 to 3. */
export const onScale = (score) => ((score - 1) / 2) * 100;

/** { notes, acidity, body: average scores or 0, impacts: [{ icon, title, text }], picked, arrives: month numbers, where, allYear } */
export function countryFacts(g) {
  const facts = g.regions.map((r) => FACTS[g.country].get(r.id)), tastes = g.regions.map((r) => tasteOf(g.country, r.id)).filter(Boolean), own = OWN[g.country] || {};
  const count = ([, re]) => tastes.filter((t) => t.flavors.some((f) => re.test(f))).length, mean = (k) => { const v = tastes.map((t) => t[k]).filter(Boolean); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0; };
  const top = NOTES.map((n) => [n[0], count(n)]).filter(([, n]) => n).sort((a, b) => b[1] - a[1] || FIRST.indexOf(a[0]) - FIRST.indexOf(b[0])).slice(0, 3).map(([n]) => n);
  const lo = Math.min(...facts.map((f) => f.lo)), hi = Math.max(...facts.map((f) => f.hi)), mid = facts.reduce((a, f) => a + (f.lo + f.hi) / 2, 0) / facts.length;
  const height = mid >= 1500 ? 'High' : mid >= 1250 ? 'Medium to High' : mid >= 800 ? 'Medium' : 'Low', why = own.elevation || (mid >= 1500 ? 'Cool nights slow the ripening, which adds sweetness and acidity.' : 'The higher farms are cooler, which adds sweetness and acidity.');
  const varieties = usual(facts.map((f) => f.varieties)), known = VARIETY_NOTES.find(([re]) => re.test(varieties));
  const process = own.process || PROCESSES[plain(usual(facts.map((f) => f.process)))], kinds = own.varieties || ['Coffee Varieties', varieties.includes(',') || !known ? `${listed(varieties)}.${known ? ` ${known[1]}` : ''}` : `${varieties}, ${known[1].slice(known[1].indexOf('known'))}`];
  const months = (texts) => [...new Set(texts.flatMap((t) => monthsOf(t) || []))];
  return {
    notes: NOTES.map(([n]) => n).filter((n) => top.includes(n)), acidity: mean('bright'), body: mean('body'),
    impacts: [
      { icon: ELEVATION, title: `${height} Elevation`, text: `Farms are at about ${meters(lo)} to ${meters(hi)} masl${/^[a-z]/.test(why) ? ', ' : '. '}${why}` },
      { icon: PROCESS, title: process[0], text: process[1] }, { icon: VARIETIES, title: kinds[0], text: kinds[1] }],
    picked: months(facts.flatMap((f) => [f.harvest, / from ([A-Z]\w+ to [A-Z]\w+)/.exec(f.harvest || '')?.[1]]).concat(PICKED[g.country])), // a smaller second crop counts too
    arrives: months([ARRIVES[g.country]]), where: g.country === 'Hawaii' ? 'Arrives on the Mainland' : 'Arrives in the US', allYear: ALL_YEAR[g.country] || ''
  };
}
