import { getAllBags, putBag, clearBags, getAllShops, putShop, clearShops } from './db.js';
import { blobToDataUrl, dataUrlToBlob } from './photos.js';

const VERSION = 2;

export async function buildBackup() {
  const bags = await getAllBags();
  const out = [];
  for (const b of bags) {
    const copy = { ...b, photos: {} };
    for (const k of ['front', 'back', 'insert']) if (b.photos?.[k]) copy.photos[k] = await blobToDataUrl(b.photos[k]);
    out.push(copy);
  }
  const shops = [];
  for (const sh of await getAllShops()) shops.push({ ...sh, photo: sh.photo ? await blobToDataUrl(sh.photo) : undefined });
  return new Blob([JSON.stringify({ app: 'coffee-atlas', version: VERSION, exported: new Date().toISOString(), bags: out, shops })], { type: 'application/json' });
}

export async function exportBackup() {
  const blob = await buildBackup();
  const name = `coffee-atlas-backup-${new Date().toISOString().slice(0, 10)}.json`;
  const file = new File([blob], name, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Mugg Coffee Atlas backup' }); return 'shared'; } catch (e) { if (e.name === 'AbortError') return 'cancelled'; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  return 'downloaded';
}

// mode: 'merge' keeps what's on the phone and adds/overwrites by id; 'replace' wipes first.
export async function importBackup(file, mode = 'merge') {
  const data = JSON.parse(await file.text());
  if (data.app !== 'coffee-atlas' || !Array.isArray(data.bags)) throw new Error('This is not a Mugg Coffee Atlas backup file.');
  const bags = [];
  for (const b of data.bags) {
    const photos = {};
    for (const k of ['front', 'back', 'insert']) if (b.photos?.[k]) photos[k] = await dataUrlToBlob(b.photos[k]);
    bags.push({ ...b, photos });
  }
  const shops = [];
  for (const sh of data.shops || []) shops.push({ ...sh, photo: sh.photo ? await dataUrlToBlob(sh.photo) : undefined });
  if (mode === 'replace') { await clearBags(); await clearShops(); }
  for (const b of bags) await putBag(b);
  for (const sh of shops) await putShop(sh);
  return bags.length + shops.length;
}
