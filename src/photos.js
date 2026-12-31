import { today as localToday } from './day.js';
// Shrink phone photos so many bags fit on the phone. Keeps full-size look at 1600px.
export async function shrinkPhoto(file, maxSide = 1600, quality = 0.82) {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale), h = Math.round(bitmap.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  canvas.getContext('2d').drawImage(bitmap, 0, 0, w, h);
  bitmap.close?.();
  const raw = await new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('Could not read photo'))), 'image/jpeg', quality));
  return new Blob([await raw.arrayBuffer()], { type: 'image/jpeg' }); // a plain in-memory copy with an explicit type, safest to store
}

const urls = new Map(), byUrl = new Map();
export function urlFor(blob) {
  if (!blob) return '';
  if (!urls.has(blob)) { const u = URL.createObjectURL(blob); urls.set(blob, u); byUrl.set(u, blob); }
  return urls.get(blob);
}

/** If a stored photo's blob link will not load (some phones do this with blobs read back from storage),
 *  read the photo's bytes again and show it from a fresh copy instead of a broken image. */
export function installImageRepair() {
  document.addEventListener('error', async (e) => {
    const img = e.target;
    if (img?.tagName !== 'IMG' || !String(img.src).startsWith('blob:') || img.dataset.repaired) return;
    img.dataset.repaired = '1';
    const blob = byUrl.get(img.src);
    if (!blob) return;
    try {
      const buf = await blob.arrayBuffer();
      if (buf.byteLength) img.src = await blobToDataUrl(new Blob([buf], { type: blob.type || 'image/jpeg' }));
    } catch { /* leave it; the page shows its placeholder styling */ }
  }, true);
}

export const blobToDataUrl = (blob) => new Promise((res, rej) => {
  const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(blob);
});
export const dataUrlToBlob = async (url) => (await fetch(url)).blob();

/** The date a photo was taken, read from its EXIF tags (YYYY-MM-DD), or null. Read before shrinking, which drops EXIF. */
export async function photoDate(file) {
  const buf = await file.slice(0, 262144).arrayBuffer();
  const v = new DataView(buf);
  if (v.byteLength < 12 || v.getUint16(0) !== 0xffd8) return null;
  let o = 2;
  while (o + 4 < v.byteLength) {
    const marker = v.getUint16(o), len = v.getUint16(o + 2);
    if (marker === 0xffe1 && v.getUint32(o + 4) === 0x45786966) { // "Exif"
      const t = o + 10, le = v.getUint16(t) === 0x4949;
      const u16 = (p) => v.getUint16(t + p, le), u32 = (p) => v.getUint32(t + p, le);
      const ascii = (p, n) => { let s = ''; for (let i = 0; i < n - 1; i++) s += String.fromCharCode(v.getUint8(t + p + i)); return s; };
      const find = (ifd, tag) => {
        const n = u16(ifd);
        for (let i = 0; i < n; i++) { const e = ifd + 2 + i * 12; if (u16(e) === tag) return { count: u32(e + 4), off: u32(e + 8) }; }
        return null;
      };
      const ifd0 = u32(4);
      const sub = find(ifd0, 0x8769);
      const hit = (sub && (find(sub.off, 0x9003) || find(sub.off, 0x9004))) || find(ifd0, 0x0132);
      if (!hit || hit.count < 19) return null;
      const m = ascii(hit.off, hit.count).match(/^(\d{4}):(\d{2}):(\d{2})/);
      if (!m || +m[1] < 2000) return null;
      const out = `${m[1]}-${m[2]}-${m[3]}`;
      return out <= localToday() ? out : null;
    }
    if ((marker & 0xff00) !== 0xff00 || len < 2) break;
    o += 2 + len;
  }
  return null;
}
