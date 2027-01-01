// One world map (Natural Earth projection) showing the coffee belt. Pure functions: data in, SVG string out.
import { geoPath, geoNaturalEarth1, geoAzimuthalEqualArea, geoMercator, geoCentroid, geoContains, geoDistance } from 'd3-geo';
import { GROW, nearExtent } from './growregions.js';
import WHOLE from './geo/country-extents.json';
import NEAR from './geo/near-extents.json';
import { PEAKS } from './peaks.js';
import { groupPins, pinOf } from './pins.js';
import { SEAS } from './seas.js';
import { canonicalCountry, COUNTRY_LIST } from './countries.js';
import { regionOf, regionColor, inkOn, isNotCountry } from './charts.js';
import { palette, isDark, GROWN_COLOR } from './theme.js';

export const CREDIT = 'Made with Natural Earth';
// CC BY 4.0: name the source, link the license, say it was changed
export const SPAM = { source: 'https://doi.org/10.7910/DVN/SWPENT', license: 'https://creativecommons.org/licenses/by/4.0/',
  citation: 'International Food Policy Research Institute (IFPRI), 2026, “Global Spatially-Disaggregated Crop Production Statistics Data for 2020 Version 2.0 Release 2”, Harvard Dataverse, V5' };
export const ELEV = { source: 'https://doi.org/10.25921/fd45-gt74', citation: 'NOAA National Centers for Environmental Information, 2022, “ETOPO 2022 15 Arc-Second Global Relief Model”' };
const TROPIC = 23.4366;
/** Mountain shading (a see-through picture in Mercator) placed by its own corners [west, south, east, north], so it fits any screen width. */
/** Rounds the corners of a growing area's outline, which comes from coarse square blocks. `most` is the longest cut, in pixels, so straight runs stay put. */
export const soften = (d, most = 9) => (d || '').replace(/M([^MZ]+)Z/g, (whole, body) => {
  const p = body.split('L').map((s) => s.split(',').map(Number)).filter((q, i, all) => !i || Math.hypot(q[0] - all[i - 1][0], q[1] - all[i - 1][1]) > 0.05), n = p.length;
  if (n < 3) return whole;
  const toward = ([x, y], [u, v]) => { const k = Math.min(0.5, most / (Math.hypot(u - x, v - y) || 1)); return `${(x + (u - x) * k).toFixed(1)},${(y + (v - y) * k).toFixed(1)}`; };
  return p.map((q, i) => `${i ? 'L' : 'M'}${toward(q, p[(i + n - 1) % n])}Q${q[0].toFixed(1)},${q[1].toFixed(1)} ${toward(q, p[(i + 1) % n])}`).join('') + 'Z';
});
export function reliefImage({ src, bounds: [w, s, e, n] }, proj) {
  const [x0, y0] = proj([w, n]), [x1, y1] = proj([e, s]);
  return `<image class="relief" href="${src}" x="${x0.toFixed(2)}" y="${y0.toFixed(2)}" width="${(x1 - x0).toFixed(2)}" height="${(y1 - y0).toFixed(2)}" preserveAspectRatio="none"/>`;
}
export const BELT_RELIEF = [-128, -31, 168, 31];

// Saved origins already use Natural Earth spellings. Hawaii is its own shape (cut out of the US polygon).
export const neName = (c) => (c === 'United States (Hawaii)' ? 'Hawaii' : canonicalCountry(c) || c);

// Coffee-growing countries (from the same Natural Earth-based list that feeds the origin picker).
const GROWING = new Set(COUNTRY_LIST.filter((x) => x.c).map((x) => neName(x.n)));

// The world, then a zoom for each growing region. Same map and projection, just closer.
export const VIEWS = [
  { id: 'world', title: 'The Coffee Belt', chip: 'World', sub: '', extent: [-120, -45, 158, 45],
    projLabel: 'Natural Earth projection', make: () => geoNaturalEarth1() },
  { id: 'americas', region: 'Latin America', title: 'Latin America', chip: 'Latin America', sub: 'Mexico · Central America · South America · Caribbean', extent: [-108, -34, -34, 29], aspect: 0.9,
    projLabel: 'Lambert azimuthal equal-area', make: () => geoAzimuthalEqualArea().rotate([76, 0]), centerLon: -76 },
  { id: 'africa', region: 'Africa and Arabia', title: 'Africa and Arabia', chip: 'Africa', sub: 'East Africa · Central Africa · West Africa · Yemen', extent: [-20, -36, 60, 38], aspect: 0.9,
    projLabel: 'Lambert azimuthal equal-area', make: () => geoAzimuthalEqualArea().rotate([-21, 0]), centerLon: 21 },
  { id: 'asia', region: 'Asia and Pacific', title: 'Asia-Pacific', chip: 'Asia-Pacific', sub: 'Southeast Asia · Oceania · Pacific Islands', extent: [66, -34, 158, 28], aspect: 0.9, hawaiiInset: true,
    projLabel: 'Mercator', make: () => geoMercator().rotate([-112, 0]), centerLon: 112 }
];

// The coffee belt as one long strip, about as tall as the tropics (drawn in belt.js). `west` is where each region's stretch opens; the rest is a swipe away.
export const BELT = { id: 'belt', title: 'The Coffee Belt', extent: [-118, -24.5, 158, 26], hawaiiInset: true, projLabel: 'Mercator', make: () => geoMercator().rotate([-20, 0]), centerLon: 20 };
// typical: broad tendencies that roasters' and reviewers' guides agree on, not a rule for any one bag
export const BELT_STOPS = [
  { id: 'americas', west: -99.5, typical: ['Chocolate', 'nuts', 'caramel', 'citrus'] },
  { id: 'africa', west: 17, typical: ['Berries', 'citrus', 'florals', 'dried fruit'] },
  { id: 'asia', west: 94, typical: ['Earth', 'herbs', 'cedar', 'dark chocolate'] }
].map((s) => { const v = VIEWS.find((x) => x.id === s.id); return { ...s, chip: v.chip, region: v.region }; });

// Sequential classes, ColorBrewer logic: light = few bags, dark = many. Colours live in CSS (.k0..k4).
export const classFor = (n) => (n <= 0 ? 0 : n === 1 ? 1 : n <= 3 ? 2 : n <= 6 ? 3 : 4);
export const LEGEND = [['1', 1], ['2 to 3', 2], ['4 to 6', 3], ['7 or more', 4]];

