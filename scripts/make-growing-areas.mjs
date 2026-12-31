// Builds src/geo/growing-areas.json: where coffee is mostly grown inside each country.
// Source: IFPRI, "Global Spatially-Disaggregated Crop Production Statistics Data for 2020 Version 2.0 Release 2",
// https://doi.org/10.7910/DVN/SWPENT (MapSPAM, CC BY 4.0). Changes made: arabica and robusta added together, the cells holding
// 80% of each country's coffee area kept, then smoothed and simplified into shapes. Before that, each cell is weighted by the share of
// it lying where that species is really grown (arabica 400 to 2,500 m, or from 300 m beyond 15 degrees north or south; robusta up to 1,500 m), because MapSPAM
// puts some coffee on Bolivia's high plateau and in Nicaragua's lowlands. Heights: NOAA ETOPO 2022, 60 arc-second surface (CC0),
// https://doi.org/10.25921/fd45-gt74
// Usage: node scripts/make-growing-areas.mjs <folder with COFF.bin, RCOF.bin (Float32) and c.bin (Int16 country ids), 4320 x 720 cells, and ELEV.bin (Float32 metres), 21600 x 3600 cells, all 30N to 30S> <path to gdal_contour>
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const run = promisify(execFile);
const [dir, contour] = process.argv.slice(2);
const W = 4320, H = 720, CELL = 1 / 12, SHARE = 0.8, MIN_HA = 3, MIN_CELLS = 2;
const read = (f, T) => { const b = fs.readFileSync(path.join(dir, f)); return new T(b.buffer, b.byteOffset, b.length / T.BYTES_PER_ELEMENT); };
const a = read('COFF.bin', Float32Array), r = read('RCOF.bin', Float32Array), id = read('c.bin', Int16Array);
const geo = JSON.parse(fs.readFileSync('src/geo/countries-50m.json'));
const elev = read('ELEV.bin', Float32Array);
/** The share of cell i that lies between two heights (25 elevation cells to one coffee cell). */
function within(i, lo, hi) {
  const x0 = (i % W) * 5, y0 = ((i / W) | 0) * 5; let n = 0;
  for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) { const e = elev[(y0 + y) * W * 5 + x0 + x]; if (e >= lo && e <= hi) n++; }
  return n / 25;
}
const by = new Map();
for (let i = 0; i < a.length; i++) {
  let v = 0;
  if (id[i] && a[i] > 0) v += a[i] * within(i, Math.abs(30 - ((i / W) | 0) * CELL) > 15 ? 300 : 400, 2500);
  if (id[i] && r[i] > 0) v += r[i] * within(i, 1, 1500);
  if (v && id[i]) { if (!by.has(id[i])) by.set(id[i], []); by.get(id[i]).push([i, v]); }
}
const area = (q) => q.reduce((s, p, i) => { const n = q[(i + 1) % q.length]; return s + p[0] * n[1] - n[0] * p[1]; }, 0) / 2;
function simplify(pts, tol) { // Douglas-Peucker
  if (pts.length < 3) return pts;
  const [x0, y0] = pts[0], [x1, y1] = pts[pts.length - 1], len = Math.hypot(x1 - x0, y1 - y0);
  let far = 0, at = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = len ? Math.abs((x1 - x0) * (y0 - pts[i][1]) - (x0 - pts[i][0]) * (y1 - y0)) / len : Math.hypot(pts[i][0] - x0, pts[i][1] - y0);
    if (d > far) { far = d; at = i; }
  }
  return far > tol ? [...simplify(pts.slice(0, at + 1), tol).slice(0, -1), ...simplify(pts.slice(at), tol)] : [pts[0], pts[pts.length - 1]];
}
async function shape(k, cells) {
  cells.sort((p, q) => q[1] - p[1]);
  const total = cells.reduce((s, c) => s + c[1], 0); let sum = 0; const keep = [];
  for (const c of cells) { if (sum >= total * SHARE || (c[1] < MIN_HA && keep.length)) break; keep.push(c[0]); sum += c[1]; }
  const xs = keep.map((i) => i % W), ys = keep.map((i) => (i / W) | 0), x0 = Math.min(...xs) - 4, y0 = Math.min(...ys) - 4, w = Math.max(...xs) - x0 + 5, h = Math.max(...ys) - y0 + 5;
  let g = new Float32Array(w * h); keep.forEach((_, i) => { g[(ys[i] - y0) * w + xs[i] - x0] = 1; });
  const K = [0.25, 0.5, 0.25], b = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) b[y * w + x] += g[(y + j - 1) * w + x + i - 1] * K[i] * K[j];
  const f = path.join(dir, `k${k}`);
  fs.writeFileSync(f + '.bin', Buffer.from(b.buffer));
  fs.writeFileSync(f + '.hdr', `ENVI\nsamples = ${w}\nlines = ${h}\nbands = 1\nheader offset = 0\nfile type = ENVI Standard\ndata type = 4\ninterleave = bsq\nbyte order = 0\nmap info = {Geographic Lat/Lon, 1, 1, ${-180 + x0 * CELL}, ${30 - y0 * CELL}, ${CELL}, ${CELL}, WGS-84}\n`);
  fs.rmSync(f + '.json', { force: true });
  await run(contour, ['-q', '-p', '-amin', 'lo', '-fl', 'MIN', '0.24', 'MAX', '-f', 'GeoJSON', f + '.bin', f + '.json']);
  const polys = [];
  for (const q of JSON.parse(fs.readFileSync(f + '.json')).features) {
    if (q.properties.lo < 0.2) continue;
    for (const rings of q.geometry.type === 'Polygon' ? [q.geometry.coordinates] : q.geometry.coordinates) {
      const out = [];
      rings.forEach((ring, n) => {
        if (Math.abs(area(ring)) < (n ? 12 : MIN_CELLS) * CELL * CELL) return;
        if (n && !out.length) return;
        const half = ring.length >> 1; // a closed ring is simplified in two halves
        let s = [...simplify(ring.slice(0, half + 1), 0.04).slice(0, -1), ...simplify(ring.slice(half), 0.04)].map(([x, y]) => [+x.toFixed(2), +y.toFixed(2)]);
        if (s.length < 4) return;
        if ((area(s) > 0) !== (n > 0)) s = s.reverse(); // d3 wants outer rings clockwise, holes the other way
        out.push(s);
      });
      if (out.length) polys.push(out);
    }
  }
  return polys.length ? [geo.features[k - 1].properties.NAME_EN, polys, Math.round(total)] : null;
}
const todo = [...by].filter(([, c]) => c.reduce((s, x) => s + x[1], 0) >= 500), out = {};
for (let i = 0; i < todo.length; i += 6) for (const s of await Promise.all(todo.slice(i, i + 6).map(([k, c]) => shape(k, c)))) if (s) out[s[0]] = s[1];
fs.writeFileSync('src/geo/growing-areas.json', JSON.stringify(out));
console.log(Object.keys(out).length, 'countries', Math.round(fs.statSync('src/geo/growing-areas.json').size / 1024), 'KB');
console.log(Object.entries(out).map(([n, p]) => `${n} ${p.length}`).join(', '));
