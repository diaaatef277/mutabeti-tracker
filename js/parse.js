/* Receipt text and JSON import parsing (ES module). Pure functions; category matching is injected by app.js. */
import { mn, r2 } from './util.js';

const AD = s => String(s).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/٫/g, '.').replace(/٬/g, '');
const TOTRE = /(اجمالي|إجمالي|الاجمالي|الإجمالي|المجموع|مجموع|total|صافي|net amount|amount due|grand)/i;
const SKIPRE = /(subtotal|sub total|vat|tax|ضريبة|ضريبه|خصم|discount|نقد|cash|change|الباقي|visa|فيزا|رقم الفاتورة|invoice|tel[: ]|هاتف|تليفون|شكرا|thank|الكاشير|cashier)/i;
const NUM = '(\\d+(?:\\.\\d+)?)', CURW = '(?:ج\\.?\\s?م\\.?|جنيه|egp|le|l\\.e\\.?)?';
export function parseText(txt) {
  const items = []; let total = null, date = '';
  String(txt || '').split(/\r?\n/).forEach(raw => {
    let s = AD(raw).replace(/[|_]/g, ' ').replace(/\s+/g, ' ').trim(); if (!s) return;
    const dm = s.match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/) || null; const dm2 = s.match(/(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
    if (dm) { date = dm[1] + '-' + Core.pad(+dm[2]) + '-' + Core.pad(+dm[3]); return; } if (dm2) { date = dm2[3] + '-' + Core.pad(+dm2[2]) + '-' + Core.pad(+dm2[1]); return; }
    if (TOTRE.test(s) && !/sub/i.test(s)) { const m = s.match(new RegExp(NUM + '\\s*' + CURW + '\\s*$', 'i')); if (m) total = mn(m[1]); return; }
    if (SKIPRE.test(s)) return;
    let n = '', q = 1, p = 0, m;
    const parts = s.split(/\t|;|،|,(?=\s*\d)/).map(x => x.trim()).filter(x => x !== '');
    const isN = x => /^\d+(?:\.\d+)?$/.test(x);
    if (parts.length >= 2 && isN(parts[parts.length - 1]) && /[A-Za-z\u0600-\u06FF]/.test(parts[0])) {
      if (parts.length >= 3 && isN(parts[parts.length - 2])) { n = parts.slice(0, -2).join(' '); q = mn(parts[parts.length - 2]); p = mn(parts[parts.length - 1]); } else { n = parts.slice(0, -1).join(' '); p = mn(parts[parts.length - 1]); }
    } else if ((m = s.match(new RegExp('^(.*?)[\\s:–-]+' + NUM + '\\s*[x×*]\\s*' + NUM + '\\s*(?:=\\s*\\d+(?:\\.\\d+)?)?\\s*' + CURW + '$', 'i')))) { n = m[1]; q = mn(m[2]); p = mn(m[3]); }
    else if ((m = s.match(new RegExp('^(.*?)[\\s:–-]*' + NUM + '\\s*' + CURW + '$', 'i')))) { n = m[1]; p = mn(m[2]); }
    else return;
    n = n.replace(/[\s:–-]+$/, '').replace(/^[\s•*·-]+/, '').trim(); if (!/[A-Za-z\u0600-\u06FF]/.test(n) || !(p > 0)) return;
    items.push({ n, q: q > 0 ? q : 1, p });
  });
  return { items, total, date };
}
export function parseJsonImport(text, catKey) {
  let t = String(text || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim(); const a = t.indexOf('{'), b = t.lastIndexOf('}'), a2 = t.indexOf('['), b2 = t.lastIndexOf(']');
  if (a < 0 && a2 >= 0) t = t.slice(a2, b2 + 1); else if (a >= 0 && (a2 < 0 || a < a2)) t = t.slice(a, b + 1);
  const o = JSON.parse(t); const arr = Array.isArray(o) ? o : (o && Array.isArray(o.items) ? o.items : null); if (!arr) throw new Error('no items');
  const items = arr.map(i => { if (!i || typeof i !== 'object') return null; const n = String(i.n || i.name || i.item || '').trim(); const q = i.q != null ? mn(i.q) : i.qty != null ? mn(i.qty) : 1; let p = i.p != null ? mn(i.p) : i.price != null ? mn(i.price) : 0; const tt = i.t != null ? mn(i.t) : i.total != null ? mn(i.total) : 0; if (!(p > 0) && tt > 0) p = r2(tt / (q > 0 ? q : 1)); return n && p > 0 ? { n, q: q > 0 ? q : 1, p } : null; }).filter(Boolean);
  const meta = Array.isArray(o) ? {} : o; let cat = String(meta.cat || meta.category || ''); const ck = catKey ? catKey(cat) : undefined; 
  return { items, total: meta.total != null ? mn(meta.total) : null, date: /^\d{4}-\d{2}-\d{2}$/.test(meta.date || '') ? meta.date : '', store: String(meta.store || meta.merchant || '').slice(0, 80), cat: ck || (cat ? 'c:' + cat : '') };
}
