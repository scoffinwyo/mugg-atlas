// Home-page charts. Pure functions: data in, SVG/HTML strings out.
// Colors come from the Field Journal palette (theme.js) and follow the phone's light or dark setting:
// applyScheme() swaps them in place, and the views redraw.
import { palette } from './theme.js';
export const theme = { process: [], other: '', dot: '' };
import REGIONS from './geo/regions.json';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const short = (s, n) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s);
export const originLabel = (o) => (o === 'United States of America' ? 'USA' : o === 'United States (Hawaii)' || o === 'Hawaii' ? 'US (Hawaii)' : o === 'Democratic Republic of the Congo' ? 'DR Congo' : o);

/** A bag's date: the one entered, otherwise its roast date when the bag has one. */
export const bagDate = (b) => (b.date?.value ? b.date : /^\d{4}-\d{2}-\d{2}$/.test(b.roastDate || '') ? { value: b.roastDate, precision: 'day' } : b.date || { value: null, precision: 'unknown' });
export const processBucket = (p) => (theme.process.find(([n]) => n === p) ? p : 'Other');
export const bucketColor = (b) => (theme.process.find(([n]) => n === b)?.[1] || theme.other);
const BUCKETS = ['Washed', 'Natural', 'Honey', 'Other'];

export function inkOn(hex) { // white or near-black, whichever reads better on the fill
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return 1.05 / (L + 0.05) >= 3 ? '#ffffff' : '#241810';
}

/** Places the app lists beside countries that are not countries themselves. Their names are always set in italics. */
const NOT_COUNTRIES = ['Hawaii', 'Åland', 'American Samoa', 'Anguilla', 'Aruba', 'Bermuda', 'British Indian Ocean Territory', 'British Virgin Islands', 'Cayman Islands', 'Curaçao', 'Falkland Islands',
  'Faroe Islands', 'French Polynesia', 'Greenland', 'Guam', 'Guernsey', 'Hong Kong', 'Isle of Man', 'Jersey', 'Macau', 'Montserrat', 'New Caledonia', 'Norfolk Island', 'Northern Mariana Islands',
  'Pitcairn Islands', 'Puerto Rico', 'Saint Barthélemy', 'Saint Helena', 'Saint Martin', 'Saint Pierre and Miquelon', 'Sint Maarten', 'Turks and Caicos Islands', 'United States Virgin Islands', 'Wallis and Futuna'];
// the country each of them belongs to, so a count of countries is a count of countries
const PARTS = { 'United States of America': ['Hawaii', 'US (Hawaii)', 'United States (Hawaii)', 'American Samoa', 'Guam', 'Northern Mariana Islands', 'Puerto Rico', 'United States Virgin Islands'],
  'United Kingdom': ['Anguilla', 'Bermuda', 'British Indian Ocean Territory', 'British Virgin Islands', 'Cayman Islands', 'Falkland Islands', 'Guernsey', 'Isle of Man', 'Jersey', 'Montserrat', 'Pitcairn Islands', 'Saint Helena', 'Turks and Caicos Islands'],
  France: ['French Polynesia', 'New Caledonia', 'Saint Barthélemy', 'Saint Martin', 'Saint Pierre and Miquelon', 'Wallis and Futuna'], Netherlands: ['Aruba', 'Curaçao', 'Sint Maarten'],
  Denmark: ['Faroe Islands', 'Greenland'], Finland: ['Åland'], Australia: ['Norfolk Island'], "People's Republic of China": ['Hong Kong', 'Macau'] };
