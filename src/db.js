// All data lives on the phone in IndexedDB. Photos are stored as Blobs inside each bag.
const DB_NAME = 'coffee-atlas';
let dbp;

function open() {
  if (!dbp) {
    dbp = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 2);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('bags')) db.createObjectStore('bags', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'key' });
        if (!db.objectStoreNames.contains('shops')) db.createObjectStore('shops', { keyPath: 'id' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbp;
}

async function tx(store, mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const out = fn(t.objectStore(store));
    t.oncomplete = () => resolve(out && 'result' in out ? out.result : undefined);
    t.onerror = () => reject(t.error);
  });
}

export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));

export const getAllBags = () => tx('bags', 'readonly', (s) => s.getAll());
export const getBag = (id) => tx('bags', 'readonly', (s) => s.get(id));
export const putBag = (bag) => tx('bags', 'readwrite', (s) => s.put(bag));
export const deleteBag = (id) => tx('bags', 'readwrite', (s) => s.delete(id));
export const clearBags = () => tx('bags', 'readwrite', (s) => s.clear());
export async function deleteSampleBags() {
  const all = await getAllBags();
  await Promise.all(all.filter((b) => b.sample).map((b) => deleteBag(b.id)));
  return all.filter((b) => b.sample).length;
}

// Small key/value store (drafts, settings) in the same database.
export const getMeta = async (key) => (await tx('meta', 'readonly', (s) => s.get(key)))?.value;
export const putMeta = (key, value) => tx('meta', 'readwrite', (s) => s.put({ key, value }));
export const delMeta = (key) => tx('meta', 'readwrite', (s) => s.delete(key));

// Coffee shops (separate store so bags and shops never mix, and sample data stays removable).
export const getAllShops = () => tx('shops', 'readonly', (s) => s.getAll());
export const getShop = (id) => tx('shops', 'readonly', (s) => s.get(id));
export const putShop = (shop) => tx('shops', 'readwrite', (s) => s.put(shop));
export const deleteShop = (id) => tx('shops', 'readwrite', (s) => s.delete(id));
export const clearShops = () => tx('shops', 'readwrite', (s) => s.clear());
export async function deleteSampleShops() {
  const all = await getAllShops();
  const mine = all.filter((x) => x.sample);
  await Promise.all(mine.map((x) => deleteShop(x.id)));
  return mine.length;
}
