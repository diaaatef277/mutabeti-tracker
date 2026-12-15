/* Small shared helpers (ES module). */
export const KEY = 'mutabeti_v2';
export const $ = s => document.querySelector(s);
export const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const now = () => window.__NOW ? new Date(window.__NOW) : new Date();
export const uid = () => 'i' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
export const mn = v => { const n = Number(String(v == null ? '' : v).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[٫]/g, '.').replace(/[٬\s]/g, '').replace(/^([^,]*),(\d{1,2})$/, '$1.$2').replace(/,/g, '')); return Number.isFinite(n) ? n : 0; };
export const r2 = n => Math.round(n * 100) / 100;

