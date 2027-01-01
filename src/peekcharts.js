// The two little pictures on a region's quick card. Both show every growing region, with this one picked out.
import { ALT_TOP } from './regionfacts.js';

const f1 = (v) => v.toFixed(1);
/** A mountain on a real height scale. Each dot is one growing region, at its middle altitude (to the nearest 100 m); the colored band is this region's range. */
export function mountainChart({ lo, hi, mid, mids, color }) {
  const y = (m) => 126 - (Math.min(m, ALT_TOP) / ALT_TOP) * 112, cx = 116, rows = new Map();
  const front = 'M14 126L30 108L38 103L52 84L60 78L72 58L79 52L90 32L97 25L108 8L116 4L125 11L133 25L141 33L151 51L160 60L172 80L182 90L190 106L204 126Z';
  const shade = 'M116 4L125 11L133 25L141 33L151 51L160 60L172 80L182 90L190 106L204 126L128 126L137 108L126 92L134 74L121 56L127 38L117 22Z';
  const rest = [...mids]; rest.splice(rest.indexOf(mid), 1);
  for (const m of rest) { const k = Math.round(m / 100) * 100; rows.set(k, (rows.get(k) || 0) + 1); }
  let dots = '';
  for (const [m, n] of rows) for (let i = 0; i < n; i++) dots += `<circle cx="${f1(cx + (i - (n - 1) / 2) * 4.7)}" cy="${f1(y(m))}" r="1.55"/>`;
  const guides = [1000, 2000].map((m) => `<path class="pk-guide" d="M36 ${f1(y(m))}H208"/><text class="pk-t" x="0" y="${f1(y(m) + 4.5)}">${m.toLocaleString('en-US')}</text>`).join('');
  return `<svg viewBox="0 0 208 130" aria-hidden="true"><defs><clipPath id="pk-peak"><path d="${front}"/></clipPath></defs>${guides}` +
    `<path class="pk-back" d="M30 126L58 92L70 84L86 60L100 74L150 70L168 52L180 66L190 76L207 126Z"/><path class="pk-front" d="${front}"/><path class="pk-shade" d="${shade}"/>` +
    `<g clip-path="url(#pk-peak)"><rect class="pk-band" x="0" width="208" y="${f1(y(hi))}" height="${f1(Math.max(4, y(lo) - y(hi)))}" style="fill:${color}"/></g>` +
    `<g class="pk-dots">${dots}</g><circle class="pk-me" cx="${cx}" cy="${f1(y(mid))}" r="5.5" style="fill:${color}"/></svg>`;
}

/** The year as a wheel, January at the top. A longer slice means more regions are picking that month; the colored slices are this region's harvest. */
export function harvestWheel({ picking, months, color }) {
  const most = Math.max(...picking), at = (r, a) => `${f1(65 + r * Math.sin(a))} ${f1(65 - r * Math.cos(a))}`, step = Math.PI / 6;
  return `<svg viewBox="0 0 130 130" aria-hidden="true">${picking.map((n, m) => {
    const a = (m - 0.5) * step + 0.045, b = (m + 0.5) * step - 0.045, r = 16 + (n / most) * 32, on = months?.includes(m);
    return `<path class="pk-slice" d="M${at(15, a)}L${at(r, a)}A${f1(r)} ${f1(r)} 0 0 1 ${at(r, b)}L${at(15, b)}A15 15 0 0 0 ${at(15, a)}Z"${on ? ` style="fill:${color};stroke:${color}"` : ''}/>` +
      `<text class="pk-t${on ? ' on' : ''}" text-anchor="middle" x="${f1(65 + 57 * Math.sin(m * step))}" y="${f1(69.3 - 57 * Math.cos(m * step))}">${'JFMAMJJASOND'[m]}</text>`;
  }).join('')}</svg>`;
}