// Every map uses the region colors from the Home charts. A country is shaded in its own region's color in four steps
// that read apart: two sunk toward the land, the region color itself, then one past it for the most bags
// (deeper ink on light paper, a pale tint on the dark map).
export const mixHex = (a, b, t) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * t + parseInt(b.slice(i, i + 2), 16) * (1 - t)).toString(16).padStart(2, '0')).join('');
export const rampFor = (region) => {
  const c = regionColor(region), p = palette();
  return isDark() ? [mixHex(c, p.land, 0.5), mixHex(c, p.land, 0.75), c, mixHex(c, '#f8f1e6', 0.55)]
    : [mixHex(c, p.land, 0.45), mixHex(c, p.land, 0.72), c, mixHex(c, p.ink, 0.6)];
};
/** The coffee region of a map shape (Natural Earth name). Hawaii is its own shape and grows Pacific coffee. */
export const featureRegion = (name) => regionOf(name === 'Hawaii' ? 'United States (Hawaii)' : canonicalCountry(name) || name);

const HI = { w: -161, e: -154, s: 18, n: 23 };
/** Drops Antarctica and splits Hawaii out of the US polygon so Hawaii bags never shade the mainland. */
export function prepareFeatures(features) {
  const out = [];
  for (const f of features) {
    if (f.properties.ADM0_A3 === 'ATA') continue;
    if (f.properties.ADM0_A3 === 'USA' && f.geometry.type === 'MultiPolygon') {
      const main = [], hi = [];
      for (const coords of f.geometry.coordinates) {
        const [lon, lat] = geoCentroid({ type: 'Polygon', coordinates: coords });
        (lon > HI.w && lon < HI.e && lat > HI.s && lat < HI.n ? hi : main).push(coords);
      }
      out.push({ ...f, geometry: { type: 'MultiPolygon', coordinates: main } });
      if (hi.length) out.push({ type: 'Feature', properties: { NAME_EN: 'Hawaii', ADM0_A3: 'HWI', CONTINENT: 'Oceania' }, geometry: { type: 'MultiPolygon', coordinates: hi } });
      continue;
    }
    out.push(f);
  }
  return out;
}

export function extentPoints([w, s, e, n]) {
  const pts = [], steps = 12;
  for (let i = 0; i <= steps; i++) {
    const x = w + ((e - w) * i) / steps, y = s + ((n - s) * i) / steps;
    pts.push([x, s], [x, n], [w, y], [e, y]);
  }
  return { type: 'MultiPoint', coordinates: pts };
}

export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// Places that are not countries (set in italics on the map so they read as a different kind of thing).
export const shortName = (n) => ({ 'Democratic Republic of the Congo': 'D.R.C.', "People's Republic of China": 'China', 'Republic of the Congo': 'Congo', 'United States of America': 'United States' }[n] || n);

const SERIF = 'Petrona, ui-serif, Georgia, serif', TRACK = 0.07, widths = {};
let pen;
/** Width of a country name, as a multiple of its type size (measured, since the serif differs from phone to phone). */
export const nameWidth = (text) => (widths[text] ??= (() => {
  pen ??= globalThis.document?.createElement('canvas').getContext('2d');
  if (!pen) return text.length * (0.74 + TRACK);
  pen.font = `500 100px ${SERIF}`;
  return pen.measureText(text).width / 100 + text.length * TRACK;
})());

// Visual centre: centroid of the feature's largest polygon, so islands don't drag the label off.
export function labelPoint(feature, path) {
  const g = feature.geometry;
  if (g.type === 'Polygon') return path.centroid(feature);
  let best = null, bestA = -1;
  for (const coords of g.coordinates) {
    const poly = { type: 'Feature', geometry: { type: 'Polygon', coordinates: coords }, properties: {} };
    const a = path.area(poly);
    if (a > bestA) { bestA = a; best = poly; }
  }
  return best ? path.centroid(best) : path.centroid(feature);
}

