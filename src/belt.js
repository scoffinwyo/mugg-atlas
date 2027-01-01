// The main map: the coffee belt drawn tall enough to fill a phone screen, with growing regions named and a pin for every bag. Swipe sideways to travel.
import { geoArea, geoPath } from 'd3-geo';
import { BELT, BELT_RELIEF, extentPoints, reliefImage, soften, mixHex, shortName, labelPoint, esc, featureRegion, renderHawaiiInset, peakMark, PEAK_STEPS } from './map.js';
import { PEAKS } from './peaks.js';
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

// At the opening zoom only a name or two per country shows; zooming in brings the rest.
const FEW = `ethiopia/yirgacheffe kenya/nyeri tanzania/kilimanjaro yemen/haraaz colombia/huila brazil/sul-de-minas costa-rica/tarrazu guatemala/antigua jamaica/blue-mountains peru/cajamarca mexico/chiapas
 indonesia/north-sumatra indonesia/toraja india/chikmagalur vietnam/da-lat peoples-republic-of-china/puer`.split(/\s+/);

const [W0, S0, E0, N0] = BELT.extent, PIN = 11;
const shape = (() => { const pts = extentPoints(BELT.extent), b = geoPath(BELT.make().fitWidth(1000, pts)).bounds(pts); return (b[1][1] - b[0][1]) / 1000; })();
export const beltWide = (height) => Math.round(height / shape);
export const beltAt = (lon, width) => ((lon - W0) / (E0 - W0)) * width;
export const beltLon = (x, width) => W0 + (x / width) * (E0 - W0);

// Country names are serif capitals, sized to the country's real area: Brazil is more than twice the size of Rwanda.
const SERIF = 'Petrona, ui-serif, Georgia, serif', TRACK = 0.07, widths = {};
let pen;
/** Width of a country name, as a multiple of its type size (measured, since the serif differs from phone to phone). */
const nameWidth = (text) => (widths[text] ??= (() => {
  pen ??= globalThis.document?.createElement('canvas').getContext('2d');
  if (!pen) return text.length * (0.74 + TRACK);
  pen.font = `500 100px ${SERIF}`;
  return pen.measureText(text).width / 100 + text.length * TRACK;
})());
const nameSize = (f, height) => 11.5 + 17 * Math.min(1, Math.sqrt(geoArea(f)) / 0.47) * Math.min(1.5, Math.max(0.85, Math.sqrt(height / 560)));
const STACKED = { 'Papua New Guinea': ['PAPUA', 'NEW', 'GUINEA'] }, LEAD = 1.05; // names set on several lines
const SEA_NAMES = { Indonesia: [111.5, -4.6] }; // island countries whose name reads best across the water between the islands
const outerRings = (f) => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).map((p) => p[0]);
const within = (ring, x, y) => { let on = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [a, b] = ring[i], [c, d] = ring[j]; if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) on = !on; } return on; };

