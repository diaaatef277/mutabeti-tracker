/* Small shared helpers (ES module). */
export const KEY = 'mutabeti_v2';
export const $ = s => document.querySelector(s);
export const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const now = () => window.__NOW ? new Date(window.__NOW) : new Date();
export const uid = () => 'i' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
