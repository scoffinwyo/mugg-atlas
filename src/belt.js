// The main map: the coffee belt drawn tall enough to fill a phone screen, with growing regions named and a pin for every bag. Swipe sideways to travel.
import { geoPath } from 'd3-geo';
import { BELT, BELT_RELIEF, extentPoints, reliefImage, mixHex, shortName, labelPoint, esc, featureRegion, renderHawaiiInset } from './map.js';
import { GROW } from './growregions.js';
import { regionColor, isNotCountry } from './charts.js';
import { palette } from './theme.js';
import { groupPins, placeHeads, drawPins } from './pins.js';

// The names most often seen on bags. They are placed first; the rest fill in wherever there is room.
const KNOWN = `ethiopia/yirgacheffe ethiopia/sidama ethiopia/guji ethiopia/harrar ethiopia/jimma ethiopia/kaffa kenya/nyeri kenya/kirinyaga kenya/kisii rwanda/nyamasheke rwanda/huye burundi/kayanza burundi/ngozi
 tanzania/kilimanjaro tanzania/mbeya uganda/rwenzori uganda/mount-elgon democratic-republic-of-the-congo/south-kivu yemen/haraaz colombia/huila colombia/narino colombia/antioquia colombia/tolima colombia/sierra-nevada
 brazil/sul-de-minas brazil/cerrado-mineiro brazil/espirito-santo brazil/bahia costa-rica/tarrazu panama/boquete guatemala/antigua guatemala/huehuetenango guatemala/coban honduras/copan honduras/marcala el-salvador/apaneca nicaragua/jinotega
 mexico/chiapas mexico/veracruz mexico/oaxaca ecuador/loja ecuador/pichincha peru/cajamarca peru/cusco peru/junin bolivia/caranavi jamaica/blue-mountains
 indonesia/aceh-gayo indonesia/north-sumatra indonesia/west-java indonesia/east-java indonesia/bali indonesia/toraja indonesia/flores papua-new-guinea/western-highlands papua-new-guinea/eastern-highlands
 india/chikmagalur india/coorg india/araku vietnam/da-lat vietnam/dak-lak vietnam/son-la peoples-republic-of-china/puer`.split(/\s+/);

const [W0, S0, E0, N0] = BELT.extent, PIN = 11;
const shape = (() => { const pts = extentPoints(BELT.extent), b = geoPath(BELT.make().fitWidth(1000, pts)).bounds(pts); return (b[1][1] - b[0][1]) / 1000; })();
export const beltWide = (height) => Math.round(height / shape);
export const beltAt = (lon, width) => ((lon - W0) / (E0 - W0)) * width;
export const beltLon = (x, width) => W0 + (x / width) * (E0 - W0);

