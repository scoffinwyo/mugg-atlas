// One world map (Natural Earth projection) showing the coffee belt. Pure functions: data in, SVG string out.
import { geoPath, geoNaturalEarth1, geoAzimuthalEqualArea, geoMercator, geoCentroid, geoContains } from 'd3-geo';
import { GROW, nearExtent } from './growregions.js';
import WHOLE from './geo/country-extents.json';
import NEAR from './geo/near-extents.json';
import { PEAKS } from './peaks.js';
import { groupPins, placeHeads, drawPins, pinOf } from './pins.js';
import { canonicalCountry, COUNTRY_LIST } from './countries.js';
import { regionOf, regionColor, inkOn, isNotCountry } from './charts.js';
import { palette, isDark } from './theme.js';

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
export const shortName = (n) => ({ 'Democratic Republic of the Congo': 'D.R.C.', "People's Republic of China": 'China', 'Republic of the Congo': 'Congo' }[n] || n);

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
export function renderHawaiiInset(features, counts, box, areas) {
  const f = features.find((q) => q.properties.NAME_EN === 'Hawaii');
  if (!f) return '';
  const n = counts.get('Hawaii') || 0, k = classFor(n);
  const proj = geoMercator().fitExtent([[8, 20], [box.w - 8, box.h - 8]], extentPoints(HAWAII_EXTENT)).clipExtent([[0, 0], [box.w, box.h]]);
  const d = geoPath(proj)(f);
  const id = 'hi-clip';
  return `<g transform="translate(${box.x} ${box.y})"><rect class="sea inset-frame" width="${box.w}" height="${box.h}" rx="6"/>` +
    `<clipPath id="${id}"><rect width="${box.w}" height="${box.h}" rx="6"/></clipPath><g clip-path="url(#${id})"><path d="${d}" class="land k${k}${n ? '' : ' grow'}"${n ? ` style="fill:${areas ? regionColor(featureRegion('Hawaii')) : rampFor(featureRegion('Hawaii'))[k - 1]}"` : ''}${n ? ` data-country="Hawaii" tabindex="0" role="button" aria-label="US (Hawaii), ${n} bag${n > 1 ? 's' : ''}"` : ''}/></g>` +
    `<text x="8" y="14" class="lab inset-title"><tspan class="cn">US</tspan> (<tspan class="nc">Hawaii</tspan>)</text>${n ? `<text x="${box.w - 8}" y="${box.h - 8}" class="lab num t0" text-anchor="end">${n}</text>` : ''}` +
    `<rect class="hit" x="0" y="0" width="${box.w}" height="${box.h}" data-country="Hawaii" role="button" tabindex="0" aria-label="US (Hawaii), ${n} bag${n === 1 ? '' : 's'}"/></g>`;
}

