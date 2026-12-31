// Where each bag's pin goes, as exactly as its label allows: a named farm or station, else a town in its Region field, else its growing region.
// Nothing is guessed: a bag that names only a country gets no pin.
import { GROW, regionOfBag } from './growregions.js';
import { stationOfBag } from './stations.js';
import { neName } from './map.js';

// Farms, at the town, district or parish that roasters, importers and Cup of Excellence listings name (positions: OpenStreetMap, ODbL).
const FARMS = [
  // country, growing region or null, [lon, lat], where, words in the bag's name or producer
  ['Ecuador', 'loja', [-79.306, -3.527], 'In Saraguro canton, Loja', 'hacienda la papaya'],
  ['Ecuador', 'loja', [-79.405, -4.33], 'Near Fundochamba, Quilanga, Loja', '\\bel sauce'],
  ['Guatemala', null, [-90.311, 14.684], 'Near Palencia, Guatemala Department', 'el socorro'],
  ['Guatemala', 'chimaltenango', [-90.773, 14.834], 'Near San Martín Jilotepeque, Chimaltenango', 'catalan de las mercedes'],
  ['Guatemala', 'chimaltenango', [-90.876, 14.501], 'On the slopes of Acatenango volcano, Chimaltenango', '\\bla hermosa'],
  ['Panama', 'volcan', [-82.613, 8.833], 'In Bambito, near Volcán', 'el pergamino'],
  ['Mexico', 'veracruz', [-97.117, 19.356], 'Around Ixhuacán de los Reyes, Veracruz', '\\bla perla'],
  ['Costa Rica', 'tarrazu', [-83.969, 9.653], 'In Dota, Tarrazú', 'las margaritas'],
  ['Colombia', 'caldas', [-75.52, 5.192], 'Near Neira, Caldas', 'mauricio duque']
];
// Towns and districts a Region field may name.
const TOWNS = [
  ['Colombia', 'huila', [-76.046, 1.845], 'Pitalito, Huila'], ['Colombia', 'huila', [-75.825, 2.114], 'Tarqui, Huila'], ['Colombia', 'huila', [-76.273, 1.882], 'San Agustín, Huila'],
  ['Colombia', 'huila', [-75.889, 1.806], 'Acevedo, Huila'], ['Colombia', 'huila', [-75.627, 2.196], 'Garzón, Huila'], ['Colombia', 'narino', [-77.157, 1.384], 'Buesaco, Nariño'],
  ['Colombia', 'cauca', [-76.064, 2.55], 'Inzá, Cauca'], ['Colombia', 'tolima', [-75.857, 3.098], 'Planadas, Tolima'], ['Colombia', 'tolima', [-75.485, 3.725], 'Chaparral, Tolima'],
  ['Colombia', 'antioquia', [-75.819, 5.599], 'Jardín, Antioquia'], ['Ecuador', 'loja', [-79.223, -4.261], 'Vilcabamba, Loja'], ['Ecuador', 'pichincha', [-78.676, 0.137], 'Nanegal, Pichincha'],
  ['Peru', 'cajamarca', [-79.062, -5.685], 'Jaén, Cajamarca'], ['Peru', 'cajamarca', [-78.896, -5.124], 'San Ignacio, Cajamarca'], ['Peru', 'cusco', [-72.693, -12.863], 'Quillabamba, Cusco'],
  ['Nicaragua', 'nueva-segovia', [-86.53, 13.74], 'Dipilto, Nueva Segovia'], ['Mexico', 'veracruz', [-96.96, 19.454], 'Coatepec, Veracruz'], ['Mexico', 'veracruz', [-96.966, 19.146], 'Huatusco, Veracruz'],
  ['Tanzania', 'songwe', [32.952, -8.974], 'Mbozi, Songwe'], ['Tanzania', 'ruvuma', [34.956, -10.705], 'Mbinga, Ruvuma'], ['Ethiopia', 'guji', [38.903, 5.775], 'Shakiso, Guji'],
  ['Ethiopia', 'sidama', [38.877, 6.56], 'Bensa, Sidama']
];
const plain = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const farms = FARMS.map(([country, region, at, where, re]) => ({ country, region, at, where, re: new RegExp(re) }));
const towns = TOWNS.map(([country, region, at, name]) => ({ country, region, at, where: `Near ${name}`, re: new RegExp(`(^|[^a-z])${plain(name.split(',')[0])}([^a-z]|$)`) }));