const COUNTRY_OF = Object.fromEntries(Object.entries(PARTS).flatMap(([c, list]) => list.map((x) => [x, c])));
/** How many countries a list of places covers: Hawaii is the US, Hong Kong is China. */
export const countCountries = (names) => new Set(names.map((n) => COUNTRY_OF[n] || n)).size;
/** Escaped SVG text with the part that is not a country in italics: US (Hawaii). */
const svgPlace = (t) => esc(t).replace('(Hawaii)', '(<tspan class="nc">Hawaii</tspan>)');
export const isNotCountry = (name) => NOT_COUNTRIES.includes(name);
// a whole name only: the "Jersey" in "New Jersey" is left alone
const NOT_COUNTRY_RE = new RegExp(`(^|, | and |· |\\(|in )(${NOT_COUNTRIES.join('|')})(?=$|,| and |\\)| ·)`, 'g');
/** A place line as text and italic pieces: "Kona, Hawaii" → ["Kona, ", <i>Hawaii</i>]. */
export function placeText(text) {
  const out = []; let at = 0;
  for (const m of String(text ?? '').matchAll(NOT_COUNTRY_RE)) {
    const i = m.index + m[1].length, el = document.createElement('i');
    el.className = 'nc'; el.textContent = m[2];
    out.push(text.slice(at, i), el); at = i + m[2].length;
  }
  out.push(String(text ?? '').slice(at));
  return out.filter((x) => x !== '');
}

const srTable = (caption, head, rows) => `<table class="vh-table"><caption>${esc(caption)}</caption><thead><tr>${head.map((x) => `<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((x) => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;

export function legend(items) {
  return `<div class="vlegend">${items.map(([name, color]) => `<span><i style="background:${color}"></i>${esc(name)}</span>`).join('')}</div>`;
}
export const processLegend = () => legend(BUCKETS.map((b) => [b, bucketColor(b)]));

/** Tall segmented bar: how the whole shelf splits by process. */
export function processMix(bags) {
  const counts = new Map(BUCKETS.map((b) => [b, 0]));
  let total = 0;
  for (const b of bags) if (b.process) { counts.set(processBucket(b.process), counts.get(processBucket(b.process)) + 1); total++; }
  if (!total) return null;
  const parts = BUCKETS.filter((b) => counts.get(b));
  const seg = parts.map((b) => {
    const n = counts.get(b), pct = Math.round((n / total) * 100), c = bucketColor(b);
    return `<div class="seg-part" tabindex="0" style="flex:${n};background:${c};color:${inkOn(c)}" data-tip="${esc(`${b}: ${plural(n, 'bag')} (${pct}%)`)}">${pct >= 12 ? pct + '%' : ''}</div>`;
  }).join('');
  const table = srTable('Bags by process', ['Process', 'Bags'], parts.map((b) => [b, counts.get(b)]));
  return `<div class="segbar" role="img" aria-label="Bags by process: ${esc(parts.map((b) => `${b} ${counts.get(b)}`).join(', '))}">${seg}</div>${legend(parts.map((b) => [b, bucketColor(b)]))}${table}`;
}

/** Stacked columns: bags per month for the last 12 months, split by process. */
export function monthlyStack(bags, width, now = new Date()) {
  const months = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({ key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, label: MONTHS[d.getMonth()], year: d.getFullYear(), by: Object.fromEntries(BUCKETS.map((b) => [b, 0])), n: 0 });
  }
  for (const b of bags) {
    const bd = bagDate(b), v = bd.value && (bd.precision === 'day' || bd.precision === 'month') ? bd.value.slice(0, 7) : null;
    const m = months.find((x) => x.key === v);
    if (m) { m.by[processBucket(b.process || 'Other')]++; m.n++; }
  }
  const total = months.reduce((s, m) => s + m.n, 0);
  if (!total) return null;
  const max = Math.max(3, ...months.map((m) => m.n));
  const step = max <= 6 ? 1 : max <= 12 ? 2 : 5;
  const yMax = Math.ceil(max / step) * step;
  const H = 190, L = 24, R = 6, T = 14, B = 24;
  const slot = (width - L - R) / 12, bw = Math.min(24, slot * 0.68);
  const Y = (v) => T + (H - T - B) * (1 - v / yMax);
  let g = '';
  for (let v = 0; v <= yMax; v += step) g += `<line class="grid" x1="${L}" x2="${width - R}" y1="${Y(v)}" y2="${Y(v)}"/><text class="axis" x="${L - 6}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`;
  const peak = months.reduce((a, m) => (m.n > a.n ? m : a), months[0]);
  months.forEach((m, i) => {
    const cx = L + slot * (i + 0.5), x = cx - bw / 2;
    let acc = 0;
    const parts = BUCKETS.filter((b) => m.by[b]);
    parts.forEach((b, k) => {
      const y0 = Y(acc), y1 = Y(acc + m.by[b]); acc += m.by[b];
      const h = Math.max(1, y0 - y1 - (k ? 2 : 0)), yy = y1; // 2px surface gap between stacked segments
      g += `<rect x="${x}" y="${yy}" width="${bw}" height="${h}" rx="${Math.min(4, h / 2)}" fill="${bucketColor(b)}"/>`;
    });
    if (m === peak) g += `<text class="val" x="${cx}" y="${Y(m.n) - 5}" text-anchor="middle">${m.n}</text>`;
    const showLabel = slot >= 26 || i % 2 === 0;
    if (showLabel) g += `<text class="axis" x="${cx}" y="${H - 6}" text-anchor="middle">${m.label}</text>`;
    const tip = `${m.label} ${m.year}: ${plural(m.n, 'bag')}` + (m.n ? ' · ' + BUCKETS.filter((b) => m.by[b]).map((b) => `${b} ${m.by[b]}`).join(', ') : '');
    g += `<rect class="hit" tabindex="0" x="${L + slot * i}" y="${T}" width="${slot}" height="${H - T - B}" data-tip="${esc(tip)}"/>`;
  });
  const table = srTable('Bags per month by process', ['Month', ...BUCKETS], months.map((m) => [`${m.label} ${m.year}`, ...BUCKETS.map((b) => m.by[b])]));
  return `<svg viewBox="0 0 ${width} ${H}" width="${width}" height="${H}" role="img" aria-label="Bags per month, last 12 months, split by process">${g}</svg>${table}`;
}

