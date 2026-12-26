/* Receipt photos: shrunk on the device, kept in IndexedDB so they work offline and never sit inside the saved state.
   Nothing here touches the synced data; the expense only stores {id, w, h, bytes, up} under its own `ph` key. */
const PH_DB = 'sabeeli_photos', PH_STORE = 'photos', PH_VER = 1;
let phDbP = null;
function phOpen() {
  if (phDbP) return phDbP;
  phDbP = new Promise((res, rej) => {
    if (typeof indexedDB === 'undefined' || !indexedDB) { rej(new Error('no-idb')); return; }
    const rq = indexedDB.open(PH_DB, PH_VER);
    rq.onupgradeneeded = () => { const db = rq.result; if (!db.objectStoreNames.contains(PH_STORE)) db.createObjectStore(PH_STORE, { keyPath: 'id' }); };
    rq.onsuccess = () => res(rq.result);
    rq.onerror = () => rej(rq.error || new Error('idb'));
    rq.onblocked = () => rej(new Error('idb-blocked'));
  });
  return phDbP;
}
function phRun(mode, fn) {
  return phOpen().then(db => new Promise((res, rej) => {
    let out;
    const t = db.transaction(PH_STORE, mode), s = t.objectStore(PH_STORE);
    const r = fn(s);
    if (r) r.onsuccess = () => { out = r.result; };
    t.oncomplete = () => res(out);
    t.onerror = () => rej(t.error || new Error('idb-tx'));
    t.onabort = () => rej(t.error || new Error('idb-abort'));
  }));
}
export const phGet = id => phRun('readonly', s => s.get(id));
export const phPut = rec => phRun('readwrite', s => s.put(rec));
export const phDel = id => phRun('readwrite', s => s.delete(id));
export const phAll = () => phRun('readonly', s => s.getAll()).then(v => (Array.isArray(v) ? v : []));
export const phPending = () => phAll().then(v => v.filter(r => r && r.blob && !r.up));

// A receipt only has to be readable, so it is shrunk to 1000 px on the long edge and stored as JPEG.
// A 12-megapixel phone photo (3-5 MB) comes out around 90-150 KB.
export const PH_MAX_EDGE = 1000, PH_QUALITY = 0.72;
// Not every browser this app is opened in has createImageBitmap (Safari before 15, some Android WebViews), and a
// receipt photo still has to be readable there. One decode, with an <img> behind it; the canvas draws either shape.
export async function phDecode(file) {
  if (typeof createImageBitmap === 'function') { try { return await createImageBitmap(file); } catch (e) { } }
  return await new Promise((res, rej) => {
    const img = new Image(), u = URL.createObjectURL(file);
    img.onload = () => { URL.revokeObjectURL(u); res(img); };
    img.onerror = () => { URL.revokeObjectURL(u); rej(new Error('decode')); };
    img.src = u;
  });
}
export async function phShrink(file, max = PH_MAX_EDGE, q = PH_QUALITY) {
  const bmp = await phDecode(file);
  const sc = Math.min(1, max / Math.max(bmp.width || 1, bmp.height || 1));
  const w = Math.max(1, Math.round((bmp.width || max) * sc)), h = Math.max(1, Math.round((bmp.height || max) * sc));
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, w, h); cx.drawImage(bmp, 0, 0, w, h);
  if (typeof bmp.close === 'function') bmp.close();
  const blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', q));
  if (!blob) throw new Error('encode');
  return { blob, w, h };
}
export async function phSave(file, meta) {
  const { blob, w, h } = await phShrink(file);
  const id = 'ph_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const rec = Object.assign({ id, blob, w, h, bytes: blob.size, at: Date.now(), up: 0 }, meta || {});
  await phPut(rec);
  return { id, w, h, bytes: rec.bytes, up: 0 };
}
export const phMarkUp = id => phGet(id).then(r => r ? phPut(Object.assign({}, r, { up: 1 })) : null);
export async function phObjectUrl(id) {
  const r = await phGet(id);
  return r && r.blob ? URL.createObjectURL(r.blob) : null;
}
export const phFmtBytes = n => { const b = Number(n) || 0; return b >= 1048576 ? (Math.round(b / 1048576 * 10) / 10) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; };
