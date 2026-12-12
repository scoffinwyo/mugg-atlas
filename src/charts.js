// Home-page charts. Pure functions: data in, SVG/HTML strings out.
// Espresso and Cream theme. Ramp is caramel to cream (brighter = more) on the card surface (#261d18).
// All colors live in `theme` so a palette can be swapped in one place.
export const theme = {
  process: [['Washed', '#cb9d69'], ['Natural', '#a84e3a'], ['Honey', '#7f8e55']],
  other: '#8fa3c0',
  ramp: ['#7a4a2a', '#a8693a', '#c0894a', '#e0c394'],
  dot: '#cb9d69'
};
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const short = (s, n) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s);
export const originLabel = (o) => (o === 'United States (Hawaii)' ? 'Hawaii' : o === 'Democratic Republic of the Congo' ? 'DR Congo' : o);

export const processBucket = (p) => (theme.process.find(([n]) => n === p) ? p : 'Other');
export const bucketColor = (b) => (theme.process.find(([n]) => n === b)?.[1] || theme.other);
const BUCKETS = ['Washed', 'Natural', 'Honey', 'Other'];

function inkOn(hex) { // white or near-black, whichever reads better on the fill
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return 1.05 / (L + 0.05) >= 3 ? '#ffffff' : '#241810';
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
    const v = b.date?.value && (b.date.precision === 'day' || b.date.precision === 'month') ? b.date.value.slice(0, 7) : null;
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
      const top = k === parts.length - 1;
      const h = Math.max(1, y0 - y1 - (k ? 2 : 0)), yy = y1; // 2px surface gap between stacked segments
      const r = Math.min(4, h / 2);
      g += top
        ? `<path d="M${x},${yy + h}V${yy + r}Q${x},${yy} ${x + r},${yy}H${x + bw - r}Q${x + bw},${yy} ${x + bw},${yy + r}V${yy + h}Z" fill="${bucketColor(b)}"/>`
        : `<rect x="${x}" y="${yy}" width="${bw}" height="${h}" fill="${bucketColor(b)}"/>`;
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
    g += `<text class="rowlab${o === 'United States (Hawaii)' ? ' sub' : ''}" x="0" y="${cy + 4}">${esc(short(originLabel(o), 12))}</text>`;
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

/** Heatmap: which flavors show up in which origins. */
export function flavorGrid(bags, width, maxRows = 6, maxCols = 5) {
  const flavorCount = new Map(), originCount = new Map(), cell = new Map();
  for (const b of bags) for (const o of b.origins || []) {
    originCount.set(o, (originCount.get(o) || 0) + 1);
    for (const f of b.flavors || []) { cell.set(o + '\u0000' + f, (cell.get(o + '\u0000' + f) || 0) + 1); }
  }
  for (const b of bags) for (const f of new Set(b.flavors || [])) flavorCount.set(f, (flavorCount.get(f) || 0) + 1);
  const cols = [...flavorCount].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, maxCols).map((x) => x[0]);
  const rows = [...originCount].filter(([o]) => cols.some((f) => cell.get(o + '\u0000' + f))).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, maxRows).map((x) => x[0]);
  if (!rows.length || !cols.length) return null;
  const LW = 96, HEAD = 64, RPAD = 50, gap = 3;
  const cw = Math.min(34, (width - LW - RPAD) / cols.length), ch = 28;
  const H = HEAD + rows.length * (ch + gap) + 4;
  let g = '';
  cols.forEach((f, j) => {
    const x = LW + j * cw + (cw - gap) / 2, y = HEAD - 8;
    g += `<text class="axis" transform="translate(${x},${y}) rotate(-40)">${esc(short(f, 11))}</text>`;
  });
  const tbl = [];
  rows.forEach((o, i) => {
    const y = HEAD + i * (ch + gap);
    g += `<text class="rowlab${o === 'United States (Hawaii)' ? ' sub' : ''}" x="0" y="${y + ch / 2 + 4}">${esc(short(originLabel(o), 12))}</text>`;
    const r = [originLabel(o)];
    cols.forEach((f, j) => {
      const n = cell.get(o + '\u0000' + f) || 0; r.push(n);
      const fill = n ? theme.ramp[Math.min(n, 4) - 1] : 'var(--cell-empty)';
      g += `<rect class="cell" tabindex="0" x="${LW + j * cw}" y="${y}" width="${cw - gap}" height="${ch}" rx="4" fill="${fill}" data-tip="${esc(`${originLabel(o)} · ${f}: ${plural(n, 'bag')}`)}"/>`;
    });
    tbl.push(r);
  });
  const table = srTable('Flavor notes by origin', ['Origin', ...cols], tbl);
  const key = `<div class="vlegend"><span class="muted">Fewer</span>${theme.ramp.map((c, i) => `<span><i style="background:${c}"></i>${i === 3 ? '4+' : i + 1}</span>`).join('')}<span class="muted">More</span></div>`;
  return `<svg viewBox="0 0 ${width} ${H}" width="${width}" height="${H}" role="img" aria-label="How many bags from each origin carry each flavor note" style="overflow:visible">${g}</svg>${key}${table}`;
}
