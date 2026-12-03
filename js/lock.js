/* PIN screen-lock: hashing and record storage (ES module). localStorage keys unchanged. */

export const PINK = 'mutabeti_pin';
// Legacy verifier only: existing f-prefixed PINs are upgraded after a successful unlock.
const legacyHash0 = s => { let h = 2166136261 >>> 0; for (let i = 0; i < 4000; i++) for (let j = 0; j < s.length; j++) { h ^= s.charCodeAt(j) + i; h = Math.imul(h, 16777619) >>> 0; } return 'f' + h.toString(16); };
export const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
export async function hashPin(pin, salt) {
  if (!window.crypto || !crypto.subtle || !window.TextEncoder) throw new Error('secure-crypto-unavailable');
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(String(pin)), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: new TextEncoder().encode(String(salt)), iterations: 310000, hash: 'SHA-256' }, key, 256);
  return 'p' + hex(bits);
}
export async function verifyPin(pin, rec) {
  if (rec && typeof rec.h === 'string' && rec.h.startsWith('p')) return { ok: (await hashPin(pin, rec.salt)) === rec.h, legacy: false };
  const legacy = rec && typeof rec.h === 'string' ? (rec.h.startsWith('s') ? 's' + hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(rec.salt + ':' + pin))) : legacyHash0(rec.salt + ':' + pin)) : '';
  return { ok: legacy === rec.h, legacy: true };
}
export async function migratePin(rec, pin) { const salt = hex(crypto.getRandomValues(new Uint8Array(16))); const h = await hashPin(pin, salt); localStorage.setItem(PINK, JSON.stringify({ salt, h })); }
export const pinRec = () => { try { return JSON.parse(localStorage.getItem(PINK) || 'null'); } catch (e) { return null; } };