/** counts: Map<Natural Earth name, bags>. Returns { svg, pins }. */
export function renderBelt(features, areas, reliefSrc, counts, bags, height) {
  const width = beltWide(height), proj = BELT.make().fitExtent([[0, 0], [width, height]], extentPoints(BELT.extent)).clipExtent([[0, 0], [width, height]]), path = geoPath(proj);
  let land = '', spots = '', edges = '';
  const names = [];
  for (const f of features) {
    const name = f.properties.NAME_EN, d = path(f);
    if (!d) continue;
    const n = counts.get(name) || 0, g = GROW[name], color = n ? regionColor(featureRegion(name)) : null;
    land += `<path class="land" d="${d}"${color ? ` style="fill:${mixHex(color, palette().land, 0.26)}"` : ''}${g || n ? ` data-country="${esc(name)}"` : ''}/>`;
    if (areas[name]) spots += `<path class="grown" d="${path({ type: 'MultiPolygon', coordinates: areas[name] }) || ''}"${color ? ` style="fill:${color};stroke:${color}"` : ''}/>`;
    edges += d;
    if (g || n) names.push({ name, n, at: labelPoint(f, path), wide: path.bounds(f), tall: path.area(f) });
  }

  const pins = placeHeads(groupPins(bags, proj, 15), width, height, PIN);
  const inset = { w: 104, h: 78, x: 10, y: height - 88 }; // Hawaii, in open water southwest of Mexico
  const taken = [{ x0: inset.x - 4, x1: inset.x + inset.w + 4, y0: inset.y - 4, y1: height }];
  for (const p of pins) {
    taken.push({ x0: p.hx - PIN - 2, x1: p.hx + PIN + 2, y0: p.hy - PIN - 2, y1: p.hy + PIN + 2 });
    for (const t of [0.35, 0.7, 1]) { const x = p.hx + (p.x - p.hx) * t, y = p.hy + (p.y - p.hy) * t; taken.push({ x0: x - 4, x1: x + 4, y0: y - 4, y1: y + 4 }); }
  }
  const free = (b, x, y) => b.x0 >= 4 && b.x1 <= width - 4 && b.y0 >= 4 && b.y1 <= height - 4 && !taken.some((t) => !(t.dot && Math.hypot(t.x0 + 3 - x, t.y0 + 3 - y) < 1) && b.x0 < t.x1 && b.x1 > t.x0 && b.y0 < t.y1 && b.y1 > t.y0);
  // a leader line may not run across a name or a pin head
  const clear = (x, y, px, py) => { const n = Math.ceil(Math.hypot(px - x, py - y) / 4); for (let i = 2; i < n; i++) { const u = x + ((px - x) * i) / n, v = y + ((py - y) * i) / n; if (taken.some((t) => !t.dot && u > t.x0 && u < t.x1 && v > t.y0 && v < t.y1) || lines.some((l) => crosses(l, [x, y, px, py]))) return false; } return true; };
  const lines = [], side = (a, b, c, d, e, f) => Math.sign((c - a) * (f - b) - (d - b) * (e - a));
  const crosses = ([a, b, c, d], [e, f, g, h]) => side(a, b, c, d, e, f) !== side(a, b, c, d, g, h) && side(e, f, g, h, a, b) !== side(e, f, g, h, c, d);
  const put = ([x, y], text, size, gap, reach, centre) => {
    const w = text.length * size * 0.56 + 4, hh = size * 0.6, tries = centre ? [[0, 0, 0]] : [];
    for (const far of [0, 7, 15, 25, 37, 50, 64, 80].filter((v) => v <= reach)) for (const [ax, ay] of [[1, 0], [-1, 0], [0, -1], [0, 1], [1, -0.8], [1, 0.8], [-1, -0.8], [-1, 0.8], [1, -0.4], [1, 0.4], [-1, -0.4], [-1, 0.4], [0.5, -1], [0.5, 1], [-0.5, -1], [-0.5, 1]]) tries.push([ax, ay, gap + far]);
    for (const [ax, ay, r] of tries) {
      const px = x + ax * r, py = y + ay * (ax ? r : r + hh - 2), x0 = ax > 0 ? px : ax < 0 ? px - w : px - w / 2, box = { x0, x1: x0 + w, y0: py - hh, y1: py + hh };
      if (!free(box, x, y) || (r > gap && !clear(x, y, px, py)) || lines.some(([a, b, c, d]) => [0.2, 0.4, 0.6, 0.8].some((q) => { const u = a + (c - a) * q, v = b + (d - b) * q; return u > box.x0 && u < box.x1 && v > box.y0 && v < box.y1; }))) continue;
      if (r > gap) lines.push([x, y, px, py]);
      taken.push({ ...box, name: 1 });
      return { x: px, y: py, anchor: ax > 0 ? 'start' : ax < 0 ? 'end' : 'middle', far: r - gap };
    }
    return null;
  };
  const f1 = (v) => v.toFixed(1), line = (x, y, t) => (t.far > 0 ? `<line class="leader" x1="${f1(x)}" y1="${f1(y)}" x2="${f1(t.x)}" y2="${f1(t.y)}"/>` : '');
  let countries = '', regions = '';
  const country = (it) => {
    const text = shortName(it.name), [x, y] = it.at, room = it.wide[1][0] - it.wide[0][0] > text.length * 8 && it.tall > text.length * 8 * 34;
    if (it.name === 'Hawaii' || !isFinite(x)) return;
    const t = put([x, y], text, 14, 5, room ? 37 : 64, room);
    if (t) countries += `<g data-country="${esc(it.name)}" role="button" tabindex="0" aria-label="${esc(text)}, ${it.n} bag${it.n === 1 ? '' : 's'}">${room ? '' : line(x, y, t)}<text class="lab out bl-country${isNotCountry(it.name) ? ' sub' : ''}" x="${f1(t.x)}" y="${f1(t.y + 5)}" text-anchor="${t.anchor}">${esc(text)}</text></g>`;
  };
  // regions: his own first, then the best-known names, then any others that fit close by
  const own = new Set(pins.flatMap((p) => p.bags.map((b) => b._region))), list = Object.values(GROW).filter((g) => g.country !== 'Hawaii').flatMap((g) => g.regions.map((r) => ({ ...r, key: `${g.slug}/${r.id}`, xy: proj(r.at) }))).filter((r) => r.xy);
  const region = (r, reach) => {
    const [x, y] = r.xy;
    if (taken.some((b) => b.name && x > b.x0 - 2 && x < b.x1 + 2 && y > b.y0 - 2 && y < b.y1 + 2)) return; // its dot would sit under a name
    const t = put(r.xy, r.name, 12.5, 6, reach);
    if (t) regions += `<g class="bl-region${own.has(r.key) ? ' own' : ''}" data-go="${r.key}" role="button" tabindex="0" aria-label="${esc(r.name)}, growing region">${line(x, y, t)}<circle cx="${f1(x)}" cy="${f1(y)}" r="2.4"/><text class="lab out" x="${f1(t.x)}" y="${f1(t.y + 4.4)}" text-anchor="${t.anchor}">${esc(r.name)}</text></g>`;
  };
  list.forEach((r) => { if (own.has(r.key) || KNOWN.includes(r.key)) taken.push({ dot: 1, x0: r.xy[0] - 3, x1: r.xy[0] + 3, y0: r.xy[1] - 3, y1: r.xy[1] + 3 }); }); // names keep off the dots of the well-known regions
  const big = names.sort((a, b) => b.tall - a.tall), rank = (r) => (own.has(r.key) ? 0 : KNOWN.includes(r.key) ? 1 : 2);
  big.filter((n) => n.n).forEach(country);
  list.filter((r) => rank(r) === 0).forEach((r) => region(r, 64));
  big.filter((n) => !n.n).forEach(country);
  list.filter((r) => rank(r) === 1).sort((a, b) => KNOWN.indexOf(a.key) - KNOWN.indexOf(b.key)).forEach((r) => region(r, 80));
  list.filter((r) => rank(r) === 2).forEach((r) => region(r, 15));

  const svg = `<svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="group" aria-label="Map of the coffee belt" xmlns="http://www.w3.org/2000/svg"><rect class="sea" width="${width}" height="${height}"/>${land}${reliefImage({ src: reliefSrc, bounds: BELT_RELIEF }, proj)}${spots}<path class="edges" d="${edges}"/>` +
    `${renderHawaiiInset(features, counts, inset, areas)}${regions}${countries}${drawPins(pins, PIN, (p) => `${shortName(p.country)}, ${p.bags.length} bag${p.bags.length > 1 ? 's' : ''}`)}</svg>`;
  return { svg, pins, width };
}