/** Rain through the year, January first, each month against the wettest. Colored months are this region's harvest. */
export function rainChart({ rain, months, color }) {
  return `<svg viewBox="0 0 208 96" aria-hidden="true">${rain.map((v, m) => { const on = months?.includes(m), t = Math.max(3, (v / 100) * 70), x = 2 + m * 17.2;
    return `<rect class="pk-rain" x="${f1(x)}" y="${f1(76 - t)}" width="13" height="${f1(t)}" rx="3"${on ? ` style="fill:${color}"` : ''}/><text class="pk-t${on ? ' on' : ''}" text-anchor="middle" x="${f1(x + 6.5)}" y="92">${'JFMAMJJASOND'[m]}</text>`; }).join('')}</svg>`;
}

/** Average temperature on a scale from 15 to 26 degrees. Each dot is a region; the pale band is what arabica likes best. */
export function warmthChart({ temp, temps, color }) {
  const y = (t) => 92 - ((t - 15) / 11) * 88, rows = new Map();
  for (const t of temps) { const k = Math.round(t * 2) / 2; rows.set(k, (rows.get(k) || 0) + 1); }
  const step = Math.min(4.7, 68 / (Math.max(...rows.values()) - 1)); // the longest row still fits
  let dots = '';
  for (const [t, n] of rows) for (let i = 0; i < n; i++) dots += `<circle cx="${f1(58 + i * step)}" cy="${f1(y(t))}" r="1.55"/>`;
  return `<svg viewBox="0 0 130 96" aria-hidden="true"><rect class="pk-comfort" x="32" width="98" y="${f1(y(22))}" height="${f1(y(18) - y(22))}" rx="5"/>${[18, 22].map((t) => `<text class="pk-t" x="0" y="${f1(y(t) + 4.5)}">${t}°</text>`).join('')}` +
    `<g class="pk-dots">${dots}</g><circle class="pk-me" cx="43" cy="${f1(y(temp))}" r="5.5" style="fill:${color}"/></svg>`;
}

/** A slice through the ground: soil down to rock, with a volcano on the skyline when there is one nearby (larger when closer). */
export function groundChart({ soil, volcano }) {
  const base = 40, rock = base + 10 + soil.deep * 36, tall = volcano ? 34 - Math.min(18, volcano[1] / 3) : 0, x = 74, w = tall * 1.35;
  const roots = [[0, 1], [-7, 0.75], [7, 0.8]].map(([dx, k]) => `M28 ${base}q${dx * 0.3} ${f1((rock - base) * k * 0.5)} ${dx} ${f1((rock - base - 3) * k)}`).join('');
  return `<svg viewBox="0 0 112 96" aria-hidden="true"><defs><clipPath id="pk-soil"><rect width="112" height="96" rx="9"/></clipPath></defs><g clip-path="url(#pk-soil)"><rect class="pk-sky" width="112" height="96"/>` +
    (volcano ? `<path class="pk-front" d="M${f1(x - w)} ${base}L${x - 5} ${f1(base - tall)}Q${x} ${f1(base - tall + 4)} ${x + 5} ${f1(base - tall)}L${f1(x + w)} ${base}Z"/><path class="pk-lava" d="M${x - 5} ${f1(base - tall)}Q${x} ${f1(base - tall + 4)} ${x + 5} ${f1(base - tall)}L${x + 2} ${f1(base - tall + 9)}L${x - 1} ${f1(base - tall + 6)}L${x - 4} ${f1(base - tall + 8)}Z"/>` : '') +
    `<rect class="pk-rock" y="${base}" width="112" height="60"/><path style="fill:${soil.low}" d="M0 ${base}H112V${f1(rock - 3)}Q84 ${f1(rock + 5)} 56 ${f1(rock)}T0 ${f1(rock + 1)}Z"/><rect style="fill:${soil.top}" y="${base}" width="112" height="${f1(Math.min(11, rock - base - 3))}"/>` +
    `<path class="pk-root" d="${roots}"/><path class="pk-root" d="M28 ${base}V26"/><path class="pk-leaf" d="M28 31q-11 1-13-8q11-1 13 8ZM28 27q0-10 11-12q1 11-11 12Z"/></g></svg>`;
}
