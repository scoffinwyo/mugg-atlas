// What a region's elevation, warmth, rain and soil mean, in plain words. Numbers come from regionclimate.js and regionfacts.js.
import { CLIMATE } from './regionclimate.js';
import { FACTS, bandFloor } from './regionfacts.js';
import { GROW } from './growregions.js';
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const ALL = Object.entries(CLIMATE).flatMap(([country, m]) => Object.entries(m).map(([id, [temp, rain, soil, volcano]]) => ({ country, id, temp, rain, soil, volcano })));
export const TEMPS = ALL.map((r) => r.temp);
// World Reference Base soil groups, said simply. Colors are the soils' own, roughly. `deep`: how far down roots can go, 0 to 1.
export const SOILS = {
  Andosols: { name: 'Volcanic Ash Soil', text: 'Dark, light and fertile. Holds water well.', top: '#3b2a26', low: '#6b4a38', deep: 0.85 },
  Nitisols: { name: 'Deep Red Clay', text: 'Fertile and well drained. Roots go deep.', top: '#6e2f22', low: '#9a4630', deep: 1 },
  Ferralsols: { name: 'Old Red Tropical Soil', text: 'Deep and easy to work, but low in nutrients.', top: '#8a3f27', low: '#b9603a', deep: 1 },
  Acrisols: { name: 'Acidic Clay Soil', text: 'Low in nutrients, so farms feed it.', top: '#8d5a3a', low: '#b9804f', deep: 0.8 },
  Cambisols: { name: 'Young Mountain Soil', text: 'Still forming on slopes. Often fertile.', top: '#57402f', low: '#8a6a4a', deep: 0.6 },
  Luvisols: { name: 'Rich Clay Soil', text: 'Clay below the surface holds nutrients.', top: '#6a4a33', low: '#a26a41', deep: 0.75 },
  Leptosols: { name: 'Thin Stony Soil', text: 'Shallow, over rock. Dries out quickly.', top: '#7a6350', low: '#94806a', deep: 0.22 }
};
/** What this height usually does to the taste. Height counts for more near the equator, so it is judged by latitude. */
function heightTaste(country, id) {
  const f = FACTS[country].get(id), at = GROW[country].regions.find((r) => r.id === id).at, [low, medium, high] = bandFloor(at[1]), mid = (f.lo + f.hi) / 2;
  if (/^Mostly robusta/.test(f.grown)) return 'Low elevation and warm. This suits robusta, which tastes stronger and more bitter.';
  if (mid >= high) return 'High elevation for its latitude. Cherries ripen slowly, so coffee is usually higher in acidity and more complex.';
  if (mid >= medium) return 'Mid elevation for its latitude. Usually sweet, with lower acidity.';
  return mid >= low ? 'Low elevation for its latitude. Cherries ripen faster, so coffee is usually softer and nuttier.' : 'Very low elevation for its latitude. Cherries ripen fast, so coffee is usually mild.';
}
export function groundOf(country, id, picking) {
  const me = ALL.find((r) => r.country === country && r.id === id), others = ALL.length - 1, warmer = ALL.filter((r) => r.temp > me.temp).length, cooler = ALL.filter((r) => r.temp < me.temp).length, n = Math.max(warmer, cooler), share = Math.min(95, Math.round((n / others) * 20) * 5);
  const wet = me.rain.indexOf(Math.max(...me.rain)), dry = me.rain.indexOf(Math.min(...me.rain)), pick = picking?.length ? picking.reduce((s, m) => s + me.rain[m], 0) / picking.length : null, same = ALL.filter((r) => r.soil === me.soil).length - 1;
  return { ...me, height: heightTaste(country, id), warmth: share < 60 ? 'Close to the middle of all regions' : `${warmer > cooler ? 'Cooler' : 'Warmer'} than about ${share}% of regions`,
    rainy: `Wettest in ${MONTHS[wet]}`, drying: pick == null ? `Driest in ${MONTHS[dry]}` : pick < 35 ? 'Mostly dry at harvest, which helps drying' : pick > 65 ? 'Rainy at harvest, so drying is harder' : 'Some rain at harvest', soilName: SOILS[me.soil].name, soilText: SOILS[me.soil].text, same };
}
