import { today as localToday } from './day.js';
import { getMeta, putMeta, getAllBags, putBag, getAllShops, putShop, deleteSampleBags, deleteSampleShops } from './db.js';
import { blobToDataUrl, dataUrlToBlob } from './photos.js';

const VERSION = 2;
const PHOTO_KEYS = ['front', 'back', 'insert', 'insert2'];

export async function buildBackup() {
  const bags = await getAllBags();
  const out = [];
  for (const b of bags) {
    const copy = { ...b, photos: {} };
    for (const k of PHOTO_KEYS) if (b.photos?.[k]) copy.photos[k] = await blobToDataUrl(b.photos[k]);
    out.push(copy);
  }
  const shops = [];
  for (const sh of await getAllShops()) shops.push({ ...sh, photo: sh.photo ? await blobToDataUrl(sh.photo) : undefined });
  return new Blob([JSON.stringify({ app: 'coffee-atlas', version: VERSION, exported: new Date().toISOString(), bags: out, shops, calendars: (await getMeta('calendars')) || [] })], { type: 'application/json' });
}

export async function exportBackup() {
  const blob = await buildBackup();
  const name = `coffee-atlas-backup-${localToday()}.json`;
  const file = new File([blob], name, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Mugg Coffee Atlas backup' }); return 'shared'; } catch (e) { if (e.name === 'AbortError') return 'cancelled'; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  return 'downloaded';
}

// Import only ever adds. It never replaces what is on the phone, and it skips a bag that is already there
// (same id, or the same roaster and coffee name), so importing the same file twice adds nothing.
// A file marked removeSamples also clears the sample bags and shops used for testing.
export async function importBackup(file) {
  const data = JSON.parse(await file.text());
  if (data.app !== 'coffee-atlas' || !Array.isArray(data.bags)) throw new Error('This is not a Mugg Coffee Atlas backup file.');
  if (data.removeSamples) { await deleteSampleBags(); await deleteSampleShops(); }
  const key = (b) => `${(b.roaster || '').trim().toLowerCase()}|${(b.name || '').trim().toLowerCase()}`;
  const haveBags = await getAllBags();
  const ids = new Set(haveBags.map((b) => b.id)), names = new Set(haveBags.filter((b) => b.roaster || b.name).map(key));
  let added = 0, skipped = 0;
  for (const b of data.bags) {
    if (ids.has(b.id) || ((b.roaster || b.name) && names.has(key(b)))) { skipped++; continue; }
    const photos = {};
    for (const k of PHOTO_KEYS) if (b.photos?.[k]) photos[k] = await dataUrlToBlob(b.photos[k]);
    await putBag({ ...b, photos });
    ids.add(b.id); names.add(key(b)); added++;
  }
  const haveShops = new Set((await getAllShops()).map((x) => x.id));
  let shopsAdded = 0;
  for (const sh of data.shops || []) {
    if (haveShops.has(sh.id)) { skipped++; continue; }
    await putShop({ ...sh, photo: sh.photo ? await dataUrlToBlob(sh.photo) : undefined }); shopsAdded++;
  }
  const haveCals = (await getMeta('calendars')) || [], calIds = new Set(haveCals.map((c) => c.id));
  const newCals = (data.calendars || []).filter((c) => !calIds.has(c.id));
  if (newCals.length) await putMeta('calendars', [...haveCals, ...newCals]);
  return { added: added + newCals.length, shopsAdded, skipped };
}