// Proportional circles: area is proportional to bags, so radius goes with the square root.
export const circleRadius = (n, maxN, width) => Math.max(4, Math.min(22, width * 0.047) * Math.sqrt(n / maxN));
/** counts: Map<Natural Earth name, bags>. Returns { svg, width, height }. */
export function renderMap(view, features, counts, width = 360, maxHeight = 600, areas = null, relief = null, bagSpots = null) {
  const WORLD = view.id === 'world';
  const pts = extentPoints(view.extent);
  const aspect = (() => {
    const b = geoPath(view.make().fitWidth(1000, pts)).bounds(pts);
    return (b[1][1] - b[0][1]) / (b[1][0] - b[0][0]);
  })();
  // the three regional maps share one aspect ratio so they sit alike on the page; the world keeps its own
  const height = Math.round(Math.min(Math.max(width * (view.aspect ?? aspect), 120), width * 1.15, maxHeight));
  const pad = 6;
  const proj = view.make().fitExtent([[pad, pad], [width - pad, height - pad]], pts).clipExtent([[0, 0], [width, height]]);
  const path = geoPath(proj);

  // The coffee belt is the band between the tropics. Natural Earth's parallels are straight, so the world view uses a plain
  // rectangle; the regional projections curve the tropics, so the band is a real spherical polygon projected with them.
  let bandD = '';
  const yN = proj([0, TROPIC])?.[1], yS = proj([0, -TROPIC])?.[1];
  if (view.id === 'world') {
    const top = Math.max(0, Math.min(yN, yS)), bot = Math.min(height, Math.max(yN, yS));
    bandD = bot > top ? `M0 ${top.toFixed(1)}H${width}V${bot.toFixed(1)}H0Z` : '';
  } else {
    const c = view.centerLon, lo = Math.max(view.extent[0] - 20, c - 80), hi = Math.min(view.extent[2] + 20, c + 80);
    const north = [], south = [];
    for (let lon = lo; lon <= hi; lon += 1) { north.push([lon, TROPIC]); south.push([lon, -TROPIC]); }
    bandD = path({ type: 'Polygon', coordinates: [[...north, ...south.reverse(), north[0]]] }) || '';
  }
  // the belt band and the fade outside it are drawn on the world view only; the regional maps stay plain
  const belt = WORLD && bandD ? `<path class="belt" d="${bandD}"/>` : '';
  // everything outside the belt is faded back so the coffee region is the clearest part of the map
  const fades = WORLD ? `<path class="fade" fill-rule="evenodd" d="M0 0H${width}V${height}H0Z ${bandD}"/>` : '';

  let paths = '', bagPaths = '', spotPaths = '', edges = '';
  const withBags = [];
  for (const f of features) {
    const name = f.properties.NAME_EN, rawN = counts.get(name) || 0;
    if (WORLD && name === 'Hawaii') continue; // Hawaii is too small to read on the world map
    const n = WORLD ? 0 : rawN; // the world view shows bags as proportional circles, so the land itself stays plain
    const d = path(f);
    if (!d) continue;
    const k = classFor(n);
    const grow = !n && GROWING.has(name);
    // with growing areas: the country itself is a faint tint and the places where its coffee grows carry the color.
    // Where the data has none (Hawaii, Panama) the whole shape is colored, as before.
    const grown = areas?.[name], full = n && areas ? regionColor(featureRegion(name)) : null;
    const fill = n ? (areas ? (grown ? mixHex(full, palette().land, 0.13) : full) : rampFor(featureRegion(name))[k - 1]) : null;
    const el = `<path d="${d}" class="land k${k}${grow && !grown ? ' grow' : ''}"${fill ? ` style="fill:${fill}"` : ''}${n ? ` data-country="${esc(name)}" tabindex="0" role="button" aria-label="${esc(name)}, ${n} bag${n > 1 ? 's' : ''}"` : areas && GROW[name] ? ` data-country="${esc(name)}" tabindex="0" role="button" aria-label="${esc(name)}, growing regions"` : ''}/>`;
    const spots = grown ? `<path class="grown" d="${path({ type: 'MultiPolygon', coordinates: grown }) || ''}"${full ? ` style="fill:${full};stroke:${full}"` : ''}/>` : '';
    if (n) bagPaths += el; else paths += el;
    spotPaths += spots;
    if (areas) edges += d;
    if (rawN) withBags.push([f, rawN, k, fill]);
  }

  // ---- furniture + labels share one collision list
  const FS = 11, LH = 16;
  const showNames = view.id !== 'world' || width >= 520; // the whole world on a phone has no room for names: counts only
  const placed = [];
  const hit = (b) => placed.some((p) => b.x0 < p.x1 && b.x1 > p.x0 && b.y0 < p.y1 && b.y1 > p.y0);
  const inFrame = (b) => b.x0 >= 3 && b.x1 <= width - 3 && b.y0 >= 3 && b.y1 <= height - 3;
  const INSET = { w: 104, h: 78, x: width - 6 - 104, y: 6 }; // top right
  if (view.hawaiiInset) placed.push({ x0: INSET.x, x1: INSET.x + INSET.w, y0: INSET.y, y1: INSET.y + INSET.h });
  let furniture = '';
  const tw = (t) => t.length * 6.2 + 4;
  // Is this screen box over land? (sampled on a small grid and inverted back to the sphere)
  const overLand = (b) => {
    for (let i = 0; i <= 4; i++) for (let j = 0; j <= 1; j++) {
      const ll = proj.invert([b.x0 + ((b.x1 - b.x0) * i) / 4, b.y0 + (b.y1 - b.y0) * j]);
      if (ll && features.some((f) => geoContains(f, ll))) return true;
    }
    return false;
  };
  // Furniture text goes on whichever side (right, then left) is open water.
  const note = (text, y, cls, sides = ['end', 'start']) => {
    if (y < 10 || y > height - 4) return;
    const w = tw(text);
    for (const anchor of sides) {
      const x = anchor === 'end' ? width - 6 : 8, x0 = anchor === 'end' ? x - w : x;
      const box = { x0, x1: x0 + w, y0: y - 12, y1: y + 3 };
      if (hit(box) || overLand(box)) continue;
      placed.push(box);
      furniture += `<text class="${cls}" x="${x}" y="${y.toFixed(1)}" text-anchor="${anchor}">${esc(text)}</text>`;
      return;
    }
  };
  if (view.id === 'world') { // the label sits in the open Indian Ocean, inside the belt, clear of Africa and Indonesia
    const p = proj([88, -14]);
    if (p && p[0] > 40 && p[0] < width - 40) furniture += `<text class="furn belt-name" x="${p[0].toFixed(1)}" y="${(p[1] + 4).toFixed(1)}" text-anchor="middle">The Coffee Belt</text>`;
  }

  const textW = (t, n) => t.length * 6.6 + String(n).length * 8 + 8;
  const items = withBags.map(([f, n, k, fill]) => {
    // when his bags name their regions, the label points at the region with the most of them, not the middle of the country
    const own = bagSpots?.get(f.properties.NAME_EN), [x, y] = own ? proj(own[0]) : labelPoint(f, path);
    return { f, n, k, fill, name: shortName(f.properties.NAME_EN), x, y, area: path.area(f) };
  }).filter((it) => isFinite(it.x) && it.x > -30 && it.x < width + 30 && it.y > -30 && it.y < height + 30).sort((a, b) => b.area - a.area);

  // a dot in each growing region he has bags from
  let regionDots = '';
  for (const list of bagSpots?.values() || []) for (const at of list) {
    const [x, y] = proj(at);
    placed.push({ x0: x - 3, x1: x + 3, y0: y - 3, y1: y + 3 });
    regionDots += `<circle class="leader-dot" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.8"/>`;
  }
  const angles = [[1, 0], [-1, 0], [1, -0.7], [1, 0.7], [-1, -0.7], [-1, 0.7], [0, -1], [0, 1]];
  const cands = (it, w, centre) => {
    const out = [];
    if (centre) out.push({ cx: it.x, anchor: 'middle', ty: it.y + FS * 0.35, box: { x0: it.x - w / 2, x1: it.x + w / 2, y0: it.y - LH / 2, y1: it.y + LH / 2 }, leader: false });
    for (const r of [10, 24, 40, 58]) for (const [ax, ay] of angles) {
      const px = it.x + ax * r, py = it.y + ay * r, anchor = ax > 0 ? 'start' : ax < 0 ? 'end' : 'middle';
      const x0 = anchor === 'start' ? px : anchor === 'end' ? px - w : px - w / 2;
      out.push({ cx: px, anchor, ty: py + FS * 0.35, box: { x0, x1: x0 + w, y0: py - LH / 2, y1: py + LH / 2 }, leader: true, px, py });
    }
    return out;
  };
  let labels = '', hits = '', bubbles = '', key = '';
  if (WORLD && items.length) {
    const maxN = Math.max(...items.map((i) => i.n));
    bubbles = items.slice().sort((a, b) => b.n - a.n).map((it) => {
      const r = circleRadius(it.n, maxN, width), x = it.x.toFixed(1), y = it.y.toFixed(1), nm = it.f.properties.NAME_EN;
      const fill = regionColor(featureRegion(nm));
      return `<circle class="pc" cx="${x}" cy="${y}" r="${r.toFixed(1)}" style="fill:${fill}"/>${r >= 8.5 ? `<text class="pc-n" x="${x}" y="${(it.y + 4).toFixed(1)}" text-anchor="middle" style="fill:${inkOn(fill)}">${it.n}</text>` : ''}`
        + `<circle class="hit" cx="${x}" cy="${y}" r="${Math.max(r, 15).toFixed(1)}" data-country="${esc(nm)}" role="button" tabindex="0" aria-label="${esc(shortName(nm))}, ${it.n} bag${it.n > 1 ? 's' : ''}"/>`;
    }).join('');
    key = true;
  }
  for (const it of WORLD ? [] : items) {
    const { x, y, n, k, name } = it;
    hits += `<circle class="hit" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="15" data-country="${esc(it.f.properties.NAME_EN)}" role="button" aria-label="${esc(name)}, ${n} bag${n > 1 ? 's' : ''}"/>`;
    const [[bx0], [bx1]] = path.bounds(it.f);
    const fullW = textW(name, n);
    const holds = it.area > fullW * LH * 3 && bx1 - bx0 > fullW * 0.8;
    // full label first; where it can't fit, fall back to the bag count alone; otherwise drop it (the tap target remains)
    let pick = showNames ? cands(it, fullW, holds).find((c) => inFrame(c.box) && !hit(c.box)) : null;
    let text = `${esc(name)} <tspan class="num">${n}</tspan>`;
    if (!pick) {
      const cw = String(n).length * 8 + 8;
      pick = cands(it, cw, true).slice(0, 1).find((c) => inFrame(c.box) && !hit(c.box));
      text = `<tspan class="num">${n}</tspan>`;
    }
    if (!pick) continue;
    placed.push(pick.box);
    if (pick.leader) labels += `<line class="leader" x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${pick.px.toFixed(1)}" y2="${pick.py.toFixed(1)}"/><circle class="leader-dot" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.8"/>`;
    labels += `<text x="${pick.cx.toFixed(1)}" y="${pick.ty.toFixed(1)}"${pick.leader || !it.fill || areas ? '' : ` style="fill:${inkOn(it.fill)}"`} class="lab ${pick.leader || areas ? 'out' : 't' + k}${isNotCountry(it.f.properties.NAME_EN) ? ' sub' : ''}" text-anchor="${pick.anchor}">${text}</text>`;
  }

  const svg = `<svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="group" aria-label="${esc(view.title)} map" xmlns="http://www.w3.org/2000/svg"><rect class="sea" width="${width}" height="${height}"/>${belt}${paths}${fades}${bagPaths}${relief ? reliefImage(relief, proj) : ''}${spotPaths}${edges ? `<path class="edges" d="${edges}"/>` : ''}${furniture}${regionDots}${labels}${hits}${bubbles}${view.hawaiiInset ? renderHawaiiInset(features, counts, INSET, areas) : ''}</svg>`;
  return { svg, width, height, key };
}

