// Builds the mountain shading behind the zoomed country maps: src/geo/relief/<country>.webp, see-through, in Web Mercator.
// Heights: NOAA ETOPO 2022, 60 arc-second surface (CC0), https://doi.org/10.25921/fd45-gt74
// Usage: PROJ_LIB=<folder with proj.db> node scripts/make-relief.mjs <etopo .tif> <folder with gdalwarp and friends> <empty work folder>
// (The Yirgacheffe page's map was made the same way: 1038 px, strength 0.35.)
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { GROW, growExtent } from '../src/growregions.js';
const run = promisify(execFile), [tif, bin, work] = process.argv.slice(2), R = 6378137, rad = Math.PI / 180;
const mx = (l) => l * rad * R, my = (a) => R * Math.log(Math.tan(Math.PI / 4 + (a * rad) / 2));
const light = (az, alt) => [Math.sin(az * rad) * Math.cos(alt * rad), Math.cos(az * rad) * Math.cos(alt * rad), Math.sin(alt * rad)];
const LIGHTS = [[light(315, 42), 0.6], [light(350, 45), 0.2], [light(280, 45), 0.2]];
function shade(z0, land, W, H, cell, ex) {
  const z = Float32Array.from(z0, (v) => Math.max(0, v));
  const blur = (a, r) => { let o = a; for (let p = 0; p < 2; p++) for (const down of [0, 1]) { const n = new Float32Array(o.length); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0, c = 0; for (let k = -r; k <= r; k++) { const X = down ? x : x + k, Y = down ? y + k : y; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; s += o[Y * W + X]; c++; } n[y * W + x] = s / c; } o = n; } return o; };
  const slope = (a, e) => { const o = new Float32Array(a.length); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x;
    const dx = ((a[i - W + 1] + 2 * a[i + 1] + a[i + W + 1] - a[i - W - 1] - 2 * a[i - 1] - a[i + W - 1]) / (8 * cell)) * e, dy = ((a[i - W - 1] + 2 * a[i - W] + a[i - W + 1] - a[i + W - 1] - 2 * a[i + W] - a[i + W + 1]) / (8 * cell)) * e, m = 1 / Math.hypot(dx, dy, 1);
    for (const [v, w] of LIGHTS) o[i] += w * ((-dx * v[0] - dy * v[1] + v[2]) * m - v[2]); } return o; };
  const fine = slope(z, 14 * ex), mid = slope(blur(z, 2), 20 * ex), wide = slope(blur(z, 7), 26 * ex), out = [0, 1, 2, 3].map(() => Buffer.alloc(W * H));
  for (let i = 0; i < W * H; i++) { const s = 0.45 * fine[i] + 0.35 * mid[i] + 0.3 * wide[i], lit = s > 0, c = lit ? [255, 226, 208] : [24, 8, 16];
    for (let b = 0; b < 3; b++) out[b][i] = c[b];
    out[3][i] = land[i] ? Math.round((Math.min(1, Math.pow(Math.abs(s) * (lit ? 1.15 : 1.35), 0.9)) * (lit ? 0.42 : 0.78) * 255) / 7) * 7 : 0; }
  return out;
}
const outDir = 'src/geo/relief'; fs.mkdirSync(outDir, { recursive: true });
const shapes = path.join(work, 'land.geojson'); fs.rmSync(shapes, { force: true });
await run(path.join(bin, 'ogr2ogr'), ['-f', 'GeoJSON', '-t_srs', 'EPSG:3857', '-skipfailures', '-clipsrc', '-180', '-60', '180', '60', shapes, 'src/geo/countries-50m.json']);
async function make(g) {
  const belt = g.slug === 'belt', out = belt ? 'src/geo/relief-belt.webp' : `${outDir}/${g.slug}.webp`, [w, s, e, n] = belt ? [-128, -31, 168, 31] : growExtent(g), te = [mx(w), my(s), mx(e), my(n)], km = (te[2] - te[0]) / 1000;
  const W = belt ? 4800 : Math.round(Math.min(640, Math.max(420, km / 1.2))), cell = (te[2] - te[0]) / W, H = Math.round((te[3] - te[1]) / cell), f = path.join(work, g.slug);
  const box = ['-te', ...te.map(String), '-ts', String(W), String(H)];
  await run(path.join(bin, 'gdalwarp'), ['-q', '-overwrite', '-t_srs', 'EPSG:3857', ...box, '-r', 'cubicspline', '-ot', 'Float32', '-of', 'ENVI', tif, f + '.dem']);
  await run(path.join(bin, 'gdal_rasterize'), ['-q', '-burn', '1', '-a_srs', 'EPSG:3857', ...box, '-ot', 'Byte', '-of', 'ENVI', shapes, f + '.land']);
  const dem = fs.readFileSync(f + '.dem'), bands = shade(new Float32Array(dem.buffer, dem.byteOffset, dem.length / 4), fs.readFileSync(f + '.land'), W, H, cell, belt ? 1.7 : Math.max(0.22, (cell / 1000) * 0.2));
  bands.forEach((b, i) => { fs.writeFileSync(`${f}.b${i}`, b); fs.writeFileSync(`${f}.b${i}.hdr`, `ENVI\nsamples = ${W}\nlines = ${H}\nbands = 1\nheader offset = 0\nfile type = ENVI Standard\ndata type = 1\ninterleave = bsq\nbyte order = 0\n`); });
  await run(path.join(bin, 'gdalbuildvrt'), ['-q', '-overwrite', '-separate', f + '.vrt', ...[0, 1, 2, 3].map((i) => `${f}.b${i}`)]);
  await run(path.join(bin, 'gdal_translate'), ['-q', '-of', 'WEBP', '-co', 'QUALITY=40', '-colorinterp', 'red,green,blue,alpha', f + '.vrt', out]);
  fs.rmSync(`${out}.aux.xml`, { force: true });
  return `${g.slug} ${W}x${H} ${Math.round(km)} km ${Math.round(fs.statSync(out).size / 1024)} KB`;
}
const all = process.argv[5] === 'belt' ? [{ slug: 'belt' }] : Object.values(GROW); // add `belt` to redo only the main map's shading
for (let i = 0; i < all.length; i += 6) console.log((await Promise.all(all.slice(i, i + 6).map(make))).join('\n'));