/** Strip plot: every rated bag as a dot on a 1 to 5 scale, one row per origin, with the average marked. */
export function ratingStrip(bags, width, maxRows = 6) {
  const by = new Map();
  for (const b of bags) if (b.rating) for (const o of b.origins || []) { if (!by.has(o)) by.set(o, []); by.get(o).push(b); }
  const avgOf = (l) => l.reduce((t, b) => t + b.rating, 0) / l.length;
  // highest average rating first; ties go to the origin with more bags, then A to Z
  const rows = [...by].sort((a, b) => avgOf(b[1]) - avgOf(a[1]) || b[1].length - a[1].length || a[0].localeCompare(b[0])).slice(0, maxRows);
  if (!rows.length) return null;
  const LW = 96, R = 14, rowH = 42, T = 6, B = 24, H = T + rows.length * rowH + B;
  const px0 = LW + 8, px1 = width - R;
  const X = (v) => px0 + ((v - 1) / 4) * (px1 - px0);
  let g = '';
  for (let v = 1; v <= 5; v++) g += `<line class="grid" x1="${X(v)}" x2="${X(v)}" y1="${T}" y2="${H - B}"/><text class="axis" x="${X(v)}" y="${H - 6}" text-anchor="middle">${v}</text>`;
  const tbl = [];
  rows.forEach(([o, list], i) => {
    const cy = T + rowH * (i + 0.5);
    const avg = list.reduce((s, b) => s + b.rating, 0) / list.length;
    g += `<text class="rowlab${isNotCountry(originLabel(o)) ? ' sub' : ''}" x="0" y="${cy + 4}">${svgPlace(short(originLabel(o), 12))}</text>`;
    g += `<line class="avg" x1="${X(avg)}" x2="${X(avg)}" y1="${cy - 18}" y2="${cy + 18}"/>`;
    const seen = {};
    list.forEach((b) => {
      const k = seen[b.rating] = (seen[b.rating] || 0) + 1; // stack bags with the same rating around the row's centre line
      const off = k === 1 ? 0 : (k % 2 ? 1 : -1) * Math.ceil((k - 1) / 2) * 9;
      const tip = `${b.name || b.roaster || 'Bag'} · ${b.rating} of 5`;
      g += `<circle class="dot" tabindex="0" fill="${theme.dot}" cx="${X(b.rating)}" cy="${cy + Math.max(-17, Math.min(17, off))}" r="5" data-tip="${esc(tip)}"/>`;
    });
    g += `<rect class="hit" x="0" y="${cy - rowH / 2}" width="${LW}" height="${rowH}" data-tip="${esc(`${originLabel(o)} · ${plural(list.length, 'bag')} · average ${avg.toFixed(1)}`)}"/>`;
    tbl.push([originLabel(o), list.length, avg.toFixed(1)]);
  });
  const table = srTable('Rating by origin', ['Origin', 'Rated bags', 'Average rating'], tbl);
  return `<svg viewBox="0 0 ${width} ${H}" width="${width}" height="${H}" role="img" aria-label="Rating of each bag by origin, with the average marked">${g}</svg>
    <div class="vlegend"><span><i class="k-dot" style="background:${theme.dot}"></i>One bag</span><span><i class="k-avg"></i>Average</span></div>${table}`;
}