const HAWAII_EXTENT = [-160.6, 18.8, -154.7, 22.4];
/** A framed mini-map of Hawaii (its own scale), since Hawaii is far from Latin America and too small to see at this zoom. */
export function renderHawaiiInset(features, counts, box, areas, quiet = false) { // quiet: the name alone, no count
  const f = features.find((q) => q.properties.NAME_EN === 'Hawaii');
  if (!f) return '';
  const n = counts.get('Hawaii') || 0, k = classFor(n);
  const proj = geoMercator().fitExtent([[8, 20], [box.w - 8, box.h - 8]], extentPoints(HAWAII_EXTENT)).clipExtent([[0, 0], [box.w, box.h]]);
  const d = geoPath(proj)(f);
  const id = 'hi-clip';
  return `<g transform="translate(${box.x} ${box.y})"><rect class="sea inset-frame" width="${box.w}" height="${box.h}" rx="6"/>` +
    `<clipPath id="${id}"><rect width="${box.w}" height="${box.h}" rx="6"/></clipPath><g clip-path="url(#${id})"><path d="${d}" class="land k${k}${n ? '' : ' grow'}"${n ? ` style="fill:${areas ? regionColor(featureRegion('Hawaii')) : rampFor(featureRegion('Hawaii'))[k - 1]}"` : ''}${n ? ` data-country="Hawaii" tabindex="0" role="button" aria-label="US (Hawaii), ${n} bag${n > 1 ? 's' : ''}"` : ''}/></g>` +
    `<text x="8" y="14" class="lab inset-title"><tspan class="cn">US</tspan> (<tspan class="nc">Hawaii</tspan>)</text>${n && !quiet ? `<text x="${box.w - 8}" y="${box.h - 8}" class="lab num t0" text-anchor="end">${n}</text>` : ''}` +
    `<rect class="hit" x="0" y="0" width="${box.w}" height="${box.h}" data-country="Hawaii" role="button" tabindex="0" aria-label="US (Hawaii), ${n} bag${n === 1 ? '' : 's'}"/></g>`;
}

/** The land of one country, without the far-off islands its map leaves out. */
function countryLand(g, features) {
  const f = features.find((q) => q.properties.NAME_EN === g.country), [w, s, e, n] = WHOLE[g.slug], parts = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  return { mid: (w + e) / 2, shape: { type: 'MultiPolygon', coordinates: parts.filter((c) => { const [x, y] = geoCentroid({ type: 'Polygon', coordinates: c }); return x > w && x < e && y > s && y < n; }) } };
}

/** A country's outline alone, for the top of its page, with its growing areas marked. */
export function countryShape(g, features, areas, most = 110, tall = 92) {
  const { mid, shape } = countryLand(g, features), base = () => geoMercator().rotate([-mid, 0]), [[x0, y0], [x1, y1]] = geoPath(base().fitWidth(200, shape)).bounds(shape), k = Math.min(most / (x1 - x0), tall / (y1 - y0)), width = Math.round((x1 - x0) * k), height = Math.round((y1 - y0) * k);
  const path = geoPath(base().fitExtent([[1, 1], [width - 1, height - 1]], shape)), d = path(shape);
  return `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" aria-hidden="true"><defs><clipPath id="shape-in"><path d="${d}"/></clipPath></defs><path class="sh-land" d="${d}"/>${areas[g.country] ? `<path class="sh-grown" clip-path="url(#shape-in)" d="${soften(path({ type: 'MultiPolygon', coordinates: areas[g.country] }))}"/>` : ''}</svg>`;
}

/** A round distance that fits in `most` pixels: { km, px }. */
function scaleFor(proj, width, height, most) {
  const a = proj.invert([width / 2 - 50, height / 2]), b = proj.invert([width / 2 + 50, height / 2]), perPx = (geoDistance(a, b) * 6371) / 100;
  const km = [1000, 500, 200, 100, 50, 20, 10, 5, 2, 1].find((k) => k / perPx <= most) || 1;
  return { km, px: km / perPx };
}

