// Builds the mountain shading behind the zoomed country maps: src/geo/relief/<country>.webp, see-through, in Web Mercator.
// Heights: NOAA ETOPO 2022, 60 arc-second surface (CC0), https://doi.org/10.25921/fd45-gt74
// Usage: PROJ_LIB=<folder with proj.db> node scripts/make-relief.mjs <etopo .tif> <folder with gdalwarp and friends> <empty work folder>
// Add `near <country> ...` for the sharp shading behind zoomed-in regions (src/geo/relief-near/): needs the 15 arc-second tiles, joined with gdalbuildvrt.
// (The Yirgacheffe page's map was made the same way: 1038 px, strength 0.35.)
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { GROW, growExtent, nearExtent } from '../src/growregions.js';
const run = promisify(execFile), [tif, bin, work] = process.argv.slice(2), R = 6378137, rad = Math.PI / 180;
const mx = (l) => l * rad * R, my = (a) => R * Math.log(Math.tan(Math.PI / 4 + (a * rad) / 2));
const light = (az, alt) => [Math.sin(az * rad) * Math.cos(alt * rad), Math.cos(az * rad) * Math.cos(alt * rad), Math.sin(alt * rad)];
const LIGHTS = [[light(315, 42), 0.6], [light(350, 45), 0.2], [light(280, 45), 0.2]];
function shade(z0, land, W, H, cell, ex, [r1, r2] = [2, 7]) {
  const z = Float32Array.from(z0, (v) => Math.max(0, v));
  const blur = (a, r) => { let o = a; for (let p = 0; p < 2; p++) for (const down of [0, 1]) { const n = new Float32Array(o.length); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0, c = 0; for (let k = -r; k <= r; k++) { const X = down ? x : x + k, Y = down ? y + k : y; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; s += o[Y * W + X]; c++; } n[y * W + x] = s / c; } o = n; } return o; };
  const slope = (a, e) => { const o = new Float32Array(a.length); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x;
    const dx = ((a[i - W + 1] + 2 * a[i + 1] + a[i + W + 1] - a[i - W - 1] - 2 * a[i - 1] - a[i + W - 1]) / (8 * cell)) * e, dy = ((a[i - W - 1] + 2 * a[i - W] + a[i - W + 1] - a[i + W - 1] - 2 * a[i + W] - a[i + W + 1]) / (8 * cell)) * e, m = 1 / Math.hypot(dx, dy, 1);
    for (const [v, w] of LIGHTS) o[i] += w * ((-dx * v[0] - dy * v[1] + v[2]) * m - v[2]); } return o; };
  const fine = slope(z, 14 * ex), mid = slope(blur(z, r1), 20 * ex), wide = slope(blur(z, r2), 26 * ex), out = [0, 1, 2, 3].map(() => Buffer.alloc(W * H));
  for (let i = 0; i < W * H; i++) { const s = 0.45 * fine[i] + 0.35 * mid[i] + 0.3 * wide[i], lit = s > 0, c = lit ? [255, 226, 208] : [24, 8, 16];
    for (let b = 0; b < 3; b++) out[b][i] = c[b];
    out[3][i] = land[i] ? Math.round((Math.min(1, Math.pow(Math.abs(s) * (lit ? 1.15 : 1.35), 0.9)) * (lit ? 0.42 : 0.78) * 255) / 7) * 7 : 0; }
  return out;
}
/** The frame that shows a whole country: its mainland and any island at least a fiftieth as big, so far-off specks (the Galápagos, Socotra) don't shrink it. */
function wholeExtent(g, features) {
  const f = features.find((q) => q.properties.NAME_EN === (g.country === 'Hawaii' ? 'United States of America' : g.country)), area = (r) => Math.abs(r.reduce((s, [x, y], i) => { const [u, v] = r[(i + 1) % r.length]; return s + x * v - u * y; }, 0) / 2);
  let rings = (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).map((p) => p[0]);
  if (g.country === 'Hawaii') rings = rings.filter((r) => r[0][0] > -161 && r[0][0] < -154 && r[0][1] > 18 && r[0][1] < 23);
  const most = Math.max(...rings.map(area)), pts = [...rings.filter((r) => area(r) >= most / 50).flat(), ...g.regions.map((r) => r.at)];
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => my(p[1])), lat = (y) => (2 * Math.atan(Math.exp(y / R)) - Math.PI / 2) / rad;
  let [w, e, s, n] = [mx(Math.min(...xs)), mx(Math.max(...xs)), Math.min(...ys), Math.max(...ys)];
  const cx = (w + e) / 2, cy = (s + n) / 2; let W = (e - w) * 1.1, H = (n - s) * 1.1;
  if (H < W * 0.62) H = W * 0.62; else if (H > W * 1.12) W = H / 1.12;
  return [(cx - W / 2) / R / rad, lat(cy - H / 2), (cx + W / 2) / R / rad, lat(cy + H / 2)].map((v) => +v.toFixed(3));
}
const mode = process.argv[5], wholes = 'src/geo/country-extents.json';
if (mode === 'whole') {
  const { features } = JSON.parse(fs.readFileSync('src/geo/countries-50m.json'));
  fs.writeFileSync(wholes, JSON.stringify(Object.fromEntries(Object.values(GROW).map((g) => [g.slug, wholeExtent(g, features)]))));
}
const outDir = mode === 'whole' ? 'src/geo/relief-whole' : mode === 'near' ? 'src/geo/relief-near' : 'src/geo/relief'; fs.mkdirSync(outDir, { recursive: true });
const shapes = path.join(work, 'land.geojson'); fs.rmSync(shapes, { force: true });
await run(path.join(bin, 'ogr2ogr'), ['-f', 'GeoJSON', '-t_srs', 'EPSG:3857', '-skipfailures', '-clipsrc', '-180', '-60', '180', '60', shapes, 'src/geo/countries-50m.json']);
const EXT = mode === 'whole' || mode === 'near' ? JSON.parse(fs.readFileSync(wholes)) : null;
// near: one image per country, covering every region's zoomed-in frame, with about 1100 pixels across each (an iPhone's full width)
const nearFile = 'src/geo/near-extents.json', NEAR = mode === 'near' && fs.existsSync(nearFile) ? JSON.parse(fs.readFileSync(nearFile)) : {}, nearWide = {};
if (mode === 'near') for (const g of Object.values(GROW).filter((q) => process.argv.slice(6).includes(q.slug))) {
  const all = g.regions.map((r) => nearExtent(g, r.at, EXT[g.slug])), pick = (i, fn) => +fn(...all.map((x) => x[i])).toFixed(3);
  NEAR[g.slug] = [pick(0, Math.min), pick(1, Math.min), pick(2, Math.max), pick(3, Math.max)]; nearWide[g.slug] = Math.round((1100 * (NEAR[g.slug][2] - NEAR[g.slug][0])) / (all[0][2] - all[0][0]));
}
async function make(g) {
  const belt = g.slug === 'belt', out = belt ? 'src/geo/relief-belt.webp' : `${outDir}/${g.slug}.webp`, [w, s, e, n] = belt ? [-128, -31, 168, 31] : mode === 'whole' ? EXT[g.slug] : mode === 'near' ? NEAR[g.slug] : growExtent(g), te = [mx(w), my(s), mx(e), my(n)], km = (te[2] - te[0]) / 1000;
  const W = belt ? 4800 : mode === 'near' ? nearWide[g.slug] : Math.round(Math.min(640, Math.max(420, km / 1.2))), cell = (te[2] - te[0]) / W, H = Math.round((te[3] - te[1]) / cell), f = path.join(work, g.slug);
  const box = ['-te', ...te.map(String), '-ts', String(W), String(H)];
  await run(path.join(bin, 'gdalwarp'), ['-q', '-overwrite', '-t_srs', 'EPSG:3857', ...box, '-r', 'cubicspline', '-ot', 'Float32', '-of', 'ENVI', tif, f + '.dem']);
  await run(path.join(bin, 'gdal_rasterize'), ['-q', '-burn', '1', '-a_srs', 'EPSG:3857', ...box, '-ot', 'Byte', '-of', 'ENVI', shapes, f + '.land']);
  const dem = fs.readFileSync(f + '.dem'), bands = shade(new Float32Array(dem.buffer, dem.byteOffset, dem.length / 4), fs.readFileSync(f + '.land'), W, H, cell, belt ? 1.7 : mode === 'near' ? Math.max(0.3, (cell / 1000) * 0.58) : Math.max(0.22, (cell / 1000) * 0.2), mode === 'near' ? [6, 20] : undefined); // near: stronger, and wider smoothing, so big ranges keep their depth under the fine detail
  bands.forEach((b, i) => { fs.writeFileSync(`${f}.b${i}`, b); fs.writeFileSync(`${f}.b${i}.hdr`, `ENVI\nsamples = ${W}\nlines = ${H}\nbands = 1\nheader offset = 0\nfile type = ENVI Standard\ndata type = 1\ninterleave = bsq\nbyte order = 0\n`); });
  await run(path.join(bin, 'gdalbuildvrt'), ['-q', '-overwrite', '-separate', f + '.vrt', ...[0, 1, 2, 3].map((i) => `${f}.b${i}`)]);
  await run(path.join(bin, 'gdal_translate'), ['-q', '-of', 'WEBP', '-co', 'QUALITY=40', '-colorinterp', 'red,green,blue,alpha', f + '.vrt', out]);
  fs.rmSync(`${out}.aux.xml`, { force: true });
  return `${g.slug} ${W}x${H} ${Math.round(km)} km ${Math.round(fs.statSync(out).size / 1024)} KB`;
}
const all = mode === 'belt' ? [{ slug: 'belt' }] : Object.values(GROW).filter((g) => mode !== 'near' || nearWide[g.slug]); // add `belt` to redo only the main map's shading, or `whole` for the whole-country maps and their frames
for (let i = 0; i < all.length; i += 6) console.log((await Promise.all(all.slice(i, i + 6).map(make))).join('\n'));
if (mode === 'near') fs.writeFileSync(nearFile, JSON.stringify(NEAR));