/** counts: Map<Natural Earth name, bags>. Returns { svg, pins }. */
export function renderBelt(features, areas, reliefSrc, counts, bags, height, zoom = 1) {
  const width = beltWide(height), proj = BELT.make().fitExtent([[0, 0], [width, height]], extentPoints(BELT.extent)).clipExtent([[0, 0], [width, height]]), path = geoPath(proj);
  let land = '', spots = '', edges = '';
  const names = [], lands = []; // lands: every shoreline and border on screen, to tell water from a neighbor
  for (const f of features) {
    const name = f.properties.NAME_EN, d = path(f);
    if (!d) continue;
    const n = counts.get(name) || 0, g = GROW[name], color = n ? regionColor(featureRegion(name)) : null;
    land += `<path class="land" d="${d}"${color ? ` style="fill:${mixHex(color, palette().land, 0.13)}"` : ''}${g || n ? ` data-country="${esc(name)}"` : ''}/>`;
    if (areas[name]) spots += `<path class="grown"${g ? ` data-country="${esc(name)}"` : ''} d="${soften(path({ type: 'MultiPolygon', coordinates: areas[name] }))}"${color ? ` style="fill:${color};stroke:${color}"` : ''}/>`;
    edges += d;
    for (const c of outerRings(f)) {
      const ring = c.map((q) => proj(q)).filter(Boolean);
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const [u, v] of ring) { x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v); }
      if (x1 > 0 && x0 < width && y1 > 0 && y0 < height) lands.push({ name, ring, x0, x1, y0, y1 });
    }
    if (g || n) names.push({ name, n, at: labelPoint(f, path), wide: path.bounds(f), tall: path.area(f), size: nameSize(f, height) });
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
  const landAt = (x, y) => lands.find((l) => x > l.x0 && x < l.x1 && y > l.y0 && y < l.y1 && within(l.ring, x, y))?.name;
  const memo = new Map(), once = (key, make) => { if (!memo.has(key)) memo.set(key, make()); return memo.get(key); };
  const put = ([x, y], text, size, gap, reach, w = text.length * size * 0.56 + 4, home = null, hh = size * 0.6, slack = 0) => {
    const tries = [];
    for (const far of [0, 7, 15, 25, 37, 50, 64, 80].filter((v) => v <= reach)) for (const [ax, ay] of [[1, 0], [-1, 0], [0, -1], [0, 1], [1, -0.8], [1, 0.8], [-1, -0.8], [-1, 0.8], [1, -0.4], [1, 0.4], [-1, -0.4], [-1, 0.4], [0.5, -1], [0.5, 1], [-0.5, -1], [-0.5, 1]]) tries.push([ax, ay, gap + far]);
    let best = null;
    for (const [ax, ay, r] of tries) {
      if (best && r >= best.cost) break; // nothing further out can beat it
      const px = x + ax * r, py = y + ay * (ax ? r : r + hh - 2), x0 = ax > 0 ? px : ax < 0 ? px - w : px - w / 2, box = { x0, x1: x0 + w, y0: py - hh, y1: py + hh };
      // a country's name on open water beside its own coast needs no line (slack: how far off that still reads, by the country's size)
      const foreign = home ? once(`${home} ${box.x0} ${py} ${w}`, () => [0, 0.25, 0.5, 0.75, 1].filter((q) => [box.y0, py, box.y1].some((v) => (landAt(box.x0 + w * q, v) ?? home) !== home)).length) : 0, bare = home && !foreign && r - gap <= slack;
      if (!free(box, x, y) || (!bare && r > gap && !clear(x, y, px, py)) || lines.some(([a, b, c, d]) => [0.2, 0.4, 0.6, 0.8].some((q) => { const u = a + (c - a) * q, v = b + (d - b) * q; return u > box.x0 && u < box.x1 && v > box.y0 && v < box.y1; }))) continue;
      // a country's name would rather sit on water than on a neighbor, even if that is a little further off
      const cost = home ? r + foreign * 14 : 0;
      if (!best || cost < best.cost) best = { x: px, y: py, anchor: ax > 0 ? 'start' : ax < 0 ? 'end' : 'middle', far: r - gap, box, cost, bare };
      if (!home) break;
    }
    if (!best) return null;
    if (best.far > 12 && !best.bare) lines.push([x, y, best.x, best.y]);
    taken.push({ ...best.box, y0: best.box.y0 - (home ? 2 : 0), y1: best.box.y1 + (home ? 2 : 0), name: 1 });
    return best;
  };
  const f1 = (v) => v.toFixed(1), line = (x, y, t) => (t.far > 12 && !t.bare ? `<line class="leader" x1="${f1(x)}" y1="${f1(y)}" x2="${f1(t.x)}" y2="${f1(t.y)}"/>` : '');
  const labels = []; // where each name landed and what it opens, so taps near a name work
  let countries = '', regions = '', score = 0; // score: how untidy the names are; missing ones count most
  const country = (it) => {
    const rows = STACKED[it.name] || [shortName(it.name).toUpperCase()], [x, y] = it.at, wide = Math.max(...rows.map(nameWidth)), half = 0.5 + ((rows.length - 1) * LEAD) / 2;
    if (it.name === 'Hawaii' || !isFinite(x)) return;
    const [[bx0, by0], [bx1, by1]] = it.wide, home = lands.filter((l) => l.name === it.name), inside = (u, v) => home.some((l) => u > l.x0 && u < l.x1 && v > l.y0 && v < l.y1 && within(l.ring, u, v));
    let t = null, size = it.size;
    const sea = SEA_NAMES[it.name] && proj(SEA_NAMES[it.name]);
    if (sea) {
      const w = wide * size + 4, box = { x0: sea[0] - w / 2, x1: sea[0] + w / 2, y0: sea[1] - size * 0.5, y1: sea[1] + size * 0.5 };
      if (free(box, ...sea)) { taken.push({ ...box, name: 1 }); t = { x: sea[0], y: sea[1], anchor: 'middle', far: 0, cost: 0, box }; }
    }
    // inside its own borders, as near the middle and as close to full size as the pins allow
    // first try to clear every border and shore; then every border; only then let the name touch one
    for (const least of [2, 1, 0]) if (!t) for (size = it.size; !t && size >= Math.max(11.5, it.size * 0.78); size -= 0.75) {
      const w = wide * size + 4, hh = size * half;
      if (w > (bx1 - bx0) * 1.05 || it.tall < w * size * 1.3) continue;
      const seats = once(`${it.name} ${size}`, () => {
        const out = [], dx = Math.max(6, (bx1 - bx0) / 22), dy = Math.max(6, (by1 - by0) / 22);
        for (let cx = Math.max(bx0, 0) + w * 0.4; cx <= Math.min(bx1, width) - w * 0.4; cx += dx) for (let cy = Math.max(by0, 0) + hh; cy <= Math.min(by1, height) - hh; cy += dy) {
          const box = { x0: cx - w / 2, x1: cx + w / 2, y0: cy - hh, y1: cy + hh };
          let n = 0;
          for (const u of [0.02, 0.26, 0.5, 0.74, 0.98]) for (const v of [box.y0, box.y1]) n += inside(box.x0 + w * u, v);
          if (n < 7) continue;
          let clean = n === 10 ? 2 : 1; // 2: wholly inside. 1: over the shore, but clear of the neighbors. 0: crosses a border
          for (let i = 0; clean && i <= 12; i++) for (const v of [box.y0 - 2, cy, box.y1 + 2]) { const u = box.x0 - 3 + ((w + 6) * i) / 12; if (clean && !inside(u, v)) clean = landAt(u, v) ? 0 : 1; }
          out.push({ x: cx, y: cy, anchor: 'middle', off: Math.hypot(cx - x, (cy - y) * 1.4), box, clean });
        }
        return out.sort((p, q) => p.off - q.off);
      });
      const best = seats.find((q) => q.clean >= least && free(q.box, x, y));
      if (best) { taken.push({ ...best.box, name: 1 }); t = { ...best, far: 0, cost: best.off * 0.2 + (2 - best.clean) * 25 }; break; }
    }
    if (!t) for (size = it.size; size >= 11; size -= Math.max(0.75, it.size * 0.1)) if ((t = put([x, y], '', size, 5, 64, wide * size + 4, it.name, size * (half + 0.1), 14 + Math.sqrt(it.tall) / 2))) break;
    if (t && !it.n && t.far > 12 && !t.bare) { taken.pop(); lines.pop(); t = null; } // no bags and no room nearby: wait for the next zoom rather than draw a line
    score += t ? t.cost + (t.bare ? 0 : (t.far * t.far) / 8) + (it.size - size) * 6 : 1500;
    if (t) labels.push({ ...t.box, country: it.name });
    if (t) countries += `<g data-country="${esc(it.name)}" role="button" tabindex="0" aria-label="${esc(shortName(it.name))}, ${it.n} bag${it.n === 1 ? '' : 's'}">${line(x, y, t)}<text class="lab out bl-country${it.n ? ' own' : ''}${isNotCountry(it.name) ? ' sub' : ''}" style="font-size:${f1(size)}px" x="${f1(t.x)}" y="${f1(t.y + size * (0.85 - half))}" text-anchor="${t.anchor}">${rows.length > 1 ? rows.map((q, i) => `<tspan x="${f1(t.x)}"${i ? ` dy="${f1(size * LEAD)}"` : ''}>${esc(q)}</tspan>`).join('') : esc(rows[0])}</text></g>`;
  };
  // regions: his own first, then the best-known names, then any others that fit close by
  const own = new Set(pins.flatMap((p) => p.bags.map((b) => b._region))), list = Object.values(GROW).filter((g) => g.country !== 'Hawaii').flatMap((g) => g.regions.map((r) => ({ ...r, key: `${g.slug}/${r.id}`, xy: proj(r.at) }))).filter((r) => r.xy);
  const region = (r, reach) => {
    const [x, y] = r.xy;
    if (taken.some((b) => b.name && x > b.x0 - 2 && x < b.x1 + 2 && y > b.y0 - 2 && y < b.y1 + 2)) { score += 250; return; } // its dot would sit under a name
    const rows = r.rows, t = rows ? put(r.xy, '', 12.5, 6, reach, Math.max(...rows.map((q) => q.length)) * 7 + 4, null, 7.5 * rows.length) : put(r.xy, r.name, 12.5, 6, reach);
    score += t ? t.far : 250;
    if (t) labels.push({ ...t.box, go: r.key });
    if (t) regions += `<g class="bl-region${own.has(r.key) || rows ? ' own' : ''}" data-go="${r.key}" role="button" tabindex="0" aria-label="${esc(rows ? rows.join(', ') : r.name)}, growing region${rows ? 's' : ''}">${rows ? '' : `<circle cx="${f1(x)}" cy="${f1(y)}" r="2.4"/>`}${(rows || [r.name]).map((q, i, all) => `<text class="lab out" x="${f1(t.x)}" y="${f1(t.y + 4.4 + (i - (all.length - 1) / 2) * 15)}" text-anchor="${t.anchor}">${esc(q)}</text>`).join('')}</g>`;
  };
  // far out, each pin is named for the region its bags are from (or all of them, stacked, when they come from several; none if a bag's region isn't known) plus the famous few; no lines, so a name with no room beside its dot waits for the next zoom
  const far = zoom < 1.5, from = pins.map((p) => { const n = new Map(); if (!p.bags.every((b) => b._region)) return []; for (const b of p.bags) n.set(b._region, (n.get(b._region) || 0) + 1); return [...n].sort((a, b) => b[1] - a[1]).map(([k]) => k); }), lead = new Set(from.filter((k) => k.length === 1).map(([k]) => k));
  const mixed = far ? pins.flatMap((p, i) => (from[i].length > 1 ? [{ key: GROW[p.country].slug, rows: from[i].map((k) => list.find((r) => r.key === k)?.name).filter(Boolean), xy: [p.x, p.y] }] : [])) : [];
  const named = far ? list.filter((r) => lead.has(r.key) || (FEW.includes(r.key) && !pins.some((p) => Math.hypot(p.x - r.xy[0], p.y - r.xy[1]) < 26))) : list, NEAR = 7;
  named.forEach((r) => { if (own.has(r.key) || KNOWN.includes(r.key)) taken.push({ dot: 1, x0: r.xy[0] - 3, x1: r.xy[0] + 3, y0: r.xy[1] - 3, y1: r.xy[1] + 3 }); }); // names keep off the dots of the well-known regions
  const big = names.sort((a, b) => b.tall - a.tall), rank = (r) => (own.has(r.key) ? 0 : KNOWN.includes(r.key) ? 1 : 2);
  big.reverse(); // small countries choose first: a big one has room to move its name
  // his own countries and regions crowd together, so try them in many orders and keep the tidiest result (the shuffle is fixed, so the map always looks the same)
  const mine = [...mixed.map((m) => () => region(m, NEAR + 8)), ...named.filter((r) => rank(r) === 0).map((r) => () => region(r, NEAR)), ...big.filter((n) => n.n).map((n) => () => country(n))], start = taken.length;
  const attempt = (order, limit = Infinity) => { taken.length = start; lines.length = labels.length = 0; countries = regions = ''; score = 0; for (const go of order) { go(); if (score > limit) break; } return score; };
  let seed = 7, bestOrder = mine, bestScore = attempt(mine);
  const roll = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 150 && mine.length > 1; i++) {
    const next = [...bestOrder];
    if (i % 3) { const [m] = next.splice(Math.floor(roll() * next.length), 1); next.splice(Math.floor(roll() * (next.length + 1)), 0, m); } // move one name
    else for (let j = next.length - 1; j > 0; j--) { const k = Math.floor(roll() * (j + 1)); [next[j], next[k]] = [next[k], next[j]]; }
    const got = attempt(next, bestScore);
    if (got < bestScore) { bestScore = got; bestOrder = next; }
  }
  attempt(bestOrder);
  big.filter((n) => !n.n).forEach(country);
  named.filter((r) => rank(r) === 1).sort((a, b) => KNOWN.indexOf(a.key) - KNOWN.indexOf(b.key)).forEach((r) => region(r, NEAR));
  if (zoom > 2) named.filter((r) => rank(r) === 2).forEach((r) => region(r, NEAR));

  // famous peaks take the room that is left: a few from far out, more with each zoom
  let tops = '';
  for (const r of zoom > 2 ? named : named.filter((q) => rank(q) < 2)) taken.push({ x0: r.xy[0] - 4, x1: r.xy[0] + 4, y0: r.xy[1] - 4, y1: r.xy[1] + 4 });
  const seat = ([x, y]) => ({ x0: x - 5, x1: x + 5, y0: y - 5, y1: y + 4 });
  for (const [name, lon, lat, m, tier] of PEAKS) {
    const p = proj([lon, lat]);
    if (!p || (tier === 1 && far) || (tier === 2 && zoom <= 2)) continue;
    const xy = PEAK_STEPS.map(([a, b]) => [p[0] + a, p[1] + b]).find((q) => free(seat(q), -99, -99));
    if (!xy) continue;
    const high = `${m.toLocaleString('en-US')} m`, text = `${name} ${high}`, one = put(xy, text, 12.2, 8, 7), t = one || put(xy, '', 12, 7, 7, Math.max(name.length, 7) * 6.9 + 4, null, 15);
    if (t) { taken.push(seat(xy)); tops += peakMark(xy, t, one ? [text] : [name, high]); }
  }

  const svg = `<svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="group" aria-label="Map of the coffee belt" xmlns="http://www.w3.org/2000/svg"><rect class="sea" width="${width}" height="${height}"/>${land}${reliefImage({ src: reliefSrc, bounds: BELT_RELIEF }, proj)}${spots}<path class="edges" d="${edges}"/>` +
    `${renderHawaiiInset(features, counts, inset, areas)}${tops}${regions}${countries}${drawPins(pins, PIN, (p) => `${shortName(p.country)}, ${p.bags.length} bag${p.bags.length > 1 ? 's' : ''}`, true)}</svg>`;
  return { svg, pins, labels, width, proj };
}
