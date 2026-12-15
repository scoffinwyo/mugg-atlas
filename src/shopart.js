// A picture for a shop that has no photo: the land around it, drawn with the same Natural Earth shapes and colors as the map.
// With a pin: a close-up of the coast and borders around the shop, the shop's country tinted in its region color, one gold dot.
// With only a country: that country, no dot. With nothing yet: a quiet grid and an empty ring, so it reads as "place not set".
import { geoPath, geoAzimuthalEqualArea } from 'd3-geo';
import { canonicalCountry, placeCountry } from './countries.js';
import { regionOf, regionColor } from './charts.js';
import cities from './geo/cities.json';
import { palette, isDark } from './theme.js';

// colors come from the light or dark palette each time a picture is drawn
let SEA, LAND, RING, GOLD, RULE;
const colors = () => { const p = palette(); SEA = p.plate; LAND = p.land; RING = p.ring; GOLD = p.gold; RULE = p.rule; };
let feats = null, loading = null;
const loadLand = () => feats ? Promise.resolve(feats)
  : (loading ||= import('./geo/countries-50m.json').then((m) => (feats = m.default.features.filter((f) => f.properties.ADM0_A3 !== 'ATA'))));

const cache = new Map();
const hasPin = (s) => s.lat != null && s.lon != null && isFinite(s.lat) && isFinite(s.lon);

/** The biggest bundled city of a country, for a shop that has a country but no pin yet. */
function countryCenter(country) {
  const c = canonicalCountry(country);
  const row = c && cities.find((r) => canonicalCountry(r[1]) === c);
  return row ? { lat: row[2], lon: row[3] } : null;
}

const grid = (w, h) => {
  const lines = [];
  for (let x = w / 4; x < w; x += w / 4) lines.push(`<path d="M${x} 0V${h}"/>`);
  for (let y = h / 4; y < h; y += h / 4) lines.push(`<path d="M0 ${y}H${w}"/>`);
  return `<g fill="none" stroke="${RULE}" stroke-width="1.5">${lines.join('')}</g><circle cx="${w / 2}" cy="${h / 2}" r="9" fill="none" stroke="${RING}" stroke-width="1.5"/>`;
};

function draw(s, w, h, land) {
  colors();
  const pin = hasPin(s);
  const at = pin ? { lat: +s.lat, lon: +s.lon } : countryCenter(s.country);
  if (!at || !land) return `<rect width="${w}" height="${h}" fill="${SEA}"/>` + (at ? '' : grid(w, h));
  const half = pin ? 6 : 8; // degrees of the earth from the middle to the near edge
  const k = (Math.min(w, h) / 2) / (2 * Math.sin((half * Math.PI) / 360));
  const proj = geoAzimuthalEqualArea().rotate([-at.lon, -at.lat]).scale(k).translate([w / 2, h / 2]).clipAngle(30);
  const path = geoPath(proj);
  const home = s.country ? placeCountry(s.country) : null;
  const tint = home ? regionColor(regionOf(home)) : null;
  const shapes = [];
  for (const f of land) {
    const d = path(f);
    if (!d) continue;
    const mine = home && placeCountry(f.properties.NAME_EN) === home;
    shapes.push(mine && tint
      ? `<path d="${d}" fill="${LAND}"/><path d="${d}" fill="${tint}" fill-opacity=".3"/>`
      : `<path d="${d}" fill="${LAND}"/>`);
  }
  const dot = pin ? `<circle cx="${w / 2}" cy="${h / 2}" r="15" fill="none" stroke="${GOLD}" stroke-opacity=".45" stroke-width="1.5"/><circle cx="${w / 2}" cy="${h / 2}" r="6" fill="${GOLD}" stroke="${SEA}" stroke-width="2"/>` : '';
  return `<rect width="${w}" height="${h}" fill="${SEA}"/><g stroke="${SEA}" stroke-width=".9" stroke-linejoin="round">${shapes.join('')}</g>${dot}`;
}

/** An element to use where a shop's photo would go. `wide` is the banner on the shop's own page. */
export function shopArt(s, { wide = false } = {}) {
  const w = wide ? 480 : 300, h = wide ? 220 : 400;
  const el = document.createElement('div');
  el.className = 'noimg shopart' + (wide ? ' wide' : '');
  el.setAttribute('aria-hidden', 'true');
  const key = [isDark(), wide, hasPin(s) ? (+s.lat).toFixed(3) + ',' + (+s.lon).toFixed(3) : '', s.country || ''].join('|');
  const put = (svg) => { el.innerHTML = `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice" focusable="false">${svg}</svg>`; };
  if (cache.has(key)) { put(cache.get(key)); return el; }
  const needsLand = hasPin(s) || countryCenter(s.country);
  if (!needsLand) { const svg = draw(s, w, h, null); cache.set(key, svg); put(svg); return el; }
  put(draw(s, w, h, null)); // the empty sea until the shapes arrive
  loadLand().then((land) => { const svg = draw(s, w, h, land); cache.set(key, svg); put(svg); }).catch(() => {});
  return el;
}