/** One country and its growing regions. `pick`: the region a region page is about, drawn up close with its neighbors, which are named and can be opened. Without it, the country floats alone. */
export function renderCountryMap(g, features, areas, reliefSrc, counts, width = 346, { pick = null, stations = [], bags = [], nearSrc = null } = {}) {
  const drawn = stations.filter((q) => q.at), chosen = g.regions.find((r) => r.id === pick), whole = WHOLE[g.slug], solo = !chosen, own = solo && countryLand(g, features), full = GROWN_COLOR;
  const [w, s, e, n] = chosen ? nearExtent(g, chosen.at, whole) : whole, pts = solo ? own.shape : extentPoints([w, s, e, n]), base = () => geoMercator().rotate([-(w + e) / 2, 0]);
  const b = geoPath(base().fitWidth(1000, pts)).bounds(pts), natural = Math.round((width * (b[1][1] - b[0][1])) / (b[1][0] - b[0][0])), TALLEST = 440, FLAT = 190; // a flat country gets room under it for its labels and scale
  const height = !solo ? natural : natural < FLAT ? natural + 34 : Math.min(natural, TALLEST), edge = solo ? 3 : 0;
  const fitted = base().fitExtent([[edge, edge], [width - edge, (solo && natural < FLAT ? natural : height) - edge]], pts), proj = solo ? fitted : fitted.clipExtent([[0, 0], [width, height]]), path = geoPath(proj);
  const at = g.regions.map((r) => ({ ...r, n: counts.get(r.id) || 0, xy: proj(r.at) })).filter((r) => r.xy && r.xy[0] > 6 && r.xy[0] < width - 6 && r.xy[1] > 6 && r.xy[1] < height - 6);
  const nearest = ([x, y]) => at.reduce((m, r) => { const d = Math.hypot(r.xy[0] - x, r.xy[1] - y); return d < m.d ? { r, d } : m; }, { d: Infinity });
  let land = '', spots = '', edges = '', clips = '';
  const others = [], lands = []; // lands: every shoreline and border on screen, to tell water from land
  for (const f of solo ? [{ properties: { NAME_EN: g.country }, geometry: own.shape, type: 'Feature' }] : features) {
    const d = path(f), name = f.properties.NAME_EN, here = name === g.country, opens = !here && GROW[name] && name !== 'Hawaii';
    if (!d) continue;
    const clip = areas[name] || solo ? `gc${clips.length}` : ''; // growing areas come in coarse blocks, so each country's are cut off at its border and shore
    if (clip) { clips += `<clipPath id="${clip}"><path d="${d}"/></clipPath>`; spots += `<g clip-path="url(#${clip})">`; }
    land += `<path class="land${opens ? ' next' : ''}"${opens ? ` data-open="${GROW[name].slug}"` : ''} d="${d}"${here ? ` style="fill:${mixHex(full, palette().land, 0.13)}"` : ''}/>`; edges += d;
    for (const poly of areas[name] || []) {
      const shape = { type: 'Polygon', coordinates: poly }, q = path(shape), mid = q && nearest(path.centroid(shape)).r;
      if (q) spots += here && mid ? `<path class="grown own" data-near="${mid.id}" d="${soften(q, 10)}" style="fill:${full};stroke:${full}"/>` : `<path class="grown" d="${soften(q, 10)}"${here ? ` style="fill:${full};stroke:${full}"` : ''}/>`;
    }
    if (clip) spots += '</g>';
    for (const c of f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates) {
      const ring = c[0].map((q) => proj(q)).filter(Boolean); let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const [u, v] of ring) { x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v); }
      if (x1 > 0 && x0 < width && y1 > 0 && y0 < height) lands.push({ name, ring, x0, x1, y0, y1 });
    }
    if (!here) others.push({ name, opens, area: path.area(f), box: path.bounds(f) });
  }
  const landAt = (x, y) => lands.find((l) => x > l.x0 && x < l.x1 && y > l.y0 && y < l.y1 && inRing(l.ring, x, y))?.name;
  const fix = (v) => v.toFixed(1);
  const placed = at.map((r) => { const q = 5; return { id: r.id, x0: r.xy[0] - q, x1: r.xy[0] + q, y0: r.xy[1] - q, y1: r.xy[1] + q }; });
  const free = (x, id) => x.x0 >= 4 && x.x1 <= width - 4 && x.y0 >= 4 && x.y1 <= height - 4 && !placed.some((p) => (p.id == null || p.id !== id) && x.x0 < p.x1 && x.x1 > p.x0 && x.y0 < p.y1 && x.y1 > p.y0);

  // the scale bar takes a corner first: one with no region under it, and over water if there is one
  const sc = scaleFor(proj, width, height, Math.min(110, width * 0.26)), said = `${sc.km.toLocaleString('en-US')} km`, sw = Math.max(sc.px, said.length * 6.6) + 4, sh = 25;
  const star = g.capital && proj(g.capital.at), starIn = star && star[0] > 8 && star[0] < width - 8 && star[1] > 8 && star[1] < height - 8;
  const corners = [[12, height - 10 - sh], [width - 12 - sw, height - 10 - sh], [12, 10], [width - 12 - sw, 10]].map(([x, y], i) => {
    const box = { x0: x - 4, x1: x + sw + 4, y0: y - 4, y1: y + sh + 4 }; let dry = 0;
    for (let u = 0; u <= 4; u++) for (const v of [0, 1]) { const q = landAt(x + (sw * u) / 4, y + sh * v); dry += q === g.country ? 2 : q ? 1 : 0; }
    return { x, y, box, cost: dry + i * 1.5 + (at.some((r) => r.xy[0] > box.x0 - 14 && r.xy[0] < box.x1 + 14 && r.xy[1] > box.y0 - 12 && r.xy[1] < box.y1 + 12) ? 60 : 0) + (starIn && star[0] > box.x0 - 10 && star[0] < box.x1 + 10 && star[1] > box.y0 - 10 && star[1] < box.y1 + 10 ? 60 : 0) };
  }).sort((p, q) => p.cost - q.cost)[0];
  placed.push(corners.box);
  const right = corners.x > width / 2, sx = right ? corners.x + sw - sc.px : corners.x;
  const scale = `<g class="mapscale" aria-label="Scale: ${said}"><rect class="ms-halo" x="${fix(sx - 1.5)}" y="${fix(corners.y + 19.5)}" width="${fix(sc.px + 3)}" height="6" rx="3"/><rect x="${fix(sx)}" y="${fix(corners.y + 21)}" width="${fix(sc.px)}" height="3" rx="1.5"/><text class="lab out" x="${fix(right ? corners.x + sw : corners.x)}" y="${fix(corners.y + 13)}" text-anchor="${right ? 'end' : 'start'}">${said}</text></g>`;

  const AROUND = [[1, 0], [-1, 0], [0, -1], [0, 1], [1, -0.8], [1, 0.8], [-1, -0.8], [-1, 0.8], [1, -0.4], [1, 0.4], [-1, -0.4], [-1, 0.4], [0.5, -1], [0.5, 1], [-0.5, -1], [-0.5, 1]];
  const put = (id, [x, y], text, size, gap, fars = [0, 4, 9, 14], dirs = AROUND, rows = 1) => {
    const tw = text.length * size * 0.57 + 3, hh = size * 0.62 * rows;
    for (const far of fars) for (const [ax, ay] of dirs) { // close by or not at all: no lines
      const r = gap + far, px = x + ax * r, py = y + ay * (ax ? r : r + hh - 2), x0 = ax > 0 ? px : ax < 0 ? px - tw : px - tw / 2, box = { x0, x1: x0 + tw, y0: py - hh, y1: py + hh };
      if (!free(box, id)) continue;
      placed.push(box);
      return { x: px, y: py, anchor: ax > 0 ? 'start' : ax < 0 ? 'end' : 'middle', far };
    }
    return null;
  };
  let marks = '', squares = '', dots = '';
  if (starIn) placed.push({ id: 'capital', x0: star[0] - 7, x1: star[0] + 7, y0: star[1] - 7, y1: star[1] + 7 });
  // on a region's own page: a plain dot where each of his bags comes from, when its label says so exactly
  const pins = chosen ? groupPins(bags, proj, 11, true).filter((p) => p.close && p.x > 6 && p.x < width - 6 && p.y > 6 && p.y < height - 6) : [];
  pins.forEach((p, i) => {
    placed.push({ id: 'bag', x0: p.x - 7, x1: p.x + 7, y0: p.y - 7, y1: p.y + 7 });
    dots += `<g class="bagspot" data-bagpin="${i}" role="button" tabindex="0" aria-label="${p.bags.length} bag${p.bags.length > 1 ? 's' : ''}: ${esc(pinOf(p.bags[0]).where)}"><circle class="hit" cx="${fix(p.x)}" cy="${fix(p.y)}" r="17"/><circle class="bs" cx="${fix(p.x)}" cy="${fix(p.y)}" r="5.5"/></g>`;
  });
  // stations: squares, one label for any that share a spot
  const spotsAt = [];
  for (const q of chosen ? drawn : []) { const xy = proj(q.at), near = spotsAt.find((o) => Math.hypot(o.xy[0] - xy[0], o.xy[1] - xy[1]) < 9); if (near) near.list.push(q); else spotsAt.push({ xy, list: [q] }); }
  for (const [i, o] of spotsAt.entries()) placed.push({ id: `s${i}`, x0: o.xy[0] - 7, x1: o.xy[0] + 7, y0: o.xy[1] - 7, y1: o.xy[1] + 7 });
  const mine = at.find((r) => r.id === pick), mineAt = mine && put(mine.id, mine.xy, mine.name, 16, 8, [0, 4, 9, 14, 20, 28, 36]); // the region this page is about is named first
  for (const [i, o] of spotsAt.entries()) {
    const [x, y] = o.xy, name = o.list.length > 2 ? `${o.list.length} Stations` : o.list.map((q) => q.name).join(', '), t = put(`s${i}`, o.xy, name, 13, 10);
    squares += `<g class="station${o.list.some((q) => q.mine) ? ' has' : ''}"><rect x="${fix(x - 5)}" y="${fix(y - 5)}" width="10" height="10" rx="2"/>${t ? `<text class="lab out st-name" x="${fix(t.x)}" y="${fix(t.y + 4.6)}" text-anchor="${t.anchor}">${esc(name)}</text>` : ''}</g>`;
  }
  // regions: his own first. The number after a name is how many bags he has had from there.
  const order = [...at].sort((p, q) => (q.id === pick) - (p.id === pick) || q.n - p.n), count = (r) => (r.n && r !== mine ? ` ${r.n}` : ''), before = placed.length, FANS = [...AROUND, [0.25, -1], [-0.25, -1], [0.25, 1], [-0.25, 1]];
  let names, queue = order;
  for (let go = 0; go < 8; go++) { // where regions crowd together, a name that found no room gets to go first on the next try
    placed.length = before; names = new Map(queue.map((r) => [r, r === mine ? mineAt : put(r.id, r.xy, r.name + count(r), r.n ? 14 : 13, solo ? 6.5 : 8, solo ? [0, 3, 6, 10, 15] : undefined, solo ? FANS : AROUND)]));
    const left = solo ? queue.filter((r) => !names.get(r)) : [];
    if (!left.length) break;
    queue = [...left, ...queue.filter((r) => names.get(r))];
  }
  for (const r of order) {
    const [x, y] = r.xy, num = count(r), t = names.get(r);
    marks += `<g class="gr${r.n ? ' has' : ''}" data-region="${r.id}" tabindex="0" role="button" aria-label="${esc(r.name)}, ${r.n ? `${r.n} bag${r.n > 1 ? 's' : ''}` : 'no bags yet'}">` +
      (r.id === pick && (spotsAt.length || pins.length) ? '' : `<circle class="gr-dot" cx="${fix(x)}" cy="${fix(y)}" r="${solo ? (r.n ? 2.8 : 2.5) : r.n ? 5 : 4}"/>${solo ? `<circle class="hit" cx="${fix(x)}" cy="${fix(y)}" r="14"/>` : ''}`) +
      (t ? `<text class="lab out gr-name" x="${fix(t.x)}" y="${fix(t.y + 4.6)}" text-anchor="${t.anchor}">${esc(r.name)}${num ? `<tspan class="gr-n">${num}</tspan>` : ''}</text>` : '') + '</g>';
  }
  let cap = '';
  if (starIn) {
    const t = !solo && put('capital', star, g.capital.name, 14, 10, [0, 4, 9, 14], [[0.7, -0.9], [-0.7, -0.9], ...AROUND]); // top right of its star, else top left, else wherever is clear
    cap = `<path class="pm-capital" d="${starPath(...star)}"/>${t ? `<text class="lab out pm-cityname" x="${fix(t.x)}" y="${fix(t.y + 4.6)}" text-anchor="${t.anchor}">${esc(g.capital.name)}</text>` : ''}`;
  }
  // neighbors: named inside the part of them that shows, and sized to it
  let next = '';
  const named = [];
  for (const o of others.filter((q) => q.area > 420).sort((p, q) => q.area - p.area)) {
    const most = Math.min(21, 9.5 + Math.sqrt(o.area) / 11), words = shortName(o.name).toUpperCase(), two = words.includes(' ') ? [words.slice(0, words.lastIndexOf(' ')), words.slice(words.lastIndexOf(' ') + 1)] : null;
    let best = null;
    for (let size = most; !best && size >= 10.5; size -= 0.75) for (const rows of two ? [[words], two] : [[words]]) {
      const tw = Math.max(...rows.map(nameWidth)) * size + (o.opens ? size * 0.7 : 0), hh = size * 0.55 * rows.length, [[bx0, by0], [bx1, by1]] = o.box;
      for (let cy = Math.max(by0, 0) + hh + 5; cy <= Math.min(by1, height) - hh - 5; cy += 6) for (let cx = Math.max(bx0, 0) + tw / 2 + 5; cx <= Math.min(bx1, width) - tw / 2 - 5; cx += 8) {
        const box = { x0: cx - tw / 2, x1: cx + tw / 2, y0: cy - hh, y1: cy + hh };
        if (![0, 0.33, 0.67, 1].every((u) => [box.y0, box.y1].every((v) => landAt(box.x0 + tw * u, v) === o.name)) || !free(box)) continue;
        const off = Math.hypot(cx - (Math.max(bx0, 0) + Math.min(bx1, width)) / 2, cy - (Math.max(by0, 0) + Math.min(by1, height)) / 2);
        if (!best || off < best.off) best = { cx, cy, rows, size, tw, box, off };
      }
      if (best) break;
    }
    if (!best) continue;
    placed.push(best.box); named.push(o.name);
    const { cx, cy, rows, size } = best, x = cx - (o.opens ? size * 0.35 : 0);
    next += `<g class="nx${o.opens ? ' opens' : ''}"${o.opens ? ` data-open="${GROW[o.name].slug}" role="link" tabindex="0" aria-label="Go to ${esc(shortName(o.name))}"` : ''}><text class="lab out bl-country" style="font-size:${fix(size)}px" text-anchor="middle">${rows.map((q, i) => `<tspan x="${fix(x)}" y="${fix(cy + size * (0.35 + (i - (rows.length - 1) / 2) * 1.05))}">${esc(q)}${o.opens && i === rows.length - 1 ? '<tspan class="nx-go" dx="3">›</tspan>' : ''}</tspan>`).join('')}</text></g>`;
  }
  // seas and oceans, in open water only
  let seas = '';
  const flat = base().scale(proj.scale()).translate(proj.translate()); // the same map without its edges, so a sea can run past them
  for (const sea of solo ? [] : SEAS) {
    const lons = sea.ring.map((q) => q[0]), lats = sea.ring.map((q) => q[1]);
    if (Math.min(...lons) > e || Math.max(...lons) < w || Math.min(...lats) > n || Math.max(...lats) < s) continue;
    const ring = sea.ring.map((q) => flat(q)), xs = ring.map((q) => q[0]), ys = ring.map((q) => q[1]), x0 = Math.max(0, Math.min(...xs)), x1 = Math.min(width, Math.max(...xs)), y0 = Math.max(0, Math.min(...ys)), y1 = Math.min(height, Math.max(...ys));
    if (x1 - x0 < 30 || y1 - y0 < 16) continue;
    const big = Math.max(12, Math.min(16, 10.5 + Math.sqrt((x1 - x0) * (y1 - y0)) / 45)), cut = sea.name.lastIndexOf(' ', sea.name.length - 2);
    let best = null;
    for (const size of new Set([big, 12])) for (const rows of best ? [] : [[sea.name], [sea.name.slice(0, cut), sea.name.slice(cut + 1)]]) {
      const tw = Math.max(...rows.map((q) => q.length)) * size * 0.52 + 6, hh = size * 0.6 * rows.length;
      for (let cy = y0 + hh + 4; cy <= y1 - hh - 4; cy += 7) for (let cx = x0 + tw / 2 + 4; cx <= x1 - tw / 2 - 4; cx += 9) {
        const box = { x0: cx - tw / 2, x1: cx + tw / 2, y0: cy - hh, y1: cy + hh };
        if (!free(box) || ![0, 0.25, 0.5, 0.75, 1].every((u) => [box.y0, cy, box.y1].every((v) => inRing(ring, box.x0 + tw * u, v) && !landAt(box.x0 + tw * u, v)))) continue;
        const off = Math.hypot(cx - (x0 + x1) / 2, cy - (y0 + y1) / 2);
        if (!best || off < best.off) best = { cx, cy, rows, box, off, size };
      }
      if (best) break;
    }
    if (!best) continue;
    const { size } = best;
    placed.push(best.box);
    seas += `<text class="seaname" style="font-size:${fix(size)}px" text-anchor="middle">${best.rows.map((q, i) => `<tspan x="${fix(best.cx)}" y="${fix(best.cy + size * (0.32 + (i - (best.rows.length - 1) / 2) * 1.15))}">${esc(q)}</tspan>`).join('')}</text>`;
  }
  // famous peaks go in last, only where there is still room for the name; their heights wait for the region pages
  const ownLand = features.find((f) => f.properties.NAME_EN === g.country); let tops = '', topCount = 0;
  for (const [name, lon, lat, m, tier, mine] of (solo ? [] : PEAKS).map((p) => [...p, ownLand ? geoContains(ownLand, [p[1], p[2]]) : false]).sort((p, q) => q[5] - p[5])) { // this country's own first
    let xy = proj([lon, lat]);
    if (!xy || topCount >= (chosen ? 7 : 4) || (!mine && (tier === 2 || topCount > 3)) || xy[0] < 8 || xy[0] > width - 8 || xy[1] < 8 || xy[1] > height - 8) continue;
    const seat = ([x, y]) => ({ id: `pk-${name}`, x0: x - 5, x1: x + 5, y0: y - 5, y1: y + 4 }), [px, py] = xy;
    if (tier < 2) xy = PEAK_STEPS.map(([a, b]) => [px + a, py + b]).find((q) => free(seat(q))) || xy; // a region's dot may be on top of it: step just aside
    const spot = seat(xy);
    if (!free(spot)) continue;
    const high = chosen ? ` ${m.toLocaleString('en-US')} m` : '', one = put(spot.id, xy, name + high, 12.2, 8, [0, 4]), t = one || (chosen && put(spot.id, xy, name.length > 7 ? name : high, 12, 7, [0, 4, 9, 14], AROUND, 2)); // on two lines where one is too long
    if (!t) continue;
    placed.push(spot); topCount++; tops += peakMark(xy, t, one ? [name + high] : [name, high.trim()]);
  }
  const relief = reliefImage(!solo && nearSrc ? { src: nearSrc, bounds: NEAR[g.slug] } : { src: reliefSrc, bounds: whole }, proj);
  const ground = solo ? `<g class="lifted">${land}</g><g clip-path="url(#gc0)">${relief}</g>${spots}<path class="coast" d="${edges}"/>` : `<rect class="sea" width="${width}" height="${height}"/>${land}${relief}${spots}<path class="edges" d="${edges}"/>`;
  const svg = `<svg viewBox="0 0 ${width} ${height}" class="${solo ? 'solo' : 'close'}" style="--dot:${full}" role="group" aria-label="${esc(shortName(g.country))}, growing regions" xmlns="http://www.w3.org/2000/svg"><defs>${clips}</defs>${ground}${seas}${next}${tops}${cap}${marks}${squares}${dots}${scale}</svg>`;
  return { svg, pins, named, unnamed: (marks.match(/class="gr[ "]/g) || []).length - (marks.match(/gr-name/g) || []).length, nearest: (x, y) => { const m = nearest([x, y]); return m.d < 48 && landAt(x, y) === g.country ? m.r.id : null; } };
}
const inRing = (ring, x, y) => { let on = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [a, b] = ring[i], [c, d] = ring[j]; if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) on = !on; } return on; };