/* ---------- treemap: roaster, then origin ---------- */
const sum = (a) => a.reduce((t, x) => t + x, 0);
/** Squarified treemap (Bruls et al.). `vals` sorted high to low; returns one rect per value. */
function squarify(vals, x, y, w, h) {
  const total = sum(vals), out = [];
  if (!total || w <= 0 || h <= 0) return vals.map(() => ({ x, y, w: 0, h: 0 }));
  const areas = vals.map((v) => (v / total) * w * h);
  const worst = (row, side) => { const s = sum(row); return Math.max((side * side * Math.max(...row)) / (s * s), (s * s) / (side * side * Math.min(...row))); };
  let i = 0;
  while (i < areas.length) {
    const side = Math.min(w, h);
    let row = [areas[i]], j = i + 1;
    while (j < areas.length && worst([...row, areas[j]], side) <= worst(row, side)) { row.push(areas[j]); j++; }
    const s = sum(row);
    if (w >= h) { const cw = s / h; let yy = y; for (const a of row) { out.push({ x, y: yy, w: cw, h: a / cw }); yy += a / cw; } x += cw; w -= cw; }
    else { const rh = s / w; let xx = x; for (const a of row) { out.push({ x: xx, y, w: a / rh, h: rh }); xx += a / rh; } y += rh; h -= rh; }
    i = j;
  }
  return out;
}
const CH = 6.3; // average width of one 11px character
// A label is cut only if at least 5 characters survive; a stub like "Bu…" is worse than none (the tooltip and legend still name it).
const fit = (text, w) => { const max = Math.floor((w - 10) / CH); if (text.length <= max) return text; return max >= 6 ? text.slice(0, max - 1).trimEnd() + '…' : ''; };

export const REGION_COLORS = [];
export let BLEND_COLOR = '', UNKNOWN_COLOR = '';
/** Loads the light or dark palette into the shared color lists. */
export function applyScheme() {
  const p = palette();
  REGION_COLORS.splice(0, REGION_COLORS.length, ...Object.entries(p.regions));
  BLEND_COLOR = p.blend; UNKNOWN_COLOR = p.unknown;
  theme.process = p.process; theme.other = p.other; theme.dot = p.gold;
}
applyScheme();
export const regionColor = (r) => (r === 'Blend' ? BLEND_COLOR : r === 'Unknown' ? UNKNOWN_COLOR : (REGION_COLORS.find(([n]) => n === r) || REGION_COLORS[REGION_COLORS.length - 1])[1]);
export const regionOf = (origin) => REGIONS[origin] || 'Other';

