/* Money calculation helpers (ES module). Pure; no state. */
import { mn, r2 } from './util.js';

export const fm = n => r2(n).toLocaleString('en-US', { maximumFractionDigits: 2 });
export const lineTot = i => r2(mn(i.q == null || i.q === '' ? 1 : i.q) * mn(i.p));
export const itemsSum = a => r2((a || []).reduce((s, i) => s + lineTot(i), 0));
export const loanLeft = l => r2(mn(l.amt) - (l.pays || []).reduce((s, p) => s + mn(p.amt), 0));