// ---------------------------------------------------------------- shops map
// Pins on the same land as the bag maps: Natural Earth for the world, a region's own projection when zoomed in. No belt styling here: the point is where the shops are.
export const SHOP_VIEWS = [
  { id: 'world', chip: 'World', title: 'Coffee Shops Visited', extent: [-180, -58, 180, 80],
    projLabel: 'Natural Earth projection', make: () => geoNaturalEarth1() },
  // each region gets the projection its bag map uses: Lambert equal-area centred on the region, Mercator for the Asia-Pacific
  { id: 'namerica', chip: 'North America', title: 'North America', extent: [-168, 8, -52, 72], aspect: 0.9,
    projLabel: 'Lambert azimuthal equal-area', make: () => geoAzimuthalEqualArea().rotate([100, -45]) },
  { id: 'lamerica', chip: 'Latin America', title: 'Latin America', extent: [-118, -56, -34, 33], aspect: 0.9,
    projLabel: 'Lambert azimuthal equal-area', make: () => geoAzimuthalEqualArea().rotate([76, 0]) },
  { id: 'europe', chip: 'Europe', title: 'Europe', extent: [-25, 34, 45, 71], aspect: 0.9,
    projLabel: 'Lambert azimuthal equal-area', make: () => geoAzimuthalEqualArea().rotate([-10, -52]) },
  { id: 'africa', chip: 'Africa', title: 'Africa and the Middle East', extent: [-20, -36, 62, 40], aspect: 0.9,
    projLabel: 'Lambert azimuthal equal-area', make: () => geoAzimuthalEqualArea().rotate([-21, 0]) },
  { id: 'asia', chip: 'Asia-Pacific', title: 'Asia-Pacific', extent: [62, -48, 180, 56], aspect: 0.9,
    projLabel: 'Mercator', make: () => geoMercator().rotate([-112, 0]) }
];
export const OSM_ATTRIBUTION = '© OpenStreetMap contributors';

