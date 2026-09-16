// Almacenamiento local en IndexedDB (con respaldo en localStorage si no está disponible).
const DB_NAME = 'mis-finanzas-db';
const STORE = 'kv';
let dbPromise = null;

function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (!('indexedDB' in globalThis)) return reject(new Error('sin IndexedDB'));
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('Base de datos bloqueada: cierra otras pestañas de la app.'));
  });
  return dbPromise;
}

function tx(mode, fn) {
  return openDB().then((db) => new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const store = t.objectStore(STORE);
    let result;
    const r = fn(store);
    if (r) r.onsuccess = () => { result = r.result; };
    t.oncomplete = () => resolve(result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error('Operación cancelada'));
  }));
}

export async function get(key) {
  try { return await tx('readonly', (s) => s.get(key)); }
  catch { const v = localStorage.getItem('mf:' + key); return v ? JSON.parse(v) : undefined; }
}

export async function set(key, value) {
  try { await tx('readwrite', (s) => s.put(value, key)); }
  catch (e) {
    try { localStorage.setItem('mf:' + key, JSON.stringify(value)); }
    catch { throw e; }
  }
}

export async function del(key) {
  try { await tx('readwrite', (s) => s.delete(key)); } catch { localStorage.removeItem('mf:' + key); }
}

export async function requestPersistence() {
  try {
    if (navigator.storage && navigator.storage.persist) {
      if (await navigator.storage.persisted()) return true;
      return await navigator.storage.persist();
    }
  } catch { /* ignorar */ }
  return false;
}

export async function storageInfo() {
  const info = { persisted: null, usage: null, quota: null };
  try {
    if (navigator.storage?.persisted) info.persisted = await navigator.storage.persisted();
    if (navigator.storage?.estimate) { const e = await navigator.storage.estimate(); info.usage = e.usage; info.quota = e.quota; }
  } catch { /* ignorar */ }
  return info;
}