/** Where the coffee comes from: regions (blocks) split into countries. Returns { html, leaves, regions } where leaves[i] = { title, heading, bags }. */
export function regionTreemap(bags, width, height, { noun = 'bag', unknown = 'Origin unknown', unknownName = 'Unknown' } = {}) {
  if (!bags.length) return null;
  const groups = new Map();
  for (const b of bags) {
    const o = b.origins || [];
    const region = o.length > 1 ? 'Blend' : o.length === 1 ? regionOf(o[0]) : 'Unknown';
    const country = o.length > 1 ? 'Blend' : o.length === 1 ? o[0] : 'Unknown';
    if (!groups.has(region)) groups.set(region, new Map());
    const g = groups.get(region);
    if (!g.has(country)) g.set(country, []);
    g.get(country).push(b);
  }
  const gl = [...groups].map(([name, m]) => ({ name, kids: [...m].map(([country, list]) => ({ country, list })).sort((a, b) => b.list.length - a.list.length || a.country.localeCompare(b.country)) }))
    .map((g) => ({ ...g, n: sum(g.kids.map((k) => k.list.length)) })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
  const rects = squarify(gl.map((g) => g.n), 0, 0, width, height);
  const leaves = [], tbl = [];
  let svg = '';
  gl.forEach((g, gi) => {
    const r = rects[gi], x = r.x + 1, y = r.y + 1, w = r.w - 2, h = r.h - 2;
    if (w < 6 || h < 6) return;
    const solo = g.name === 'Blend' || g.name === 'Unknown'; // these two are a single tile each, named on the tile
    const head = !solo && w >= 56 && h >= 46 ? 18 : 0;
    if (head) svg += `<text class="tm-head" x="${(x + 2).toFixed(1)}" y="${(y + 12).toFixed(1)}">${esc(fit(g.name, w))} <tspan class="tm-n">${g.n}</tspan></text>`;
    const kr = squarify(g.kids.map((k) => k.list.length), x, y + head, w, h - head);
    g.kids.forEach((k, ki) => {
      const q = kr[ki], lx = q.x + 1, ly = q.y + 1, lw = q.w - 2, lh = q.h - 2;
      if (lw < 4 || lh < 4) return;
      const fill = regionColor(g.name), ink = inkOn(fill), name = k.country === 'Unknown' ? unknownName : originLabel(k.country);
      const title = `${name}: ${plural(k.list.length, noun)}${solo || head ? '' : ' · ' + g.name}`;
      leaves.push({ title, heading: solo ? (g.name === 'Blend' ? 'Blends' : unknown) : name, bags: k.list });
      tbl.push([g.name, name, k.list.length]);
      let label = '';
      const a = fit(name, lw);
      if (a && lh >= 20) label += `<text class="tm-t${isNotCountry(name) ? ' sub' : ''}" x="${(lx + 5).toFixed(1)}" y="${(ly + 14).toFixed(1)}" fill="${ink}">${svgPlace(a)}</text>`;
      if (a && lh >= 38) label += `<text class="tm-s" x="${(lx + 5).toFixed(1)}" y="${(ly + 28).toFixed(1)}" fill="${ink}">${k.list.length}</text>`;
      svg += `<g class="tm" tabindex="0" role="button" data-leaf="${leaves.length - 1}" data-tip="${esc(title)}" aria-label="${esc(title)}"><rect x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" width="${lw.toFixed(1)}" height="${lh.toFixed(1)}" rx="8" fill="${fill}"/>${label}</g>`;
    });
  });
  const table = srTable(`${noun === 'bag' ? 'Bags' : 'Shops'} by region and country`, ['Region', 'Country', noun === 'bag' ? 'Bags' : 'Shops'], tbl);
  const used = new Set(gl.map((g) => g.name));
  const legendItems = [...REGION_COLORS.map(([n]) => n), 'Blend', 'Unknown'].filter((n) => used.has(n)).map((n) => [n, regionColor(n)]);
  return { html: `<svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="group" aria-label="${noun === 'bag' ? 'Bags' : 'Shops'} by coffee region and country">${svg}</svg>${table}`, leaves, legendItems };
}

/** Ranked bars: the most common flavor notes, each bar split by the coffee region of the bags that carry it. */
export function flavorBars(bags, width, maxRows = 8) {
  const kinds = [...REGION_COLORS.map(([n]) => n), 'Blend', 'Unknown'];
  const kindOf = (b) => { const o = b.origins || []; return o.length > 1 ? 'Blend' : o.length === 1 ? regionOf(o[0]) : 'Unknown'; };
  const by = new Map();
  for (const b of bags) for (const f of new Set(b.flavors || [])) {
    if (!by.has(f)) by.set(f, Object.fromEntries(kinds.map((k) => [k, 0])));
    by.get(f)[kindOf(b)]++;
  }
  const rows = [...by].map(([f, c]) => ({ f, c, n: sum(Object.values(c)) })).sort((a, b) => b.n - a.n || a.f.localeCompare(b.f)).slice(0, maxRows);
  if (!rows.length) return null;
  const LW = 100, rowH = 30, barH = 16, R = 28, T = 4;
  const H = T + rows.length * rowH + 4;
  const scale = (width - LW - R) / rows[0].n;
  let g = '', used = new Set();
  const tbl = [];
  rows.forEach((r, i) => {
    const cy = T + rowH * (i + 0.5), y = cy - barH / 2;
    g += `<text class="rowlab" x="0" y="${cy + 4}">${esc(fit(r.f, LW + 6) || short(r.f, 12))}</text>`;
    let x = LW;
    const parts = kinds.filter((k) => r.c[k]);
    parts.forEach((k, pi) => {
      used.add(k);
      const w = r.c[k] * scale, gap = pi ? 2 : 0;
      const x0 = x + gap, w0 = Math.max(2, w - gap), c = regionColor(k);
      const tip = `${r.f} · ${k}: ${plural(r.c[k], 'bag')}`;
      g += `<rect x="${x0}" y="${y}" width="${w0}" height="${barH}" rx="${Math.min(4, w0 / 2)}" fill="${c}"/>`;
      g += `<rect class="hit" tabindex="0" x="${x}" y="${cy - rowH / 2}" width="${w}" height="${rowH}" data-tip="${esc(tip)}"/>`;
      x += w;
    });
    g += `<text class="val" x="${x + 6}" y="${cy + 4}">${r.n}</text>`;
    tbl.push([r.f, ...kinds.map((k) => r.c[k])]);
  });
  const table = srTable('Flavor notes by region', ['Flavor note', ...kinds], tbl);
  return `<svg viewBox="0 0 ${width} ${H}" width="${width}" height="${H}" role="img" aria-label="Most common flavor notes, split by coffee region">${g}</svg>${legend(kinds.filter((k) => used.has(k)).map((k) => [k, regionColor(k)]))}${table}`;
}

/* ---------- shops ---------- */
export const drinkOf = (s) => (s.order === 'Other' ? 'Other' : s.order || '');

/** Ranked horizontal bars. rows: [{label, n, color, tip}] */
function rankBars(rows, width, aria, caption, head) {
  if (!rows.length) return null;
  const LW = 110, rowH = 30, barH = 16, R = 28, T = 4, H = T + rows.length * rowH + 4;
  const scale = (width - LW - R) / rows[0].n;
  let g = '';
  rows.forEach((r, i) => {
    const cy = T + rowH * (i + 0.5), y = cy - barH / 2, w = Math.max(3, r.n * scale);
    g += `<text class="rowlab${isNotCountry(r.label) ? ' sub' : ''}" x="0" y="${cy + 4}">${esc(fit(r.label, LW + 6) || short(r.label, 13))}</text>`;
    g += `<rect x="${LW}" y="${y}" width="${w}" height="${barH}" rx="${Math.min(4, w / 2)}" fill="${r.color}"/>`;
    g += `<text class="val" x="${LW + w + 6}" y="${cy + 4}">${r.n}</text>`;
    g += `<rect class="hit" tabindex="0" x="0" y="${cy - rowH / 2}" width="${width}" height="${rowH}" data-tip="${esc(r.tip)}"/>`;
  });
  return `<svg viewBox="0 0 ${width} ${H}" width="${width}" height="${H}" role="img" aria-label="${esc(aria)}">${g}</svg>${srTable(caption, head, rows.map((r) => [r.label, r.n]))}`;
}

export function shopCountryBars(shops, width, maxRows = 7) {
  const m = new Map();
  for (const s of shops) { const c = s.country || 'Unknown'; m.set(c, (m.get(c) || 0) + 1); }
  const rows = [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, maxRows)
    .map(([c, n]) => ({ label: originLabel(c), n, color: c === 'Unknown' ? UNKNOWN_COLOR : regionColor(regionOf(c)), tip: `${originLabel(c)}: ${plural(n, 'shop')}` }));
  return rankBars(rows, width, 'Shops by country', 'Shops by country', ['Country', 'Shops']);
}
export function shopCountryLegend(shops) {
  const set = new Set(shops.map((s) => (s.country ? regionOf(s.country) : null)).filter(Boolean));
  return legend(REGION_COLORS.filter(([n]) => set.has(n)));
}

export function drinkBars(shops, width) {
  const m = new Map();
  for (const s of shops) { const d = drinkOf(s); if (d) m.set(d, (m.get(d) || 0) + 1); } // visits with no drink recorded are left out
  const rows = [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([d, n]) => ({ label: d, n, color: theme.dot, tip: `${d}: ${plural(n, 'visit')}` }));
  return rankBars(rows, width, 'Drinks ordered', 'Drinks ordered', ['Drink', 'Visits']);
}

export function visitsMonthly(shops, width, now = new Date()) {
  const months = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({ key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, label: MONTHS[d.getMonth()], year: d.getFullYear(), n: 0 });
  }
  for (const s of shops) {
    const v = s.date?.value && (s.date.precision === 'day' || s.date.precision === 'month') ? s.date.value.slice(0, 7) : null;
    const m = months.find((x) => x.key === v); if (m) m.n++;
  }
  if (!months.some((m) => m.n)) return null;
  const max = Math.max(3, ...months.map((m) => m.n)), step = max <= 6 ? 1 : max <= 12 ? 2 : 5, yMax = Math.ceil(max / step) * step;
  const H = 170, L = 24, R = 6, T = 14, B = 24, slot = (width - L - R) / 12, bw = Math.min(24, slot * 0.68);
  const Y = (v) => T + (H - T - B) * (1 - v / yMax);
  let g = '';
  for (let v = 0; v <= yMax; v += step) g += `<line class="grid" x1="${L}" x2="${width - R}" y1="${Y(v)}" y2="${Y(v)}"/><text class="axis" x="${L - 6}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`;
  months.forEach((m, i) => {
    const cx = L + slot * (i + 0.5), x = cx - bw / 2;
    if (m.n) { const y = Y(m.n), r = Math.min(4, bw / 2); g += `<rect x="${x}" y="${y}" width="${bw}" height="${Y(0) - y}" rx="${r}" fill="${theme.dot}"/><text class="val" x="${cx}" y="${y - 5}" text-anchor="middle">${m.n}</text>`; }
    if (slot >= 26 || i % 2 === 0) g += `<text class="axis" x="${cx}" y="${H - 6}" text-anchor="middle">${m.label}</text>`;
    g += `<rect class="hit" tabindex="0" x="${L + slot * i}" y="${T}" width="${slot}" height="${H - T - B}" data-tip="${esc(`${m.label} ${m.year}: ${plural(m.n, 'shop visit')}`)}"/>`;
  });
  return `<svg viewBox="0 0 ${width} ${H}" width="${width}" height="${H}" role="img" aria-label="Shop visits per month, last 12 months">${g}</svg>${srTable('Shop visits per month', ['Month', 'Visits'], months.map((m) => [`${m.label} ${m.year}`, m.n]))}`;
}