/** shops need { lat, lon }. Returns { svg, clusters: [{ shops: [...] }] }; each pin carries data-pin = cluster index. */
export function renderShopsMap(view, features, shops, width = 360, maxHeight = 600) {
  const pts = extentPoints(view.extent);
  const aspect = (() => { const b = geoPath(view.make().fitWidth(1000, pts)).bounds(pts); return (b[1][1] - b[0][1]) / (b[1][0] - b[0][0]); })();
  const height = Math.round(Math.min(Math.max(width * (view.aspect ?? aspect), 140), width * 1.15, maxHeight));
  const pad = 6;
  const proj = view.make().fitExtent([[pad, pad], [width - pad, height - pad]], pts).clipExtent([[0, 0], [width, height]]);
  const path = geoPath(proj);

  let land = '';
  for (const f of features) { const d = path(f); if (d) land += `<path d="${d}" class="land shopland"/>`; }

  // group pins that would sit on top of each other (screen distance), so every shop stays tappable
  const R = 13;
  const placed = shops.filter((s) => isFinite(s.lat) && isFinite(s.lon)).map((s) => ({ s, p: proj([s.lon, s.lat]) }))
    .filter((o) => o.p && o.p[0] >= 7 && o.p[0] <= width - 7 && o.p[1] >= 7 && o.p[1] <= height - 7); // a pin is shown whole or not at all
  const clusters = [];
  for (const o of placed) {
    const c = clusters.find((q) => Math.hypot(q.x - o.p[0], q.y - o.p[1]) < R);
    if (c) { c.shops.push(o.s); c.x = (c.x * (c.shops.length - 1) + o.p[0]) / c.shops.length; c.y = (c.y * (c.shops.length - 1) + o.p[1]) / c.shops.length; }
    else clusters.push({ x: o.p[0], y: o.p[1], shops: [o.s] });
  }
  let pins = '', hits = '';
  clusters.forEach((c, i) => {
    const n = c.shops.length, label = n === 1 ? c.shops[0].name : `${n} shops`;
    const regs = new Set(c.shops.map((s) => (s.country ? regionOf(canonicalCountry(s.country) || s.country) : 'Unknown')));
    const fill = regs.size === 1 && !regs.has('Unknown') ? regionColor([...regs][0]) : null, st = fill ? ` style="fill:${fill}"` : '';
    pins += n === 1
      ? `<circle class="pin" cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="5.5"${st}/>`
      : `<circle class="pin" cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="10"${st}/><text class="pin-n" x="${c.x.toFixed(1)}" y="${(c.y + 4.5).toFixed(1)}" text-anchor="middle" style="fill:${inkOn(fill || palette().gold)}">${n}</text>`;
    hits += `<circle class="hit" cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="16" data-pin="${i}" role="button" tabindex="0" aria-label="${esc(label)}"/>`;
  });
  const svg = `<svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="group" aria-label="${esc(view.title)} map" xmlns="http://www.w3.org/2000/svg"><rect class="sea" width="${width}" height="${height}"/>${land}${pins}${hits}</svg>`;
  return { svg, clusters, width, height };
}