/** One country zoomed in to its growing regions. Each region is a labeled target; the number is his bags from there. */
export function renderCountryMap(g, features, areas, reliefSrc, counts, width = 346, pick = null, stations = [], bags = [], nearSrc = null) {
  const drawn = stations.filter((q) => q.at), chosen = g.regions.find((r) => r.id === pick), whole = WHOLE[g.slug];
  const [w, s, e, n] = chosen ? nearExtent(g, chosen.at, whole) : whole, pts = extentPoints([w, s, e, n]), base = () => geoMercator().rotate([-(w + e) / 2, 0]);
  const b = geoPath(base().fitWidth(1000, pts)).bounds(pts), height = Math.round((width * (b[1][1] - b[0][1])) / (b[1][0] - b[0][0]));
  const proj = base().fitExtent([[0, 0], [width, height]], pts).clipExtent([[0, 0], [width, height]]), path = geoPath(proj), full = regionColor(featureRegion(g.country));
  const at = g.regions.map((r) => ({ ...r, n: counts.get(r.id) || 0, xy: proj(r.at) })).filter((r) => r.xy && r.xy[0] > 6 && r.xy[0] < width - 6 && r.xy[1] > 6 && r.xy[1] < height - 6);
  const nearest = ([x, y]) => at.reduce((m, r) => { const d = Math.hypot(r.xy[0] - x, r.xy[1] - y); return d < m.d ? { r, d } : m; }, { d: Infinity });
  let land = '', spots = '', edges = '', clips = '';
  for (const f of features) {
    const d = path(f), name = f.properties.NAME_EN, here = name === g.country;
    if (!d) continue;
    const own = areas[name] ? `gc${clips.length}` : ''; // growing areas come in coarse blocks, so each country's are cut off at its border and shore
    if (own) { clips += `<clipPath id="${own}"><path d="${d}"/></clipPath>`; spots += `<g clip-path="url(#${own})">`; }
    land += `<path class="land" d="${d}"${here ? ` style="fill:${mixHex(full, palette().land, 0.13)}"` : ''}/>`; edges += d;
    for (const poly of areas[name] || []) {
      const shape = { type: 'Polygon', coordinates: poly }, q = path(shape);
      if (q) spots += here ? `<path class="grown own" data-near="${nearest(path.centroid(shape)).r.id}" d="${soften(q, 10)}" style="fill:${full};stroke:${full}"/>` : `<path class="grown" d="${soften(q, 10)}"/>`;
    }
    if (own) spots += '</g>';
  }
  // names: bags first, each on the first side with room
  const PIN = 11, pins = placeHeads(groupPins(bags, proj, chosen ? 9 : 14, true).filter((p) => p.x > 4 && p.x < width - 4 && p.y > 4 && p.y < height - 4), width, height, PIN);
  const placed = at.map((r) => { const q = 5; return { id: r.id, x0: r.xy[0] - q, x1: r.xy[0] + q, y0: r.xy[1] - q, y1: r.xy[1] + q }; });
  for (const p of pins) { placed.push({ x0: p.hx - 13, x1: p.hx + 13, y0: p.hy - 13, y1: p.hy + 13 }); for (const t of [0.35, 0.7, 1]) { const x = p.hx + (p.x - p.hx) * t, y = p.hy + (p.y - p.hy) * t; placed.push({ pin: 1, x0: x - 4, x1: x + 4, y0: y - 4, y1: y + 4 }); } }
  const free = (x, id) => x.x0 >= 4 && x.x1 <= width - 4 && x.y0 >= 4 && x.y1 <= height - 4 && !placed.some((p) => p.id !== id && x.x0 < p.x1 && x.x1 > p.x0 && x.y0 < p.y1 && x.y1 > p.y0);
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
  const fix = (v) => v.toFixed(1);
  let marks = '', squares = '';
  const star = g.capital && proj(g.capital.at), starIn = star && star[0] > 8 && star[0] < width - 8 && star[1] > 8 && star[1] < height - 8;
  if (starIn) placed.push({ id: 'capital', x0: star[0] - 7, x1: star[0] + 7, y0: star[1] - 7, y1: star[1] + 7 });
  // stations: squares, one label for any that share a spot
  const spotsAt = [];
  for (const q of chosen ? drawn : []) { const xy = proj(q.at), near = spotsAt.find((o) => Math.hypot(o.xy[0] - xy[0], o.xy[1] - xy[1]) < 9); if (near) near.list.push(q); else spotsAt.push({ xy, list: [q] }); }
  for (const [i, o] of spotsAt.entries()) placed.push({ id: `s${i}`, x0: o.xy[0] - 7, x1: o.xy[0] + 7, y0: o.xy[1] - 7, y1: o.xy[1] + 7 });
  const mine = at.find((r) => r.id === pick), mineAt = mine && put(mine.id, mine.xy, mine.name, 16, 8, [0, 4, 9, 14, 20, 28, 36]); // the region this page is about is named first
  for (const [i, o] of spotsAt.entries()) {
    const [x, y] = o.xy, name = o.list.length > 2 ? `${o.list.length} Stations` : o.list.map((q) => q.name).join(', '), t = put(`s${i}`, o.xy, name, 13, 10);
    squares += `<g class="station${o.list.some((q) => q.mine) ? ' has' : ''}"><rect x="${fix(x - 5)}" y="${fix(y - 5)}" width="10" height="10" rx="2"/>${t ? `<text class="lab out st-name" x="${fix(t.x)}" y="${fix(t.y + 4.6)}" text-anchor="${t.anchor}">${esc(name)}</text>` : ''}</g>`;
  }
  for (const r of [...at].sort((p, q) => (q.id === pick) - (p.id === pick) || q.n - p.n)) {
    const [x, y] = r.xy, t = r === mine ? mineAt : put(r.id, r.xy, r.name, r.n ? 14 : 13, 8);
    marks += `<g class="gr${r.n ? ' has' : ''}" data-region="${r.id}" tabindex="0" role="button" aria-pressed="false" aria-label="${esc(r.name)}, ${r.n ? `${r.n} bag${r.n > 1 ? 's' : ''}` : 'no bags yet'}">` +
      (r.id === pick && spotsAt.length ? '' : `<circle class="gr-dot" cx="${fix(x)}" cy="${fix(y)}" r="4"/>`) +
      (t ? `<text class="lab out gr-name" x="${fix(t.x)}" y="${fix(t.y + 4.6)}" text-anchor="${t.anchor}">${esc(r.name)}</text>` : '') + '</g>';
  }
  let cap = '';
  const c = star;
  if (starIn) {
    const t = put('capital', c, g.capital.name, 14, 10, [0, 4, 9, 14], [[0.7, -0.9], [-0.7, -0.9], ...AROUND]); // top right of its star, else top left, else wherever is clear
    cap = `<path class="pm-capital" d="${starPath(...c)}"/>${t ? `<text class="lab out pm-cityname" x="${fix(t.x)}" y="${fix(t.y + 4.6)}" text-anchor="${t.anchor}">${esc(g.capital.name)}</text>` : ''}`;
  }
  // famous peaks go in last, only where there is still room for the name
  const ownLand = features.find((f) => f.properties.NAME_EN === g.country); let tops = '', topCount = 0;
  for (const [name, lon, lat, m, tier, mine] of PEAKS.map((p) => [...p, ownLand ? geoContains(ownLand, [p[1], p[2]]) : false]).sort((p, q) => q[5] - p[5])) { // this country's own first
    let xy = proj([lon, lat]);
    if (!xy || topCount >= 7 || (!mine && (tier === 2 || topCount > 3)) || xy[0] < 8 || xy[0] > width - 8 || xy[1] < 8 || xy[1] > height - 8) continue;
    const seat = ([x, y]) => ({ id: `pk-${name}`, x0: x - 5, x1: x + 5, y0: y - 5, y1: y + 4 }), [px, py] = xy;
    if (tier < 2) xy = PEAK_STEPS.map(([a, b]) => [px + a, py + b]).find((q) => free(seat(q))) || xy; // a region's dot may be on top of it: step just aside
    const spot = seat(xy);
    if (!free(spot)) continue;
    const high = `${m.toLocaleString('en-US')} m`, one = put(spot.id, xy, `${name} ${high}`, 12.2, 8, [0, 4]), t = one || put(spot.id, xy, name.length > 7 ? name : high, 12, 7, [0, 4, 9, 14], AROUND, 2); // on two lines where one is too long
    if (!t) continue;
    placed.push(spot); topCount++; tops += peakMark(xy, t, one ? [`${name} ${high}`] : [name, high]);
  }
  const svg = `<svg viewBox="0 0 ${width} ${height}" class="${chosen ? 'close' : ''}" role="group" aria-label="${esc(shortName(g.country))}, growing regions" xmlns="http://www.w3.org/2000/svg"><defs>${clips}</defs><rect class="sea" width="${width}" height="${height}"/>${land}${reliefImage(chosen && nearSrc ? { src: nearSrc, bounds: NEAR[g.slug] } : { src: reliefSrc, bounds: whole }, proj)}${spots}<path class="edges" d="${edges}"/>${tops}${cap}${marks}${squares}${drawPins(pins, PIN, (p) => `${p.bags.length} bag${p.bags.length > 1 ? 's' : ''} from ${esc(pinOf(p.bags[0]).where)}`)}</svg>`;
  return { svg, pins, unnamed: (marks.match(/class="gr[ "]/g) || []).length - (marks.match(/gr-name/g) || []).length, nearest: (x, y) => { const m = nearest([x, y]); return m.d < 48 ? m.r.id : null; } };
}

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
