// A picture for a bag that has no photo, in the same region colors as the Home charts and the maps.
// One origin: that country's outline filled with its region color, on a wash of the same color.
// A blend: each origin's outline, stacked, each in its own region color, on the blend wash.
// No origin yet: a quiet grid and an empty ring, the same "not set" picture the shops use.
import { geoPath, geoAzimuthalEqualArea, geoCentroid } from 'd3-geo';
import { regionOf, regionColor, BLEND_COLOR } from './charts.js';
import { neName, prepareFeatures } from './map.js';
import { palette, isDark } from './theme.js';

// colors come from the light or dark palette each time a picture is drawn
let SEA, RING, RULE;
const colors = () => { const p = palette(); SEA = p.plate; RING = p.ring; RULE = p.rule; };
let feats = null, loading = null;
const loadLand = () => feats ? Promise.resolve(feats)
  : (loading ||= import('./geo/countries-50m.json').then((m) => (feats = prepareFeatures(m.default.features))));
const cache = new Map();

const grid = (w, h) => {
  const lines = [];
  for (let x = w / 4; x < w; x += w / 4) lines.push(`<path d="M${x} 0V${h}"/>`);
  for (let y = h / 4; y < h; y += h / 4) lines.push(`<path d="M0 ${y}H${w}"/>`);
  return `<g fill="none" stroke="${RULE}" stroke-width="1.5">${lines.join('')}</g><circle cx="${w / 2}" cy="${h / 2}" r="9" fill="none" stroke="${RING}" stroke-width="1.5"/>`;
};

/** The country's main landmass and anything close to it, so far-off islands do not shrink the outline to a speck. */
function mainShape(f) {
  if (f.geometry.type !== 'MultiPolygon') return f;
  const polys = f.geometry.coordinates.map((c) => ({ type: 'Polygon', coordinates: c }));
  const path = geoPath(geoAzimuthalEqualArea());
  const big = polys.reduce((a, b) => (path.area(b) > path.area(a) ? b : a));
  const [lx, ly] = geoCentroid(big);
  const near = polys.filter((p) => { const [x, y] = geoCentroid(p); return Math.hypot(x - lx, y - ly) < 12; });
  return { type: 'Feature', properties: f.properties, geometry: { type: 'MultiPolygon', coordinates: near.map((p) => p.coordinates) } };
}

/** The wash behind the outlines: the region color rising out of the dark from the bottom. */
const wash = (w, h, color, id) => `<defs><linearGradient id="${id}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${color}" stop-opacity=".34"/><stop offset="1" stop-color="${color}" stop-opacity=".06"/></linearGradient></defs>`
  + `<rect width="${w}" height="${h}" fill="${SEA}"/><rect width="${w}" height="${h}" fill="url(#${id})"/>`;

let uid = 0;
function draw(origins, w, h, land) {
  colors();
  if (!origins.length) return `<rect width="${w}" height="${h}" fill="${SEA}"/>` + grid(w, h);
  const blend = origins.length > 1;
  const id = `bw${++uid}`;
  let out = wash(w, h, blend ? BLEND_COLOR : regionColor(regionOf(origins[0])), id);
  if (!land) return out;
  const shown = origins.slice(0, 3);
  const cellH = h / shown.length, pad = Math.min(w, cellH) * (blend ? 0.14 : 0.16);
  shown.forEach((o, i) => {
    const f = land.find((q) => q.properties.NAME_EN === neName(o));
    if (!f) return;
    const shape = mainShape(f);
    const [lon, lat] = geoCentroid(shape);
    const proj = geoAzimuthalEqualArea().rotate([-lon, -lat]).fitExtent([[pad, i * cellH + pad], [w - pad, (i + 1) * cellH - pad]], shape);
    const d = geoPath(proj)(shape);
    if (d) out += `<path d="${d}" fill="${regionColor(regionOf(o))}" stroke="${SEA}" stroke-width="1" stroke-linejoin="round"/>`;
  });
  return out;
}

/** An element to use where a bag's front photo would go. `wide` is the banner on the bag's own page. */
export function bagArt(b, { wide = false } = {}) {
  const w = wide ? 480 : 300, h = wide ? 220 : 400;
  const origins = (b.origins || []).filter(Boolean);
  const el = document.createElement('div');
  el.className = 'noimg shopart bagart' + (wide ? ' wide' : '');
  el.setAttribute('aria-hidden', 'true');
  const key = [isDark(), wide, ...origins].join('|');
  const put = (svg) => { el.innerHTML = `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice" focusable="false">${svg}</svg>`; };
  if (cache.has(key)) { put(cache.get(key)); return el; }
  put(draw(origins, w, h, null)); // the wash alone until the shapes arrive
  if (!origins.length) { cache.set(key, draw(origins, w, h, null)); return el; }
  loadLand().then((land) => { const svg = draw(origins, w, h, land); cache.set(key, svg); put(svg); }).catch(() => {});
  return el;
}
