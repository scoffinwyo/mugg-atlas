// Advent calendar helpers: dates, lineup parsing, colors. No DOM here.
import { canonicalCountry } from './countries.js';
import { PROCESSES } from './data.js';

export const ONYX_2026 = { bg: '#4a1019', accent: '#dcb86a' };

export const dayDate = (cal, n) => {
  const [y, m, d] = cal.start.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n - 1));
  return t.toISOString().slice(0, 10);
};
/** Today's slot number (1 to 24), or 0 when today is outside the calendar. */
export function todaySlot(cal, today = new Date().toISOString().slice(0, 10)) {
  for (let n = 1; n <= 24; n++) if (dayDate(cal, n) === today) return n;
  return 0;
}
export const isActive = (cal, today) => { const t = today || new Date().toISOString().slice(0, 10); return t >= cal.start && t <= dayDate(cal, 24); };

/** Turn pasted text (one coffee per line) into { [day]: { name, origins, process, notes } }.
 *  A line may start with "Day 5", "5.", "5:" or "5 -"; without a number the line's position is the day. */
export function parseLineup(text) {
  const out = {};
  let next = 1;
  for (const raw of String(text).split(/\r?\n/)) {
    let line = raw.trim(); if (!line) continue;
    let day = 0;
    const m = line.match(/^(?:day\s*)?(\d{1,2})\s*[.:)\-–—]?\s+(.*)$/i) || line.match(/^(?:day\s*)?(\d{1,2})\s*[.:)\-–—]\s*(.*)$/i);
    if (m && +m[1] >= 1 && +m[1] <= 24) { day = +m[1]; line = m[2]; } else day = next;
    if (day < 1 || day > 24) continue;
    next = day + 1;
    const parts = line.split(/\t|\s[-–—|]\s|,|\||;/).map((x) => x.trim()).filter(Boolean);
    const origins = [], rest = []; let process = '';
    for (const p of parts) {
      const proc = PROCESSES.find((x) => x.toLowerCase() === p.toLowerCase());
      const country = canonicalCountry(p);
      if (proc && proc !== 'Other') process = proc;
      else if (country) origins.push(country);
      else if (!/^onyx( coffee lab)?$/i.test(p)) rest.push(p);
    }
    out[day] = { name: rest.join(' · '), origins: [...new Set(origins)], process };
  }
  return out;
}

export const average = (bags) => { const r = bags.map((b) => b.rating).filter(Boolean); return r.length ? r.reduce((a, b) => a + b, 0) / r.length : 0; };
