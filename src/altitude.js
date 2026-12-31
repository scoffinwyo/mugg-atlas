// Altitude as printed on a bag ("1600-1900 m", "1720+ m", "2,400 masl", "6,200 ft"), read as meters above sea level (masl).
const FT = 0.3048;
/** { lo, hi, mid } in meters, or null when the text has no believable height. */
export function masl(text) {
  const t = String(text || '').replace(/(\d)[,.](\d{3})(?!\d)/g, '$1$2'), feet = /\d\s*(ft|feet|')/i.test(t);
  const n = (t.match(/\d+/g) || []).map((x) => +x * (feet ? FT : 1)).filter((x) => x >= 100 && x <= 3500);
  if (!n.length) return null;
  const lo = Math.min(...n), hi = Math.max(...n);
  return { lo, hi, mid: (lo + hi) / 2 };
}
export const meters = (n) => Math.round(n).toLocaleString('en-US');
/** One style for every bag: "1,600 to 1,900 masl". Text that is more than a height is left as it was typed. */
export function altitudeText(text) {
  const t = String(text || '').trim(), a = masl(t);
  if (!a || !/^[\d\s,.+~–—-]+(to\s*[\d,.]+\s*)?(m|masl|m\.a\.s\.l\.|meters|metres|ft|feet)?\.?$/i.test(t)) return t;
  return `${a.hi - a.lo > 1 ? `${meters(a.lo)} to ${meters(a.hi)}` : meters(a.lo)}${t.includes('+') ? '+' : ''} masl`;
}