/** { country, region (id or null), at, where, close } or null. `close` is false when only the growing region is known. */
export function pinOf(b) {
  if ((b.origins || []).length !== 1) return null;
  const country = neName(b.origins[0]), g = GROW[country];
  if (!g) return null;
  const name = plain(b.name), all = `${name} | ${plain(b.producer)}`, place = `${name} | ${plain(b.region)}`, own = regionOfBag(b, country);
  const farm = farms.find((f) => f.country === country && f.re.test(all));
  if (farm) return { country, region: own?.id || farm.region, at: farm.at, where: farm.where, close: true };
  const s = stationOfBag(b, country);
  if (s?.at) return { country, region: s.region, at: s.at, where: /^(In|Around|North|South|East|West|Near|Above)/.test(s.where) ? `${s.exact ? `${s.name} station, ` : ''}${s.exact ? s.where[0].toLowerCase() + s.where.slice(1) : s.where}` : `Near ${s.name} station`, close: true };
  const town = towns.find((t) => t.country === country && t.re.test(place));
  if (town) return { country, region: own?.id || town.region, at: town.at, where: town.where, close: true };
  const r = own || (s && g.regions.find((q) => q.id === s.region));
  return r ? { country, region: r.id, at: r.at, where: `Somewhere in ${r.name}`, close: false } : null;
}

/** Joins bags whose pins would land within `gap` pixels of each other in the same country. `byRegion` keeps growing regions apart, so a pin's number matches its region's bag count. */
export function groupPins(bags, proj, gap, byRegion = false) {
  const out = [];
  for (const b of bags) {
    const p = pinOf(b), xy = p && proj(p.at);
    if (!xy) continue;
    const near = out.find((o) => o.country === p.country && (!byRegion || o.region === p.region) && Math.hypot(o.x - xy[0], o.y - xy[1]) < gap);
    if (near) { near.bags.push(b); near.close ||= p.close; } else out.push({ country: p.country, region: p.region, x: xy[0], y: xy[1], bags: [b], close: p.close });
  }
  return out;
}

/** Spreads the pin heads so none overlap. Each point stays on its true place and only the head leans away. */
export function placeHeads(pins, w, h, r) {
  const k = 2 * r + 3, H = pins.map((p, i) => ({ x: p.x + (i % 2 ? 0.6 : -0.6), y: p.y - r * 2.1 }));
  for (let t = 0; t < 400; t++) {
    H.forEach((a, i) => {
      const p = pins[i], ease = t < 300 ? 0.04 : 0;
      a.x += (p.x - a.x) * ease; a.y += (p.y - r * 2.1 - a.y) * ease;
      for (let j = i + 1; j < H.length; j++) {
        const b = H[j], dx = b.x - a.x || 0.1, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.1;
        if (d < k) { const m = (k - d) / 2 / d; a.x -= dx * m; a.y -= dy * m; b.x += dx * m; b.y += dy * m; }
      }
      pins.forEach((q) => { const dx = a.x - q.x, dy = a.y - q.y, d = Math.hypot(dx, dy) || 0.1, min = r * 1.5; if (d < min) { a.x += (dx / d) * (min - d); a.y += (dy / d) * (min - d); } }); // never over a point
      a.x = Math.max(r + 3, Math.min(w - r - 3, a.x)); a.y = Math.max(r + 3, Math.min(h - r - 3, a.y));
    });
  }
  return pins.map((p, i) => ({ ...p, hx: H[i].x, hy: H[i].y }));
}

/** The pins as SVG: a head with the number of bags, narrowing to a point on the place. Hollow when only the growing region is known. */
export function drawPins(placed, r, label, plain = false) { // plain: every pin filled, for the main map, where a region and a farm look the same
  const f = (v) => v.toFixed(1);
  return placed.map((p, i) => {
    const dx = p.x - p.hx, dy = p.y - p.hy, d = Math.max(r + 1, Math.hypot(dx, dy)), a = Math.atan2(dy, dx), q = Math.acos((r * 0.92) / d);
    const at = (t) => `${f(p.hx + r * Math.cos(t))} ${f(p.hy + r * Math.sin(t))}`, n = p.bags.length;
    return `<g class="bagpin${p.close || plain ? '' : ' loose'}" data-bagpin="${i}" role="button" tabindex="0" aria-label="${label(p)}"><circle class="hit" cx="${f(p.hx)}" cy="${f(p.hy)}" r="${r + 8}"/><path d="M${f(p.x)} ${f(p.y)}L${at(a - q)}A${r} ${r} 0 1 0 ${at(a + q)}Z"/>` +
      `<text x="${f(p.hx)}" y="${f(p.hy + 4.6)}" text-anchor="middle">${n}</text></g>`;
  }).join('');
}