/** Where a peak's triangle may stand, in pixels from its true place, when a dot is on top of it. */
export const PEAK_STEPS = [[0, 0], [0, -6], [6, 0], [-6, 0], [0, 6], [5, -5], [-5, -5], [0, -10], [10, 0], [-10, 0], [0, 10]];
/** A peak: a small triangle with its name and height in italics. */
export const peakMark = ([x, y], t, rows) => `<g class="peak"><path d="M${x.toFixed(1)} ${(y - 5).toFixed(1)}l5 8.6h-10Z"/><text class="lab out pk-name" x="${t.x.toFixed(1)}" y="${(t.y + 4.4 - (rows.length - 1) * 7).toFixed(1)}" text-anchor="${t.anchor}">${rows.length > 1 ? rows.map((q, i) => `<tspan x="${t.x.toFixed(1)}"${i ? ' dy="14"' : ''}>${esc(q)}</tspan>`).join('') : esc(rows[0])}</text></g>`;

/** A five-pointed star, the map symbol for a country's capital. */
const starPath = (x, y, r = 6.5) => 'M' + Array.from({ length: 10 }, (_, i) => { const a = (Math.PI * i) / 5 - Math.PI / 2, q = i % 2 ? r * 0.42 : r; return `${(x + q * Math.cos(a)).toFixed(1)} ${(y + q * Math.sin(a)).toFixed(1)}`; }).join('L') + 'Z';
