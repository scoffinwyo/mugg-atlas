// Country names come from Natural Earth (see scripts/make-country-list.mjs). Nothing else may be saved as an origin.
import list from './geo/country-names.json';

export const COUNTRY_LIST = list;
const fold = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const index = list.map((x) => ({ ...x, keys: [x.n, ...(x.a || [])].map(fold) }));
const byFold = new Map();
for (const x of index) for (const k of x.keys) if (!byFold.has(k)) byFold.set(k, x.n);

export const isCountry = (name) => list.some((x) => x.n === name);
/** Map any spelling/alias (or an old saved value) to the Natural Earth spelling, or null. */
export const canonicalCountry = (name) => byFold.get(fold(String(name || ''))) || null;

/** Ranked suggestions. Empty query returns common coffee origins. */
export function searchCountries(query, exclude = [], limit = 8) {
  const q = fold(query);
  const skip = new Set(exclude);
  if (!q) return index.filter((x) => x.c && !skip.has(x.n)).slice(0, 14).map((x) => x.n);
  const scored = [];
  for (const x of index) {
    if (skip.has(x.n)) continue;
    let best = 0;
    for (const k of x.keys) {
      if (k.startsWith(q)) best = Math.max(best, 3);
      else if (k.split(' ').some((w) => w.startsWith(q))) best = Math.max(best, 2);
      else if (q.length >= 3 && k.includes(q)) best = Math.max(best, 1);
    }
    if (best) scored.push([best * 2 + (x.c ? 1 : 0), x.n]);
  }
  if (!scored.length && q.length >= 3) {
    // typo rescue: nearest names by edit distance (still only Natural Earth names are offered)
    for (const x of index) {
      if (skip.has(x.n)) continue;
      const d = Math.min(...x.keys.map((k) => Math.min(editDistance(q, k), editDistance(q, k.slice(0, q.length + 1)))));
      if (d <= (q.length >= 5 ? 2 : 1)) scored.push([10 - d, x.n]);
    }
  }
  return scored.sort((a, b) => b[0] - a[0] || a[1].localeCompare(b[1])).slice(0, limit).map((s) => s[1]);
}

function editDistance(a, b) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[a.length][b.length];
}

/** Country spelling for places (cities, OpenStreetMap results): Natural Earth spelling where the list knows it. */
export function placeCountry(name) {
  const n = String(name || '').trim();
  if (!n) return '';
  if (/^(united states|usa|us|united states of america)$/i.test(n)) return 'United States of America';
  return canonicalCountry(n) || n;
}
