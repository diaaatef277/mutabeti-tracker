/*APP*/
import { KEY, $, esc, now, uid, mn, r2 } from './util.js';
import { parseText, parseJsonImport } from './parse.js';
import { fm, lineTot, itemsSum, loanLeft } from './money.js';
import { PINK, hex, hashPin, verifyPin, migratePin, pinRec } from './lock.js';
import { SWSRC, PREFETCH } from './pwa.js';
import { createReport } from './report.js';
import { createLockUI } from './lockui.js';
import { createOcr } from './ocr.js';
import { phSave, phDel, phGet, phAll, phPending, phMarkUp, phObjectUrl, phFmtBytes, phShrink, PH_MAX_EDGE } from './photos.js';
import { mountInbox, unmountInbox } from './inbox-react.js';
import { mountMore, unmountMore } from './more-react.js';
import { mountReview, unmountReview } from './review-react.js';
import { mountGoals, unmountGoals } from './goals-react.js';
import { mountCollection, unmountCollection } from './collection-react.js';
import { mountLearning, unmountLearning } from './learning-react.js';
import { mountTasks, unmountTasks } from './tasks-react.js';
import { mountHabits, unmountHabits } from './habits-react.js';
import { mountWeek, unmountWeek } from './week-react.js';
import { mountCalendar, unmountCalendar } from './calendar-react.js';
import { mountDay, unmountDay } from './day-react.js';
import { mountYearPlan, unmountYearPlan } from './yearplan-react.js';
import { mountDashboard, unmountDashboard } from './dashboard-react.js';
import { mountReport, unmountReport } from './report-react.js';
import { mountMoney, unmountMoney } from './money-react.js';
import { mountSettings, unmountSettings } from './settings-react.js';
import { mountAuth, unmountAuth } from './auth-react.js';
import { mountDetail, unmountDetail } from './detail-react.js';
import { FREQ, CATS, HFREQ, WD, BOOK_GENRES, MOVIE_GENRES, PRIO, PRANK, prioOf, COURSE_CATS, PLATFORMS, CAT_DEFAULTS, CAT_LABEL, catGroup, catArr, STAT, RATING, YEARS, CF, T, DEFAULTS } from './data.js';
(() => {
  const C = Core;

  function catList(g) { const c = state.settings.cats; return (c && Array.isArray(c[g])) ? c[g] : CAT_DEFAULTS[g]; }
  function syncCats() { state.items.forEach(i => { if (i.type === 'task' && i.prio !== 'h' && i.prio !== 'm' && i.prio !== 'l') i.prio = 'm'; }); for (const g of ['book', 'movie', 'course', 'platform']) { const a = catArr[g]; a.length = 0; if (g === 'course' || g === 'platform') a.push(['', '—']); catList(g).forEach(x => a.push([x, x])); } }

  // Per-record edit times. A record gets its ut the first time it is edited on this device; records never edited
  // since this build carry no ut, which the merge treats as older than any record that has one.
  const utOf = x => Number(x && x.ut) || 0;
  const utSeen = new Map();
  function stampEdits() {
    const t = Date.now(), mark = (rec, key) => {
      if (!rec || !rec.id) return;
      const sig = JSON.stringify(rec), prev = utSeen.get(key);
      if (prev === undefined) { utSeen.set(key, sig); return; }
      if (prev !== sig) { rec.ut = t; utSeen.set(key, JSON.stringify(rec)); }
    };
    state.items.forEach(it => mark(it, 'i:' + it.id));
    ((state.settings && state.settings.goals) || []).forEach(g => mark(g, 'g:' + g.id));
  }
  const loadInfo = { corrupt: false, dropped: 0 };
  let state = load();
  let saveFailed = false; // a save that failed leaves the change in memory only; the app says so until a save works again
  // Prime the edit-time cache from what was loaded, so the first real edit is stamped rather than mistaken for the baseline.
  try { state.items.forEach(it => utSeen.set('i:' + it.id, JSON.stringify(it))); ((state.settings && state.settings.goals) || []).forEach(g => utSeen.set('g:' + g.id, JSON.stringify(g))); } catch (e) { }
  let memoryOnly = false;
  function backupRaw(raw, suf) { try { localStorage.setItem(KEY + suf, raw); } catch (e) { } }
  const hasKey = suf => { try { return !!localStorage.getItem(KEY + suf); } catch (e) { return false; } };
  const hasPrev = () => hasKey('_prev');
  const hasRawBk = () => hasKey('_corrupt') || hasKey('_dropped');
  function load() {
    let raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { }
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed && Number(parsed.v) > 2) backupRaw(raw, '_newer');
        const before = Array.isArray(parsed && parsed.items) ? parsed.items.length : 0;
        const v = C.validate(parsed);
        if (v) {
          loadInfo.dropped = Math.max(0, before - v.items.length);
          if (loadInfo.dropped) backupRaw(raw, '_dropped');
          return v;
        }
      } catch (e) { }
      loadInfo.corrupt = true; backupRaw(raw, '_corrupt');
    }
    return { v: 2, items: [], log: [], settings: { name: '', views: {} }, fresh: true };
  }
  function recoveryBanner() {
    if (!loadInfo.corrupt && !loadInfo.dropped) return '';
    return `<div class="bk"><span style="font-size:22px">⚠️</span><b>${loadInfo.corrupt ? 'البيانات المحفوظة كانت تالفة واتحفظت نسخة منها' : 'اتشال ' + loadInfo.dropped + ' عنصر تالف عند التحميل، واتحفظت نسخة كاملة قبل التنضيف'}</b><button class="btn pri sm" data-act="dlraw">تنزيل النسخة المحفوظة</button><button class="btn sm" data-act="dismissraw">تمام</button></div>`;
  }
  function toastUndo(msg, undo) {
    const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.setAttribute('aria-live', 'polite'); t.setAttribute('aria-atomic', 'true'); t.appendChild(document.createTextNode(msg + ' '));
    const b = document.createElement('button'); b.className = 'btn sm'; b.textContent = 'تراجع'; b.style.marginInlineStart = '8px';
    b.onclick = () => { t.remove(); undo(); }; t.appendChild(b); document.body.appendChild(t); setTimeout(() => t.remove(), 6000);
  }
  let dataRevision = 0;
  const summaryCache = new Map();
  function save() {
    dataRevision++; summaryCache.clear();
    pruneTombstones();
    stampEdits();
    const json = JSON.stringify(state);
    let saved = false;
    try { try { localStorage.setItem(KEY, json); try { snapTake(json); } catch (e3) { } saved = true; } finally { try { syncDirty(); } catch (e2) { } } }
    catch (e) { }
    if (saved) { if (saveFailed) { saveFailed = false; saveBanner(); } }
    else if (!saveFailed) { saveFailed = true; saveBanner(); }
  }
  // A failed save keeps the change in memory only, so it is a standing state on screen, not a toast that vanishes.
  // The bar lives outside #view so it stays up on every screen, and it clears itself once a save works again.
  function saveBanner() {
    let el = document.getElementById('savefail');
    if (!saveFailed) { if (el) el.remove(); return; }
    if (!el) {
      el = document.createElement('div'); el.id = 'savefail'; el.setAttribute('role', 'alert'); el.setAttribute('aria-live', 'assertive');
      el.style.cssText = 'position:fixed;bottom:calc(96px + env(safe-area-inset-bottom));inset-inline:0;margin:auto;width:min(92vw,520px);z-index:66;background:var(--bg,#fff);border:1px solid var(--warn,#b26a00);color:var(--warn,#8a4d00);border-radius:14px;padding:10px 12px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;box-shadow:0 8px 28px rgba(0,0,0,.18)';
      document.body.appendChild(el);
    }
    const msg = X('مش قادر أحفظ على الجهاز، التعديلات الجديدة في الذاكرة بس. نزّل نسخة احتياطية قبل ما تقفل.', 'Cannot save on this device. New changes are in memory only. Download a backup before you close.');
    el.innerHTML = '<span style="font-size:20px">⚠️</span><b style="flex:1;min-width:150px;font-size:14px;line-height:1.4">' + esc(msg) + '</b><button class="btn pri sm" data-act="export">' + esc(X('تنزيل نسخة', 'Download a copy')) + '</button><button class="btn sm" data-act="saveretry">' + esc(X('حاول تاني', 'Try again')) + '</button>';
    try { try { localStorage.setItem(KEY, json); try { snapTake(json); } catch (e3) { } } finally { try { syncDirty(); } catch (e2) { } } }
    catch (e) {
      // Out of space: the automatic snapshots are ours to lose, the data is not. Free them and try the data once more.
      let ok = false;
      try { localStorage.removeItem(SNAPKEY); localStorage.setItem(KEY, json); ok = true; } catch (e2) { }
      if (ok) { try { syncDirty(); } catch (e3) { } }
      else if (!memoryOnly) { memoryOnly = true; toast('تعذّر الحفظ (المساحة ممتلئة أو التخزين مقفول)، اعمل نسخة احتياطية'); }
    }
  }
  // Closing with unsaved changes asks first, so a memory-only session is not lost by accident.
  window.addEventListener('beforeunload', e => { if (saveFailed) { e.preventDefault(); e.returnValue = ''; } });
  // Rolling automatic snapshots kept on this device. They live under their own key, outside the data key and outside the sync protocol, so a bad import, a wrong wipe or a bug stays recoverable while offline or signed out.
  const SNAPKEY = KEY + '_snaps', SNAP_GAP = 15 * 60000, SNAP_MAX = 6, SNAP_BYTES = 1600000;
  function snapList() { try { const v = JSON.parse(localStorage.getItem(SNAPKEY) || '[]'); return Array.isArray(v) ? v.filter(x => x && x.t && typeof x.j === 'string') : []; } catch (e) { return []; } }
  function snapTake(json) {
    try {
      const l = snapList(), now = Date.now();
      if (l.length && now - l[0].t < SNAP_GAP) return;
      if (l.length && l[0].j === json) return;
      l.unshift({ t: now, j: json });
      let s = JSON.stringify(l);
      // Snapshots share the device's storage with the data itself, so they are also capped against the size of that data:
      // never more than half as much again as the state they protect, so a full device costs the newest history first.
      const share = Math.max(200000, Math.min(SNAP_BYTES, Math.round(json.length * 1.5)));
      while (l.length > 1 && (l.length > SNAP_MAX || s.length > share)) { l.pop(); s = JSON.stringify(l); }
      localStorage.setItem(SNAPKEY, s);
    } catch (e) { }
  }
  function snapWhen(t) { const d = new Date(t), lg = isEn() ? 'en-US' : 'ar-EG-u-nu-latn'; return d.toLocaleDateString(lg, { day: 'numeric', month: 'short' }) + ' · ' + d.toLocaleTimeString(lg, { hour: '2-digit', minute: '2-digit' }); }
  function snapRestore(i) {
    const s = snapList()[i]; if (!s) return;
    let v = null; try { v = C.validate(JSON.parse(s.j)); } catch (e) { }
    if (!v) { toast(X('النسخة دي مش صالحة', 'That snapshot is not valid')); return; }
    const before = state;
    try { localStorage.setItem(KEY + '_prev', JSON.stringify(state)); } catch (e) { }
    // A restore, and its undo, replace the whole state, so they are announced like an import or a cloud restore:
    // a tab holding unsaved review text drops it instead of saving it over the restored data.
    rvForget(); rvMarkReplace(); state = v; save(); render();
    toastUndo(X('اترجعت النسخة', 'Snapshot restored'), () => { rvForget(); rvMarkReplace(); state = before; save(); render(); });
  }
  function toast(m) { const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.setAttribute('aria-live', 'polite'); t.setAttribute('aria-atomic', 'true'); t.textContent = m; document.body.appendChild(t); setTimeout(() => t.remove(), 2600); }

  const find = id => state.items.find(i => i.id === id);
  const ofType = t => state.items.filter(i => i.type === t);
  const viewOf = t => (state.settings.views && state.settings.views[t]) || (t === 'plan' ? 'list' : 'gallery');
  const statusLabel = (it) => { const s = C.statusOf(it); const m = (STAT[it.type] || []).find(x => x[0] === s); return m ? m[1] : ''; };

  // ---------- covers ----------
  const hue = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
  const grad = it => { const h = hue(it.title + it.type); return `linear-gradient(135deg,hsl(${h},58%,52%),hsl(${(h + 45) % 360},60%,34%))`; };
  const coverUrl = it => it.cover || (it.type === 'book' && it.isbn ? `https://covers.openlibrary.org/b/isbn/${encodeURIComponent(it.isbn.replace(/[^0-9Xx]/g, ''))}-L.jpg?default=false` : '');
  const safeSrc = u => /^(https?:|data:image\/)/i.test(u) ? u : '';
  function coverEl(it, cls) {
    const u = safeSrc(coverUrl(it));
    return `<div class="cov ${cls || ''}" style="--g:${grad(it)}"><div class="ph"><b>${esc(it.icon || T[it.type].icon)}</b>${esc(it.title)}</div>${u ? `<img src="${esc(u)}" alt="" loading="lazy" onerror="this.remove()">` : ''}</div>`;
  }

  // ---------- helpers for text ----------
  const dfmt = (s, o) => s ? C.parse(s).toLocaleDateString(state.settings.lang === 'en' ? 'en-US' : 'ar-EG-u-nu-latn', o || { day: 'numeric', month: 'short' }) : '';

  // Dates are typed and shown as dd/mm/yyyy everywhere. Storage stays ISO (yyyy-mm-dd),
  // so nothing that reads state or syncs changes shape.
  const dmyOf = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso == null ? '' : iso)); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; };
  const isoOfDmy = txt => {
    const s = String(txt == null ? '' : txt).trim(); if (!s) return '';
    let y, mo, d, m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
    if (m) { y = +m[1]; mo = +m[2]; d = +m[3]; }
    else {
      m = /^(\d{1,2})[\/\-.]{1}(\d{1,2})[\/\-.]{1}(\d{2}|\d{4})$/.exec(s);
      if (!m) return null;
      d = +m[1]; mo = +m[2]; y = +m[3]; if (y < 100) y += 2000;
    }
    if (!(y >= 1900 && y <= 2200) || !(mo >= 1 && mo <= 12) || !(d >= 1 && d <= 31)) return null;
    const dt = new Date(y, mo - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
    return y + '-' + String(mo).padStart(2, '0') + '-' + String(d).padStart(2, '0');
  };
  // A date field is his own dd/mm/yyyy text box with a small calendar button beside it. He types digits and the
  // slashes come in as he types; the button opens the device's own date picker, and a date chosen there lands in the
  // same box as dd/mm/yyyy. The date input under the box is never drawn, so no device or locale can put 12/24/2026
  // on the screen, and it still holds the ISO value everything else reads and saves. The date is committed when he
  // leaves the field, never while he is typing.
  // The placeholder is marked with its own class. It used to be "empty", which is the class the app's empty states use,
  // and their padding made an empty date field twice as tall as the inputs beside it until a date was picked.
  const CAL_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 11h18"/></svg>';
  // The field is his dd/mm/yyyy box with the device's own date input over it, transparent and tappable, so the OS opens its picker
  // with no script in the path. The typed field beside it keeps working; the input is never drawn, so no device
  // format can show through.
  // req: the date this field holds is required (a record's own date), so it has no clear control and Save refuses an
  // empty value instead of falling back to today. Optional dates (a task due date, a first installment) can be cleared.
  const dmyField = (attr, iso, req) => `<span class="dtwrap${iso ? ' hasval' : ''}"><input class="dttext${iso ? '' : ' ph'}" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" placeholder="dd/mm/yyyy" aria-label="dd/mm/yyyy" value="${esc(dmyOf(iso))}">${req ? '' : `<button type="button" class="dtclear" aria-label="${X('امسح التاريخ', 'Clear date')}" tabindex="-1">×</button>`}<span class="dtcalico" aria-hidden="true">${CAL_ICON}</span><input ${attr} type="date" class="dtnative" value="${esc(iso || '')}" aria-label="dd/mm/yyyy"></span>`;
  const dtSync = el => {
    const w = el && el.closest ? el.closest('.dtwrap') : null, t = w ? w.querySelector('.dttext') : null; if (!t) return;
    const v = dmyOf(el.value); t.value = v; t.classList.toggle('ph', !v); w.classList.toggle('hasval', !!v);
  };
  // The money draft keeps its own copy of its date (mx.draft.d) and only ever heard about input events, so a picker
  // that reported a date and then put the old one back without firing anything left that copy on a date nobody could
  // see: leaving the field put his box back in step with the device input, the draft did not move, and Save writes the
  // draft. Every place the box is put back in step now moves the draft with it, so the date on screen is the date that
  // gets written. A half-typed segment reports null, which is not a date, so it leaves the draft's date alone.
  const dtDraftSync = el => {
    const k = el && el.dataset ? el.dataset.mxi : null;
    if (k !== 'dd' || !mx.draft) return;
    const v = dateVal(el);
    if (v === null || mx.draft.d === v) return;
    mx.draft.d = v; updDraft();
  };
  // Digits in, slashes out: 15122026 and 15/12/2026 both come out as 15/12/2026. Arabic-Indic and Persian digits are
  // the same digits, so an Arabic keyboard or a pasted date types the same way instead of losing its digits.
  const dmyDigits = s => String(s == null ? '' : s)
    .replace(/[\u0660-\u0669]/g, c => String(c.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, c => String(c.charCodeAt(0) - 0x06F0));
  const dmyMask = s => {
    const n = dmyDigits(s).replace(/\D/g, '').slice(0, 8);
    return n.length <= 2 ? n : n.length <= 4 ? n.slice(0, 2) + '/' + n.slice(2) : n.slice(0, 2) + '/' + n.slice(2, 4) + '/' + n.slice(4);
  };
  // A native date input holds '' or yyyy-mm-dd, and goes empty with validity.badInput set when one segment is
  // half-typed or deleted. That is not the user clearing the date, so it returns null (a bad date the caller
  // refuses) and never '' (which callers read as a deliberate clear and would save over the stored date).
  const dateVal = sel => {
    const el = typeof sel === 'string' ? $(sel) : sel; if (!el) return '';
    if (el.validity && el.validity.badInput) return null;
    const v = String(el.value == null ? '' : el.value).trim(); if (!v) return '';
    return /^\d{4}-\d{2}-\d{2}$/.test(v) && isoOfDmy(v) ? v : null;
  };
  const badDate = () => toast(X('التاريخ لازم يكون يوم/شهر/سنة', 'Date must be dd/mm/yyyy'));
  const stars = n => n ? `<span class="stars">${'★'.repeat(n)}</span>` : '';
  const pct = it => Math.round(C.progress(it) * 100);
  const bar = it => `<div class="bar ${pct(it) >= 100 ? 'ok' : ''}"><i style="width:${pct(it)}%"></i></div>`;
  function subParts(it) {
    const d = now(); const p = [];
    if (it.type === 'book') { const pg = C.num(it.pages) ? `${C.num(it.read)}/${C.num(it.pages)} ` + (isEn() ? 'p' : 'ص') : null; if (isEn()) { if (pg) p.push(['text', pg]); if (it.author) p.push(['text', it.author]); } else { if (it.author) p.push(['text', it.author]); if (pg) p.push(['text', pg]); } }
    if (it.type === 'movie') { if (it.year) p.push(['text', it.year]); if (it.rating) p.push(['stars', +it.rating]); }
    if (it.type === 'playlist') { p.push(['text', `باقي ${C.remaining(it)} من ${C.num(it.total)}`]); }
    if (it.type === 'cert') { const dl = C.daysLeft(it.date, d); if (dl != null) p.push(['text', dl > 0 ? `باقي ${dl} يوم` : dl === 0 ? 'الامتحان النهارده' : 'عدّى']); p.push(['text', `${pct(it)}%`]); }
    if (it.type === 'plan') { if (it.date) p.push(['text', dfmt(it.date)]); if (it.place) p.push(['text', it.place]); }
    if ((it.type === 'cert' || it.type === 'playlist')) {
      if (it.instr) p.push(['text', '👤 ' + it.instr]);
      if (it.sdate || it.edate) p.push(['text', '📆 ' + (it.sdate ? dfmt(it.sdate) : '…') + ' ← ' + (it.edate ? dfmt(it.edate) : '…')]);
      if (it.platform) p.unshift(['text', '🌐 ' + it.platform]);
    }
    const m = [];
    for (const x of p) {
      if (!m.length) { m.push(x.slice()); continue; }
      const prev = m[m.length - 1];
      if (x[0] === 'text' && prev[0] === 'text') prev[1] += ' · ' + x[1];
      else if (x[0] === 'stars' && prev[0] === 'text') { prev[1] += ' · '; m.push(x); }
      else if (x[0] === 'text' && prev[0] === 'stars') m.push(['text', ' · ' + x[1]]);
      else m.push(x);
    }
    return m;
  }
  function sub(it) { return subParts(it).map(x => x[0] === 'stars' ? stars(x[1]) : esc(x[1])).join(''); }
  function card(it) {
    const showBar = ['book', 'playlist', 'cert'].includes(it.type);
    return `<a class="card" href="#/item/${it.id}">${coverEl(it)}<div class="meta"><div class="nm">${esc(it.title)}</div><div class="muted">${sub(it)}</div>${showBar ? bar(it) : ''}</div></a>`;
  }
  function miniCard(it) {
    return `<a class="card" href="#/item/${it.id}">${coverEl(it)}<div class="meta"><div class="nm">${esc(it.title)}</div><div class="muted">${sub(it)}</div></div></a>`;
  }
  function rowItem(it) {
    return `<a class="row" href="#/item/${it.id}"><div style="width:40px;flex:none">${coverEl(it)}</div><div class="t"><b>${esc(it.title)}</b><span class="muted">${sub(it)}</span></div><span class="chip">${esc(statusLabel(it))}</span></a>`;
  }
  const subPct = t => { const l = t.todos || []; return l.length ? Math.round(l.filter(x => x.d).length / l.length * 100) : null; };
  const subChip = t => { const p = subPct(t); if (p == null) return ''; const l = t.todos; return `<span class="sp" title="${p}%"><span class="chip ${p >= 100 ? 'ok' : 'ac'}">${l.filter(x => x.d).length}/${l.length} · ${p}%</span><span class="bar ${p >= 100 ? 'ok' : ''}"><i style="width:${p}%"></i></span></span>`; };
  const subtaskChip = t => { const a = Array.isArray(t.subtasks) ? t.subtasks : []; if (!a.length) return ''; const n = a.filter(x => x.done).length, p = Math.round(n / a.length * 100); return `<span class="chip ${p === 100 ? 'ok' : 'ac'}" title="المهام الفرعية المستقلة">🧩 ${n}/${a.length}</span>`; };
  const rowActs = id => `<span class="ra"><button class="ib2" data-act="redit" data-id="${id}" aria-label="تعديل">✏️</button><button class="ib2" data-act="rdel" data-id="${id}" aria-label="حذف">🗑</button></span>`;
  // The tick answers for today whatever day the screen is showing, because today is the only day a completion is
  // recorded on. Under another day's chip it says so, so the control names the day it writes.
  // The tooltip is the same word as the label, so it is translated wherever the label is and no Arabic reaches the
  // English screen through an attribute.
  const tickDay = lab => (lab ? `<span class="ckday" title="${lab}">${lab}</span>` : '');
  const taskRow = (t, d, lab) => {
    const done = C.isDone(t, d), st = C.streak(t, d);
    return `<div class="row ${done ? 'done' : ''}"><button class="ck ${done ? 'on' : ''}" data-act="tick" data-id="${t.id}" aria-label="تم">${done ? '✓' : ''}</button>${tickDay(lab)}<div class="t"><a href="#/item/${t.id}"><i class="pd p-${prioOf(t)}" title="${prioOf(t)}"></i>${esc(t.title)}</a><span class="muted">${esc((FREQ.find(f => f[0] === t.freq) || FREQ[0])[1])}${t.cat ? ' · ' + esc(t.cat) : ''}${t.freq === 'once' && t.due ? ' · ' + dfmt(t.due) : ''}</span></div>${subChip(t)}${subtaskChip(t)}${st ? `<span class="chip warn">🔥 ${st}</span>` : ''}${rowActs(t.id)}</div>`;
  };

  // ---------- views ----------
  function periodData(d) {
    const r = state.settings.rng || 'day', off = state.settings.roff || 0; const R = rangeOf(r, off, d);
    const logs = state.log.filter(l => inR(l.d, R));
    const typeOf = id => { const x = find(id); return x ? x.type : ''; };
    const tk = logs.filter(l => l.k !== 'p' && l.k !== 'b' && typeOf(l.id) === 'task').length;
    const hb = logs.filter(l => l.k !== 'p' && l.k !== 'b' && typeOf(l.id) === 'habit').length;
    const focus = logs.filter(l => l.k === 'p' && l.kind !== 'break').reduce((a, l) => a + C.num(l.m), 0);
    const fin = t => state.items.filter(i => t.includes(i.type) && isFin(i) && inR(i.doneDate, R)).length;
    const bks = fin(['book']), crs = fin(['cert', 'playlist']), mv = fin(['movie']);
    const due = ofType('task').filter(t => t.freq === 'once' && inR(t.due, R));
    const dueDone = due.filter(t => t.done && t.done.once).length;
    const exams = ofType('cert').filter(c => inR(c.date, R));
    const dayIdx = {}; state.log.forEach(l => { if (l.k !== 'p' && l.k !== 'b') dayIdx[l.d] = (dayIdx[l.d] || 0) + 1; });
    const max = Math.max(1, ...R.bk.map(b => b[2].reduce((a, x) => a + (dayIdx[x] || 0), 0)));
    const bars = R.bk.map(b => { const n = b[2].reduce((a, x) => a + (dayIdx[x] || 0), 0); return { n, h: Math.round(n / max * 100), lb: b[1] }; });
    const finItems = state.items.filter(i => ['book', 'movie', 'cert', 'playlist'].includes(i.type) && isFin(i) && inR(i.doneDate, R));
    return {
      r, off, label: R.label, rng: RNG, prevArrow: isEn() ? '←' : '→', nextArrow: isEn() ? '→' : '←',
      cells: [[tk, 'مهام اتنفذت', 'ps-tasks'], [hb, 'عادات اتعملت', 'ps-habits'], [dueDone + '/' + due.length, 'مهام ميعادها في الفترة', 'ps-due'], [Math.round(focus / 6) / 10 + ' س', 'وقت مذاكرة', 'ps-focus'], [bks, 'كتب خلصتها', 'ps-books'], [crs, 'كورسات وشهادات خلصتها', 'ps-courses'], [mv, 'أفلام شفتها', 'ps-movies'], [exams.length, 'امتحانات في الفترة', 'ps-exams']].map(([n, l, id]) => ({ n, l, id })),
      bars,
      due: due.map(t => taskVM(t, d)),
      exams: exams.map(itemVM),
      fin: finItems.map(itemVM)
    };
  }
  function mxMiniData() {
    const e = state.exp; if (!e || !(e.inc || []).length && !(e.tx || []).length && !(e.loans || []).length) return null;
    const k = mkey(now()), c = mxCalc(k), al = mxAlertItems(k);
    return { neg: c.bal < 0, label: X('الباقي من مرتب الشهر', "Left from this month's salary"), bal: fm(c.bal), cur: cur(), res: mxResText(c), alerts: al.slice(0, 2).map(x => ({ l: x.l, icon: x.l === 'bad' ? '🔴' : '🟠', t: x.t })) };
  }
  function dashboardData() {
    const d = now(); const isDay = (state.settings.rng || 'day') === 'day' && !(state.settings.roff || 0);
    const hr = d.getHours();
    const greet = hr < 12 ? X('صباح الخير','Good morning') : hr < 18 ? X('نهارك سعيد','Good afternoon') : X('مساء الخير','Good evening');
    const today = ofType('task').filter(t => C.showsToday(t, d));
    const over = ofType('task').filter(t => t.freq === 'once' && t.due && t.due < C.ymd(d) && !(t.done && t.done.once)).sort((a, b) => PRANK[prioOf(a)] - PRANK[prioOf(b)]);
    const dhabs = ofType('habit');
    const done = today.filter(t => C.isDone(t, d)).length;
    const p = today.length ? Math.round(done / today.length * 100) : 0;
    const act = C.activity(state, d, 14);
    const week = C.activity(state, d, 7).reduce((a, b) => a + b.n, 0);
    const certs = ofType('cert').filter(c => c.date && C.daysLeft(c.date, d) >= 0 && c.status !== 'passed').sort((a, b) => a.date < b.date ? -1 : 1);
    const near = certs[0];
    const cont = [...ofType('book').filter(b => b.status === 'reading'), ...ofType('playlist').filter(x => C.statusOf(x) === 'going'), ...ofType('movie').filter(m => m.status === 'want').slice(0, 4), ...ofType('book').filter(b => b.status === 'want').slice(0, 3)];
    const plans = ofType('plan').filter(x => x.status !== 'done' && x.date && C.daysLeft(x.date, d) >= 0 && C.daysLeft(x.date, d) <= 30).sort((a, b) => a.date < b.date ? -1 : 1).slice(0, 4);
    const nm = state.settings.name ? ' ' + state.settings.name : '';
    const heatCls = n => n >= 5 ? 'l3' : n >= 3 ? 'l2' : n >= 1 ? 'l1' : '';
    const favs = state.items.filter(i => i.fav && i.type !== 'task');
    const gs = goalsList().filter(g => String(g.year) === String(now().getFullYear()));
    const alerts = [];
    state.items.forEach(it => {
      if (!isCourse(it)) return;
      const bd = behindDays(it, d);
      if (bd > 0) alerts.push({ id: it.id, icon: '⏰', title: it.title, muted: X('متأخر عن الخطة ','Behind plan ') + bd + X(' يوم',' days') });
      if (it.type === 'cert' && it.expiry) { const dl = C.daysLeft(it.expiry, d); if (dl != null && dl <= 90) alerts.push({ id: it.id, icon: '🔔', title: it.code || it.title, muted: dl < 0 ? X('الشهادة انتهت، جدّدها','Certificate expired, renew it') : dl === 0 ? X('الشهادة بتنتهي النهارده','Certificate expires today') : X('الشهادة بتنتهي بعد ','Certificate expires in ') + dl + X(' يوم، جدّدها',' days, renew it') }); }
    });
    let backup = null;
    { const st2 = state.settings; const snoozed = st2.bkSnooze && st2.bkSnooze > Date.now(); const age = st2.lastBackup ? (Date.now() - st2.lastBackup) / 864e5 : null; if (state.items.length && !snoozed && !(age != null && age < 7)) backup = age == null ? X('لسه معملتش نسخة احتياطية، اعملها دلوقتي عشان بياناتك ما تضيعش','No backup yet. Make one now so your data is safe') : X('عدّى أكتر من أسبوع على آخر نسخة احتياطية','More than a week since the last backup'); }
    return {
      bannerTitle: greet + nm + ' 👋', bannerDate: dfmt(C.ymd(d), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
      isDay,
      recovery: loadInfo.corrupt ? X('البيانات المحفوظة كانت تالفة واتحفظت نسخة منها','The saved data was corrupt and a copy was kept') : (loadInfo.dropped ? X('اتشال ','removed') + loadInfo.dropped + X(' عنصر تالف عند التحميل، واتحفظت نسخة كاملة قبل التنضيف','A corrupt item was found on load, and a full copy was saved before cleanup') : null),
      backup,
      alerts,
      ring: { p, text: done + '/' + today.length },
      weekN: week, streakN: C.maxStreak(state, d),
      examN: near ? C.daysLeft(near.date, d) : '—', examLabel: near ? X('يوم على ','days until ') + (near.code || near.title) : X('مفيش امتحان قريب','No exam coming up'),
      over: over.map(t => taskVM(t, d)),
      today: today.slice().sort((a, b) => C.isDone(a, d) - C.isDone(b, d)).slice(0, 10).map(t => taskVM(t, d)),
      habits: dhabs.map(h => habitVM(h, d)),
      goalsHeaderOnly: !gs.length, goals: gs.slice(0, 4).map(goalRowData),
      period: periodData(d),
      favs: favs.map(itemVM),
      cont: cont.map(itemVM),
      playlists: ofType('playlist').filter(x => C.statusOf(x) !== 'done').slice(0, 4).map(itemVM),
      certs: certs.slice(0, 4).map(c => { const tp = C.topicsPerDay(c, d); return { id: c.id, code: c.code || c.title, title: c.title, pct: pct(c), muted: X(X('باقي ','remaining'),'remaining ') + C.daysLeft(c.date, d) + X(' يوم · ',' days · ') + pct(c) + '% ' + (tp ? '· ' + tp + ' ' + X('موضوع', 'topics') + '/' + X('يوم', 'days') : '') }; }),
      plans: plans.map(itemVM),
      heat: act.map(a => ({ cls: heatCls(a.n), title: a.d + ': ' + a.n })),
      showEmpty: state.items.length === 0,
      mx: mxMiniData()
    };
  }
  function dashboard() {
    const d = now(); const hr = d.getHours(); const isDay = (state.settings.rng || 'day') === 'day' && !(state.settings.roff || 0);
    const greet = hr < 12 ? X('صباح الخير','Good morning') : hr < 18 ? X('نهارك سعيد','Good afternoon') : X('مساء الخير','Good evening');
    const today = ofType('task').filter(t => C.showsToday(t, d));
    const over = ofType('task').filter(t => t.freq === 'once' && t.due && t.due < C.ymd(d) && !(t.done && t.done.once)).sort((a, b) => PRANK[prioOf(a)] - PRANK[prioOf(b)]);
    const dhabs = ofType('habit');
    const done = today.filter(t => C.isDone(t, d)).length;
    const p = today.length ? Math.round(done / today.length * 100) : 0;
    const act = C.activity(state, d, 14);
    const week = C.activity(state, d, 7).reduce((a, b) => a + b.n, 0);
    const certs = ofType('cert').filter(c => c.date && C.daysLeft(c.date, d) >= 0 && c.status !== 'passed').sort((a, b) => a.date < b.date ? -1 : 1);
    const near = certs[0];
    const cont = [...ofType('book').filter(b => b.status === 'reading'), ...ofType('playlist').filter(x => C.statusOf(x) === 'going'), ...ofType('movie').filter(m => m.status === 'want').slice(0, 4), ...ofType('book').filter(b => b.status === 'want').slice(0, 3)];
    const plans = ofType('plan').filter(x => x.status !== 'done' && x.date && C.daysLeft(x.date, d) >= 0 && C.daysLeft(x.date, d) <= 30).sort((a, b) => a.date < b.date ? -1 : 1).slice(0, 4);
    const nm = state.settings.name ? ' ' + esc(state.settings.name) : '';
    const heatCls = n => n >= 5 ? 'l3' : n >= 3 ? 'l2' : n >= 1 ? 'l1' : '';
    const favs = state.items.filter(i => i.fav && i.type !== 'task');
    return `<div class="banner"><div class="pg-head"><div class="pg-title"><h1>${greet}${nm} 👋</h1><p class="pg-sub">${dfmt(C.ymd(d), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p></div></div>
    <div class="acts2"><button class="btn pri" data-act="add" data-t="task">＋ ${X('مهمة', 'Task')}</button><button class="btn" data-act="add" data-t="book">＋ ${X('كتاب', 'Book')}</button><button class="btn" data-act="add" data-t="movie">＋ ${X('فيلم', 'Movie')}</button><button class="btn" data-act="add" data-t="plan">＋ ${X('خطة', 'Plan')}</button><button class="btn" data-act="add">＋ ${X('حاجة تانية', 'Something else')}</button></div>
    <div class="gs"><input type="search" id="gq" placeholder="${X('🔎 دوّر في كل حاجة (مهام، كتب، شهادات، مصاريف، طلبات...)', '🔎 Search everything (tasks, books, certificates, expenses, errands...)')}"></div><div id="gres"></div><div class="qa" style="margin-top:10px"><input id="inbox-quick" maxlength="240" placeholder="${X('📥 التقط فكرة أو حاجة بسرعة…', '📥 Capture a thought or task quickly…')}"><button class="btn" data-act="inboxAddQuick">＋</button></div></div>
    ${recoveryBanner()}${bkBanner()}
    ${alertsBox(d)}
    ${isDay ? `<div class="grid g4" style="margin-top:14px">
     <div class="box stat"><div class="ring" style="--p:${p}"><i>${p}%</i></div><div><div class="n" id="st-today">${done}/${today.length}</div><div class="muted">${X('مهام النهارده', 'Today\'s tasks')}</div></div></div>
     <div class="box stat"><div class="emo">⚡</div><div><div class="n" id="st-week">${week}</div><div class="muted">${X('إنجازات آخر 7 أيام', 'Completions in the last 7 days')}</div></div></div>
     <div class="box stat"><div class="emo">🔥</div><div><div class="n" id="st-streak">${C.maxStreak(state, d)}</div><div class="muted">${X('أطول سلسلة التزام', 'Longest streak')}</div></div></div>
     <div class="box stat"><div class="emo">🎓</div><div><div class="n" id="st-exam">${near ? C.daysLeft(near.date, d) : '—'}</div><div class="muted">${near ? X('يوم على ','days until ') + esc(near.code || near.title) : X('مفيش امتحان قريب','No exam coming up')}</div></div></div>
    </div>` : ''}
    ${over.length ? `<h2>⚠️ ${X('مهام متأخرة', 'Overdue tasks')}</h2><div class="box warn-b list mobrow">${over.map(t => taskRow(t, d)).join('')}</div>` : ''}
    ${isDay ? `<h2>✅ ${X('مهام النهارده', 'Today\'s tasks')} <small><a href="#/tasks">${X('الكل', 'All')}</a> · <a href="#/calendar">${X('التقويم', 'Calendar')}</a> · <a href="#/day">🕒 ${X('جدول اليوم', 'Day schedule')}</a></small></h2>
    <div class="box list mobrow">${today.length ? today.slice().sort((a, b) => C.isDone(a, d) - C.isDone(b, d)).slice(0, 10).map(t => taskRow(t, d)).join('') : '<div class="empty"><b>🌿</b>' + X('مفيش مهام النهارده. أضف مهمة بزر +','No tasks today. Add one with the + button') + '</div>'}</div>` : `<p class="muted"><a href="#/tasks" style="color:var(--ac)">✅ ${X('كل المهام','All tasks')}</a></p>`}
    ${dhabs.length ? `<h2>🔁 ${X('العادات', 'Habits')} <small><a href="#/habits">${X('الكل', 'All')}</a></small></h2><div class="box list mobrow">${dhabs.map(h => habitRow(h, d)).join('')}</div>` : ''}
    ${goalsBox()}
    ${periodBox(d)}
    ${favs.length ? `<h2>⭐ ${X('المفضلة', 'Favorites')}</h2><div class="shelf">${favs.map(it => miniCard(it)).join('')}</div>` : ''}
    ${cont.length ? `<h2>📖 ${X('كمّل من حيث وقفت', 'Continue where you left off')}</h2><div class="shelf">${cont.map(it => miniCard(it)).join('')}</div>` : ''}
    ${ofType('playlist').filter(x => C.statusOf(x) !== 'done').length ? `<h2>▶️ ${X('البلاي ليست', 'Playlists')} <small><a href="#/learning">${X('الكل', 'All')}</a></small></h2><div class="box list">${ofType('playlist').filter(x => C.statusOf(x) !== 'done').slice(0, 4).map(playRow).join('')}</div>` : ''}
    ${certs.length ? `<h2>🎓 ${X('العد التنازلي للامتحانات','Exam countdown')}</h2><div class="grid g2">${certs.slice(0, 4).map(c => { const tp = C.topicsPerDay(c, d); return `<a class="box" href="#/item/${c.id}"><b>${esc(c.code || c.title)}</b> <span class="muted">${esc(c.title)}</span><div style="margin:6px 0">${bar(c)}</div><span class="muted">${X('باقي','remaining')} ${C.daysLeft(c.date, d)} ${X('يوم','days')} · ${pct(c)}% ${tp ? '· ' + tp + ' ' + X('موضوع','topics') + '/' + X('يوم','days') : ''}</span></a>`; }).join('')}</div>` : ''}
    ${plans.length ? `<h2>🗺️ ${X('قريب', 'Coming up')} <small><a href="#/plans">${X('الكل', 'All')}</a></small></h2><div class="box list">${plans.map(rowItem).join('')}</div>` : ''}
    <h2>📈 ${X('نشاطك آخر 14 يوم', 'Your activity, last 14 days')} <small><a href="#/week">📊 ${X('مراجعة الأسبوع', 'Weekly review')}</a></small></h2><div class="box"><div class="heat">${act.map(a => `<i class="${heatCls(a.n)}" title="${a.d}: ${a.n}"></i>`).join('')}</div></div>
    ${state.items.length === 0 ? `<div class="box" style="margin-top:14px;text-align:center"><p>${X('ابدأ فاضي أو جرّب بيانات تجريبية', 'Start empty or try sample data')}</p><button class="btn pri" data-act="demo">${X('حمّل بيانات تجريبية', 'Load sample data')}</button></div>` : ''}`;
  }
  function playRow(it) {
    return `<div class="row"><div style="width:52px;flex:none">${coverEl(it, 'wide')}</div><div class="t"><a href="#/item/${it.id}">${esc(it.title)}</a><span class="muted">${sub(it)}</span><div style="margin-top:4px">${bar(it)}</div></div><button class="btn sm" data-act="bump" data-id="${it.id}" data-d="1">+1</button><button class="btn sm" data-act="bump" data-id="${it.id}" data-d="5">+5</button></div>`;
  }

  const phHtml = h => `<div class="pg-head"><div class="pg-title"><h1>${esc(h.title)}</h1><p class="pg-sub">${esc(h.sub)}</p></div>${h.btn ? `<button class="btn pri" data-act="add" data-t="${h.btn.t}">${h.btn.label}</button>` : ''}</div>${h.stats ? `<div class="pg-stats">${h.stats.map(x => `<div class="box pg-stat"><span class="pg-stat-l">${esc(x.l)}</span><b class="pg-stat-n">${esc(x.n)}</b></div>`).join('')}</div>` : ''}`;
  function phStats(type) {
    const d = now(), all = ofType(type), td = type === 'task' ? all.filter(t => C.showsToday(t, d)) : all, dn = td.filter(t => C.isDone(t, d)).length;
    return { all: all.length, td: td.length, dn, od: all.filter(t => t.freq === 'once' && t.due && t.due < C.ymd(d) && !C.isDone(t, d)).length, bs: all.reduce((m, t) => Math.max(m, C.streak(t, d)), 0) };
  }
  function tasksHead() {
    const k = phStats('task');
    return { title: X('المهام', 'Tasks'), sub: X(k.td + ' مهام النهارده · ' + k.dn + ' خلصت', k.td + ' tasks today · ' + k.dn + ' done'), btn: { t: 'task', label: X('＋ مهمة جديدة', '＋ New task') },
      stats: [{ l: X('مهام النهارده', 'Today'), n: k.dn + '/' + k.td }, { l: X('متأخرة', 'Overdue'), n: String(k.od) }, { l: X('أطول سلسلة', 'Best streak'), n: k.bs ? '🔥 ' + k.bs : '0' }] };
  }
  function habitsHead() {
    const k = phStats('habit');
    return { title: X('العادات', 'Habits'), sub: X(k.td + ' عادات النهارده · ' + k.dn + ' خلصت', k.td + ' habits today · ' + k.dn + ' done'), btn: { t: 'habit', label: X('＋ عادة جديدة', '＋ New habit') },
      stats: [{ l: X('عادات النهارده', 'Today'), n: k.dn + '/' + k.td }, { l: X('أطول سلسلة', 'Best streak'), n: k.bs ? '🔥 ' + k.bs : '0' }, { l: X('كل العادات', 'All habits'), n: String(k.all) }] };
  }
  let tf = { freq: 'all', cat: 'all', q: '', day: 'all', dayDate: '', page: 1 }; let qaFreq = 'daily';
  // The Tasks page shows the filtered list ten at a time. The day chips filter by the day a task falls on, so a
  // recurring task answers for its occurrence day, and a one-off task with no due date belongs to All only.
  const TPAGE = 10;
  const TDAY = [['all', 'الكل', 'All'], ['today', 'النهارده', 'Today'], ['tomorrow', 'بكرة', 'Tomorrow'], ['overdue', 'المتأخرة', 'Overdue'], ['week', 'الأسبوع ده', 'This week'], ['custom', 'تاريخ', 'Date']];
  function tDayMatch(t, d) {
    if (tf.day === 'all') return true;
    const today = C.ymd(d), tomorrow = C.ymd(C.addDays(d, 1)), ws = C.weekStart(d);
    // A one-off task belongs to the day it is due, not to every day after it, so a past-due one is not "tomorrow".
    if (t.freq === 'once') {
      if (!t.due) return false;
      if (tf.day === 'today') return t.due === today;
      if (tf.day === 'tomorrow') return t.due === tomorrow;
      if (tf.day === 'overdue') return t.due < today && !C.isDone(t, d);
      if (tf.day === 'week') return t.due >= C.ymd(ws) && t.due <= C.ymd(C.addDays(ws, 6));
      if (tf.day === 'custom') return !!tf.dayDate && t.due === tf.dayDate;
      return true;
    }
    // A recurring task answers for the day it falls on.
    if (tf.day === 'today') return C.showsToday(t, d);
    if (tf.day === 'tomorrow') return C.showsToday(t, C.addDays(d, 1));
    if (tf.day === 'overdue') return false;
    if (tf.day === 'week') { for (let i = 0; i < 7; i++) { if (C.showsToday(t, C.addDays(ws, i))) return true; } return false; }
    if (tf.day === 'custom') return !!tf.dayDate && C.showsToday(t, C.parse(tf.dayDate));
    return true;
  }
  // The day the chip is showing: which rows are listed, never what a row shows. A row always shows today's completion,
  // because the tick always records today. A task marked done is recorded with today's real date, whatever filter is
  // showing, so the activity log and the monthly report never take a tick on a day that has not happened. The due date
  // stays as scheduled, and the only thing that dates a completion by hand is him editing that date.
  function tOccDate() {
    const d = now();
    if (tf.day === 'tomorrow') return C.addDays(d, 1);
    if (tf.day === 'custom' && tf.dayDate) return C.parse(tf.dayDate);
    return d;
  }
  // One page of the filtered list, never past the end: a filter or a deletion that empties the current page falls
  // back to the last page that still has rows.
  function tPageOf(list) {
    const total = list.length, pages = Math.max(1, Math.ceil(total / TPAGE));
    if (tf.page > pages) tf.page = pages;
    if (tf.page < 1) tf.page = 1;
    const from = (tf.page - 1) * TPAGE;
    return { total, pages, page: tf.page, from, to: Math.min(total, from + TPAGE), rows: list.slice(from, from + TPAGE) };
  }
  function taskVM(t, d, lab) {
    const done = C.isDone(t, d), st = C.streak(t, d);
    const l = t.todos || []; const sp = l.length ? Math.round(l.filter(x => x.d).length / l.length * 100) : null;
    const sa = Array.isArray(t.subtasks) ? t.subtasks : []; const sn = sa.filter(x => x.done).length;
    return { id: t.id, title: t.title, done, today: lab || null, prio: prioOf(t), muted: (FREQ.find(f => f[0] === t.freq) || FREQ[0])[1] + (t.cat ? ' · ' + t.cat : '') + (t.freq === 'once' && t.due ? ' · ' + dfmt(t.due) : ''), streak: st ? '🔥 ' + st : '', sub: sp == null ? null : { text: l.filter(x => x.d).length + '/' + l.length + ' · ' + sp + '%', p: sp }, subt: sa.length ? { text: '🧩 ' + sn + '/' + sa.length, p: Math.round(sn / sa.length * 100) } : null };
  }
  function tasksData() {
    // The label follows the chip, not a date comparison: This week, Overdue and a picked day all resolve their
    // occurrence to today, so a date comparison would say nothing where the list is still filtered to another period.
    const d = now(), occ = tOccDate(), lab = tf.day === 'today' ? '' : X('النهارده', 'today'); const all = ofType('task');
    const cats = [...new Set(all.map(t => t.cat).filter(Boolean))];
    let list = all.filter(t => (tf.freq === 'all' || (tf.freq === 'today' ? C.showsToday(t, d) : tf.freq === 'overdue' ? (t.freq === 'once' && t.due && t.due < C.ymd(d) && !C.isDone(t, d)) : t.freq === tf.freq)) && (tf.cat === 'all' || t.cat === tf.cat) && (!tf.q || t.title.toLowerCase().includes(tf.q.toLowerCase())) && tDayMatch(t, d));
    // The order the page is cut from: group order by frequency, sorted inside each group, so a page keeps the sort.
    const ordered = [], tally = {};
    FREQ.forEach(([f]) => {
      const g = list.filter(t => t.freq === f); if (!g.length) return;
      if (tf.sort === 'prio') g.sort((a, b) => PRANK[prioOf(a)] - PRANK[prioOf(b)]);
      const dn = g.filter(t => C.isDone(t, d)).length;
      tally[f] = { dn, len: g.length };
      ordered.push(...g);
    });
    const pg = tPageOf(ordered), groups = [];
    FREQ.forEach(([f, l]) => {
      const g = pg.rows.filter(t => t.freq === f); if (!g.length) return;
      const c = tally[f];
      groups.push({ f, title: l + ' ', counts: c.dn + '/' + c.len + ' (' + Math.round(c.dn / c.len * 100) + '%)', tasks: g.map(t => taskVM(t, d, lab)) });
    });
    return { head: tasksHead(), qaFreq, q: tf.q, sort: tf.sort || 'def', freq: tf.freq, cat: tf.cat, cats, day: tf.day, dayDate: tf.dayDate, groups, freqOpts: FREQ.map(([f, l]) => [f, l]),
      dayOpts: TDAY.map(([v, ar, en]) => [v, X(ar, en)]), pager: pg.total ? { total: pg.total, pages: pg.pages, page: pg.page, prev: X('السابق', 'Prev'), next: X('التالي', 'Next'), text: tPagerText(pg) } : null };
  }
  // The chips and the pager, as strings for the old template; the React screen builds the same buttons.
  function tDayChipsHtml() {
    return `<div class="chips">${TDAY.map(([v, ar, en]) => `<button class="${tf.day === v ? 'on' : ''}" data-act="tday" data-v="${v}">${X(ar, en)}</button>`).join('')}</div>${tf.day === 'custom' ? `<div class="tool"><input type="date" id="tdaydate" value="${esc(tf.dayDate || '')}" aria-label="${X('تاريخ', 'Date')}"></div>` : ''}`;
  }
  function tPagerText(p) { return X('عرض', 'Showing') + ' ' + (p.from + 1) + '-' + p.to + ' ' + X('من', 'of') + ' ' + p.total + ' · ' + X('صفحة', 'Page') + ' ' + p.page + '/' + p.pages; }
  function tPagerHtml(p) {
    if (!p.total) return '';
    return `<div class="chips" style="align-items:center;justify-content:space-between"><button class="btn sm" data-act="tpage" data-v="prev"${p.page <= 1 ? ' disabled' : ''}>${X('السابق', 'Prev')}</button><span class="muted">${tPagerText(p)}</span><button class="btn sm" data-act="tpage" data-v="next"${p.page >= p.pages ? ' disabled' : ''}>${X('التالي', 'Next')}</button></div>${p.pages > 1 ? `<div class="chips">${Array.from({ length: p.pages }, (_, i) => i + 1).map(n => `<button class="${n === p.page ? 'on' : ''}" data-act="tpage" data-v="${n}">${n}</button>`).join('')}</div>` : ''}`;
  }
  function tasks() {
    const d = now(), occ = tOccDate(), lab = tf.day === 'today' ? '' : X('النهارده', 'today'); const all = ofType('task');
    const cats = [...new Set(all.map(t => t.cat).filter(Boolean))];
    let list = all.filter(t => (tf.freq === 'all' || (tf.freq === 'today' ? C.showsToday(t, d) : tf.freq === 'overdue' ? (t.freq === 'once' && t.due && t.due < C.ymd(d) && !C.isDone(t, d)) : t.freq === tf.freq)) && (tf.cat === 'all' || t.cat === tf.cat) && (!tf.q || t.title.toLowerCase().includes(tf.q.toLowerCase())) && tDayMatch(t, d));
    const ordered = [], tally = {};
    FREQ.forEach(([f]) => {
      const g = list.filter(t => t.freq === f); if (!g.length) return;
      if (tf.sort === 'prio') g.sort((a, b) => PRANK[prioOf(a)] - PRANK[prioOf(b)]);
      const dn = g.filter(t => C.isDone(t, d)).length;
      tally[f] = { dn, len: g.length };
      ordered.push(...g);
    });
    const pg = tPageOf(ordered);
    const groups = FREQ.map(([f, l]) => {
      const g = pg.rows.filter(t => t.freq === f); if (!g.length) return '';
      const dn = tally[f].dn, len = tally[f].len;
      return `<h2>${l} <small class="muted">${dn}/${len} (${Math.round(dn / len * 100)}%)</small></h2><div class="box list mobrow">${g.map(t => taskRow(t, d, lab)).join('')}</div>`;
    }).join('') + tPagerHtml(pg);
    return `${phHtml(tasksHead())}
    <div class="qa"><input id="qat" placeholder="＋ اكتب مهمة جديدة واضغط Enter" maxlength="200"><select id="qaf" aria-label="التكرار">${FREQ.map(([f, l]) => `<option value="${f}" ${f === qaFreq ? 'selected' : ''}>${l}</option>`).join('')}</select><button class="btn pri" data-act="qadd">إضافة</button></div>
    <div class="tool"><input type="search" id="tq" placeholder="ابحث في المهام" value="${esc(tf.q)}"></div>
    <div class="fsel"><select data-fsel="tsort" aria-label="ترتيب"><option value="def"${(tf.sort || 'def') === 'def' ? ' selected' : ''}>ترتيب: الافتراضي</option><option value="prio"${tf.sort === 'prio' ? ' selected' : ''}>ترتيب: الأولوية</option></select><select data-fsel="tfreq" aria-label="التكرار"><option value="all"${tf.freq === 'all' ? ' selected' : ''}>كل التكرارات</option><option value="today"${tf.freq === 'today' ? ' selected' : ''}>النهارده</option><option value="overdue"${tf.freq === 'overdue' ? ' selected' : ''}>المتأخرة</option>${FREQ.map(([f, l]) => `<option value="${f}"${tf.freq === f ? ' selected' : ''}>${l}</option>`).join('')}</select>${cats.length ? `<select data-fsel="tcat" aria-label="التصنيف"><option value="all">كل التصنيفات</option>${cats.map(c => `<option value="${esc(c)}"${tf.cat === c ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select>` : ''}</div>
    ${tDayChipsHtml()}
    <div id="task-results">${groups || '<div class="empty"><b>📝</b>مفيش مهام هنا. اكتب مهمة في المربع اللي فوق واضغط «إضافة»</div>'}</div>`;
  }

  function enPlanState() {
    state.settings = state.settings || {};
    const p = state.settings.enPlan && typeof state.settings.enPlan === 'object' ? state.settings.enPlan : (state.settings.enPlan = {});
    p.days = p.days && typeof p.days === 'object' ? p.days : {};
    p.weeks = p.weeks && typeof p.weeks === 'object' ? p.weeks : {};
    p.tests = p.tests && typeof p.tests === 'object' ? p.tests : {};
    return p;
  }
  const EN_PLAN_WEEKS = [
    ['الأساسيات: الحروف والنطق، تعريف نفسك، أرقام، أيام وشهور','to be (am/is/are) + this/that','تعرّف نفسك وتسأل أسئلة بسيطة'],
    ['الأسرة، البيت، الأكل، الروتين اليومي','Present simple + have/has + a/an/the','تحكي يومك في 5 جمل'],
    ['الشغل، الفلوس، الشراء، الوقت','Questions (what, where, how much) + can/can’t + plurals','تسأل عن سعر وتطلب حاجة في محل'],
    ['الأماكن والمواصلات، الطقس، الهوايات','there is/there are + prepositions (in, on, at) + like + verb-ing','تشرح مكان وتوصف طريق'],
    ['اللي حصل: إجازة، أخبار، قصص قصيرة','Past simple (regular + common irregular)','تحكي حاجة حصلت امبارح أو في الأجازة'],
    ['الخطط والمستقبل، رسائل ومكالمات بسيطة','going to + will + want to + would like','تكتب رسالة قصيرة وتعمل محادثة 3 دقايق'],
  ];
  function enPlanCurrentWeek(p, todayKey) {
    if (!p.start) return 0;
    const delta = C.daysBetween(C.parse(p.start), C.parse(todayKey));
    return Math.max(1, Math.min(12, Math.floor(Math.max(0, delta) / 7) + 1));
  }
  function enPlanStreak(p, todayKey) {
    const complete = d => { const x = p.days[d] || {}; return ['w','l','s','r'].every(k => x[k] === 1); };
    let d = C.parse(todayKey);
    if (!complete(todayKey)) d = C.addDays(d, -1);
    let n = 0, lastMiss = null;
    for (let i = 0; i < 3700; i++) {
      const k = C.ymd(d);
      if (!complete(k)) {
        if (lastMiss !== null && i - lastMiss < 7) break; // second miss inside a 7-day window ends the streak
        lastMiss = i;
      } else n++;
      d = C.addDays(d, -1);
    }
    return n;
  }
  function englishPlanData() {
    const p = enPlanState(), todayKey = C.ymd(now()), day = p.days[todayKey] || {};
    const keys = [['w', 'كلمات ١٠ دقايق'], ['l', 'سماع ١٠ دقايق'], ['s', 'كلام ٥ دقايق'], ['r', 'كتابة ٥ دقايق']];
    const keyLabels = { 'كلمات ١٠ دقايق': 'Vocabulary · 10 min', 'سماع ١٠ دقايق': 'Listening · 10 min', 'كلام ٥ دقايق': 'Speaking · 5 min', 'كتابة ٥ دقايق': 'Writing · 5 min' };
    const done = keys.filter(x => day[x[0]] === 1).length, streak = enPlanStreak(p, todayKey);
    const currentWeek = p.start ? enPlanCurrentWeek(p, todayKey) : 0;
    const weekLabel = currentWeek ? (currentWeek >= 12 && C.daysBetween(C.parse(p.start), C.parse(todayKey)) >= 84 ? X('الأسبوع 12 من 12 · نهاية الخطة', 'Week 12 of 12 · plan complete') : X('الأسبوع الحالي', 'Current week') + ' ' + currentWeek + ' / 12') : X('الخطة لم تبدأ بعد', 'The plan has not started yet');
    const topicDict = { 'الأساسيات: الحروف والنطق، تعريف نفسك، أرقام، أيام وشهور': 'Basics: alphabet and pronunciation, introducing yourself, numbers, days and months', 'الأسرة، البيت، الأكل، الروتين اليومي': 'Family, home, food and daily routine', 'الشغل، الفلوس، الشراء، الوقت': 'Work, money, shopping and time', 'الأماكن والمواصلات، الطقس، الهوايات': 'Places and transport, weather and hobbies', 'اللي حصل: إجازة، أخبار، قصص قصيرة': 'Past events: holidays, news and short stories', 'الخطط والمستقبل، رسائل ومكالمات بسيطة': 'Plans and future, simple messages and calls' };
    const goalDict = { 'تعرّف نفسك وتسأل أسئلة بسيطة': 'Introduce yourself and ask simple questions', 'تحكي يومك في 5 جمل': 'Describe your day in 5 sentences', 'تسأل عن سعر وتطلب حاجة في محل': 'Ask a price and order something in a shop', 'تشرح مكان وتوصف طريق': 'Describe a place and give directions', 'تحكي حاجة حصلت امبارح أو في الأجازة': 'Talk about something that happened yesterday or on holiday', 'تكتب رسالة قصيرة وتعمل محادثة 3 دقايق': 'Write a short message and hold a 3-minute conversation' };
    return {
      title: X('خطة تعلّم الإنجليزية', 'English learning plan'),
      subtitle: X('12 أسبوعًا · من المبتدئ إلى A2/B1 تقريبًا · 30 دقيقة يوميًا · 6 أيام أسبوعيًا', '12 weeks · beginner to around A2/B1 · 30 minutes/day · 6 days/week'),
      streakText: '🔥 ' + streak + ' ' + X('أيام', 'days'),
      doneText: done + '/4 ' + X('مهام اليوم', 'today tasks'),
      todayTitle: '☀️ ' + X('مهام النهارده', 'Today'),
      todaySub: dfmt(todayKey) + ' · 30 ' + X('دقيقة', 'min'),
      checks: keys.map(([k, label]) => ({ k, label: X(label, keyLabels[label]), on: day[k] === 1 })),
      startLine: weekLabel + (p.start ? ' · ' + X('بدأت', 'Started') + ' ' + dfmt(p.start) : ''),
      started: !!p.start,
      startBtn: X('ابدأ الخطة', 'Start plan'),
      weeksTitle: X('خطة الـ 12 أسبوع', '12-week checklist'),
      labels: { details: X('التفاصيل', 'Details'), topic: X('الموضوع', 'Topic'), grammar: X('القواعد', 'Grammar'), goal: X('الهدف', 'Goal'), levelNote: '🎙️ ' + X('قياس مستوى: سجّل صوتك دقيقة تعرّف فيها نفسك واكتب 5 جمل وقارن.', 'Level check: record one minute introducing yourself, write 5 sentences, and compare.'), friTest: X('اختبار الجمعة', 'Friday mini-test'), current: X('حالي', 'Current'), done: X('تم', 'Done') },
      weeks: EN_PLAN_WEEKS.map((info, ix) => {
        const w = ix + 1, rec = p.weeks[w] || {}, test = p.tests[w] || {};
        return { w, done: !!rec.done, isCurrent: currentWeek === w, name: X('الأسبوع', 'Week') + ' ' + w, topic: X(info[0], topicDict[info[0]]), grammar: info[1], goal: X(info[2], goalDict[info[2]]), level: [1, 6, 12].includes(w), score: test.score == null ? '' : test.score, ariaTick: X('إنجاز الأسبوع', 'Mark week complete') + ' ' + w, ariaScore: X('درجة اختبار الأسبوع', 'Weekly test score') + ' ' + w + ' / 15' };
      })
    };
  }
  function englishPlanCard() {
    const p = enPlanState(), todayKey = C.ymd(now()), day = p.days[todayKey] || {};
    const keys = [['w','كلمات ١٠ دقايق'],['l','سماع ١٠ دقايق'],['s','كلام ٥ دقايق'],['r','كتابة ٥ دقايق']];
    const done = keys.filter(x => day[x[0]] === 1).length, streak = enPlanStreak(p, todayKey);
    const currentWeek = p.start ? enPlanCurrentWeek(p, todayKey) : 0;
    const weekLabel = currentWeek ? (currentWeek >= 12 && C.daysBetween(C.parse(p.start), C.parse(todayKey)) >= 84 ? X('الأسبوع 12 من 12 · نهاية الخطة','Week 12 of 12 · plan complete') : X('الأسبوع الحالي','Current week') + ' ' + currentWeek + ' / 12') : X('الخطة لم تبدأ بعد','The plan has not started yet');
    return `<section class="en-plan box" aria-labelledby="en-plan-title">
      <div class="en-plan-top"><div><h2 id="en-plan-title" style="margin:0 0 3px">🇬🇧 ${X('خطة تعلّم الإنجليزية','English learning plan')}</h2><div class="muted">${X('12 أسبوعًا · من المبتدئ إلى A2/B1 تقريبًا · 30 دقيقة يوميًا · 6 أيام أسبوعيًا','12 weeks · beginner to around A2/B1 · 30 minutes/day · 6 days/week')}</div></div><div class="en-plan-stats"><span class="chip ac">🔥 ${streak} ${X('أيام','days')}</span><span class="chip">${done}/4 ${X('مهام اليوم','today tasks')}</span></div></div>
      <div class="en-plan-today">
        <div class="en-plan-subhead"><b>☀️ ${X('مهام النهارده','Today')}</b><span class="muted">${dfmt(todayKey)} · 30 ${X('دقيقة','min')}</span></div>
        <div class="en-plan-checks">${keys.map(([k,label]) => `<label class="en-plan-check ${day[k] === 1 ? 'done' : ''}"><input type="checkbox" data-en-day="${k}" ${day[k] === 1 ? 'checked' : ''}><span>${X(label, ({'كلمات ١٠ دقايق':'Vocabulary · 10 min','سماع ١٠ دقايق':'Listening · 10 min','كلام ٥ دقايق':'Speaking · 5 min','كتابة ٥ دقايق':'Writing · 5 min'})[label])}</span></label>`).join('')}</div>
      </div>
      <div class="en-plan-start"><span class="muted">${weekLabel}${p.start ? ' · ' + X('بدأت','Started') + ' ' + dfmt(p.start) : ''}</span>${!p.start ? `<button class="btn pri sm" data-act="enStartPlan">${X('ابدأ الخطة','Start plan')}</button>` : ''}</div>
      <h3 class="en-plan-weeks-title">${X('خطة الـ 12 أسبوع','12-week checklist')}</h3>
      <div class="en-plan-weeks">${EN_PLAN_WEEKS.map((info, ix) => {
        const w = ix + 1, rec = p.weeks[w] || {}, test = p.tests[w] || {}, level = [1,6,12].includes(w);
        return `<div class="en-plan-week">
          <div class="en-plan-week-head">
            <button class="ck ${rec.done ? 'on' : ''}" data-act="enWeekTick" data-w="${w}" aria-label="${X('إنجاز الأسبوع','Mark week complete')} ${w}">${rec.done ? '✓' : ''}</button>
            <div class="en-plan-week-name"><b>${X('الأسبوع','Week')} ${w}</b>${currentWeek === w ? `<span class="chip ac">${X('حالي','Current')}</span>` : ''}${rec.done ? `<span class="chip ok">${X('تم','Done')}</span>` : ''}</div>
            <details class="en-plan-details"><summary>${X('التفاصيل','Details')}</summary>
              <div class="muted"><b>${X('الموضوع','Topic')}:</b> ${X(info[0], ({'الأساسيات: الحروف والنطق، تعريف نفسك، أرقام، أيام وشهور':'Basics: alphabet and pronunciation, introducing yourself, numbers, days and months','الأسرة، البيت، الأكل، الروتين اليومي':'Family, home, food and daily routine','الشغل، الفلوس، الشراء، الوقت':'Work, money, shopping and time','الأماكن والمواصلات، الطقس، الهوايات':'Places and transport, weather and hobbies','اللي حصل: إجازة، أخبار، قصص قصيرة':'Past events: holidays, news and short stories','الخطط والمستقبل، رسائل ومكالمات بسيطة':'Plans and future, simple messages and calls'})[info[0]])}</div>
              <div class="muted"><b>${X('القواعد','Grammar')}:</b> ${esc(info[1])}</div>
              <div class="muted"><b>${X('الهدف','Goal')}:</b> ${X(info[2], ({'تعرّف نفسك وتسأل أسئلة بسيطة':'Introduce yourself and ask simple questions','تحكي يومك في 5 جمل':'Describe your day in 5 sentences','تسأل عن سعر وتطلب حاجة في محل':'Ask a price and order something in a shop','تشرح مكان وتوصف طريق':'Describe a place and give directions','تحكي حاجة حصلت امبارح أو في الأجازة':'Talk about something that happened yesterday or on holiday','تكتب رسالة قصيرة وتعمل محادثة 3 دقايق':'Write a short message and hold a 3-minute conversation'})[info[2]])}</div>
              ${level ? `<div class="en-level-note">🎙️ ${X('قياس مستوى: سجّل صوتك دقيقة تعرّف فيها نفسك واكتب 5 جمل وقارن.','Level check: record one minute introducing yourself, write 5 sentences, and compare.')}</div>` : ''}
            </details>
          </div>
          <label class="en-plan-test"><span>${X('اختبار الجمعة','Friday mini-test')} / 15</span><input type="number" min="0" max="15" step="1" inputmode="numeric" data-en-test="${w}" value="${test.score == null ? '' : test.score}" placeholder="—" aria-label="${X('درجة اختبار الأسبوع','Weekly test score')} ${w} / 15"></label>
        </div>`;
      }).join('')}</div>
    </section>`;
  }

  let qs = {};
  function itemVM(it) {
    return { id: it.id, type: it.type, title: it.title, icon: it.icon || T[it.type].icon, coverGrad: grad(it), coverSrc: safeSrc(coverUrl(it)), subParts: subParts(it), pct: pct(it), showBar: ['book', 'playlist', 'cert'].includes(it.type), statusLabel: statusLabel(it), statusOf: C.statusOf(it), fav: !!it.fav };
  }
  function collectionData(types, title, icon) {
    const key = types.join('+');
    const sel = qs[key] && types.includes(qs[key].t) ? qs[key].t : types[0];
    const q = (qs[key] && qs[key].q) || ''; const st = (qs[key] && qs[key].st) || 'all'; const gsel = (qs[key] && qs[key].g) || 'all'; const psel = (qs[key] && qs[key].pl) || 'all';
    const type = sel; const view = viewOf(type);
    let items = ofType(type).filter(i => (!q || i.title.toLowerCase().includes(q.toLowerCase()) || (i.author || '').toLowerCase().includes(q.toLowerCase())) && (st === 'all' || C.statusOf(i) === st) && (gsel === 'all' || i.genre === gsel) && (psel === 'all' || i.platform === psel));
    if (type === 'plan' || type === 'cert') items.sort((a, b) => (a.date || '9') < (b.date || '9') ? -1 : 1); else items.reverse();
    const stl = STAT[type] || [];
    const filters = [];
    if (types.length > 1) filters.push({ act: 'ctype', all: 'النوع', noAll: true, cur: type, opts: types.map(t => [t, T[t].icon + ' ' + T[t].plural]) });
    if (stl.length) filters.push({ act: 'cst', all: 'كل الحالات', cur: st, opts: stl.map(([v, l]) => [v, l]) });
    if (['book', 'movie', 'cert', 'playlist'].includes(type)) { const gs = [...new Set(catList(catGroup(type)).concat(ofType(type).map(i => i.genre).filter(Boolean)))]; if (gs.length) filters.push({ act: 'cgn', all: 'كل الأنواع', cur: gsel, opts: gs.map(g => [g, g]) }); }
    if (['cert', 'playlist'].includes(type)) { const ps = [...new Set(catList('platform').concat(ofType(type).map(i => i.platform).filter(Boolean)))]; if (ps.length) filters.push({ act: 'cpl', all: 'كل المنصات', cur: psel, opts: ps.map(g => [g, g]) }); }
    const vms = items.map(it => itemVM(it));
    const head = { title, sub: items.length + ' ' + T[type].plural, btn: { t: type, label: '＋ ' + T[type].label + ' جديد' } };
    const data = { head, key, type, view, q, title, icon, stl, items: vms, filters, typeLabel: T[type].label, typeIcon: T[type].icon, typePlural: T[type].plural, segLabels: { gallery: X('معرض', 'Gallery'), board: X('لوحة', 'Board'), list: X('قائمة', 'List'), table: X('جدول', 'Table') }, iconTitle: icon + ' ' + title, addText: '＋ ' + T[type].label + ' جديد', emptyText: 'مفيش ' + T[type].plural + ' هنا لسه. اضغط + للإضافة' };
    if (view === 'table') {
      data.tableFields = T[type].fields.filter(f => !['isbn', 'url'].includes(f[0])).slice(0, 5);
      const cellText = (it, f) => { const v = it[f[0]]; if (f[2] === 'select') { const o = (f[3] || []).find(x => String(x[0]) === String(v)); return o ? o[1] : ''; } if (f[2] === 'date') return v ? dfmt(v) : ''; return v == null ? '' : String(v); };
      vms.forEach((vm, ix) => { vm.tableCells = data.tableFields.map(f => cellText(items[ix], f)); });
    }
    return data;
  }
  function collection(types, title, icon) {
    const key = types.join('+');
    const sel = qs[key] && types.includes(qs[key].t) ? qs[key].t : types[0];
    const q = (qs[key] && qs[key].q) || ''; const st = (qs[key] && qs[key].st) || 'all'; const gsel = (qs[key] && qs[key].g) || 'all'; const psel = (qs[key] && qs[key].pl) || 'all';
    const type = sel; const view = viewOf(type);
    let items = ofType(type).filter(i => (!q || i.title.toLowerCase().includes(q.toLowerCase()) || (i.author || '').toLowerCase().includes(q.toLowerCase())) && (st === 'all' || C.statusOf(i) === st) && (gsel === 'all' || i.genre === gsel) && (psel === 'all' || i.platform === psel));
    if (type === 'plan' || type === 'cert') items.sort((a, b) => (a.date || '9') < (b.date || '9') ? -1 : 1); else items.reverse();
    const stl = STAT[type] || [];
    const body = !items.length ? `<div class="empty"><b>${T[type].icon}</b>مفيش ${T[type].plural} هنا لسه. اضغط + للإضافة</div>`
      : view === 'gallery' ? `<div class="gallery">${items.map(card).join('')}</div>`
      : view === 'table' ? tableView(items, type)
      : view === 'board' ? `<div class="board">${stl.map(([s, l]) => { const g = items.filter(i => C.statusOf(i) === s); return `<div class="col"><h3>${l} (${g.length})</h3>${g.map(i => `<a class="card" href="#/item/${i.id}">${coverEl(i)}<div class="meta"><div class="nm">${esc(i.title)}</div><div class="muted">${sub(i)}</div></div></a>`).join('') || '<div class="muted" style="padding:6px">فاضي</div>'}</div>`; }).join('')}</div>`
      : `<div class="box list">${items.map(rowItem).join('')}</div>`;
    return `${phHtml({ title, sub: items.length + ' ' + T[type].plural, btn: { t: type, label: '＋ ' + T[type].label + ' جديد' } })}
    <div class="tool"><input type="search" id="cq" data-k="${key}" placeholder="بحث" value="${esc(q)}"><div class="seg">${[['gallery', '▦'], ['board', '☰'], ['list', '≡'], ['table', '▤']].map(([v, l]) => `<button class="${view === v ? 'on' : ''}" data-act="view" data-t="${type}" data-v="${v}" aria-label="${({ gallery: X('معرض', 'Gallery'), board: X('لوحة', 'Board'), list: X('قائمة', 'List'), table: X('جدول', 'Table') })[v] || v}">${l}</button>`).join('')}</div></div>
    ${(() => { const sel = (act, all, cur, opts) => `<select data-fsel="${act}" data-k="${key}" aria-label="${all}"><option value="all">${all}</option>${opts.map(([v, l]) => `<option value="${esc(v)}"${cur === v ? ' selected' : ''}>${l}</option>`).join('')}</select>`; let h = types.length > 1 ? `<select data-fsel="ctype" data-k="${key}" aria-label="النوع">${types.map(t => `<option value="${t}"${t === type ? ' selected' : ''}>${T[t].icon} ${T[t].plural}</option>`).join('')}</select>` : ''; if (stl.length) h += sel('cst', 'كل الحالات', st, stl); if (['book', 'movie', 'cert', 'playlist'].includes(type)) { const gs = [...new Set(catList(catGroup(type)).concat(ofType(type).map(i => i.genre).filter(Boolean)))]; if (gs.length) h += sel('cgn', 'كل الأنواع', gsel, gs.map(g => [g, esc(g)])); } if (['cert', 'playlist'].includes(type)) { const ps = [...new Set(catList('platform').concat(ofType(type).map(i => i.platform).filter(Boolean)))]; if (ps.length) h += sel('cpl', 'كل المنصات', psel, ps.map(g => [g, esc(g)])); } return h ? `<div class="fsel">${h}</div>` : ''; })()}
    <div id="collection-results">${body}</div>`;
  }

  function tableView(items, type) {
    const fs = T[type].fields.filter(f => !['isbn', 'url'].includes(f[0])).slice(0, 5);
    const cell = (it, f) => { const v = it[f[0]]; if (f[2] === 'select') { const o = (f[3] || []).find(x => String(x[0]) === String(v)); return esc(o ? o[1] : ''); } if (f[2] === 'date') return v ? dfmt(v) : ''; return esc(v == null ? '' : v); };
    return `<div class="tblw"><table class="tbl"><thead><tr><th>الاسم</th>${fs.map(f => `<th>${f[1]}</th>`).join('')}<th>التقدم</th></tr></thead><tbody>${items.map(it => `<tr class="lk" tabindex="0" role="link" data-href="#/item/${it.id}"><td><b>${it.fav ? '⭐ ' : ''}${esc(it.icon || T[type].icon)} ${esc(it.title)}</b></td>${fs.map(f => `<td>${cell(it, f)}</td>`).join('')}<td style="min-width:90px">${['book', 'playlist', 'cert'].includes(type) ? pct(it) + '%' + bar(it) : ''}</td></tr>`).join('')}</tbody></table></div>`;
  }
  // The squares are the current week, Saturday first, the same week the weekly review and the calendar count.
  // A day still to come is drawn dimmer so an empty square does not read as a missed day.
  const habitWeek = (h, d) => {
    const ws = C.weekStart(d), today = C.ymd(d);
    return Array.from({ length: 7 }, (_, i) => {
      const x = C.addDays(ws, i), y = C.ymd(x);
      return { d: y, t: dfmt(y), on: C.isDone(h, x), fut: y > today };
    });
  };
// The strip data can arrive in three shapes, because a device can hold any mix of cached modules: week carries the
// day details ({ d, t, on, fut }); last7 carries a day object for a marked day and false for a missed one; and an app
// older than the Saturday-first week carries plain booleans. A renderer that reads an entry as a bare truthy value
// draws every day green, and one that reads .on on a boolean draws nothing, so every entry is normalised here first.
// Kept in this file, not imported: each module is cached on its own, and a newer renderer can sit beside an older
// util.js.
const habitDay = x => {
  if (x && typeof x === 'object') return x;
  return { on: x === true };
};
const habitCells = h => {
  const w = h && h.week;
  if (w && w.length) return w.map(habitDay);
  const b = h && h.last7;
  return b ? b.map(habitDay) : [];
};
  const habitRow = (h, d) => {
    const done = C.isDone(h, d), st = C.streak(h, d);
    const cells = h.freq === 'daily' ? habitCells({ week: habitWeek(h, d) }) : [];
    const last7 = cells.length ? `<span class="h7">${cells.map(x => `<i data-d="${x.d || ''}" title="${x.t || ''}" class="${x.on ? 'on' : ''}${x.fut ? ' fut' : ''}"></i>`).join('')}</span>` : '';
    const fl = (HFREQ.find(f => f[0] === h.freq) || ['', h.freq])[1];
    return `<div class="row ${done ? 'done' : ''}"><button class="ck ${done ? 'on' : ''}" data-act="tick" data-id="${h.id}" aria-label="تم">${done ? '✓' : ''}</button><div class="t"><a href="#/item/${h.id}">${esc(h.title)}</a><span class="muted">${esc(fl)}${h.cat ? ' · ' + esc(h.cat) : ''}${st ? ' · 🔥 سلسلة ' + st : ''}</span></div>${last7}${rowActs(h.id)}</div>`;
  };

  let qhFreq = 'daily';
  function habitVM(h, d) {
    const done = C.isDone(h, d), st = C.streak(h, d);
    const fl = (HFREQ.find(f => f[0] === h.freq) || ['', h.freq])[1];
    // Both shapes on purpose. week carries the day details for the current renderers. last7 is what a renderer from
    // before the day details existed reads: it draws an entry as a bare truthy value, so a marked day is its day
    // object (truthy, and still carrying .on for a renderer that reads the field) and a missed day is false. A
    // renderer from the Saturday-first week that reads .on therefore sees true on marked days and undefined on the
    // rest, instead of a boolean it would read as undefined everywhere.
    const wk = h.freq === 'daily' ? habitWeek(h, d) : null;
    return { id: h.id, title: h.title, done, muted: fl + (h.cat ? ' · ' + h.cat : '') + (st ? ' · 🔥 سلسلة ' + st : ''), week: wk, last7: wk ? wk.map(x => x.on ? x : false) : null };
  }
  function habitsData() {
    const d = now(); const all = ofType('habit');
    const groups = [];
    HFREQ.forEach(([f, l]) => {
      const g = all.filter(h => h.freq === f); if (!g.length) return;
      const dn = g.filter(h => C.isDone(h, d)).length;
      groups.push({ f, title: l + ' ', counts: dn + '/' + g.length, rows: g.map(h => habitVM(h, d)) });
    });
    return { head: habitsHead(), qhFreq, freqOpts: HFREQ.map(([f, l]) => [f, l]), groups };
  }
  function habits() {
    const d = now(); const all = ofType('habit');
    const groups = HFREQ.map(([f, l]) => {
      const g = all.filter(h => h.freq === f); if (!g.length) return '';
      const dn = g.filter(h => C.isDone(h, d)).length;
      return `<h2>${l} <small class="muted">${dn}/${g.length}</small></h2><div class="box list mobrow">${g.map(h => habitRow(h, d)).join('')}</div>`;
    }).join('');
    return `${phHtml(habitsHead())}
    <div class="qa"><input id="qah" placeholder="＋ اكتب عادة جديدة واضغط Enter" maxlength="200"><select id="qahf" aria-label="التكرار">${HFREQ.map(([f, l]) => `<option value="${f}" ${f === qhFreq ? 'selected' : ''}>${l}</option>`).join('')}</select><button class="btn pri" data-act="qhadd">إضافة</button></div>
    ${groups || '<div class="empty"><b>🔁</b>مفيش عادات لسه. اكتب عادة فوق أو اضغط +</div>'}`;
  }

  let weekOffset = 0;
  const weekDaysAr = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const weekDayLabel = ds => isEn() ? C.parse(ds).toLocaleDateString('en-US', { weekday: 'short' }) : weekDaysAr[C.parse(ds).getDay()];
  function taskOnDate(t, ds) {
    const d = C.parse(ds), today = C.ymd(now());
    if (t.created && t.created > ds) return false;
    if (t.freq === 'once') return t.due === ds || t.doneDate === ds || (!t.due && ds === today);
    if (t.freq === 'daily') return true;
    if (t.freq === 'weekly') return t.wd !== undefined && t.wd !== null && t.wd !== '' && d.getDay() === Number(t.wd);
    return false;
  }
  function weekFocusRows(days) {
    const daySet = new Set(days.map(x => x.d));
    const logs = state.log.filter(l => l && l.k === 'p' && l.kind !== 'break' && daySet.has(l.d) && Number.isFinite(Number(l.m)) && Number(l.m) > 0);
    const mins = new Map();
    logs.forEach(l => mins.set(l.id, (mins.get(l.id) || 0) + Number(l.m)));
    const items = new Map(state.items.map(i => [i.id, i]));
    const taskRows = [];
    state.items.filter(i => i.type === 'task').forEach(it => {
      let occurrences = 0;
      const activeDays = days.filter(x => !it.created || it.created <= x.d);
      if (it.freq === 'daily') occurrences = activeDays.length;
      else if (it.freq === 'weekly') occurrences = it.wd !== undefined && it.wd !== null && it.wd !== '' ? (activeDays.some(x => C.parse(x.d).getDay() === Number(it.wd)) ? 1 : 0) : (activeDays.length ? 1 : 0);
      else if (it.freq === 'once') occurrences = days.some(x => it.due === x.d || it.doneDate === x.d) ? 1 : 0;
      else occurrences = state.log.some(l => l.id === it.id && days.some(x => x.d === l.d) && l.k !== 'p' && l.k !== 'b') ? 1 : 0;
      const estimate = Number(it.durationMin || 0) * occurrences;
      const actual = mins.get(it.id) || 0;
      if (estimate || actual) taskRows.push({ id: it.id, title: it.title, subject: it.cat || X('بدون تصنيف','Uncategorized'), estimate, actual });
    });
    logs.forEach(l => { if (!items.has(l.id)) mins.delete(l.id); });
    const subjects = new Map();
    state.items.forEach(it => {
      const actual = mins.get(it.id) || 0;
      const estimate = it.type === 'task' ? 0 : (['book','playlist','cert'].includes(it.type) && (!it.created || it.created <= days[6].d) ? Number(it.weeklyEstimateMin || 0) : 0);
      const subject = it.cat || it.genre || (it.type === 'book' ? X('قراءة','Reading') : it.type === 'playlist' || it.type === 'cert' ? X('تعلّم','Learning') : X('بدون تصنيف','Uncategorized'));
      if (!actual && !estimate) return;
      const x = subjects.get(subject) || { subject, estimate: 0, actual: 0 };
      x.estimate += estimate; x.actual += actual; subjects.set(subject, x);
    });
    taskRows.forEach(r => { const x = subjects.get(r.subject) || { subject: r.subject, estimate: 0, actual: 0 }; x.estimate += r.estimate; subjects.set(r.subject, x); });
    return { taskRows: taskRows.sort((a,b) => b.actual - a.actual || b.estimate - a.estimate), subjectRows: [...subjects.values()].sort((a,b) => b.actual - a.actual || b.estimate - a.estimate), totalActual: logs.reduce((n,l) => n + Number(l.m),0), totalEstimate: taskRows.reduce((n,r)=>n+r.estimate,0) + state.items.filter(i => ['book','playlist','cert'].includes(i.type) && (!i.created || i.created <= days[6].d)).reduce((n,i)=>n+Number(i.weeklyEstimateMin||0),0) };
  }
  function weekData() {
    const d = C.addDays(now(), weekOffset * 7), ws = C.weekStart(d);
    const days = []; for (let i = 0; i < 7; i++) { const dd = C.addDays(ws, i); days.push({ d: C.ymd(dd), n: state.log.filter(l => l.d === C.ymd(dd) && l.k !== 'p' && l.k !== 'b').length, future: C.daysBetween(noon2(now()), dd) > 0 }); }
    const total = days.reduce((a, x) => a + x.n, 0);
    const focus = state.log.filter(l => l.k === 'p' && l.kind !== 'break' && days.some(x => x.d === l.d)).reduce((s2, l) => s2 + (Number(l.m) || 25), 0);
    const best = days.reduce((m, x) => x.n > m.n ? x : m, days[0]);
    const bestName = best.n ? weekDayLabel(best.d) : '—';
    const maxv = Math.max(1, ...days.map(x => x.n));
    const dhs = ofType('habit').filter(h => h.freq === 'daily');
    const hdone = dhs.filter(h => state.log.some(l => l.id === h.id && days.some(x => x.d === l.d))).length;
    const streaks = state.items.filter(i => (i.type === 'task' || i.type === 'habit') && i.freq !== 'once').map(i => [C.streak(i, d), i]).filter(x => x[0] > 0).sort((a, b) => b[0] - a[0]).slice(0, 5);
    const range = dfmt(days[0].d, { day: 'numeric', month: 'short' }) + ' – ' + dfmt(days[6].d, { day: 'numeric', month: 'short', year: 'numeric' });
    const fmtMin = n => Math.floor(n / 60) + ':' + String(Math.round(n % 60)).padStart(2, '0');
    const analytics = weekFocusRows(days);
    return {
      title: X('مراجعة الأسبوع', 'Weekly review'),
      prevAria: X('الأسبوع السابق', 'Previous week'), nowText: X('الأسبوع الحالي', 'This week'), nextAria: X('الأسبوع التالي', 'Next week'), range,
      weekStartText: X('الأسبوع بيبدأ السبت', 'Week starts Saturday') + ' ' + dfmt(C.ymd(ws)),
      wkText: X('الأسبوع رقم ' + C.weekNumber(ws).n + ' في ' + C.weekNumber(ws).year, 'Week ' + C.weekNumber(ws).n + ' of ' + C.weekNumber(ws).year),
      stats: { total, bestName, bestN: '(' + best.n + ')', focus: fmtMin(focus), habits: hdone + '/' + dhs.length },
      statLabels: [X('إنجاز الأسبوع ده', 'Completions this week'), X('أكتر يوم نشاط', 'Most active day'), X('وقت تركيز بومودورو', 'Pomodoro focus time'), X('عادات يومية اتعملت', 'Daily habits completed')],
      timelineTitle: '🗓 ' + X('الجدول الأسبوعي', 'Weekly timeline'),
      timelineNote: X('المهام ذات وقت البداية والمدة المحددة تظهر في يومها.', 'Tasks with a start time appear on their scheduled day.'),
      dayLink: X('اليوم', 'Day') + ' ↗', noneText: X('لا توجد مهام مجدولة', 'No scheduled tasks'),
      timeline: days.map(day => {
        const its = state.items.filter(t => t.type === 'task' && t.startTime && taskOnDate(t, day.d)).sort((a, b) => a.startTime.localeCompare(b.startTime));
        return { date: day.d, isToday: day.d === C.ymd(now()), head: weekDayLabel(day.d) + ' · ' + day.d.slice(8), events: its.map(t => ({ id: t.id, startTime: t.startTime, title: t.title, muted: (t.durationMin ? String(t.durationMin) + ' ' + X('دقيقة', 'min') : X('مدة غير محددة', 'Duration not set')) + (t.cat ? ' · ' + t.cat : '') })) };
      }),
      flexibleTitle: X('مهام أسبوعية بدون يوم محدد', 'Weekly tasks without a set day'),
      flexible: state.items.filter(t => t.type === 'task' && t.freq === 'weekly' && (t.wd === undefined || t.wd === null || t.wd === '') && t.startTime).sort((a, b) => a.startTime.localeCompare(b.startTime)).map(t => ({ id: t.id, startTime: t.startTime, title: t.title, dur: t.durationMin ? String(t.durationMin) + ' ' + X('دقيقة', 'min') : '' })),
      analyticsTitle: '⏱ ' + X('تحليل الوقت: المتوقع مقابل الفعلي', 'Time analytics: estimated vs actual'),
      totEstimate: fmtMin(analytics.totalEstimate), totActual: fmtMin(analytics.totalActual),
      totLabels: [X('إجمالي الوقت المتوقع', 'Total estimated time'), X('إجمالي وقت بومودورو الفعلي', 'Total actual Pomodoro time')],
      note1: X('ملاحظة: جلسات بومودورو القديمة التي لم تسجل نوع الجلسة تُحسب كوقت تركيز؛ الجلسات الجديدة تستبعد الاستراحات تلقائيًا.', 'Note: older Pomodoro logs without a session type are counted as focus; new break sessions are excluded automatically.'),
      note2: X('تقدير المهمة = المدة المحددة × مرات تكرارها في الأسبوع؛ الكتب والكورسات تستخدم التقدير الأسبوعي الاختياري في بيانات العنصر.', 'Task estimate = set duration × occurrences this week; books and courses use the optional weekly estimate saved on the item.'),
      byTask: X('حسب المهمة', 'By task'), bySubject: X('حسب الموضوع / التصنيف', 'By subject / category'),
      taskHead: [X('المهمة', 'Task'), X('متوقع', 'Estimated'), X('فعلي', 'Actual'), X('الفرق', 'Difference')],
      taskRows: analytics.taskRows.map(r => ({ id: r.id, title: r.title, subject: r.subject, est: r.estimate ? fmtMin(r.estimate) : '—', act: fmtMin(r.actual), diff: r.estimate ? (r.actual - r.estimate < 0 ? '-' : r.actual - r.estimate > 0 ? '+' : '') + fmtMin(Math.abs(r.actual - r.estimate)) : '—' })),
      taskEmpty: X('سجّل جلسات بومودورو أو حدّد مدة متوقعة للمهام لعرض المقارنة.', 'Log Pomodoro sessions or set task estimates to see comparisons.'),
      subjHead: [X('الموضوع / التصنيف', 'Subject / category'), X('متوقع أسبوعيًا', 'Weekly estimate'), X('فعلي', 'Actual'), X('مقارنة', 'Comparison')],
      subjRows: analytics.subjectRows.map(r => ({ subject: r.subject, est: r.estimate ? fmtMin(r.estimate) : '—', act: fmtMin(r.actual), barPct: r.estimate ? Math.min(100, r.actual / r.estimate * 100) : (r.actual ? 100 : 0) })),
      subjEmpty: X('لا توجد بيانات وقت كافية لهذا الأسبوع.', 'Not enough time data for this week yet.'),
      activityTitle: '📈 ' + X('نشاط كل يوم', 'Daily activity'),
      bars: days.map(x => ({ style: 'height:' + Math.round(x.n / maxv * 100) + '%;' + (x.future ? 'opacity:.25' : ''), title: x.d + ': ' + x.n, label: weekDayLabel(x.d) })),
      streaksTitle: '🔥 ' + X('السلاسل الحالية', 'Current streaks'),
      streaks: streaks.map(([n, i]) => ({ id: i.id, title: i.title, typeLabel: i.type === 'habit' ? X('عادة', 'Habit') : X('مهمة', 'Task'), chip: '🔥 ' + n })),
      streaksEmpty: X('لسه مفيش سلاسل. علّم عادة أو مهمة النهارده', 'No streaks yet. Complete a task or habit today.'),
      reflectTitle: '📝 ' + X('المراجعة الأسبوعية', 'Weekly reflection'),
      reflectBtn: X('ابدأ مراجعة الأسبوع', 'Start weekly review')
    };
  }
  function week() {
    const d = C.addDays(now(), weekOffset * 7), ws = C.weekStart(d);
    const days = []; for (let i = 0; i < 7; i++) { const dd = C.addDays(ws, i); days.push({ d: C.ymd(dd), n: state.log.filter(l => l.d === C.ymd(dd) && l.k !== 'p' && l.k !== 'b').length, future: C.daysBetween(noon2(now()), dd) > 0 }); }
    const total = days.reduce((a, x) => a + x.n, 0);
    const focus = state.log.filter(l => l.k === 'p' && l.kind !== 'break' && days.some(x => x.d === l.d)).reduce((s2, l) => s2 + (Number(l.m) || 25), 0);
    const best = days.reduce((m, x) => x.n > m.n ? x : m, days[0]);
    const bestName = best.n ? weekDayLabel(best.d) : '—';
    const maxv = Math.max(1, ...days.map(x => x.n));
    const dhs = ofType('habit').filter(h => h.freq === 'daily');
    const hdone = dhs.filter(h => state.log.some(l => l.id === h.id && days.some(x => x.d === l.d))).length;
    const streaks = state.items.filter(i => (i.type === 'task' || i.type === 'habit') && i.freq !== 'once').map(i => [C.streak(i, d), i]).filter(x => x[0] > 0).sort((a, b) => b[0] - a[0]).slice(0, 5);
    const range = dfmt(days[0].d, {day:'numeric',month:'short'}) + ' – ' + dfmt(days[6].d, {day:'numeric',month:'short',year:'numeric'});
    const timeline = days.map(day => {
      const its = state.items.filter(t => t.type === 'task' && t.startTime && taskOnDate(t, day.d)).sort((a,b) => a.startTime.localeCompare(b.startTime));
      return `<section class="wt-day ${day.d === C.ymd(now()) ? 'today' : ''}"><div class="wt-head"><span>${weekDayLabel(day.d)} · ${day.d.slice(8)}</span><a href="#/day" data-weekday="${day.d}" class="muted">${X('اليوم','Day')} ↗</a></div><div class="wt-events">${its.length ? its.map(t => `<div class="wt-event"><span class="wt-time">${esc(t.startTime)}</span><div class="t"><a href="#/item/${t.id}"><b>${esc(t.title)}</b></a><div class="muted">${t.durationMin ? esc(String(t.durationMin)) + ' ' + X('دقيقة','min') : X('مدة غير محددة','Duration not set')}${t.cat ? ' · ' + esc(t.cat) : ''}</div></div></div>`).join('') : `<div class="muted">${X('لا توجد مهام مجدولة','No scheduled tasks')}</div>`}</div></section>`;
    }).join('');
    const flexibleWeekly = state.items.filter(t => t.type === 'task' && t.freq === 'weekly' && (t.wd === undefined || t.wd === null || t.wd === '') && t.startTime).sort((a,b) => a.startTime.localeCompare(b.startTime));
    const flexibleHtml = flexibleWeekly.length ? `<div class="box list" style="margin-top:8px"><b>${X('مهام أسبوعية بدون يوم محدد','Weekly tasks without a set day')}</b>${flexibleWeekly.map(t=>`<div class="row"><span class="wt-time">${esc(t.startTime)}</span><div class="t"><a href="#/item/${t.id}">${esc(t.title)}</a><span class="muted">${t.durationMin ? esc(String(t.durationMin))+' '+X('دقيقة','min') : ''}</span></div></div>`).join('')}</div>` : '';
    const analytics = weekFocusRows(days);
    const fmtMin = n => Math.floor(n / 60) + ':' + String(Math.round(n % 60)).padStart(2,'0');
    const taskTable = analytics.taskRows.length ? `<div style="overflow-x:auto"><table class="analytics-table"><thead><tr><th>${X('المهمة','Task')}</th><th class="num">${X('متوقع','Estimated')}</th><th class="num">${X('فعلي','Actual')}</th><th>${X('الفرق','Difference')}</th></tr></thead><tbody>${analytics.taskRows.map(r => `<tr><td><a href="#/item/${r.id}">${esc(r.title)}</a><div class="muted">${esc(r.subject)}</div></td><td class="num">${r.estimate ? fmtMin(r.estimate) : '—'}</td><td class="num">${fmtMin(r.actual)}</td><td>${r.estimate ? (r.actual-r.estimate < 0 ? '-' : r.actual-r.estimate > 0 ? '+' : '') + fmtMin(Math.abs(r.actual-r.estimate)) : '—'}</td></tr>`).join('')}</tbody></table></div>` : `<div class="empty">${X('سجّل جلسات بومودورو أو حدّد مدة متوقعة للمهام لعرض المقارنة.','Log Pomodoro sessions or set task estimates to see comparisons.')}</div>`;
    const subjectTable = analytics.subjectRows.length ? `<div style="overflow-x:auto"><table class="analytics-table"><thead><tr><th>${X('الموضوع / التصنيف','Subject / category')}</th><th class="num">${X('متوقع أسبوعيًا','Weekly estimate')}</th><th class="num">${X('فعلي','Actual')}</th><th>${X('مقارنة','Comparison')}</th></tr></thead><tbody>${analytics.subjectRows.map(r => `<tr><td>${esc(r.subject)}</td><td class="num">${r.estimate ? fmtMin(r.estimate) : '—'}</td><td class="num">${fmtMin(r.actual)}</td><td><div class="analytics-bar"><i style="width:${r.estimate ? Math.min(100, r.actual/r.estimate*100) : (r.actual ? 100 : 0)}%"></i></div></td></tr>`).join('')}</tbody></table></div>` : `<div class="empty">${X('لا توجد بيانات وقت كافية لهذا الأسبوع.','Not enough time data for this week yet.')}</div>`;
    return `<div class="pg-head"><div class="pg-title"><h1>${X('مراجعة الأسبوع','Weekly review')}</h1></div></div>
    <div class="week-nav"><button class="btn" data-act="weekShift" data-v="-1" aria-label="${X('الأسبوع السابق','Previous week')}">›</button><button class="btn" data-act="weekNow">${X('الأسبوع الحالي','This week')}</button><span class="range">${range}</span><button class="btn" data-act="weekShift" data-v="1" aria-label="${X('الأسبوع التالي','Next week')}">‹</button></div>
    <div class="muted">${X('الأسبوع بيبدأ السبت','Week starts Saturday')} ${dfmt(C.ymd(ws))} · <b id="wknum">${X('الأسبوع رقم ' + C.weekNumber(ws).n + ' في ' + C.weekNumber(ws).year, 'Week ' + C.weekNumber(ws).n + ' of ' + C.weekNumber(ws).year)}</b></div>
    <div class="grid g4" style="margin-top:10px">
     <div class="box stat"><div class="emo">✅</div><div><div class="n">${total}</div><div class="muted">${X('إنجاز الأسبوع ده','Completions this week')}</div></div></div>
     <div class="box stat"><div class="emo">🏆</div><div><div class="n" style="font-size:18px">${bestName}</div><div class="muted">${X('أكتر يوم نشاط','Most active day')} (${best.n})</div></div></div>
     <div class="box stat"><div class="emo">⏱</div><div><div class="n">${fmtMin(focus)}</div><div class="muted">${X('وقت تركيز بومودورو','Pomodoro focus time')}</div></div></div>
     <div class="box stat"><div class="emo">🔁</div><div><div class="n">${hdone}/${dhs.length}</div><div class="muted">${X('عادات يومية اتعملت','Daily habits completed')}</div></div></div>
    </div>
    <h2>🗓 ${X('الجدول الأسبوعي','Weekly timeline')}</h2><div class="muted">${X('المهام ذات وقت البداية والمدة المحددة تظهر في يومها.','Tasks with a start time appear on their scheduled day.')}</div><div class="week-timeline">${timeline}</div>${flexibleHtml}
    <h2>⏱ ${X('تحليل الوقت: المتوقع مقابل الفعلي','Time analytics: estimated vs actual')}</h2><div class="grid g2"><div class="box stat"><div><div class="n">${fmtMin(analytics.totalEstimate)}</div><div class="muted">${X('إجمالي الوقت المتوقع','Total estimated time')}</div></div></div><div class="box stat"><div><div class="n">${fmtMin(analytics.totalActual)}</div><div class="muted">${X('إجمالي وقت بومودورو الفعلي','Total actual Pomodoro time')}</div></div></div></div>
    <p class="muted">${X('ملاحظة: جلسات بومودورو القديمة التي لم تسجل نوع الجلسة تُحسب كوقت تركيز؛ الجلسات الجديدة تستبعد الاستراحات تلقائيًا.','Note: older Pomodoro logs without a session type are counted as focus; new break sessions are excluded automatically.')}</p><p class="muted">${X('تقدير المهمة = المدة المحددة × مرات تكرارها في الأسبوع؛ الكتب والكورسات تستخدم التقدير الأسبوعي الاختياري في بيانات العنصر.','Task estimate = set duration × occurrences this week; books and courses use the optional weekly estimate saved on the item.')}</p><h3>${X('حسب المهمة','By task')}</h3><div class="box">${taskTable}</div><h3>${X('حسب الموضوع / التصنيف','By subject / category')}</h3><div class="box">${subjectTable}</div>
    <h2>📈 ${X('نشاط كل يوم','Daily activity')}</h2><div class="box"><div class="wbars">${days.map(x => `<div class="c"><div class="b" style="height:${Math.round(x.n / maxv * 100)}%;${x.future ? 'opacity:.25' : ''}" title="${x.d}: ${x.n}"></div><div class="lb">${weekDayLabel(x.d)}</div></div>`).join('')}</div></div>
    <h2>🔥 ${X('السلاسل الحالية','Current streaks')}</h2><div class="box list">${streaks.length ? streaks.map(([n, i]) => `<a class="row" href="#/item/${i.id}"><div class="t"><b>${esc(i.title)}</b><span class="muted">${i.type === 'habit' ? X('عادة','Habit') : X('مهمة','Task')}</span></div><span class="chip warn">🔥 ${n}</span></a>`).join('') : `<div class="empty"><b>🌱</b>${X('لسه مفيش سلاسل. علّم عادة أو مهمة النهارده','No streaks yet. Complete a task or habit today.')}</div>`}</div><h2>📝 ${X('المراجعة الأسبوعية','Weekly reflection')}</h2><a class="btn pri" href="#/review">${X('ابدأ مراجعة الأسبوع','Start weekly review')}</a>`;
  }
  const noon2 = d => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12);

  // ---------- calendar ----------
  let cal = { y: null, m: null, sel: null };
  const KC = { plan: '#2383e2', cert: '#e03e3e', task: '#d9730d', book: '#0f9d58', movie: '#9b59b6', habit: '#40c463' };
  function calItems() {
    const out = [];
    state.items.forEach(it => {
      if (it.type === 'plan' && it.date) out.push([it.date, it]);
      if (it.type === 'cert' && it.date) out.push([it.date, it]);
      if (it.type === 'task' && it.freq === 'once' && it.due) out.push([it.due, it]);
      if (it.type === 'habit' && it.freq === 'daily' && it.done) Object.keys(it.done).forEach(k => out.push([k, it]));
    });
    return out;
  }
  function calendar() {
    const d = now(); if (cal.y == null) { cal.y = d.getFullYear(); cal.m = d.getMonth(); cal.sel = C.ymd(d); }
    const first = new Date(cal.y, cal.m, 1, 12); const start = C.weekStart(first);
    const its = calItems(); const today = C.ymd(d);
    const names = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];
    let cells = '';
    for (let i = 0; i < 42; i++) {
      const dd = C.addDays(start, i); const k = C.ymd(dd); const here = its.filter(x => x[0] === k);
      if (i >= 35 && dd.getMonth() !== cal.m) break;
      cells += `<button class="dy ${dd.getMonth() !== cal.m ? 'out' : ''} ${k === today ? 'td' : ''} ${k === cal.sel ? 'sel' : ''}" data-act="calsel" data-v="${k}">${dd.getDate()}<span class="dots">${here.slice(0, 4).map(x => `<i style="background:${KC[x[1].type]}"></i>`).join('')}</span></button>`;
    }
    const sel = its.filter(x => x[0] === cal.sel && x[1].type !== 'habit').map(x => x[1]);
    const dh2 = ofType('habit').filter(h => h.freq === 'daily');
    const title = first.toLocaleDateString(state.settings.lang === 'en' ? 'en-US' : 'ar-EG-u-nu-latn', { month: 'long', year: 'numeric' });
    return `<div class="pg-head"><div class="pg-title"><h1>التقويم</h1></div><span><button class="btn" data-act="icsExport">⬇ ICS</button> <a class="btn" href="#/day">🕒 جدول اليوم</a> <button class="btn pri" data-act="calplan">＋ خطة في اليوم المحدد</button></span></div>
    <div class="calh"><button class="btn" data-act="calnav" data-v="-1" aria-label="الشهر اللي فات">›</button><b>${title}</b><button class="btn" data-act="calnav" data-v="1" aria-label="الشهر الجاي">‹</button></div>
    <div class="cal">${names.map(n => `<div class="hd">${isEn() ? L(n).slice(0, 3) : ({ 'السبت': 'سبت', 'الأحد': 'أحد', 'الاثنين': 'إثنين', 'الثلاثاء': 'ثلاثاء', 'الأربعاء': 'أربعاء', 'الخميس': 'خميس', 'الجمعة': 'جمعة' })[n]}</div>`).join('')}${cells}</div>
    <div class="stat2 muted"><span><i style="color:${KC.plan}">●</i> خطة</span><span><i style="color:${KC.cert}">●</i> امتحان</span><span><i style="color:${KC.task}">●</i> مهمة بموعد</span><span><i style="color:${KC.habit}">●</i> عادة اتعملت</span></div>
    <h2>${dfmt(cal.sel, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
    <div class="acts2" style="margin:0 0 10px"><button class="btn sm pri" data-act="caladd" data-t="task" data-d="${cal.sel}">＋ مهمة</button><button class="btn sm" data-act="caladd" data-t="plan" data-d="${cal.sel}">＋ خطة</button><button class="btn sm" data-act="caladd" data-t="cert" data-d="${cal.sel}">＋ امتحان</button></div>
    <div class="box list">${sel.length ? sel.map(rowItem).join('') : '<div class="empty"><b>🗓️</b>مفيش حاجة في اليوم ده</div>'}</div>
    ${dh2.length ? `<h2>🔁 عادات اليوم ده</h2><div class="box list">${dh2.map(h => { const dd2 = C.parse(cal.sel); const dn2 = C.isDone(h, dd2); return `<div class="row ${dn2 ? 'done' : ''}"><button class="ck ${dn2 ? 'on' : ''}" data-act="habtick" data-id="${h.id}" data-d="${cal.sel}" aria-label="تم">${dn2 ? '✓' : ''}</button><div class="t"><a href="#/item/${h.id}">${esc(h.title)}</a></div></div>`; }).join('')}</div>` : ''}`;
  }

  function calendarData() {
    const d = now(); if (cal.y == null) { cal.y = d.getFullYear(); cal.m = d.getMonth(); cal.sel = C.ymd(d); }
    const first = new Date(cal.y, cal.m, 1, 12); const start = C.weekStart(first);
    const its = calItems(); const today = C.ymd(d);
    const names = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];
    const cells = [];
    for (let i = 0; i < 42; i++) {
      const dd = C.addDays(start, i); const k = C.ymd(dd); const here = its.filter(x => x[0] === k);
      if (i >= 35 && dd.getMonth() !== cal.m) break;
      cells.push({ k, cls: 'dy ' + (dd.getMonth() !== cal.m ? 'out' : '') + ' ' + (k === today ? 'td' : '') + ' ' + (k === cal.sel ? 'sel' : ''), day: dd.getDate(), dots: here.slice(0, 4).map(x => KC[x[1].type]) });
    }
    const sel = its.filter(x => x[0] === cal.sel && x[1].type !== 'habit').map(x => x[1]);
    const dh2 = ofType('habit').filter(h => h.freq === 'daily');
    return {
      title: first.toLocaleDateString(state.settings.lang === 'en' ? 'en-US' : 'ar-EG-u-nu-latn', { month: 'long', year: 'numeric' }),
      names: names.map(n => isEn() ? L(n).slice(0, 3) : ({ 'السبت': 'سبت', 'الأحد': 'أحد', 'الاثنين': 'إثنين', 'الثلاثاء': 'ثلاثاء', 'الأربعاء': 'أربعاء', 'الخميس': 'خميس', 'الجمعة': 'جمعة' })[n]),
      cells,
      legend: [[KC.plan, ' خطة'], [KC.cert, ' امتحان'], [KC.task, ' مهمة بموعد'], [KC.habit, ' عادة اتعملت']].map(([color, text]) => ({ color, text })),
      sel: cal.sel,
      selTitle: dfmt(cal.sel, { weekday: 'long', day: 'numeric', month: 'long' }),
      selItems: sel.map(it => itemVM(it)),
      habits: dh2.map(h => { const dd2 = C.parse(cal.sel); const dn2 = C.isDone(h, dd2); return { id: h.id, title: h.title, done: dn2, d: cal.sel }; })
    };
  }

  let dayViewDate = null;
  function dayData() {
    const dstr = dayViewDate || C.ymd(now()), today = C.ymd(now()), d = C.parse(dstr);
    const all = ofType('task').filter(t => {
      if (t.freq === 'once') return (t.due === dstr) || (t.doneDate === dstr) || (!t.due && dstr === today);
      return C.showsToday(t, d);
    });
    const timed = all.filter(t => t.startTime).sort((a, b) => a.startTime.localeCompare(b.startTime));
    const untimed = all.filter(t => !t.startTime).sort((a, b) => PRANK[prioOf(a)] - PRANK[prioOf(b)]);
    const vm = t => ({ id: t.id, title: t.title, chip: t.startTime ? t.startTime : 'بدون وقت', muted: (t.durationMin ? String(t.durationMin) + ' دقيقة' : 'مدة غير محددة') + (t.cat ? ' · ' + t.cat : ''), done: C.isDone(t, d) });
    return { dstr, timedTitle: '⏰ المهام المجدولة (' + timed.length + ')', untimedTitle: '📋 مهام بدون وقت (' + untimed.length + ')', timed: timed.map(vm), untimed: untimed.map(vm) };
  }
  function dayView() {
    const dstr = dayViewDate || C.ymd(now()), today = C.ymd(now()), d = C.parse(dstr);
    const all = ofType('task').filter(t => {
      if (t.freq === 'once') return (t.due === dstr) || (t.doneDate === dstr) || (!t.due && dstr === today);
      return C.showsToday(t, d);
    });
    const timed = all.filter(t => t.startTime).sort((a,b) => a.startTime.localeCompare(b.startTime));
    const untimed = all.filter(t => !t.startTime).sort((a,b) => PRANK[prioOf(a)] - PRANK[prioOf(b)]);
    const row = t => `<div class="row"><span class="chip" style="min-width:76px;text-align:center">${t.startTime ? esc(t.startTime) : 'بدون وقت'}</span><div class="t"><a href="#/item/${t.id}"><b>${esc(t.title)}</b></a><span class="muted">${t.durationMin ? esc(String(t.durationMin)) + ' دقيقة' : 'مدة غير محددة'}${t.cat ? ' · ' + esc(t.cat) : ''}</span></div><button class="ck ${C.isDone(t,d) ? 'on' : ''}" data-act="tick" data-id="${t.id}" aria-label="تم">${C.isDone(t,d) ? '✓' : ''}</button></div>`;
    return `<div class="pg-head"><div class="pg-title"><h1>جدول اليوم</h1></div><button class="btn pri" data-act="dayAddTask">＋ مهمة بوقت</button></div><div class="box"><div class="fld"><label for="day-date">اليوم</label>${dmyField('id="day-date"', dstr, true)}</div><button class="btn sm" data-act="dayToday">العودة للنهارده</button></div><h2>⏰ المهام المجدولة (${timed.length})</h2><div class="box list">${timed.length ? timed.map(row).join('') : '<div class="empty">مفيش مهام محددة بوقت في اليوم ده</div>'}</div><h2>📋 مهام بدون وقت (${untimed.length})</h2><div class="box list">${untimed.length ? untimed.map(row).join('') : '<div class="empty">كل المهام محددة بوقت أو لا توجد مهام</div>'}</div>`;
  }

  function fieldInput(f, val, attr) {
    const [k, l, t, opts] = f; const v = val == null ? '' : val;
    if (t === 'select') { let os = opts; if (v !== '' && v != null && !opts.some(o => String(o[0]) === String(v))) os = opts.concat([[v, v]]); return `<select ${attr} data-f="${k}">${os.map(([ov, ol]) => `<option value="${esc(ov)}" ${String(ov) === String(v) ? 'selected' : ''}>${esc(ol)}</option>`).join('')}</select>`; }
    if (t === 'cat') return `<input ${attr} data-f="${k}" list="cats" value="${esc(v)}" placeholder="اختر أو اكتب"><datalist id="cats">${CATS.map(c => `<option value="${esc(c)}">`).join('')}</datalist>`;
    if (t === 'num') return `<input ${attr} data-f="${k}" type="number" inputmode="numeric" min="0" value="${esc(v)}">`;
    if (t === 'date') return dmyField(`${attr} data-f="${k}"`, v);
    if (t === 'time') return `<input ${attr} data-f="${k}" type="time" value="${esc(v)}">`;
    if (t === 'url') return `<input ${attr} data-f="${k}" type="url" dir="ltr" value="${esc(v)}" placeholder="https://">`;
    return `<input ${attr} data-f="${k}" type="text" value="${esc(v)}">`;
  }
  function visible(f, it) { return !(f[0] === 'due' && it.freq !== 'once') && !(f[0] === 'wd' && it.freq !== 'weekly'); }

  function detailData(id) {
    const it = find(id);
    if (!it) return { found: false };
    const d = now(); const tdef = T[it.type]; const hasCover = !['task', 'habit'].includes(it.type);
    const u = safeSrc(coverUrl(it));
    const title = encodeURIComponent(it.title + (it.type === 'book' ? ' book cover' : it.type === 'movie' ? ' movie poster' : ''));
    const sp = subPct(it);
    const p = pct(it);
    const prog = { kind: it.type, pct: p };
    if (it.type === 'playlist') { prog.b1 = C.num(it.watched) + ' / ' + C.num(it.total); prog.muted = '· باقي ' + C.remaining(it) + ' فيديو · ' + p + '%'; prog.fin = C.finishDate(it, d) ? 'بالمعدل ده هتخلص حوالي ' + dfmt(C.finishDate(it, d), { day: 'numeric', month: 'long' }) : null; }
    if (it.type === 'book') { prog.b1 = C.num(it.read) + ' / ' + C.num(it.pages) + ' صفحة'; prog.muted = '· ' + p + '%'; prog.fin = C.finishDate(it, d) ? 'هتخلصه حوالي ' + dfmt(C.finishDate(it, d), { day: 'numeric', month: 'long' }) : null; }
    if (it.type === 'cert') { const dl = C.daysLeft(it.date, d), tp = C.topicsPerDay(it, d); prog.b1 = dl == null ? 'حدد تاريخ الامتحان' : dl > 0 ? 'باقي ' + dl + ' يوم' : dl === 0 ? 'الامتحان النهارده' : 'الامتحان عدّى'; prog.muted = '· المواضيع ' + p + '%'; prog.tp = tp ? 'محتاج ' + tp + ' موضوع في اليوم' : null; prog.focus = it.focus ? '⏱ مجموع المذاكرة: ' + Math.round(it.focus / 60 * 10) / 10 + ' ساعة' : null; }
    if (it.type === 'task' || it.type === 'habit') { const st = C.streak(it, d); prog.done = C.isDone(it, d); prog.stateText = it.type === 'task' ? (prog.done ? 'تمت في الفترة الحالية' : 'لسه') : (prog.done ? 'اتعملت في الفترة الحالية' : 'لسه'); prog.streak = st ? '🔥 سلسلة ' + st : null; prog.focus = it.focus ? '⏱ ' + Math.round(it.focus / 60 * 10) / 10 + ' س' : null; if (it.type === 'habit' && it.freq === 'daily') prog.last14 = [13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0].map(n => C.isDone(it, C.addDays(d, -n))); }
    const fields = tdef.fields.filter(f => visible(f, it)).map(f => {
      const [k, l, t, opts] = f; const v = it[k] == null ? '' : it[k];
      const out = { k, label: l, kind: t, v };
      if (t === 'select') { let os = opts; if (v !== '' && v != null && !opts.some(o => String(o[0]) === String(v))) os = opts.concat([[v, v]]); out.opts = os.map(([ov, ol]) => [ov, ol, String(ov) === String(v)]); }
      if (t === 'cat') out.cats = CATS;
      return out;
    });
    const alerts = [];
    if (isCourse(it)) { const bd = behindDays(it, d); if (bd > 0) alerts.push('⏰ متأخر عن الخطة ' + bd + ' يوم' + (it.type === 'playlist' && C.finishDate(it, d) ? ' · التوقع تخلص ' + dfmt(C.finishDate(it, d), { day: 'numeric', month: 'long', year: 'numeric' }) : '')); if (it.type === 'cert' && it.expiry) { const dl = C.daysLeft(it.expiry, d); if (dl != null && dl <= 90) alerts.push(dl < 0 ? '🔔 الشهادة انتهت، جدّدها' : dl === 0 ? '🔔 الشهادة بتنتهي النهارده' : '🔔 الشهادة بتنتهي بعد ' + dl + ' يوم، جدّدها'); } }
    return {
      found: true, id: it.id, hasCover, grad: grad(it), coverSrc: u,
      canAutoCover: it.type === 'book' || it.type === 'movie', hasCoverImg: !!it.cover,
      coverIt: itemVM(it), title: it.title, typeChip: tdef.icon + ' ' + tdef.label, fav: !!it.fav,
      coverHint: it.type === 'book' || it.type === 'movie', coverHintUrl: 'https://www.google.com/search?tbm=isch&q=' + title, coverHintLink: 'دوّر على ' + (it.type === 'book' ? 'غلاف' : 'بوستر'),
      prog, alerts,
      icon: it.icon || '', typeIcon: tdef.icon, fields,
      todosLabel: it.type === 'cert' ? 'مواضيع الامتحان' : it.type === 'task' ? 'قائمة تحقق إضافية' : 'قائمة تحقق',
      subPct: sp, subPctText: sp != null ? sp + '%' : null,
      todos: (it.todos || []).map((x, i) => ({ i, itemId: it.id, d: !!x.d, t: x.t })),
      newTodoPh: it.type === 'task' ? 'أضف بند قائمة التحقق واضغط Enter' : 'أضف بند واضغط Enter',
      subtasks: it.type === 'task' ? { counts: (it.subtasks || []).filter(x => x.done).length + '/' + (it.subtasks || []).length, rows: (it.subtasks || []).map(x => ({ id: x.id, itemId: it.id, done: !!x.done, t: x.t })) } : null,
      quotes: it.type === 'book' ? (it.quotes || []).map((x, i) => ({ i, text: '“' + x.t + '”' })) : null,
      notes: it.notes || '',
      linkedNotes: ['book', 'playlist', 'cert'].includes(it.type) ? (it.linkedNotes || []).map(x => ({ id: x.id, itemId: it.id, head: x.created ? dfmt(x.created) : 'ملاحظة مرتبطة', text: x.text })) : null
    };
  }
  function detail(id) {
    const it = find(id);
    if (!it) return `<div class="empty"><b>🤷</b>العنصر مش موجود<br><a class="btn" href="#/">الرئيسية</a></div>`;
    const d = now(); const tdef = T[it.type]; const hasCover = !['task', 'habit'].includes(it.type);
    const u = safeSrc(coverUrl(it));
    const title = encodeURIComponent(it.title + (it.type === 'book' ? ' book cover' : it.type === 'movie' ? ' movie poster' : ''));
    let prog = '';
    if (it.type === 'playlist') prog = `<div class="box" style="margin-top:12px"><b>${C.num(it.watched)} / ${C.num(it.total)}</b> <span class="muted">· باقي ${C.remaining(it)} فيديو · ${pct(it)}%</span>${bar(it)}<div class="big-btns"><button class="btn" data-act="bump" data-id="${it.id}" data-d="1">+1 فيديو</button><button class="btn" data-act="bump" data-id="${it.id}" data-d="5">+5</button><button class="btn" data-act="bump" data-id="${it.id}" data-d="-1">−1</button></div>${C.finishDate(it, d) ? `<div class="muted" style="margin-top:6px">بالمعدل ده هتخلص حوالي ${dfmt(C.finishDate(it, d), { day: 'numeric', month: 'long' })}</div>` : ''}</div>`;
    if (it.type === 'book') prog = `<div class="box" style="margin-top:12px"><b>${C.num(it.read)} / ${C.num(it.pages)} صفحة</b> <span class="muted">· ${pct(it)}%</span>${bar(it)}<div class="big-btns"><button class="btn" data-act="bump" data-id="${it.id}" data-d="10">+10 ص</button><button class="btn" data-act="bump" data-id="${it.id}" data-d="25">+25</button><button class="btn" data-act="bump" data-id="${it.id}" data-d="-10">−10</button></div>${C.finishDate(it, d) ? `<div class="muted" style="margin-top:6px">هتخلصه حوالي ${dfmt(C.finishDate(it, d), { day: 'numeric', month: 'long' })}</div>` : ''}</div>`;
    if (it.type === 'cert') { const dl = C.daysLeft(it.date, d), tp = C.topicsPerDay(it, d); prog = `<div class="box" style="margin-top:12px"><b>${dl == null ? 'حدد تاريخ الامتحان' : dl > 0 ? 'باقي ' + dl + ' يوم' : dl === 0 ? 'الامتحان النهارده' : 'الامتحان عدّى'}</b> <span class="muted">· المواضيع ${pct(it)}%</span>${bar(it)}${tp ? `<div class="muted" style="margin-top:6px">محتاج ${tp} موضوع في اليوم</div>` : ''}<div class="big-btns"><button class="btn" data-act="pomo" data-id="${it.id}">⏱ مؤقت مذاكرة</button></div>${it.focus ? `<div class="muted" style="margin-top:4px">⏱ مجموع المذاكرة: ${Math.round(it.focus / 60 * 10) / 10} ساعة</div>` : ''}</div>`; }
    if (it.type === 'task') { const st = C.streak(it, d); prog = `<div class="box" style="margin-top:12px;display:flex;align-items:center;gap:10px"><button class="ck ${C.isDone(it, d) ? 'on' : ''}" data-act="tick" data-id="${it.id}">${C.isDone(it, d) ? '✓' : ''}</button><span>${C.isDone(it, d) ? 'تمت في الفترة الحالية' : 'لسه'}</span>${st ? `<span class="chip warn">🔥 سلسلة ${st}</span>` : ''}${it.focus ? `<span class="chip">⏱ ${Math.round(it.focus / 60 * 10) / 10} س</span>` : ''}<button class="btn sm" data-act="pomo" data-id="${it.id}">⏱ مؤقت</button></div>`; }
    if (it.type === 'habit') { const st2 = C.streak(it, d); prog = `<div class="box" style="margin-top:12px"><div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap"><button class="ck ${C.isDone(it, d) ? 'on' : ''}" data-act="tick" data-id="${it.id}">${C.isDone(it, d) ? '✓' : ''}</button><span>${C.isDone(it, d) ? 'اتعملت في الفترة الحالية' : 'لسه'}</span>${st2 ? `<span class="chip warn">🔥 سلسلة ${st2}</span>` : ''}${it.focus ? `<span class="chip">⏱ ${Math.round(it.focus / 60 * 10) / 10} س</span>` : ''}<button class="btn sm" data-act="pomo" data-id="${it.id}">⏱ مؤقت</button></div>${it.freq === 'daily' ? `<div class="h7" style="margin-top:10px">${[13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0].map(n => `<i class="${C.isDone(it, C.addDays(d, -n)) ? 'on' : ''}"></i>`).join('')}</div><div class="muted" style="margin-top:4px">آخر 14 يوم</div>` : ''}</div>`; }
    const todosLabel = it.type === 'cert' ? 'مواضيع الامتحان' : it.type === 'task' ? 'قائمة تحقق إضافية' : 'قائمة تحقق';
    const todos = (it.todos || []).map((x, i) => `<div class="tl ${x.d ? 'd' : ''}"><button class="ck ${x.d ? 'on' : ''}" data-act="todo" data-id="${it.id}" data-i="${i}">${x.d ? '✓' : ''}</button><input class="tinp" data-te="${i}" data-id="${it.id}" value="${esc(x.t)}" aria-label="تعديل"><button class="x" data-act="deltodo" data-id="${it.id}" data-i="${i}" aria-label="حذف">×</button></div>`).join('');
    const quotes = (it.quotes || []).map((x, i) => `<div class="tl"><span>“${esc(x.t)}”</span><button class="x" data-act="delquote" data-id="${it.id}" data-i="${i}" aria-label="حذف">×</button></div>`).join('');
    const subtasks = (it.type === 'task' ? (it.subtasks || []) : []).map((x, i) => `<div class="tl ${x.done ? 'd' : ''}"><button class="ck ${x.done ? 'on' : ''}" data-act="subtaskTick" data-id="${it.id}" data-subid="${x.id}" aria-label="${x.done ? 'إلغاء إنجاز' : 'إنجاز المهمة الفرعية'}">${x.done ? '✓' : ''}</button><input class="tinp" data-subtask-edit="${x.id}" data-id="${it.id}" value="${esc(x.t)}" aria-label="تعديل المهمة الفرعية"><button class="x" data-act="subtaskDel" data-id="${it.id}" data-subid="${x.id}" aria-label="حذف المهمة الفرعية">×</button></div>`).join('');
    const linkedNotes = ['book','playlist','cert'].includes(it.type) ? (it.linkedNotes || []).map(x => `<div class="box" style="margin:8px 0"><div class="muted" style="font-size:12px;margin-bottom:5px">${x.created ? dfmt(x.created) : 'ملاحظة مرتبطة'}</div><textarea class="notes" data-linked-note-edit="${x.id}" data-id="${it.id}" rows="3" aria-label="تعديل الملاحظة المرتبطة">${esc(x.text)}</textarea><div class="big-btns"><button class="btn sm pri" data-act="linkedNoteSave" data-id="${it.id}" data-noteid="${x.id}">حفظ التعديل</button><button class="btn sm bad" data-act="linkedNoteDel" data-id="${it.id}" data-noteid="${x.id}">حذف</button></div></div>`).join('') : '';
    return `${hasCover ? `<div class="hero" style="--g:${grad(it)}">${u ? `<img src="${esc(u)}" alt="" onerror="this.remove()">` : ''}<div class="acts"><label class="btn sm" style="cursor:pointer">📷 صورة من الجهاز<input type="file" accept="image/*" id="cfile" hidden></label><button class="btn sm" data-act="coverurl" data-id="${it.id}">🔗 رابط</button>${it.type === 'book' || it.type === 'movie' ? `<button class="btn sm" data-act="autocover" data-id="${it.id}">🔎 تلقائي</button>` : ''}${it.cover ? `<button class="btn sm" data-act="coverrm" data-id="${it.id}">إزالة</button>` : ''}</div></div>` : '<div style="height:6px"></div>'}
    <div class="dhead" ${hasCover ? '' : 'style="margin-top:8px"'}>${hasCover ? `<div class="poster">${coverEl(it)}</div>` : ''}<div class="ttl pg-title"><textarea class="big" rows="2" data-f="title" aria-label="العنوان">${esc(it.title)}</textarea><p class="pg-sub"><span class="chip">${tdef.icon} ${tdef.label}</span></p></div><span class="pg-acts"><button class="favb" data-act="fav" data-id="${it.id}" aria-label="مفضلة">${it.fav ? '⭐' : '☆'}</button><button class="btn sm" data-act="back">→ رجوع</button></span></div>
    ${hasCover ? `<div class="muted" style="margin-top:8px" id="coverhint">${it.type === 'book' || it.type === 'movie' ? `مفيش صورة؟ <a style="color:var(--ac)" target="_blank" rel="noopener noreferrer" href="https://www.google.com/search?tbm=isch&q=${title}">دوّر على ${it.type === 'book' ? 'غلاف' : 'بوستر'}</a> وانزّل الصورة وارفعها من الجهاز.` : ''}</div>` : ''}
    ${prog}${detAlert(it, d)}
    <div class="props"><div class="prop"><label>الأيقونة</label><input data-f="icon" value="${esc(it.icon || '')}" placeholder="${tdef.icon}" maxlength="4"></div>${tdef.fields.filter(f => visible(f, it)).map(f => `<div class="prop"><label>${f[1]}</label>${fieldInput(f, it[f[0]])}</div>`).join('')}</div>
    <h2>☑️ ${todosLabel}${subPct(it) != null ? ` <small class="muted">${subPct(it)}%</small>` : ''}</h2>${subPct(it) != null ? `<div class="bar ${subPct(it) >= 100 ? 'ok' : ''}"><i style="width:${subPct(it)}%"></i></div>` : ''}<div id="todos">${todos}</div>
    <div class="tl"><input type="text" id="newtodo" placeholder="${it.type === 'task' ? 'أضف بند قائمة التحقق واضغط Enter' : 'أضف بند واضغط Enter'}"><button class="btn" data-act="addtodo" data-id="${it.id}">إضافة</button></div>
    ${it.type === 'task' ? `<h2>🧩 المهام الفرعية المستقلة <small class="muted">${(it.subtasks || []).filter(x => x.done).length}/${(it.subtasks || []).length}</small></h2><p class="muted">إنجاز كل مهمة فرعية مستقل ولا يغيّر حالة المهمة الرئيسية.</p><div id="subtasks-list">${subtasks || '<div class="empty">مفيش مهام فرعية لسه</div>'}</div><div class="tl"><input id="new-subtask" maxlength="500" placeholder="أضف مهمة فرعية مستقلة…"><button class="btn" data-act="subtaskAdd" data-id="${it.id}">إضافة</button></div>` : ''}
    ${it.type === 'book' ? `<h2>💬 اقتباسات</h2><div id="quotes">${quotes}</div><div class="tl"><input type="text" id="newquote" placeholder="أضف اقتباس واضغط Enter"><button class="btn" data-act="addquote" data-id="${it.id}">إضافة</button></div>` : ''}
    <h2>📝 ملاحظات</h2><textarea class="notes" id="notes" data-id="${it.id}" placeholder="اكتب ملاحظاتك، ملخص الكتاب، رأيك في الفيلم...">${esc(it.notes || '')}</textarea>
    ${['book','playlist','cert'].includes(it.type) ? `<h2>🔗 ملاحظات مرتبطة بالعنصر</h2><p class="muted">ملاحظات مستقلة مرتبطة بهذا الكتاب أو الكورس، مع الاحتفاظ بالملاحظات الأساسية كما هي.</p><div id="linked-notes">${linkedNotes || '<div class="empty">مفيش ملاحظات مرتبطة لسه</div>'}</div><div class="tl"><textarea id="new-linked-note" rows="3" maxlength="10000" placeholder="اكتب ملاحظة أو ملخصًا أو فكرة…"></textarea><button class="btn" data-act="linkedNoteAdd" data-id="${it.id}">إضافة ملاحظة</button></div>` : ''}
    <div style="margin-top:20px"><button class="btn bad" data-act="del" data-id="${it.id}">🗑 حذف</button></div>`;
  }

  function settings() {
    const th = document.documentElement.getAttribute('data-theme') || 'auto', ac = document.documentElement.getAttribute('data-accent') || 'green';
    return `<div class="pg-head"><div class="pg-title"><h1>الإعدادات</h1></div></div>
    <div class="box"><div class="fld"><label>اسمك (يظهر في الترحيب)</label><input id="sname" value="${esc(state.settings.name || '')}"></div>
    <div class="fld"><label>اللغة / Language</label><div class="seg" style="display:inline-flex"><button class="${state.settings.lang !== 'en' ? 'on' : ''}" data-act="lang" data-v="ar">العربية</button><button class="${state.settings.lang === 'en' ? 'on' : ''}" data-act="lang" data-v="en">English</button></div></div>
    <div class="fld"><label>المظهر</label><div class="seg" style="display:inline-flex">${[['auto', 'تلقائي'], ['light', 'فاتح'], ['dark', 'داكن']].map(([v, l]) => `<button class="${th === v ? 'on' : ''}" data-act="theme" data-v="${v}">${l}</button>`).join('')}</div></div>
    <div class="fld"><label>لون التطبيق</label><div class="swatches">${[['green','أخضر','#287b6c'],['blue','أزرق','#2f6fb5'],['purple','بنفسجي','#7b4fb8'],['orange','برتقالي','#c4661a'],['rose','وردي','#c24569'],['teal','تركواز','#1f8a9a']].map(([v, l, c]) => `<button class="sw ${ac === v ? 'on' : ''}" style="--c:${c}" data-act="accent" data-v="${v}" aria-label="${l}" aria-pressed="${ac === v}"></button>`).join('')}</div></div></div>
    <h2>🏷️ التصنيفات</h2><div class="box"><p class="muted">أضف وعدّل واحذف التصنيفات اللي بتختار منها. التعديل بيتطبق على العناصر القديمة. الحذف بيشيل التصنيف من القائمة بس، والعناصر اللي عليه بتفضل محتفظة بيه.</p>
    ${['book', 'movie', 'course', 'platform'].map(g => `<div class="fld"><label>${CAT_LABEL[g]}</label><div class="chips" style="flex-wrap:wrap">${catList(g).map((c, i) => `<span class="catrow" style="display:inline-flex;gap:4px;margin:2px"><input data-cr="${g}|${i}" value="${esc(c)}" aria-label="تعديل التصنيف" style="width:7.5em"><button class="btn sm bad" data-act="catdel" data-g="${g}" data-i="${i}" aria-label="حذف">🗑</button></span>`).join('')}</div>
    <div class="tl" style="margin-top:6px"><input type="text" id="newcat-${g}" placeholder="تصنيف جديد واضغط Enter"><button class="btn" data-act="catadd" data-g="${g}">إضافة</button></div>
    <button class="btn sm" data-act="catreset" data-g="${g}" style="margin-top:6px">رجوع للقائمة الأصلية</button></div>`).join('')}</div>
    ${cloudBox()}
    <h2>💾 النسخة الاحتياطية</h2><div class="box"><p class="muted">${sbSess ? X('البيانات محفوظة على جهازك وعلى حسابك السحابي. ', 'Your data is saved on this device and in your cloud account. ') : 'البيانات محفوظة على جهازك فقط. '}اعمل نسخة احتياطية من وقت للتاني.</p>
    <div class="big-btns"><button class="btn pri" data-act="export">تصدير ملف</button><button class="btn" data-act="showjson">عرض النص للنسخ</button><label class="btn" style="cursor:pointer">استيراد ملف<input type="file" id="ifile" accept=".json,.txt,application/json,text/plain" hidden></label>${hasPrev() ? '<button class="btn" data-act="restoreprev">استرجاع نسخة ما قبل الاستيراد</button>' : ''}${hasRawBk() ? '<button class="btn" data-act="dlraw">تنزيل نسخة الاسترجاع</button>' : ''}</div>
    <div id="jsonbox"></div></div>
    <h2>🧪 بيانات</h2><div class="box"><div class="big-btns"><button class="btn" data-act="demo">إضافة بيانات تجريبية</button><button class="btn bad" data-act="wipe">${wipeSignedIn() ? 'مسح كل البيانات (والسحابة)' : 'مسح كل البيانات'}</button></div>${wipeSignedIn() ? '<p class="muted">أنت مسجل دخول: المسح هيمسح نسختك على السحابة وعلى كل أجهزتك كمان. لو غلطت تقدر ترجّع نسخة قديمة من الإعدادات (آخر 40 نسخة).</p>' : ''}</div>
    ${lockSettingsBox()}${installBox()}<p class="muted"><a class="btn" href="#/report">📈 التقرير الشهري</a></p>
    <p class="muted" style="margin-top:20px">سبيلي v8 · ${state.items.length} عنصر</p>`;
  }

  // View-model for the settings screen (js/settings-react.js): mirrors settings()/cloudBox()/lockSettingsBox()/installBox() exactly.
  function settingsData() {
    const th = document.documentElement.getAttribute('data-theme') || 'auto', ac = document.documentElement.getAttribute('data-accent') || 'green';
    const has = !!pinRec(), web = /^https?:$/.test(location.protocol);
    const sw = !web ? X('مفتوح كملف على الجهاز (file://): التثبيت وخدمة العمل بدون نت مش متاحين بالشكل ده.', 'Opened as a local file (file://): install and the offline service are not available this way.') : pw.sw === 'ready' ? X('✓ جاهز للعمل بدون نت وللتثبيت.', '✓ Ready for offline use and install.') : pw.sw === 'fail' ? X('ملف sw.js مش موجود جنب الصفحة على السيرفر، فالتخزين للعمل بدون نت مش شغال. ارفعه جنبها.', 'sw.js was not found next to this page on the server, so offline caching is off. Upload it next to the page.') : X('بيتجهّز…', 'Setting up…');
    return {
      title: 'الإعدادات',
      nameLabel: 'اسمك (يظهر في الترحيب)', name: state.settings.name || '',
      langLabel: 'اللغة / Language', langs: [{ v: 'ar', l: 'العربية', on: state.settings.lang !== 'en' }, { v: 'en', l: 'English', on: state.settings.lang === 'en' }],
      themeLabel: 'المظهر', themes: [['auto', 'تلقائي'], ['light', 'فاتح'], ['dark', 'داكن']].map(p => ({ v: p[0], l: p[1], on: th === p[0] })),
      accentLabel: 'لون التطبيق',
      accents: [['green', 'أخضر', '#287b6c'], ['blue', 'أزرق', '#2f6fb5'], ['purple', 'بنفسجي', '#7b4fb8'], ['orange', 'برتقالي', '#c4661a'], ['rose', 'وردي', '#c24569'], ['teal', 'تركواز', '#1f8a9a']].map(p => ({ v: p[0], l: p[1], c: p[2], on: ac === p[0], pressed: ac === p[0] ? 'true' : 'false' })),
      catsTitle: '🏷️ التصنيفات',
      catsDesc: 'أضف وعدّل واحذف التصنيفات اللي بتختار منها. التعديل بيتطبق على العناصر القديمة. الحذف بيشيل التصنيف من القائمة بس، والعناصر اللي عليه بتفضل محتفظة بيه.',
      groups: ['book', 'movie', 'course', 'platform'].map(g => ({ g, label: CAT_LABEL[g], cats: catList(g).map((c, i) => ({ i, c })), ph: 'تصنيف جديد واضغط Enter', add: 'إضافة', reset: 'رجوع للقائمة الأصلية', editAria: 'تعديل التصنيف', delAria: 'حذف' })),
      cloud: {
        title: X('الحفظ السحابي', 'Cloud sync'),
        signedIn: !!sbSess, email: sbSess ? (sbSess.email || '') : '', stat: sbSess ? sbStatText() : '', statKind: sbSess ? sbStatKind() : '',
        signedAs: X('متصل بحساب', 'Signed in as'),
        now: X('زامن دلوقتي', 'Sync now'), out: X('تسجيل الخروج', 'Sign out'), hist: X('استرجاع نسخة قديمة', 'Restore an older version'),
        desc: X('سجّل دخول عشان بياناتك تتحفظ على السحابة وتظهر على كل أجهزتك. التطبيق بيفضل شغال على الجهاز حتى من غير نت.', 'Sign in to save your data in the cloud and see it on all your devices. The app keeps working on this device even offline.'),
        emailLabel: X('الإيميل', 'Email'), pwLabel: X('الباسورد', 'Password'), signIn: X('تسجيل الدخول', 'Sign in')
      },
      backupTitle: '💾 النسخة الاحتياطية',
      snapsTitle: '🕘 ' + X('نسخ تلقائية على الجهاز', 'Automatic snapshots on this device'),
      snapsHint: X('بتتعمل لوحدها وانت بتستخدم التطبيق، وترجعها بضغطة لو حصلت مشكلة.', 'Taken automatically as you use the app, and restorable in one tap if something goes wrong.'),
      snapsEmpty: X('لسه مفيش نسخ تلقائية. أول ما تعدّل حاجة هتتعمل لوحدها.', 'No automatic snapshots yet. The first change you make will create one.'),
      snaps: snapList().map((x, i) => ({ i, when: snapWhen(x.t), restore: X('استرجاع', 'Restore') })),
      backupPre: sbSess ? X('البيانات محفوظة على جهازك وعلى حسابك السحابي. ', 'Your data is saved on this device and in your cloud account. ') : 'البيانات محفوظة على جهازك فقط. ',
      backupTail: 'اعمل نسخة احتياطية من وقت للتاني.',
      exportBtn: 'تصدير ملف', jsonBtn: 'عرض النص للنسخ', importBtn: 'استيراد ملف',
      restoreBtn: hasPrev() ? 'استرجاع نسخة ما قبل الاستيراد' : null, rawBtn: hasRawBk() ? 'تنزيل نسخة الاسترجاع' : null,
      dataTitle: '🧪 بيانات', demoBtn: 'إضافة بيانات تجريبية',
      wipeBtn: wipeSignedIn() ? 'مسح كل البيانات (والسحابة)' : 'مسح كل البيانات',
      wipeWarn: wipeSignedIn() ? 'أنت مسجل دخول: المسح هيمسح نسختك على السحابة وعلى كل أجهزتك كمان. لو غلطت تقدر ترجّع نسخة قديمة من الإعدادات (آخر 40 نسخة).' : null,
      lock: {
        title: '🔒 ' + X('قفل التطبيق', 'App lock'), has,
        label: X('قفل شاشة، مش تشفير', 'Screen lock, not encryption'),
        desc: X('رقم سري بيتطلب عند فتح التطبيق، وبعد ما تسيبه ٥ دقايق أو أكتر. القفل بيمنع حد يفتح التطبيق من غير الرقم، بس مش بيشفّر البيانات: البيانات محفوظة في المتصفح، وأي حد بيدخل على جهازك ويستخدم أدوات المتصفح يقدر يوصلها من غير الرقم. قفل شاشة الموبايل نفسه هو الحماية الأقوى. ولو نسيت الرقم، لازم تمسح البيانات.', "A PIN is asked for when the app opens, and again after you have been away for 5 minutes or more. The lock stops someone opening the app without the PIN, but it does not encrypt the data: the data is kept in the browser, and anyone who gets into your device and uses the browser's developer tools can read it without the PIN. Your phone's own screen lock is the stronger protection. If you forget the PIN, the data has to be erased."),
        l1: has ? X('رقم جديد (٤ إلى ١٢ رقم)', 'New PIN (4 to 12 digits)') : X('الرقم السري (٤ إلى ١٢ رقم)', 'PIN (4 to 12 digits)'),
        l2: X('أكّد الرقم', 'Confirm PIN'), l0: X('الرقم الحالي', 'Current PIN'),
        set: has ? X('تغيير الرقم', 'Change PIN') : X('تفعيل القفل', 'Turn on lock'), off: has ? X('إلغاء القفل', 'Turn off lock') : null,
        hint: X('٦ أرقام أو أكتر أأمن من ٤. القفل بيبطّأ المحاولات على التطبيق، لكنه مش حماية من التخمين لو حد أخد نسخة من بيانات المتصفح.', "Six digits or more is safer than four. The lock slows attempts inside the app, but it is not protection against guessing if someone copies the browser's data.")
      },
      install: {
        title: '📲 ' + X('التثبيت والعمل بدون نت', 'Install and offline'),
        desc: X('الملف نفسه شغال بدون نت لأنه ملف واحد والبيانات على جهازك. الاستثناءات: قراءة الفاتورة بالكاميرا وأغلفة الكتب من النت بتحتاج اتصال. التثبيت كأيقونة على الشاشة الرئيسية بيحتاج إن الصفحة تكون مرفوعة على رابط https مع ملف sw.js جنبها، ومينفعش من ملف محلي.', 'The file itself works offline because it is one file and the data lives on your device. Exceptions: camera receipt reading and book covers from the net need a connection. Installing as a home-screen icon needs the page to be hosted at an https link with sw.js next to it, it cannot work from a local file.'),
        st: sw, prompt: !!pw.prompt, install: '📲 ' + X('ثبّت التطبيق', 'Install app'), dl: '⬇️ ' + X('نزّل ملف sw.js', 'Download sw.js')
      },
      reportLink: '📈 التقرير الشهري',
      version: 'سبيلي v8 · ' + state.items.length + ' عنصر'
    };
  }
  // ---------- quick capture, more menu and weekly reflection ----------
  function inboxItems() { state.settings.inbox = Array.isArray(state.settings.inbox) ? state.settings.inbox : []; return state.settings.inbox; }
  function morePage() {
    const links = [['#/movies','🎬','الأفلام والمسلسلات'],['#/learning','🎓','التعلّم'],['#/plans','🗺️','الخطط'],['#/calendar','📅','التقويم'],['#/day','🕒','جدول اليوم'],['#/week','📊','إحصائيات الأسبوع'],['#/review','📝','المراجعة الأسبوعية'],['#/inbox','📥','صندوق الوارد'],['#/goals','🎯','أهداف السنة'],['#/report','📈','التقرير الشهري'],['#/yearplan','🧭','الخطة السنوية'],['#/settings','⚙️','الإعدادات']];
    return `<div class="pg-head"><div class="pg-title"><h1>المزيد</h1></div></div><div class="box list">${links.map(x => `<a class="row" href="${x[0]}"><span style="font-size:22px">${x[1]}</span><b class="t">${x[2]}</b><span class="muted">‹</span></a>`).join('')}</div>`;
  }
  function inboxPage() {
    const items = inboxItems();
    return `<div class="pg-head"><div class="pg-title"><h1>صندوق الوارد</h1></div><span class="chip">${items.length}</span></div><p class="muted">اجمع أي فكرة أو مهمة بسرعة، ورتّبها لاحقًا.</p><div class="qa"><input id="inbox-input" maxlength="240" placeholder="اكتب أي حاجة عايز تفتكرها…"><button class="btn pri" data-act="inboxAdd">＋ إضافة</button></div><div class="box list">${items.length ? items.slice().reverse().map(x => `<div class="row"><div class="t"><b>${x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.text)}</a>` : esc(x.text)}</b><span class="muted">${x.url ? '🔗 ' + esc(linkHost(x.url)) + ' · ' : ''}${x.created ? dfmt(x.created) : ''}</span></div><button class="btn sm" data-act="inboxTask" data-id="${x.id}">تحويل لمهمة</button><button class="ib2" data-act="inboxDel" data-id="${x.id}" aria-label="حذف">🗑</button></div>`).join('') : '<div class="empty">📭 صندوق الوارد فارغ حاليًا</div>'}</div>`;
  }
  // The weekly review keeps what he is typing in memory until he saves it. Every render unmounts and remounts the
  // React screen, so an uncontrolled field would otherwise come back holding the saved value and swallow the edit,
  // which is what the 60-second sync tick used to do to a half-written review.
  let rv = { ws: null, sel: null, base: null, good: '', hard: '', next: '' };
  // Every review is stored under the date of the week it belongs to, so a week can never own two entries.
  function reviewWeeks() {
    const cur = C.ymd(C.weekStart(now()));
    // A week holding unsaved text stays on the list even when it has no saved review and is no longer the current
    // week. Otherwise the text he typed there becomes unreachable once the week rolls over, or a sync drops that
    // week's review, and Save would write an empty record for a week he never looked at.
    const keys = Object.keys(Object.assign({}, state.settings.weeklyReviews || {}, rvDrafts)).filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k));
    // The week the form is showing stays on the list even when it holds no saved review and no draft any more (he
    // cleared it), otherwise Save would fall back to the current week and write his text there instead.
    if (rv.sel && /^\d{4}-\d{2}-\d{2}$/.test(rv.sel) && keys.indexOf(rv.sel) < 0) keys.push(rv.sel);
    if (keys.indexOf(cur) < 0) keys.push(cur);
    // The year is part of the label: without it a review from 2022-01-01 and one from 2028-01-01 both read
    // "Jan 1" and he cannot tell which week a chip or the heading is about.
    const wl = w => dfmt(w, { day: 'numeric', month: 'short', year: 'numeric' });
    return keys.sort().reverse().map(w => ({ w, label: wl(w), current: w === cur }));
  }
  // Unsaved text is kept per week, so clicking a week chip, switching weeks and coming back, or a sync re-render
  // never throws away what he has typed. Drafts are dropped only when the whole state is deliberately swapped for
  // another one: a backup restore, an import, or a cloud account handover. A background sync that replaces the state
  // object with the same account's data keeps them, so a sync landing mid-sentence never loses the sentence, and
  // nothing typed in one account can be shown as, or saved into, another account's review.
  let rvDrafts = {};
  function rvForget() { rvDrafts = {}; rv = { ws: null, sel: null, base: null, good: '', hard: '', next: '' }; }
  // The marker drops the drafts in this tab, so the form that is already on screen must stop showing them: its fields
  // are put back to what the saved review says now, in place and without a redraw. A redraw from here would run against
  // the state this tab still holds, and when the restored bytes are identical no KEY event follows to correct it, so
  // the text left in the fields would be typed over and then thrown away at Save while the old value was written back.
  function rvResetForm() {
    const wr = (state && state.settings && state.settings.weeklyReviews) || {};
    const wk = (rv.sel && /^\d{4}-\d{2}-\d{2}$/.test(rv.sel)) ? rv.sel : (rv.ws || C.ymd(C.weekStart(now())));
    const sv = wr[wk] || {};
    const base = { good: sv.good || '', hard: sv.hard || '', next: sv.next || '' };
    rvForget();
    rv = { ws: wk, sel: wk, base: base, good: base.good, hard: base.hard, next: base.next };
    [['review-good', 'good'], ['review-hard', 'hard'], ['review-next', 'next']].forEach(([id, k]) => {
      const el = document.getElementById(id);
      if (el && el.value !== base[k]) el.value = base[k];
    });
  }
  // A deliberate replacement (an import, a restore, a cloud account handover, a wipe) is announced to the other tabs
  // through this marker, so a tab holding unsaved review text drops it instead of saving it over the new data.
  // An ordinary same-account sync writes the data without the marker, and drafts are kept there.
  // A replacement is handled once per tab. The marker this tab has already accounted for starts at whatever an
  // earlier session left behind, so a tab opened after a replacement does not read that stale marker as a new one
  // and throw away the first draft typed in it.
  let rvSeenReplace = (() => { try { return Number(localStorage.getItem(KEY + '_replaced')) || 0; } catch (e) { return 0; } })();
  // Publishing a replacement here also accounts for it, so this tab's own import is not replayed at it afterwards.
  const rvMarkReplace = () => { const m = Date.now(); try { localStorage.setItem(KEY + '_replaced', String(m)); } catch (e) { } rvSeenReplace = m; };
  // Only a marker this tab has not accounted for is another tab's new replacement.
  const rvTakeReplace = () => { let m = 0; try { m = Number(localStorage.getItem(KEY + '_replaced')) || 0; } catch (e) { } if (!m || m === rvSeenReplace) return false; rvSeenReplace = m; return true; };
  const rvSavedOf = w => { const r = state.settings.weeklyReviews[w] || {}; return { good: r.good || '', hard: r.hard || '', next: r.next || '' }; };
  const rvDiffers = (a, b) => !!a && (a.good !== b.good || a.hard !== b.hard || a.next !== b.next);
  function reviewData() {
    const cur = C.ymd(C.weekStart(now()));
    state.settings.weeklyReviews = state.settings.weeklyReviews && typeof state.settings.weeklyReviews === 'object' ? state.settings.weeklyReviews : {};
    // The draft has to be recorded before the week list is built, so the week he just typed in is still on it.
    // Keep only the fields he actually changed, measured against the snapshot the form loaded. Storing the whole
    // form would let a stale copy of an untouched field overwrite a newer value that synced in while he typed.
    if (rv.ws) { const base = rv.base || rvSavedOf(rv.ws), diff = {}; let any = false; [['good', rv.good], ['hard', rv.hard], ['next', rv.next]].forEach(([k, v]) => { if (v !== base[k]) { diff[k] = v; any = true; } }); if (any) rvDrafts[rv.ws] = diff; else delete rvDrafts[rv.ws]; }
    const weeks = reviewWeeks();
    const ws = rv.sel && weeks.some(x => x.w === rv.sel) ? rv.sel : cur;
    // Keep what he actually typed against the week it was typed in, and nothing else: an untouched form is not a
    // draft, so a week he only looked at still reloads whatever the saved review says now, including a newer copy
    // that synced in from another device while he was away from that week.
    const d = rvDrafts[ws] || {}, saved = rvSavedOf(ws), pick = k => Object.prototype.hasOwnProperty.call(d, k) ? d[k] : saved[k];
    rv = { ws, sel: ws, base: saved, good: pick('good'), hard: pick('hard'), next: pick('next') };
    return { week: ws, isCurrent: ws === cur, weeks, weekLabel: dfmt(ws, { day: 'numeric', month: 'short', year: 'numeric' }), good: rv.good, hard: rv.hard, next: rv.next, drafted: Object.keys(d).length > 0 };
  }
  function reviewPage() {
    const r = reviewData();
    const picker = r.weeks.length > 1 ? `<div class="chips">${r.weeks.map(x => `<button class="btn sm${x.w === r.week ? ' pri' : ''}" aria-pressed="${x.w === r.week ? 'true' : 'false'}" data-act="rvweek" data-w="${x.w}">${esc(x.label)}</button>`).join('')}</div>` : '';
    return `<div class="pg-head"><div class="pg-title"><h1>المراجعة الأسبوعية</h1></div></div>${picker}<p class="muted">${r.isCurrent ? 'الأسبوع الذي يبدأ ' + r.weekLabel : 'مراجعة قديمة · الأسبوع الذي يبدأ ' + r.weekLabel}</p><div class="box"><div class="fld"><label for="review-good">إيه اللي مشي كويس الأسبوع ده؟</label><textarea id="review-good" rows="3" data-mxi="rvg">${esc(r.good)}</textarea></div><div class="fld"><label for="review-hard">إيه اللي كان صعب أو محتاج تحسين؟</label><textarea id="review-hard" rows="3" data-mxi="rvh">${esc(r.hard)}</textarea></div><div class="fld"><label for="review-next">أهم حاجة هركز عليها الأسبوع الجاي؟</label><textarea id="review-next" rows="3" data-mxi="rvn">${esc(r.next)}</textarea></div><button class="btn pri" data-act="reviewSave">حفظ المراجعة</button></div>`;
  }
  function saveWeeklyReview() {
    const d = reviewData();
    const ws = d.week || C.ymd(C.weekStart(now()));
    state.settings.weeklyReviews = state.settings.weeklyReviews && typeof state.settings.weeklyReviews === 'object' ? state.settings.weeklyReviews : {};
    const prev = state.settings.weeklyReviews[ws] || {};
    const typed = [d.good, d.hard, d.next].some(v => String(v || '').trim());
    const saved = [prev.good, prev.hard, prev.next].some(v => String(v || '').trim());
    // An empty form must not wipe a review that already has text in it.
    if (!typed && saved) { toast(X('المراجعة فاضية، اللي محفوظ فضل زي ما هو', 'The form is empty, so the saved review was kept')); render(); return; }
    state.settings.weeklyReviews[ws] = { good: d.good, hard: d.hard, next: d.next, updated: Date.now() };
    delete rvDrafts[ws]; rv = { ws, sel: ws, base: { good: d.good, hard: d.hard, next: d.next }, good: d.good, hard: d.hard, next: d.next };
    save(); toast(X('اتحفظت المراجعة الأسبوعية', 'Weekly review saved')); render();
  }
  function exportCalendarICS() {
    const escI = v => String(v || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
    const stamp = d => String(d || '').replace(/-/g, '');
    const lines = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Sabeely//Calendar//AR','CALSCALE:GREGORIAN','METHOD:PUBLISH'];
    calItems().forEach(([date, it], n) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return; lines.push('BEGIN:VEVENT','UID:' + escI((it.id || ('event-' + n)) + '-' + date) + '@sabeely','DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''),'DTSTART;VALUE=DATE:' + stamp(date),'DTEND;VALUE=DATE:' + stamp(C.ymd(C.addDays(C.parse(date), 1))),'SUMMARY:' + escI(it.title || it.type),'DESCRIPTION:' + escI(it.notes || it.type),'END:VEVENT'); });
    lines.push('END:VCALENDAR'); dlText('sabeely-calendar.ics', lines.join('\r\n'), 'text/calendar;charset=utf-8'); toast('تم تصدير التقويم');
  }
  function exportExpensesCSV() {
    const rows = [['date','amount','category','note','items']];
    ex().tx.slice().sort((a,b) => String(a.d).localeCompare(String(b.d))).forEach(t => rows.push([t.d || '', mn(t.amt), catName(t.cat), t.note || '', (t.items || []).map(i => `${i.n} x${i.q == null ? 1 : i.q} @${i.p}`).join(' | ')]));
    const csv = '\uFEFF' + rows.map(r => r.map(v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"').join(',')).join('\r\n'); dlText('sabeely-expenses-' + today() + '.csv', csv, 'text/csv;charset=utf-8'); toast('تم تصدير المشتريات CSV');
  }
  function ensureButtonLabels() {
    document.querySelectorAll('button:not([aria-label])').forEach(b => { const t = (b.textContent || '').trim(); if (!t || (!b.classList.contains('ib') && !b.classList.contains('ib2') && !b.classList.contains('ck') && !b.classList.contains('fab') && !b.dataset.act && !b.dataset.mx)) return; if (/[\u0600-\u06FFa-zA-Z0-9]/i.test(t) && t.length > 1) return; const action = b.dataset.act || b.dataset.mx || ''; const labels = { tick:'تحديد إنجاز المهمة',todo:'تحديد المهمة الفرعية',fav:'تبديل المفضلة',back:'رجوع',calnav:'تغيير الشهر',calsel:'اختيار اليوم',mon:'تغيير الشهر',txedit:'تعديل',txdel:'حذف',inboxDel:'حذف من صندوق الوارد',sgdel:'حذف هدف الادخار',inboxAddQuick:'إضافة للصندوق' }; b.setAttribute('aria-label', labels[action] || (action ? 'إجراء: ' + action : t || 'زر')); });
  }
  const searchTimers = Object.create(null);
  function debounceSearch(key, fn) { clearTimeout(searchTimers[key]); searchTimers[key] = setTimeout(fn, 180); }
  function updateOnly(selector, html) { const tmp = document.createElement('div'); tmp.innerHTML = html; const n = tmp.querySelector(selector), old = $(selector); if (n && old) old.innerHTML = n.innerHTML; }
  function updateTaskResults() { updateOnly('#task-results', tasks()); }
  function updateCollectionResults(k) { const map = { book: [['book'],'الكتب','📚'], movie: [['movie'],'الأفلام والمسلسلات','🎬'], 'cert+playlist': [['cert','playlist'],'التعلّم','🎓'], plan: [['plan'],'الخطط والإجازات','🗺️'] }; const v = map[k]; if (v) updateOnly('#collection-results', collection(v[0], v[1], v[2])); }
  // ---------- router ----------
  const NAV = [['#/', '🏠', 'الرئيسية'], ['#/tasks', '✅', 'المهام'], ['#/day', '🕒', 'جدول اليوم'], ['#/more', '☰', 'المزيد'], ['#/inbox', '📥', 'صندوق الوارد'], ['#/review', '📝', 'المراجعة الأسبوعية'], ['#/habits', '🔁', 'العادات'], ['#/books', '📚', 'الكتب'], ['#/movies', '🎬', 'الأفلام'], ['#/learning', '🎓', 'التعلّم'], ['#/plans', '🗺️', 'الخطط'], ['#/money', '💰', 'المصاريف'], ['#/calendar', '📅', 'التقويم'], ['#/report', '📈', 'التقرير الشهري'], ['#/week', '📊', 'الأسبوع'], ['#/goals', '🎯', 'أهداف السنة'], ['#/yearplan', '🧭', 'الخطة السنوية'], ['#/settings', '⚙️', 'الإعدادات']];
  /*FEATURES*/
  /*MONEY*/
  const mx = { tab: 'sum', m: null, draft: null, fcat: '', pasteTxt: '', jsonTxt: '' };
  const X = (a, e) => isEn() ? e : a;
  const MCATS = [['food', '🛒', 'أكل وبقالة', 'Groceries & food'], ['med', '💊', 'علاج ودوا', 'Medicine & health'], ['tel', '📱', 'باقات وإنترنت وتليفون', 'Phone & internet plans'], ['bills', '💡', 'فواتير (كهرباء ومياه وغاز)', 'Utility bills'], ['home', '🏠', 'احتياجات البيت', 'Household'], ['trans', '🚗', 'مواصلات', 'Transport'], ['kids', '🧒', 'أسرة وأولاد', 'Family & kids'], ['cloth', '👕', 'ملابس', 'Clothing'], ['edu', '🎓', 'تعليم وكورسات', 'Education'], ['fun', '🎉', 'ترفيه وخروج', 'Leisure'], ['other', '📦', 'تاني', 'Other']];
  const ex = () => { const e = state.exp = state.exp && typeof state.exp === 'object' ? state.exp : {}; ['inc', 'loans', 'tx', 'lists', 'fixed', 'cats'].forEach(k => { if (!Array.isArray(e[k])) e[k] = []; }); return e; };
  // Category shares have to add up to 100. Rounding each share on its own prints 63% + 38% = 101%,
  // so when no category carries a budget the leftover points go to the largest remainders.
  function catShares(cats, bd, spent) {
    const out = {};
    if (!(spent > 0)) { cats.forEach(([ck]) => { out[ck] = 0; }); return out; }
    if (cats.some(([ck]) => bd[ck])) { cats.forEach(([ck, v]) => { out[ck] = Math.round(v / (bd[ck] || spent) * 100); }); return out; }
    const rows = cats.map(([ck, v]) => { const p = v / spent * 100, base = Math.floor(p); return { ck, base, rem: p - base }; });
    let rest = 100 - rows.reduce((a, x) => a + x.base, 0);
    rows.slice().sort((a, b) => b.rem - a.rem).forEach(r => { if (rest > 0) { r.base += 1; rest -= 1; } });
    rows.forEach(r => { out[r.ck] = r.base; });
    return out;
  }
  const allCats = () => MCATS.map(c => c[0]).concat(ex().cats.map(c => 'c:' + c));
  const catName = k => { const c = MCATS.find(x => x[0] === k); return c ? X(c[2], c[3]) : String(k || '').replace(/^c:/, '') || X('تاني', 'Other'); };
  const catIcon = k => { const c = MCATS.find(x => x[0] === k); return c ? c[1] : '🏷'; };
  const catOpts = sel => allCats().map(k => `<option value="${esc(k)}" ${k === sel ? 'selected' : ''}>${catIcon(k)} ${esc(catName(k))}</option>`).join('');
  const cur = () => X('ج.م', 'EGP');
  const money = n => `<bdi>${fm(n)}</bdi> ${cur()}`;
  const mkey = d => C.ymd(d).slice(0, 7);
  const curM = () => mx.m || (mx.m = mkey(now()));
  const mlabel = k => { const [y, m] = k.split('-').map(Number); return new Date(y, m - 1, 15, 12).toLocaleDateString(isEn() ? 'en-US' : 'ar-EG-u-nu-latn', { month: 'long', year: 'numeric' }); };
  const mshift = (k, n) => { const [y, m] = k.split('-').map(Number); const d = new Date(y, m - 1 + n, 15, 12); return mkey(d); };
  const today = () => C.ymd(now());
  const dayIn = k => { const t = today(); return t.slice(0, 7) === k ? t : k + '-01'; };
  const mdf = s => s ? C.parse(s).toLocaleDateString(isEn() ? 'en-US' : 'ar-EG-u-nu-latn', { day: 'numeric', month: 'short' }) : '';
  // The money figure is a running balance: an opening balance set once, plus everything recorded before the
  // month, plus this month's income and loan movements, minus this month's purchases, minus what is already
  // committed but not paid yet (upcoming recurring bills and unpaid installments due this month).
  const mxOpen = () => mn(ex().open);
  // Rollover starts from a start month kept in the saved state (first run pins it to that month), so months recorded
  // before it never feed the running balance. A month before it behaves exactly like the old monthly figure.
  const mxOpenFrom = () => { const v = String(ex().openFrom || ''); return /^\d{4}-\d{2}$/.test(v) ? v : mkey(now()); };
  function pinOpenFrom() { const e = ex(); if (!/^\d{4}-\d{2}$/.test(String(e.openFrom || ''))) { e.openFrom = mkey(now()); save(); } }
  function mxReserved(key) {
    const e = ex(), t = today(), cur = mkey(now());
    if (key < cur) return { amt: 0, names: [] };
    let amt = 0; const names = [];
    e.fixed.forEach(f => {
      if (f.on === false || !(mn(f.amt) > 0)) return;
      const due = key + '-' + C.pad(Math.min(+f.day || 1, dimOf(key)));
      if (key === cur && due <= t) return;
      if (e.tx.some(x => x.fx === f.id && x.fm === key)) return;
      amt += mn(f.amt); names.push(f.n);
    });
    e.loans.forEach(l => loanRows(l).forEach(r => {
      if (r.ok || String(r.d).slice(0, 7) !== key) return;
      amt += mn(r.amt); names.push(X('قسط ', 'Installment ') + l.who);
    }));
    return { amt: r2(amt), names };
  }
  function mxResText(c) {
    if (!(c.res > 0)) return '';
    const nm = c.resNames.slice(0, 2).join(X('، ', ', ')) + (c.resNames.length > 2 ? ' …' : '');
    return X('🔒 محجوز ', '🔒 Reserved ') + fm(c.res) + ' ' + cur() + (nm ? ' · ' + nm : '');
  }
  function mxCalc(key) {
    const ck = 'mxCalc|' + dataRevision + '|' + key + '|' + today(); if (summaryCache.has(ck)) return summaryCache.get(ck);
    const e = ex(), from = mxOpenFrom(); const inM = d => d && String(d).slice(0, 7) === key, before = d => d && String(d).slice(0, 7) < key && String(d).slice(0, 7) >= from;
    let sal = 0, oth = 0, lin = 0, lout = 0, spent = 0, pre = 0; const byCat = {};
    e.inc.forEach(i => { if (inM(i.d)) { if (i.kind === 'salary') sal += mn(i.amt); else oth += mn(i.amt); } else if (before(i.d)) pre += mn(i.amt); });
    e.loans.forEach(l => {
      const dir = l.dir === 'taken' ? 1 : -1;
      if (inM(l.d)) { if (dir > 0) lin += mn(l.amt); else lout += mn(l.amt); } else if (before(l.d)) pre += dir * mn(l.amt);
      (l.pays || []).forEach(p => { if (inM(p.d)) { if (dir > 0) lout += mn(p.amt); else lin += mn(p.amt); } else if (before(p.d)) pre -= dir * mn(p.amt); });
    });
    e.tx.forEach(t => { if (inM(t.d)) { spent += mn(t.amt); byCat[t.cat] = (byCat[t.cat] || 0) + mn(t.amt); } else if (before(t.d)) pre -= mn(t.amt); });
    const res = mxReserved(key), carry = key < from ? 0 : r2(mxOpen() + pre);
    const result = { sal: r2(sal), oth: r2(oth), lin: r2(lin), lout: r2(lout), spent: r2(spent), byCat, carry, open: r2(mxOpen()), openFrom: from, openShown: key >= from, res: r2(res.amt), resNames: res.names, bal: r2(carry + sal + oth + lin - lout - spent - res.amt) }; summaryCache.set(ck, result); return result;
  }
  function mxTabs() {
    const T2 = [['sum', '📊', 'ملخص', 'Summary'], ['buy', '🧾', 'مشتريات', 'Purchases'], ['lists', '🛒', 'قوائم', 'Lists'], ['loans', '🤝', 'سلف', 'Loans'], ['scan', '📷', 'فاتورة', 'Receipt'], ['items', '📈', 'أصناف', 'Items']];
    return `<div class="fsel"><select data-fsel="mxtab" aria-label="${X('القسم', 'Section')}">${T2.map(t => `<option value="${t[0]}"${mx.tab === t[0] ? ' selected' : ''}>${t[1]} ${X(t[2], t[3])}</option>`).join('')}</select></div>`;
  }
  function mxMonthBar() {
    const k = curM();
    return `<div class="mxmon"><button class="ib2" data-mx="mon" data-a="-1" aria-label="${X('الشهر اللي قبله', 'Previous month')}">${isEn() ? '◀' : '▶'}</button><b>${esc(mlabel(k))}</b><button class="ib2" data-mx="mon" data-a="1" aria-label="${X('الشهر اللي بعده', 'Next month')}">${isEn() ? '▶' : '◀'}</button></div>`;
  }
  function money_() {
    const e = ex(); let body = ''; // autoLog()/genRecurring() run once in renderInner(); a render path must not write to storage
    if (mx.tab === 'buy') body = mxBuy(); else if (mx.tab === 'lists') body = mxLists(); else if (mx.tab === 'loans') body = mxLoans(); else if (mx.tab === 'scan') body = mxScan(); else if (mx.tab === 'items') body = mxItems(); else body = mxSum();
    const addBtn = (mx.tab === 'sum' || mx.tab === 'buy') ? `<button class="btn pri" data-mx="buyadd">${X('＋ مشتريات', '＋ Purchase')}</button>` : '';
    return `<div class="pg-head"><div class="pg-title"><h1>${X('المصاريف', 'Expenses')}</h1><p class="pg-sub">${X('مرتبك ومشترياتك وأهدافك في مكان واحد', 'Salary, purchases and goals in one place')}</p></div>${addBtn}</div>${mxTabs()}${(mx.tab === 'sum' || mx.tab === 'buy' || mx.tab === 'loans' && false) ? mxMonthBar() : ''}${body}`;
  }
  function monthCompareCard() {
    const k = curM(), prev = mshift(k, -1), a = mxCalc(k), b = mxCalc(prev);
    const delta = (x, y) => { const d = r2(x - y); const pct = y ? Math.round(d / Math.abs(y) * 100) : null; return { d, pct, up: d > 0 }; };
    const sd = delta(a.spent, b.spent), id = delta(a.sal + a.oth, b.sal + b.oth);
    const fmtDelta = z => `${z.d > 0 ? '+' : ''}${fm(z.d)} (${z.pct == null ? '—' : (z.pct > 0 ? '+' : '') + z.pct + '%'})`;
    return `<h2>📊 ${X('مقارنة بالشهر السابق', 'Compared with last month')}</h2><div class="box"><div class="grid g2"><div><span class="muted">${X('المصروفات', 'Spending')}</span><b style="display:block">${money(a.spent)}</b><small class="muted">${X('السابق', 'Previous')}: ${fm(b.spent)} · ${fmtDelta(sd)}</small></div><div><span class="muted">${X('الدخل', 'Income')}</span><b style="display:block">${money(a.sal + a.oth)}</b><small class="muted">${X('السابق', 'Previous')}: ${fm(b.sal + b.oth)} · ${fmtDelta(id)}</small></div></div></div>`;
  }
  function savingsGoalsHtml() {
    const goals = Array.isArray(ex().savingsGoals) ? ex().savingsGoals : [];
    return `<h2>🎯 ${X('أهداف الادخار', 'Savings goals')} <button class="btn sm" data-mx="sgadd">＋ ${X('هدف', 'Goal')}</button></h2>${goals.length ? `<div class="box list">${goals.map(g => { const pct = g.target > 0 ? Math.min(100, Math.round((g.saved || 0) / g.target * 100)) : 0; return `<div class="row"><div class="t"><b>${esc(g.name)}</b><span class="muted">${money(g.saved || 0)} / ${money(g.target || 0)}</span><div class="bar"><i style="width:${pct}%"></i></div></div><button class="btn sm" data-mx="sgaddfund" data-a="${g.id}">＋</button><button class="ib2" data-mx="sgdel" data-a="${g.id}" aria-label="${X('حذف الهدف', 'Delete goal')}">🗑</button></div>`; }).join('')}</div>` : `<p class="muted">${X('أضف هدفًا وابدأ متابعة المبلغ الذي تدّخره.', 'Add a goal to track your savings.')}</p>`}`;
  }
  function mxSum() {
    const e = ex(), k = curM(), c = mxCalc(k); const inc = c.sal + c.oth;
    const pct = inc > 0 ? Math.min(100, Math.round((c.spent + c.lout - c.lin) / inc * 100)) : 0;
    const bd = e.budgets || {}; const cm = Object.assign({}, c.byCat); Object.keys(bd).forEach(q => { if (!(q in cm)) cm[q] = 0; }); const cats = Object.entries(cm).sort((a, b) => b[1] - a[1]); const mxv = Math.max(1, ...cats.map(x => Math.max(x[1], bd[x[0]] || 0))); const catPct = catShares(cats, bd, c.spent);
    const incRows = e.inc.filter(i => String(i.d).slice(0, 7) === k).sort((a, b) => a.d < b.d ? 1 : -1);
    const recent = e.tx.filter(t => String(t.d).slice(0, 7) === k).sort((a, b) => a.d < b.d ? 1 : -1).slice(0, 5);
    const empty = !e.inc.length && !e.tx.length && !e.loans.length && !e.lists.length;
    return `<div class="box mxhero ${c.bal < 0 ? 'neg' : ''}"><div class="muted">${X('الباقي من المرتب', 'Left from salary')}</div><div class="mxbig">${money(c.bal)}</div>${mxResText(c) ? `<div class="muted">${esc(mxResText(c))}</div>` : ''}
      <div class="bar ${c.bal < 0 ? '' : 'ok'}" style="margin:8px 0"><i style="width:${pct}%;${c.bal < 0 ? 'background:var(--bad)' : ''}"></i></div>
      <div class="mxgrid"><div><span class="muted">${X('المرتب', 'Salary')}</span><b>${money(c.sal)}</b></div><div><span class="muted">${X('دخل تاني', 'Other income')}</span><b>${money(c.oth)}</b></div><div><span class="muted">${X('مشتريات', 'Purchases')}</span><b>${money(c.spent)}</b></div><div><span class="muted">${X('سلف (داخل/خارج)', 'Loans (in/out)')}</span><b><bdi>${fm(c.lin)}</bdi> / <bdi>${fm(c.lout)}</bdi></b></div></div>
      ${c.openShown ? `<div class="muted">${X('رصيد البداية', 'Opening balance')}: <bdi>${fm(c.open)}</bdi> ${cur()} <button class="btn sm" data-mx="open">${X('تعديل', 'Edit')}</button></div>` : ''}
      ${c.bal < 0 ? `<p class="muted" style="color:var(--bad)">⚠️ ${X('صرفت أكتر من الدخل المسجّل في الشهر ده', 'You spent more than the income recorded this month')}</p>` : ''}</div>
      ${alertHtml(mxAlertItems(k))}
      ${monthCompareCard()}
      ${savingsGoalsHtml()}
      <div class="big-btns"><button class="btn" data-mx="csv">⬇ ${X('تصدير CSV', 'Export CSV')}</button><button class="btn pri" data-mx="incadd" data-a="salary">＋ ${X('مرتب', 'Salary')}</button><button class="btn" data-mx="incadd" data-a="other">＋ ${X('دخل تاني', 'Other income')}</button><button class="btn" data-mx="buyadd">＋ ${X('مشتريات', 'Purchase')}</button></div>
      ${incRows.length ? `<h2>${X('الدخل', 'Income')}</h2><div class="box">${incRows.map(i => `<div class="row"><div class="t"><b>${money(i.amt)}</b><span class="muted">${i.kind === 'salary' ? X('مرتب', 'Salary') : X('دخل تاني', 'Other')} · ${mdf(i.d)}${i.note ? ' · ' + esc(i.note) : ''}</span></div><span class="ra"><button class="ib2" data-mx="incedit" data-a="${i.id}" aria-label="${X('تعديل', 'Edit')}">✏️</button><button class="ib2" data-mx="incdel" data-a="${i.id}" aria-label="${X('حذف', 'Delete')}">🗑</button></span></div>`).join('')}</div>` : `<p class="muted">${X('لسه مسجلتش مرتب الشهر ده. اضغط "＋ مرتب".', 'No salary recorded this month. Tap "＋ Salary".')}</p>`}
      <h2>${X('حسب التصنيف', 'By category')} <button class="btn sm" data-mx="budget" style="float:inline-end">🎯 ${X('ميزانيات', 'Budgets')}</button></h2>${cats.length ? `<div class="box">${cats.map(([ck, v]) => `<div class="mxcat"><span>${catIcon(ck)} ${esc(catName(ck))}</span><span><bdi>${fm(v)}</bdi>${bd[ck] ? ' / <bdi>' + fm(bd[ck]) + '</bdi>' : ''} <small class="muted">${catPct[ck]}%</small></span><div class="bar"><i style="width:${Math.min(100, Math.round(v / (bd[ck] || mxv) * 100))}%;${bd[ck] && v >= bd[ck] ? 'background:var(--bad)' : bd[ck] && v >= bd[ck] * .8 ? 'background:var(--warn)' : ''}"></i></div></div>`).join('')}</div>` : `<p class="muted">${X('مفيش مشتريات في الشهر ده.', 'No purchases this month.')}</p>`}
      ${recent.length ? `<h2>${X('آخر المشتريات', 'Latest purchases')}</h2><div class="box">${recent.map(txRow).join('')}</div>` : ''}
      ${empty ? `<div class="box"><p class="muted">${X('ابدأ بتسجيل المرتب، أو جرّب بيانات تجريبية تشوف الشكل.', 'Start by recording your salary, or load demo data to see how it looks.')}</p><button class="btn" data-mx="demo">${X('بيانات مصاريف تجريبية', 'Load demo expenses')}</button></div>` : ''}
      ${e.tx.length || e.inc.length ? `<p style="margin-top:14px"><button class="btn bad sm" data-mx="wipe">${X('مسح بيانات المصاريف فقط', 'Erase expenses data only')}</button></p>` : ''}`;
  }
  // View-model for js/money-react.js: mirrors money_()/mxSum()/mxTabs()/mxMonthBar()/monthCompareCard()/savingsGoalsHtml()/alertHtml exactly (currently the summary tab only).
  function mxSumData() {
    const e = ex(), k = curM(), c = mxCalc(k); const inc = c.sal + c.oth;
    const pct = inc > 0 ? Math.min(100, Math.round((c.spent + c.lout - c.lin) / inc * 100)) : 0;
    const bd = e.budgets || {}; const cm = Object.assign({}, c.byCat); Object.keys(bd).forEach(q => { if (!(q in cm)) cm[q] = 0; }); const catPairs = Object.entries(cm).sort((a, b) => b[1] - a[1]); const mxv = Math.max(1, ...catPairs.map(x => Math.max(x[1], bd[x[0]] || 0))); const catPct = catShares(catPairs, bd, c.spent);
    const cats = catPairs.map(([ck, v]) => ({ name: catIcon(ck) + ' ' + catName(ck), v: fm(v), bd: bd[ck] ? fm(bd[ck]) : null, pctSmall: catPct[ck], barStyle: 'width:' + Math.min(100, Math.round(v / (bd[ck] || mxv) * 100)) + '%;' + (bd[ck] && v >= bd[ck] ? 'background:var(--bad)' : bd[ck] && v >= bd[ck] * .8 ? 'background:var(--warn)' : '') }));
    const incRows = e.inc.filter(i => String(i.d).slice(0, 7) === k).sort((a, b) => a.d < b.d ? 1 : -1).map(i => ({ id: i.id, amt: fm(i.amt), muted: (i.kind === 'salary' ? X('مرتب', 'Salary') : X('دخل تاني', 'Other')) + ' · ' + mdf(i.d) + (i.note ? ' · ' + i.note : '') }));
    const recent = e.tx.filter(t => String(t.d).slice(0, 7) === k).sort((a, b) => a.d < b.d ? 1 : -1).slice(0, 5).map(txVM);
    const empty = !e.inc.length && !e.tx.length && !e.loans.length && !e.lists.length;
    const prev = mshift(k, -1), a = mxCalc(k), b = mxCalc(prev);
    const delta = (x, y) => { const d2 = r2(x - y); return { d: d2, pct: y ? Math.round(d2 / Math.abs(y) * 100) : null }; };
    const fmtDelta = z => (z.d > 0 ? '+' : '') + fm(z.d) + ' (' + (z.pct == null ? '—' : (z.pct > 0 ? '+' : '') + z.pct + '%') + ')';
    const sd = delta(a.spent, b.spent), id2 = delta(a.sal + a.oth, b.sal + b.oth);
    const goals = Array.isArray(e.savingsGoals) ? e.savingsGoals : [];
    return {
      heroClass: 'box mxhero ' + (c.bal < 0 ? 'neg' : ''), left: X('الباقي من المرتب', 'Left from salary'), bal: fm(c.bal), cur: cur(), res: mxResText(c), openLabel: X('رصيد البداية', 'Opening balance'), openVal: fm(c.open), openEdit: X('تعديل', 'Edit'), openShown: c.openShown,
      barClass: 'bar ' + (c.bal < 0 ? '' : 'ok'), barStyle: 'width:' + pct + '%;' + (c.bal < 0 ? 'background:var(--bad)' : ''),
      salaryLabel: X('المرتب', 'Salary'), sal: fm(c.sal), otherLabel: X('دخل تاني', 'Other income'), oth: fm(c.oth), purchasesLabel: X('مشتريات', 'Purchases'), spent: fm(c.spent), loansLabel: X('سلف (داخل/خارج)', 'Loans (in/out)'), lin: fm(c.lin), lout: fm(c.lout),
      negWarn: c.bal < 0 ? X('صرفت أكتر من الدخل المسجّل في الشهر ده', 'You spent more than the income recorded this month') : null,
      alerts: mxAlertItems(k),
      cmp: { title: X('مقارنة بالشهر السابق', 'Compared with last month'), spentLabel: X('المصروفات', 'Spending'), spent: fm(a.spent), spentSmall: X('السابق', 'Previous') + ': ' + fm(b.spent) + ' · ' + fmtDelta(sd), incLabel: X('الدخل', 'Income'), inc: fm(a.sal + a.oth), incSmall: X('السابق', 'Previous') + ': ' + fm(b.sal + b.oth) + ' · ' + fmtDelta(id2) },
      sg: { title: X('أهداف الادخار', 'Savings goals'), addLabel: X('هدف', 'Goal'), delAria: X('حذف الهدف', 'Delete goal'), noneText: X('أضف هدفًا وابدأ متابعة المبلغ الذي تدّخره.', 'Add a goal to track your savings.'), goals: goals.map(g => ({ id: g.id, name: g.name, saved: fm(g.saved || 0), target: fm(g.target || 0), pct: g.target > 0 ? Math.min(100, Math.round((g.saved || 0) / g.target * 100)) : 0 })) },
      csvLabel: X('تصدير CSV', 'Export CSV'), shareLabel: '📤 ' + X('واتساب', 'WhatsApp'), salaryAdd: X('مرتب', 'Salary'), otherAdd: X('دخل تاني', 'Other income'), purchaseAdd: X('مشتريات', 'Purchase'),
      incTitle: X('الدخل', 'Income'), incRows, incNone: X('لسه مسجلتش مرتب الشهر ده. اضغط "＋ مرتب".', 'No salary recorded this month. Tap "＋ Salary".'), editAria: X('تعديل', 'Edit'), delAria: X('حذف', 'Delete'),
      catTitle: X('حسب التصنيف', 'By category'), budgetsLabel: X('ميزانيات', 'Budgets'), cats, catNone: X('مفيش مشتريات في الشهر ده.', 'No purchases this month.'),
      recentTitle: X('آخر المشتريات', 'Latest purchases'), recent, labels: { fixed: X('ثابت', 'Fixed'), itemsSummary: X('الأصناف', 'Items'), edit: X('تعديل', 'Edit'), del: X('حذف', 'Delete') },
      empty, emptyText: X('ابدأ بتسجيل المرتب، أو جرّب بيانات تجريبية تشوف الشكل.', 'Start by recording your salary, or load demo data to see how it looks.'), demoBtn: X('بيانات مصاريف تجريبية', 'Load demo expenses'),
      wipe: !!(e.tx.length || e.inc.length), wipeLabel: X('مسح بيانات المصاريف فقط', 'Erase expenses data only')
    };
  }
  // Share out to WhatsApp as ready-to-send text: no account needed on the other side, nothing leaves the device except what he chooses to send.
  function waShare(text) {
    if (!text) return;
    const u = 'https://wa.me/?text=' + encodeURIComponent(text);
    try { const w = window.open(u, '_blank', 'noopener'); if (!w) location.href = u; } catch (e) { location.href = u; }
  }
  function listShareText(l) {
    const lines = ['🛒 ' + (l.title || X('قائمة', 'List'))];
    (l.items || []).forEach(it => { const q = mn(it.q) || 1, pr = mn(it.p); lines.push('- ' + it.n + (q > 1 ? ' × ' + q : '') + (pr ? ' · ' + fm(pr * q) + ' ' + cur() : '')); });
    const tot = itemsSum(l.items);
    if (tot) lines.push('', X('التقدير', 'Estimate') + ': ' + fm(tot) + ' ' + cur());
    return lines.join('\n');
  }
  function monthShareText() {
    const s = mxSumData(); if (!s) return '';
    return ['📊 ' + X('ملخص', 'Summary') + ' ' + mlabel(curM()), s.salaryLabel + ': ' + s.sal + ' ' + s.cur, s.otherLabel + ': ' + s.oth + ' ' + s.cur, s.purchasesLabel + ': ' + s.spent + ' ' + s.cur, s.loansLabel + ': ' + s.lin + ' / ' + s.lout + ' ' + s.cur, '', X('الباقي', 'Remaining') + ': ' + s.bal + ' ' + s.cur].join('\n');
  }
  function moneyData() {
    // autoLog()/genRecurring() run once in renderInner(); a render path must not write to storage
    const tabs = [['sum', '📊', 'ملخص', 'Summary'], ['buy', '🧾', 'مشتريات', 'Purchases'], ['lists', '🛒', 'قوائم', 'Lists'], ['loans', '🤝', 'سلف', 'Loans'], ['scan', '📷', 'فاتورة', 'Receipt'], ['items', '📈', 'أصناف', 'Items']].map(t => ({ v: t[0], label: t[1] + ' ' + X(t[2], t[3]) }));
    const d = { title: X('المصاريف', 'Expenses'), tabs, curTab: mx.tab, sectionAria: X('القسم', 'Section'), monthBar: null, sum: null, sub: X('مرتبك ومشترياتك وأهدافك في مكان واحد', 'Salary, purchases and goals in one place'), add: (mx.tab === 'sum' || mx.tab === 'buy') ? X('＋ مشتريات', '＋ Purchase') : null };
    if (mx.tab === 'sum' || mx.tab === 'buy') d.monthBar = { label: mlabel(curM()), prevAria: X('الشهر اللي قبله', 'Previous month'), nextAria: X('الشهر اللي بعده', 'Next month'), prevArrow: isEn() ? '◀' : '▶', nextArrow: isEn() ? '▶' : '◀' };
    if (mx.tab === 'sum') d.sum = mxSumData();
    if (mx.tab === 'buy') d.buy = mxBuyData();
    if (mx.tab === 'loans') d.loans = mxLoansData();
    if (mx.tab === 'lists') d.lists = mxListsData();
    if (mx.tab === 'scan') d.scan = mxScanData();
    if (mx.tab === 'items') d.items = mxItemsData();
    return d;
  }
  // View-model for the Money purchases tab: mirrors mxBuy()/mxBuyResults()/mxCompare() exactly.
  function mxBuyData() {
    const e = ex(), k = curM();
    const cats = [...new Set(e.tx.filter(t => String(t.d).slice(0, 7) === k).map(t => t.cat))];
    let l = e.tx.filter(t => String(t.d).slice(0, 7) === k && (!mx.fcat || t.cat === mx.fcat)).sort((a, b) => a.d < b.d ? 1 : a.d > b.d ? -1 : 0);
    const query = normN(mx.buyq || '');
    l = l.filter(t => !query || normN([t.note, catName(t.cat), ...(t.items || []).map(i => i.n)].join(' ')).includes(query));
    const tot = r2(l.reduce((sum, t) => sum + mn(t.amt), 0));
    const q = normN(mx.cq || '');
    const hist = priceHist().filter(o => o.e.length >= 2 && (!q || normN(o.n).includes(q))).sort((a, b) => b.e.length - a.e.length).slice(0, 30).map(o => {
      const last = o.e[o.e.length - 1], prev = o.e[o.e.length - 2]; const lo = o.e.reduce((a2, b2) => b2.p < a2.p ? b2 : a2), hi = o.e.reduce((a2, b2) => b2.p > a2.p ? b2 : a2);
      const ch = Math.round((last.p - prev.p) / prev.p * 100);
      return {
        name: o.n, summaryPre: '· ' + X('آخر سعر', 'last') + ' ', lastP: fm(last.p),
        arrow: ch > 0 ? { style: 'color:var(--bad)', text: '▲ ' + ch + '%' } : ch < 0 ? { style: 'color:var(--ok)', text: '▼ ' + (-ch) + '%' } : { style: null, text: '＝' },
        summaryPost: ' · ' + o.e.length + ' ' + X('مرات', 'times'),
        loPre: X('الأرخص', 'Cheapest') + ': ', loP: fm(lo.p), loPost: ' (' + mdf(lo.d) + (lo.s ? ' · ' + lo.s : '') + ') · ' + X('الأغلى', 'Highest') + ': ', hiP: fm(hi.p), hiPost: ' (' + mdf(hi.d) + (hi.s ? ' · ' + hi.s : '') + ')',
        entries: o.e.slice().reverse().map(x => ({ pre: mdf(x.d) + ' · ', p: fm(x.p), post: x.s ? ' · ' + x.s : '' }))
      };
    });
    return {
      searchVal: mx.buyq || '', searchPh: X('ابحث في مشتريات الشهر…', 'Search this month’s purchases…'), searchAria: X('بحث في المشتريات', 'Search purchases'),
      chips: cats.length > 1 ? [{ v: '', label: X('الكل', 'All'), on: !mx.fcat }].concat(cats.map(c => ({ v: c, label: catIcon(c) + ' ' + catName(c), on: mx.fcat === c }))) : null,
      rows: l.map(t => Object.assign(txVM(t), { ph: t.ph ? t.ph.id : null, phAria: X('صورة الفاتورة', 'Receipt photo') })), tot: fm(tot), cur: cur(), totLabel: X('الإجمالي', 'Total'), emptyText: X('مفيش مشتريات في الشهر ده. اضغط ＋ أو سجّل فاتورة.', 'No purchases this month. Tap ＋ or record a receipt.'),
      labels: { fixed: X('ثابت', 'Fixed'), itemsSummary: X('الأصناف', 'Items'), edit: X('تعديل', 'Edit'), del: X('حذف', 'Delete') },
      cmp: { title: X('مقارنة أسعار نفس الصنف', 'Price comparison'), searchVal: mx.cq || '', searchPh: X('دوّر على صنف…', 'Search an item…'), rows: hist, emptyText: X('بتظهر هنا الأصناف اللي اتسجلت في فاتورتين أو أكتر بأسعار (سجّل الأصناف من الفواتير أو القوائم).', 'Items bought at least twice with prices show up here (record items from receipts or lists).') }
    };
  }
  // View-model for the Money loans tab: mirrors mxLoans()/loanSched()/ra2('l',…) exactly.
  function loanSchedVM(l) {
    const left = loanLeft(l), paid = r2(mn(l.amt) - left); if (!(l.inst > 0) || !l.due) return null;
    const n = Math.ceil(mn(l.amt) / l.inst - 1e-9); if (n > 600) return null; const rows = []; let cum = 0, nextIdx = -1;
    for (let i = 0; i < n; i++) { const amt = i === n - 1 ? r2(mn(l.amt) - l.inst * (n - 1)) : l.inst; cum = r2(cum + amt); const ok = paid >= cum - 0.005; if (!ok && nextIdx < 0) nextIdx = i; rows.push({ i, d: addMonths(l.due, i), amt, ok }); }
    const nx = nextIdx >= 0 ? rows[nextIdx] : null; const dl = nx ? C.daysLeft(nx.d, now()) : null;
    const end = rows.length ? rows[rows.length - 1].d : '';
    return {
      head: X('القسط', 'Installment') + ': ', inst: fm(l.inst),
      mid: ' · ' + X('أقساط باقية', 'left') + ': ' + rows.filter(r => !r.ok).length + '/' + n + (nx ? ' · ' + X('القسط الجاي', 'next') + ': ' + mdf(nx.d) + ' ' : ''),
      chip: nx && dl < 0 ? X('متأخر', 'overdue') + ' ' + (-dl) + ' ' + X('يوم', 'days') : nx && dl <= 3 ? (dl === 0 ? X('النهارده', 'today') : X('بعد', 'in') + ' ' + dl + ' ' + X('يوم', 'days')) : null,
      payoff: X('متوقع تخلص في', 'Expected payoff') + ': ',
      payoffVal: left <= 0.005 ? X('خلصت ✓', 'paid off ✓') : mdf(end) + ' ' + C.parse(end).getFullYear(),
      title: X('جدول الأقساط', 'Schedule'),
      rows: rows.map(r => ({ mark: (r.ok ? '✅' : r.i === nextIdx ? '⏳' : '▫️') + ' ' + mdf(r.d) + ' ' + C.parse(r.d).getFullYear() + ' · ', amt: fm(r.amt) }))
    };
  }
  function mxLoansData() {
    const e = ex(); const ow = r2(e.loans.filter(l => l.dir === 'taken').reduce((s, l) => s + Math.max(0, loanLeft(l)), 0)), tome = r2(e.loans.filter(l => l.dir === 'given').reduce((s, l) => s + Math.max(0, loanLeft(l)), 0));
    return {
      oweLabel: X('إجمالي الديون عليّا', 'Total I owe'), owe: fm(ow), owedLabel: X('ليّا', 'Owed to me'), owed: fm(tome), cur: cur(),
      add: '＋ ' + X('سلفة', 'Loan'), none: X('مفيش سلف مسجلة.', 'No loans recorded.'),
      editAria: X('تعديل', 'Edit'), delAria: X('حذف', 'Delete'),
      loans: e.loans.map(l => {
        const left = loanLeft(l), pd = r2(mn(l.amt) - left), p = Math.round(Math.min(1, pd / mn(l.amt)) * 100);
        const pays = (l.pays || []).slice().sort((a, b) => a.d < b.d ? 1 : -1);
        return {
          id: l.id, who: l.who, dirClass: 'chip ' + (l.dir === 'taken' ? 'warn' : 'ac'), dirLabel: l.dir === 'taken' ? X('عليّا', 'I owe') : X('ليّا', 'Owed to me'),
          amt: fm(l.amt), meta: ' · ' + mdf(l.d) + (l.note ? ' · ' + l.note : ''),
          barClass: 'bar ' + (p >= 100 ? 'ok' : ''), barStyle: 'width:' + p + '%',
          paidLabel: X('اتسدد', 'Paid'), paid: fm(pd), leftLabel: X('باقي', 'Remaining'), left: fm(Math.max(0, left)), p,
          sched: loanSchedVM(l),
          paysTitle: X('الدفعات', 'Payments') + ' (' + pays.length + ')',
          pays: pays.map(x => ({ key: l.id + '|' + x.id, d: mdf(x.d), amt: fm(x.amt) })),
          payLabel: left > 0.005 ? '＋ ' + (l.dir === 'taken' ? X('تسجيل سداد', 'Record repayment') : X('تسجيل استلام', 'Record received')) : null
        };
      })
    };
  }
  // View-model for the Money lists tab: mirrors mxLists()/mxErrands()/errRow()/listBox()/fixedBox() exactly.
  function mxErrRowVM(x) {
    const lb = x.done ? null : lastBuy(x.n);
    return {
      id: x.id, done: !!x.done, name: x.n,
      qty: x.q > 1 ? ' × ' + x.q : '',
      urgent: isUrg(x) && !x.done, urgentLabel: X('مستعجل', 'Urgent'),
      tpl: !!x.tpl, chip: catIcon(x.cat) + ' ' + catName(x.cat), who: x.who || null,
      boughtAria: X('اتشترى', 'Bought'),
      doneAmt: x.done ? fm(lineTot(x)) : null,
      donePost: x.done ? ' ' + cur() + ' · ' + mdf(x.bd) : '',
      last: lb ? { pre: '🕘 ' + X('آخر شراء', 'Last bought') + ': ', p: fm(lb.last.p), post: ' ' + cur() + ' · ' + mdf(lb.last.d), rows: lb.all.slice().reverse().slice(0, 6).map(y => ({ d: mdf(y.d), p: fm(y.p), s: y.s || null })) } : null,
      editAria: X('تعديل', 'Edit'), delAria: X('حذف', 'Delete')
    };
  }
  function mxListBoxVM(l) {
    const all = itemsSum(l.items), ck = itemsSum(l.items.filter(i => i.ck)), nck = l.items.filter(i => i.ck).length;
    return {
      id: l.id, title: l.title, chip: catIcon(l.cat) + ' ' + catName(l.cat), delAria: X('حذف القائمة', 'Delete list'),
      rows: l.items.map(i => ({ id: i.id, key: l.id + '|' + i.id, ck: !!i.ck, n: i.n, q: i.q == null ? 1 : i.q, p: i.p || '', boughtAria: X('اشتريته', 'Bought'), qtyAria: X('الكمية', 'Qty'), pricePh: X('سعر', 'price'), unitAria: X('سعر الوحدة', 'Unit price'), delAria: X('حذف', 'Delete') })),
      newPh: X('صنف جديد', 'New item'), qtyPh: X('كمية', 'qty'), pricePh: X('سعر', 'price'),
      estPre: X('التقدير', 'Estimate') + ': ', est: fm(all),
      ckPre: ' · ' + X('المعلّم', 'Checked') + ': ', ck: fm(ck), cur: cur(),
      buy: nck ? '✅ ' + X('سجّل المعلّم كمشتريات', 'Record checked as purchase') + ' (' + nck + ')' : null,
      share: '📤 ' + X('واتساب', 'WhatsApp'), shareAria: X('ابعت القائمة على واتساب', 'Send the list on WhatsApp')
    };
  }
  function mxListsData() {
    const e = ex(), l = erq(), f = mx.ef || {};
    const cats = allCats().map(k => ({ v: k, label: catIcon(k) + ' ' + catName(k), on: k === 'food' }));
    const whos = [...new Set(l.map(x => x.who).filter(Boolean))];
    const v = l.filter(x => (!f.s || (f.s === 'open' ? !x.done : x.done)) && (!f.w || x.who === f.w) && (!f.t || x.store === f.t)).sort((a, b) => (a.done - b.done) || (ePrioRank(a) - ePrioRank(b)) || (a.d < b.d ? 1 : -1));
    const open = l.filter(x => !x.done).length; const k = mkey(now()), hs = hhSpent(k), hb = mn(e.hhBudget);
    const perWho = whos.map(w => [w, r2(l.filter(x => x.who === w && x.done).reduce((s, x) => s + lineTot(x), 0))]).filter(p => p[1] > 0);
    const groups = STORES.map(s => [s, v.filter(x => (x.store || 'ot') === s[0])]).filter(g => g[1].length);
    const tpl = e.errTpl || [];
    const chips = [{ k: 'all', a: 's|', label: X('الكل', 'All') + ' (' + l.length + ')', on: !f.s }, { k: 'open', a: 's|open', label: X('لسه متشتراش', 'Not bought') + ' (' + open + ')', on: f.s === 'open' }, { k: 'done', a: 's|done', label: X('اتشترى', 'Bought') + ' (' + (l.length - open) + ')', on: f.s === 'done' }]
      .concat(STORES.map(s => ({ k: 'st' + s[0], a: 't|' + (f.t === s[0] ? '' : s[0]), label: s[1] + ' ' + X(s[2], s[3]), on: f.t === s[0] })))
      .concat(whos.map(w => ({ k: 'w' + w, a: 'w|' + (f.w === w ? '' : w), label: '👤 ' + w, on: f.w === w })));
    return {
      newList: {
        label: X('قائمة جديدة', 'New list'), ph: X('اسم القائمة (مثلاً: بقالة الأسبوع)', 'List name (e.g. weekly groceries)'), create: X('إنشاء', 'Create'), cats,
        chips: [{ v: 'food', label: '🛒 ' + X('بقالة', 'Groceries') }, { v: 'med', label: '💊 ' + X('علاج', 'Medicine') }, { v: 'tel', label: '📱 ' + X('باقات وتجديدات', 'Plan renewals') }]
      },
      errands: {
        title: X('طلبات الأسرة', 'Family errands'), hhLabel: X('ميزانية مشتريات البيت الشهرية', 'Monthly household shopping budget'), hhBtn: hb > 0 ? '✏️' : X('حددها', 'Set'),
        hasBudget: hb > 0, barStyle: 'width:' + Math.min(100, Math.round(hs / hb * 100)) + '%;' + (hs >= hb ? 'background:var(--bad)' : hs >= hb * .8 ? 'background:var(--warn)' : ''),
        spentPre: X('اتصرف الشهر ده', 'Spent this month') + ' ', spent: fm(hs), budget: fm(hb), pctPost: ' ' + cur() + ' (' + Math.round(hs / hb * 100) + '%)',
        hint: X('بتتحسب من مشتريات القوائم والطلبات.', 'Counts purchases from lists and errands.'),
        nPh: X('الصنف (مثلاً: دوا للبابا)', 'Item (e.g. medicine for dad)'), qPh: X('كمية', 'qty'),
        catAria: X('التصنيف', 'Category'), storeAria: X('نوع المكان', 'Store type'), prioAria: X('الأولوية', 'Priority'),
        cats, stores: STORES.map(s => ({ v: s[0], label: s[1] + ' ' + X(s[2], s[3]) })),
        prios: [{ v: 'n', label: X('عادي', 'Normal'), on: true }, { v: 'u', label: X('مستعجل', 'Urgent'), on: false }],
        monthlyPre: ' 🔁 ' + X('كل شهر', 'Every month'),
        whoPh: X('مين طلبه؟ (ماما، مراتي…)', 'Who asked? (mom, wife…)'), whos,
        add: '＋ ' + X('سجّل الطلب', 'Add request'),
        hasList: !!l.length, chips,
        groups: groups.map(([s, g]) => ({ k: s[0], label: s[1] + ' ' + X(s[2], s[3]), count: '(' + g.filter(x => !x.done).length + '/' + g.length + ')', rows: g.map(mxErrRowVM) })),
        noneText: l.length ? X('مفيش نتايج للفلتر ده.', 'Nothing matches this filter.') : X('مفيش طلبات. سجّل اللي الأسرة طلبته منك وعلّم عليه لما تشتريه، والسعر بيتخصم من المرتب.', 'No requests yet. Log what family asked you to buy, tick it when bought, and the price is deducted from your salary.'),
        perWhoPre: X('اشتريت لـ', 'Bought for') + ': ', perWho: perWho.map(p => ({ name: p[0], amt: fm(p[1]) })),
        tplTitle: '🔁 ' + X('طلبات متكررة كل شهر', 'Monthly recurring requests') + ' (' + tpl.length + ')',
        tpl: tpl.map(t => ({ id: t.id, n: t.n, meta: catIcon(t.cat) + ' ' + catName(t.cat) + ' · ' + stName(t.store) + (t.who ? ' · 👤 ' + t.who : '') + (t.prio === 'u' ? ' · 🔥' : '') })),
        tplDelAria: X('إلغاء التكرار', 'Stop repeating'),
        tplHint: X('بتتضاف لوحدها أول ما تفتح التطبيق في كل شهر جديد.', 'Added automatically the first time you open the app in each new month.')
      },
      listsTitle: X('قوائم الشراء', 'Shopping lists'),
      lists: e.lists.map(mxListBoxVM),
      fixed: {
        title: X('مصروفات ثابتة (باقات، إنترنت، خطوط)', 'Fixed monthly (plans, internet, lines)'),
        rows: e.fixed.map(x => { const nd = nextDue(x), dl = C.daysLeft(nd, now()); return { id: x.id, n: x.n, chip: catIcon(x.cat) + ' ' + catName(x.cat), amt: fm(x.amt), meta: ' ' + cur() + ' · ' + X('يوم', 'day') + ' ' + x.day + ' · ' + (dl === 0 ? X('بيتجدد النهارده', 'renews today') : X('التجديد الجاي بعد', 'next in') + ' ' + dl + ' ' + X('يوم', 'days')), editAria: X('تعديل', 'Edit'), delAria: X('حذف', 'Delete') }; }),
        none: X('مفيش مصروفات ثابتة. ضيف الإنترنت وباقات الخطوط وغيرهم.', 'None yet. Add internet, phone plans and so on.'),
        add: '＋ ' + X('مصروف ثابت', 'Fixed expense')
      }
    };
  }
  // View-model for the Money scan (receipt) tab: mirrors mxScan()/mxDraft() exactly.
  function mxScanData() {
    const d = mx.draft;
    return {
      title: X('قراءة فاتورة بالكاميرا (تجريبي)', 'Read a receipt photo (experimental)'),
      desc: X('بتحتاج إنترنت (بتنزّل محرك قراءة النصوص أول مرة، حوالي ٤٠ ميجا مع العربي) ودقتها مع الفواتير العربي مش مضمونة. هتراجع النتيجة قبل الحفظ.', 'Needs internet (downloads a text-recognition engine the first time, roughly 40 MB with Arabic) and accuracy on Arabic receipts is not guaranteed. You review the result before saving.'),
      photoLabel: '📷 ' + X('صوّر أو اختار صورة', 'Take or choose a photo'), st: mx.st || '',
      pasteTitle: X('الصق الأصناف', 'Paste line items'),
      pasteDesc: X('سطر لكل صنف. أمثلة: "لبن 2 × 35" أو "رز - 48" أو "زيت, 2, 60" (الاسم، الكمية، سعر الوحدة). سطر فيه "الإجمالي" بيتقرأ كإجمالي الفاتورة.', 'One line per item. Examples: "Milk 2 x 35", "Rice - 48" or "Oil, 2, 60" (name, qty, unit price). A line with "Total" is read as the receipt total.'),
      pastePh: X('لبن 2 × 35\nرز - 48\nالإجمالي 118', 'Milk 2 x 35\nRice - 48\nTotal 118'),
      pasteVal: mx.pasteTxt || '', parse: X('حلّل النص', 'Parse text'),
      jsonTitle: X('استيراد JSON (من الفاتورة اللي أقرأها لك)', 'Import JSON'),
      jsonDesc: X('ابعت صورة الفاتورة لمساعدك في الواتساب، وهو يرجّعلك نص JSON. الصقه هنا.', 'Send the receipt photo to your assistant on WhatsApp and paste the JSON it returns here.'),
      fmtTitle: X('الشكل المطلوب', 'Expected format'),
      fmtPre: '{"date":"2026-11-26","store":"Carrefour","cat":"food","total":118,\n "items":[{"n":"لبن","q":2,"p":35},{"n":"رز","q":1,"p":48}]}',
      fmtPost: 'n = ' + X('الاسم', 'name') + ' · q = ' + X('الكمية', 'qty') + ' · p = ' + X('سعر الوحدة', 'unit price') + ' (' + X('أو t = مجموع السطر', 'or t = line total') + ') · cat: food, med, tel, bills, home, trans, kids, cloth, edu, fun, other',
      jsonVal: mx.jsonTxt || '', imp: X('استيراد', 'Import'),
      draft: d ? {
        title: X('راجع قبل الحفظ', 'Review before saving'),
        desc: d.src === 'ocr' ? X('القراءة الآلية ممكن تغلط، راجع كل اسم ورقم بعينك.', 'Automatic reading can be wrong. Check every name and number yourself.') : X('راجع الأصناف والأسعار وعدّلها لو لازم.', 'Check the items and prices and fix them if needed.'),
        dateLabel: X('التاريخ', 'Date'), storeLabel: X('المحل', 'Store'), catLabel: X('التصنيف', 'Category'),
        dstr: d.d, store: d.store, cats: allCats().map(k => ({ v: k, label: catIcon(k) + ' ' + catName(k), on: k === d.cat })),
        head: [X('الصنف', 'Item'), X('كمية', 'Qty'), X('سعر الوحدة', 'Unit'), X('المجموع', 'Line'), ''],
        rows: d.items.map((i, x) => ({ x, n: i.n, q: i.q, p: i.p, line: fm(lineTot(i)), nameAria: X('اسم الصنف', 'Item name'), qtyAria: X('الكمية', 'Qty'), unitAria: X('سعر الوحدة', 'Unit price'), delAria: X('حذف', 'Delete') })),
        add: '＋ ' + X('صنف', 'Item'), totalPre: X('الإجمالي', 'Total') + ': ',
        photo: d.photo ? { id: d.photo.id, size: phFmtBytes(d.photo.bytes) } : null,
        photoAlt: X('صورة الفاتورة', 'Receipt photo'), photoAdd: '📷 ' + X('ضيف صورة الفاتورة', 'Add receipt photo'), photoChange: X('تغيير الصورة', 'Change photo'), photoHint: X('اختياري، بتتخزن على الجهاز', 'optional, kept on this device'), photoDropAria: X('شيل الصورة', 'Remove photo'),
        save: d.editId ? X('حفظ التعديل', 'Save changes') : X('حفظ كمشتريات (يتخصم من المرتب)', 'Save as purchase (deducted from salary)'),
        cancel: X('إلغاء', 'Cancel')
      } : null
    };
  }
  // View-model for the Money items tab: mirrors mxItems() exactly.
  function mxItemsData() {
    const per = mx.ip == null ? 90 : mx.ip, srt = mx.is || 'times';
    const h = itemStats(per).sort((a, b) => srt === 'spent' ? b.spent - a.spent : (b.times - a.times) || (b.spent - a.spent)).slice(0, 25);
    return {
      perAria: X('الفترة', 'Period'), sortAria: X('الترتيب', 'Sort'),
      periods: [[30, X('٣٠ يوم', '30 days')], [90, X('٣ شهور', '3 months')], [365, X('سنة', 'Year')], [0, X('الكل', 'All')]].map(p => ({ v: p[0], label: p[1], on: per === p[0] })),
      sorts: [['times', X('الأكتر مرات', 'Most often')], ['spent', X('الأكتر فلوس', 'Most money')]].map(p => ({ v: p[0], label: p[1], on: srt === p[0] })),
      rows: h.map((o, ix) => ({
        key: ix, n: o.n, u: o.u || null,
        line1pre: X('اشتريته', 'Bought') + ' ' + o.times + ' ' + X('مرة', 'times') + ' · ' + X('الكمية', 'Qty') + ' ',
        qty: fm(o.qty),
        line1mid: (o.u ? ' ' + o.u : '') + ' · ' + X('صرفت', 'Spent') + ' ',
        spent: fm(o.spent),
        line1post: ' ' + cur() + ' · ' + X('متوسط السعر', 'Avg price') + ' ',
        avg: fm(o.avgP),
        hasGap: o.gap != null,
        gapPre: '⏱ ' + X('بيكفّي حوالي', 'Lasts about') + ' ',
        gap: o.gap != null ? fm(Math.round(o.gap * 10) / 10) : '',
        gapMid: ' ' + X('يوم', 'days') + (o.perDay > 0 ? ' · ' + X('بتستهلك', 'Use') + ' ' : ''),
        perDay: o.perDay > 0 ? fm(Math.round(o.perDay * 100) / 100) : null,
        gapTail: (o.perDay > 0 ? ' ' + (o.u ? o.u + ' ' : '') + X('في اليوم', 'per day') : '') + ' · ' + X('آخر شراء', 'Last') + ' ' + mdf(o.last) + ' · ' + X('الشراء الجاي تقريباً', 'Next about') + ' ' + mdf(o.next),
        noGap: X('محتاج شراءتين على الأقل في أيام مختلفة عشان نحسب بيكفّي كام يوم', 'Needs at least two purchases on different days to estimate how long it lasts')
      })),
      emptyText: X('لسه مفيش أصناف. سجّل مشتريات واكتب اسم الصنف والكمية والوحدة (أو سجّل فاتورة بالأصناف).', 'No items yet. Record a purchase with the item name, quantity and unit (or record a receipt with items).'),
      hint: X('الحساب بيقارن بس نفس الصنف بنفس الوحدة، ومبني على الفرق بين أيام الشراء. تقدير مش أكيد: لو خزّنت أو اشتريت من مكان تاني بيبان غلط.', 'Only the same item in the same unit is compared, based on the days between purchases. It is an estimate: stocking up or buying elsewhere makes it inaccurate.')
    };
  }
  const normN = s => String(s || '').toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ').trim();
  const addMonths = (s, n) => { const d = C.parse(s); const t = new Date(d.getFullYear(), d.getMonth() + n, 1, 12); const dim = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate(); t.setDate(Math.min(d.getDate(), dim)); return C.ymd(t); };
  const dimOf = k => { const [y, m] = k.split('-').map(Number); return new Date(y, m, 0).getDate(); };
  const ra2 = (a, id, l1, l2) => `<span class="ra"><button class="ib2" data-mx="${a}edit" data-a="${id}" aria-label="${X('تعديل', 'Edit')}">✏️</button><button class="ib2" data-mx="${a}del" data-a="${id}" aria-label="${X('حذف', 'Delete')}">🗑</button></span>`;
  function txRow(t, withPh) {
    const its = t.items && t.items.length ? t.items : null;
    return `<div class="row" style="align-items:flex-start"><div class="t"><b>${money(t.amt)}</b> <span class="chip">${catIcon(t.cat)} ${esc(catName(t.cat))}</span>${t.fx ? ` <span class="chip ac">${X('ثابت', 'Fixed')}</span>` : ''}${its ? `<div class="itn"><b>${its.slice(0, 2).map(i => esc(i.n) + (its.length === 1 && (mn(i.q || 1) !== 1 || i.u) ? ' <span style="font-weight:400;opacity:.65;white-space:nowrap">· ' + fm(mn(i.q || 1)) + (i.u ? ' ' + esc(i.u) : '') + '</span>' : '')).join('، ')}${its.length > 2 ? ' +' + (its.length - 2) : ''}</b></div>` : ''}<span class="muted">${mdf(t.d)}${t.note ? ' · ' + esc(t.note) : ''}${its && its.length > 1 ? ' · ' + its.length + ' ' + X('صنف', 'items') : ''}</span>${withPh && t.ph ? `<button class="txph" data-mx="phview" data-a="${esc(t.ph.id)}" aria-label="${X('صورة الفاتورة', 'Receipt photo')}"><img data-ph="${esc(t.ph.id)}" alt=""></button>` : ''}${its && its.length > 1 ? `<details><summary class="muted">${X('الأصناف', 'Items')}</summary>${its.map(i => `<div class="muted">${esc(i.n)} · ${fm(mn(i.q || 1))} × ${fm(mn(i.p))} = <bdi>${fm(lineTot(i))}</bdi></div>`).join('')}</details>` : ''}</div>${ra2('tx', t.id)}</div>`;
  }
  function txVM(t) {
    const its = t.items && t.items.length ? t.items : null;
    return {
      id: t.id, amt: { v: fm(t.amt), c: cur() }, chip: catIcon(t.cat) + ' ' + catName(t.cat), fx: !!t.fx,
      items: its ? { parts: its.slice(0, 2).map(i => ({ n: i.n, qtyText: (its.length === 1 && (mn(i.q || 1) !== 1 || i.u)) ? '· ' + fm(mn(i.q || 1)) + (i.u ? ' ' + i.u : '') : null })), more: its.length > 2 ? ' +' + (its.length - 2) : '' } : null,
      muted: mdf(t.d) + (t.note ? ' · ' + t.note : '') + (its && its.length > 1 ? ' · ' + its.length + ' ' + X('صنف', 'items') : ''),
      details: (its && its.length > 1) ? its.map(i => ({ n: i.n, q: fm(mn(i.q || 1)), p: fm(mn(i.p)), tot: fm(lineTot(i)) })) : null
    };
  }
  function mxBuyResults() {
    const e = ex(), k = curM(); const cats = [...new Set(e.tx.filter(t => String(t.d).slice(0, 7) === k).map(t => t.cat))];
    let l = e.tx.filter(t => String(t.d).slice(0, 7) === k && (!mx.fcat || t.cat === mx.fcat)).sort((a, b) => a.d < b.d ? 1 : a.d > b.d ? -1 : 0);
    const query = normN(mx.buyq || '');
    l = l.filter(t => !query || normN([t.note, catName(t.cat), ...(t.items || []).map(i => i.n)].join(' ')).includes(query));
    const tot = r2(l.reduce((sum, t) => sum + mn(t.amt), 0));
    return `${cats.length > 1 ? `<div class="chips"><button class="${!mx.fcat ? 'on' : ''}" data-mx="fcat" data-a="">${X('الكل', 'All')}</button>${cats.map(c => `<button class="${mx.fcat === c ? 'on' : ''}" data-mx="fcat" data-a="${esc(c)}">${catIcon(c)} ${esc(catName(c))}</button>`).join('')}</div>` : ''}<div class="box">${l.length ? l.map(t => txRow(t, true)).join('') + `<div class="row"><div class="t"><b>${X('الإجمالي', 'Total')}: ${money(tot)}</b></div></div>` : `<p class="muted">${X('مفيش مشتريات في الشهر ده. اضغط ＋ أو سجّل فاتورة.', 'No purchases this month. Tap ＋ or record a receipt.')}</p>`}</div>`;
  }
  function mxBuy() {
    return `<div class="tool"><input type="search" data-mxi="buyq" value="${esc(mx.buyq || '')}" placeholder="${X('ابحث في مشتريات الشهر…', 'Search this month’s purchases…')}" aria-label="${X('بحث في المشتريات', 'Search purchases')}"><button class="btn sm" data-mx="csv">⬇ CSV</button></div><div id="buy-results">${mxBuyResults()}</div>${mxCompare()}`;
  }
  // ---------- top items report ----------
  const UNITS = ['كجم', 'جرام', 'لتر', 'علبة', 'كيس', 'عبوة', 'قطعة', 'زجاجة', 'كرتونة'];
  function itemStats(days) {
    const ck = 'itemStats|' + dataRevision + '|' + days; if (summaryCache.has(ck)) return summaryCache.get(ck).map(o => Object.assign({}, o, { by: Object.assign({}, o.by) }));
    const t0 = today(), from = days > 0 ? C.ymd(new Date(C.parse(t0).getTime() - days * 864e5)) : '';
    const m = {};
    ex().tx.forEach(t => { if (!t.d || (from && t.d < from)) return; (t.items || []).forEach(i => { const nm = normN(i.n); const q = mn(i.q == null || i.q === '' ? 1 : i.q), p = mn(i.p); if (!nm || !(q > 0)) return; const u = String(i.u || '').trim(); const k = nm + '|' + normN(u); const o = m[k] = m[k] || { n: i.n, u, by: {}, spent: 0, qty: 0 }; o.by[t.d] = (o.by[t.d] || 0) + q; o.qty += q; o.spent += q * p; }); });
    const result = Object.values(m).map(o => {
      const ds = Object.keys(o.by).sort(); o.times = ds.length; o.last = ds[ds.length - 1];
      if (ds.length >= 2) { const span = C.daysBetween(C.parse(ds[0]), C.parse(o.last)); const qBefore = ds.slice(0, -1).reduce((s, d) => s + o.by[d], 0); o.gap = span / (ds.length - 1); o.perDay = span > 0 ? qBefore / span : 0; o.next = C.ymd(new Date(C.parse(o.last).getTime() + Math.round(o.gap) * 864e5)); }
      o.avgP = o.qty > 0 ? o.spent / o.qty : 0; return o;
    }); summaryCache.set(ck, result); return result.map(o => Object.assign({}, o, { by: Object.assign({}, o.by) }));
  }
  function mxItems() {
    const per = mx.ip == null ? 90 : mx.ip, srt = mx.is || 'times';
    let h = itemStats(per).sort((a, b) => srt === 'spent' ? b.spent - a.spent : (b.times - a.times) || (b.spent - a.spent)).slice(0, 25);
    const chip = (a, v, cur2, l) => `<button class="${cur2 === v ? 'on' : ''}" data-mx="${a}" data-a="${v}">${l}</button>`;
    const rows = h.map(o => `<div class="row" style="align-items:flex-start"><div class="t"><b>${esc(o.n)}</b>${o.u ? ' <span class="chip">' + esc(o.u) + '</span>' : ''}<div class="muted">${X('اشتريته', 'Bought')} ${o.times} ${X('مرة', 'times')} · ${X('الكمية', 'Qty')} <bdi>${fm(o.qty)}</bdi>${o.u ? ' ' + esc(o.u) : ''} · ${X('صرفت', 'Spent')} ${money(o.spent)} · ${X('متوسط السعر', 'Avg price')} <bdi>${fm(o.avgP)}</bdi></div>
      <div class="muted">${o.gap != null ? `⏱ ${X('بيكفّي حوالي', 'Lasts about')} <b><bdi>${fm(Math.round(o.gap * 10) / 10)}</bdi></b> ${X('يوم', 'days')}${o.perDay > 0 ? ` · ${X('بتستهلك', 'Use')} <bdi>${fm(Math.round(o.perDay * 100) / 100)}</bdi>${o.u ? ' ' + esc(o.u) : ''} ${X('في اليوم', 'per day')}` : ''} · ${X('آخر شراء', 'Last')} ${mdf(o.last)} · ${X('الشراء الجاي تقريباً', 'Next about')} ${mdf(o.next)}` : X('محتاج شراءتين على الأقل في أيام مختلفة عشان نحسب بيكفّي كام يوم', 'Needs at least two purchases on different days to estimate how long it lasts')}</div></div></div>`).join('');
    const op = (v, cur2, l) => `<option value="${v}"${cur2 === v ? ' selected' : ''}>${l}</option>`;
    return `<div class="fsel"><select data-fsel="iper" aria-label="${X('الفترة', 'Period')}">${op(30, per, X('٣٠ يوم', '30 days'))}${op(90, per, X('٣ شهور', '3 months'))}${op(365, per, X('سنة', 'Year'))}${op(0, per, X('الكل', 'All'))}</select><select data-fsel="isort" aria-label="${X('الترتيب', 'Sort')}">${op('times', srt, X('الأكتر مرات', 'Most often'))}${op('spent', srt, X('الأكتر فلوس', 'Most money'))}</select></div>
    <div class="box">${rows || `<p class="muted">${X('لسه مفيش أصناف. سجّل مشتريات واكتب اسم الصنف والكمية والوحدة (أو سجّل فاتورة بالأصناف).', 'No items yet. Record a purchase with the item name, quantity and unit (or record a receipt with items).')}</p>`}</div>
    <p class="muted">${X('الحساب بيقارن بس نفس الصنف بنفس الوحدة، ومبني على الفرق بين أيام الشراء. تقدير مش أكيد: لو خزّنت أو اشتريت من مكان تاني بيبان غلط.', 'Only the same item in the same unit is compared, based on the days between purchases. It is an estimate: stocking up or buying elsewhere makes it inaccurate.')}</p>`;
  }
  function priceHist() {
    const m = {};
    ex().tx.forEach(t => (t.items || []).forEach(i => { const p = mn(i.p); const nm = normN(i.n); if (!nm || !(p > 0)) return; (m[nm] = m[nm] || { n: i.n, e: [] }).e.push({ p, d: t.d, s: t.note || '', t: t.id }); }));
    return Object.values(m).map(o => { o.e.sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0); return o; });
  }
  function mxCompare() {
    const q = normN(mx.cq || ''); let h = priceHist().filter(o => o.e.length >= 2 && (!q || normN(o.n).includes(q))).sort((a, b) => b.e.length - a.e.length).slice(0, 30);
    const rows = h.map(o => {
      const last = o.e[o.e.length - 1], prev = o.e[o.e.length - 2]; const lo = o.e.reduce((a, b) => b.p < a.p ? b : a), hi = o.e.reduce((a, b) => b.p > a.p ? b : a);
      const ch = Math.round((last.p - prev.p) / prev.p * 100); const arrow = ch > 0 ? `<span style="color:var(--bad)">▲ ${ch}%</span>` : ch < 0 ? `<span style="color:var(--ok)">▼ ${-ch}%</span>` : '＝';
      return `<details class="mxcmp"><summary><b>${esc(o.n)}</b> <span class="muted">· ${X('آخر سعر', 'last')} <bdi>${fm(last.p)}</bdi> ${arrow} · ${o.e.length} ${X('مرات', 'times')}</span></summary>
      <div class="muted">${X('الأرخص', 'Cheapest')}: <b><bdi>${fm(lo.p)}</bdi></b> (${mdf(lo.d)}${lo.s ? ' · ' + esc(lo.s) : ''}) · ${X('الأغلى', 'Highest')}: <b><bdi>${fm(hi.p)}</bdi></b> (${mdf(hi.d)}${hi.s ? ' · ' + esc(hi.s) : ''})</div>
      ${o.e.slice().reverse().map(x => `<div class="muted">${mdf(x.d)} · <bdi>${fm(x.p)}</bdi>${x.s ? ' · ' + esc(x.s) : ''}</div>`).join('')}</details>`;
    }).join('');
    return `<h2>💲 ${X('مقارنة أسعار نفس الصنف', 'Price comparison')}</h2><div class="box"><input type="search" data-mxi="cq" value="${esc(mx.cq || '')}" placeholder="${X('دوّر على صنف…', 'Search an item…')}" style="width:100%"><div id="mx-price-results">${rows || `<p class="muted">${X('بتظهر هنا الأصناف اللي اتسجلت في فاتورتين أو أكتر بأسعار (سجّل الأصناف من الفواتير أو القوائم).', 'Items bought at least twice with prices show up here (record items from receipts or lists).')}</p>`}</div></div>`;
  }
  // ---------- budgets ----------
  function budgetSheet() {
    const b = ex().budgets || {};
    sheet(`<h3>🎯 ${X('ميزانية شهرية لكل تصنيف', 'Monthly budget per category')}</h3><p class="muted">${X('سيبها فاضية لو مش عايز حد. هتتنبّه لما توصل 80% وعند التجاوز.', 'Leave blank for none. You get alerts at 80% and when over.')}</p>${allCats().map(k => `<div class="fld"><label>${catIcon(k)} ${esc(catName(k))}</label><input inputmode="decimal" id="mxb-${esc(k)}" value="${b[k] ? b[k] : ''}"></div>`).join('')}
    <div class="fld"><label>${X('تصنيف جديد', 'New category')}</label><input id="mxb-new" maxlength="40"></div>
    <div class="big-btns"><button class="btn pri" data-mx="bsave">${X('حفظ', 'Save')}</button><button class="btn" data-act="closesheet">${X('إلغاء', 'Cancel')}</button></div>`);
  }
  function budgetSave() {
    const e = ex(); const nw = ($('#mxb-new').value || '').trim(); if (nw && !e.cats.includes(nw)) e.cats.push(nw);
    e.budgets = {}; allCats().forEach(k => { const el = document.getElementById('mxb-' + k); const v = el ? mn(el.value) : 0; if (v > 0) e.budgets[k] = v; });
    save(); closeSheet(); toast(X('اتحفظت الميزانيات', 'Budgets saved')); render();
  }
  // ---------- fixed expenses ----------
  function autoLog() {
    const e = ex(); const t = today(), tk = t.slice(0, 7); let n = 0; e.fxskip = e.fxskip || [];
    e.fixed.forEach(f => {
      if (f.on === false || !(mn(f.amt) > 0)) return; let m = f.start || tk; let guard = 0;
      while (m <= tk && guard++ < 36) {
        const due = m + '-' + C.pad(Math.min(+f.day || 1, dimOf(m)));
        if (due <= t && !e.tx.some(x => x.fx === f.id && x.fm === m) && !e.fxskip.includes(f.id + '|' + m)) { e.tx.push({ id: 'fx_' + f.id + '_' + m, d: due, amt: mn(f.amt), cat: f.cat || 'tel', note: f.n, fx: f.id, fm: m, src: 'fixed' }); n++; }
        m = mshift(m, 1);
      }
    });
    if (n) save(); return n;
  }
  function nextDue(f) { const t = today(), tk = t.slice(0, 7); let m = tk, due = m + '-' + C.pad(Math.min(+f.day || 1, dimOf(m))); if (due < t) { m = mshift(tk, 1); due = m + '-' + C.pad(Math.min(+f.day || 1, dimOf(m))); } return due; }
  function fixedSheet(id) {
    const f = id ? ex().fixed.find(x => x.id === id) : null; f && 0;
    sheet(`<h3>🔁 ${f ? X('تعديل مصروف ثابت', 'Edit fixed expense') : X('مصروف ثابت شهري', 'Monthly fixed expense')}</h3>
    <div class="fld"><label>${X('الاسم (مثلاً: إنترنت البيت)', 'Name (e.g. home internet)')}</label><input id="mxf-n" maxlength="80" value="${esc(f ? f.n : '')}"></div>
    <div class="fld"><label>${X('المبلغ', 'Amount')}</label><input id="mxf-a" inputmode="decimal" value="${f ? f.amt : ''}"></div>
    <div class="fld"><label>${X('التصنيف', 'Category')}</label><select id="mxf-c">${catOpts(f ? f.cat : 'tel')}</select></div>
    <div class="fld"><label>${X('يوم التجديد في الشهر (1-31)', 'Renewal day of month (1-31)')}</label><input id="mxf-d" type="number" min="1" max="31" value="${f ? f.day : 1}"></div>
    <div class="fld"><label>${X('يبدأ من شهر', 'Starts from month')}</label><input id="mxf-s" type="month" value="${f ? f.start : curM()}"></div>
    <p class="muted">${X('بيتسجّل لوحده كمشتريات في يوم التجديد لما تفتح التطبيق (مش بيشتغل والتطبيق مقفول).', 'It is logged as a purchase on the renewal day when you open the app (it does not run while the app is closed).')}</p>
    <div class="big-btns"><button class="btn pri" data-mx="fsave" data-a="${id || ''}">${X('حفظ', 'Save')}</button><button class="btn" data-act="closesheet">${X('إلغاء', 'Cancel')}</button></div>`);
  }
  function fixedSave(id) {
    const n = $('#mxf-n').value.trim(), a = mn($('#mxf-a').value); if (!n || !(a > 0)) { toast(X('اكتب الاسم والمبلغ', 'Enter a name and amount')); return; }
    const e = ex(); const o = { n, amt: a, cat: $('#mxf-c').value, day: Math.min(31, Math.max(1, Math.round(mn($('#mxf-d').value) || 1))), start: $('#mxf-s').value || curM(), on: true };
    if (id) Object.assign(e.fixed.find(x => x.id === id), o); else e.fixed.push(Object.assign({ id: uid() }, o));
    save(); closeSheet(); render();
  }
  function fixedBox() {
    const e = ex();
    return `<h2>🔁 ${X('مصروفات ثابتة (باقات، إنترنت، خطوط)', 'Fixed monthly (plans, internet, lines)')}</h2><div class="box">${e.fixed.length ? e.fixed.map(f => { const nd = nextDue(f), dl = C.daysLeft(nd, now()); return `<div class="row"><div class="t"><b>${esc(f.n)}</b> <span class="chip">${catIcon(f.cat)} ${esc(catName(f.cat))}</span><span class="muted"><bdi>${fm(f.amt)}</bdi> ${cur()} · ${X('يوم', 'day')} ${f.day} · ${dl === 0 ? X('بيتجدد النهارده', 'renews today') : X('التجديد الجاي بعد', 'next in') + ' ' + dl + ' ' + X('يوم', 'days')}</span></div>${ra2('f', f.id)}</div>`; }).join('') : `<p class="muted">${X('مفيش مصروفات ثابتة. ضيف الإنترنت وباقات الخطوط وغيرهم.', 'None yet. Add internet, phone plans and so on.')}</p>`}<button class="btn" data-mx="fadd" style="margin-top:8px">＋ ${X('مصروف ثابت', 'Fixed expense')}</button></div>`;
  }
  // ---------- loans ----------
  function loanSheet(id) {
    const l = id ? ex().loans.find(x => x.id === id) : null;
    sheet(`<h3>🤝 ${l ? X('تعديل سلفة', 'Edit loan') : X('سلفة جديدة', 'New loan')}</h3>
    <div class="fld"><label>${X('النوع', 'Type')}</label><select id="mxl-dir"><option value="taken" ${l && l.dir === 'given' ? '' : 'selected'}>${X('استلفت (عليّا)', 'I borrowed (I owe)')}</option><option value="given" ${l && l.dir === 'given' ? 'selected' : ''}>${X('سلّفت حد (ليّا)', 'I lent (owed to me)')}</option></select></div>
    <div class="fld"><label>${X('مع مين / الجهة', 'Person / party')}</label><input id="mxl-who" maxlength="80" value="${esc(l ? l.who : '')}"></div>
    <div class="fld"><label>${X('المبلغ', 'Amount')}</label><input id="mxl-a" inputmode="decimal" value="${l ? l.amt : ''}"></div>
    <div class="fld"><label>${X('التاريخ', 'Date')}</label>${dmyField('id="mxl-d"', l ? l.d : today(), true)}</div>
    <div class="fld"><label>${X('قيمة القسط الشهري (اختياري)', 'Monthly installment (optional)')}</label><input id="mxl-i" inputmode="decimal" value="${l && l.inst ? l.inst : ''}"></div>
    <div class="fld"><label>${X('تاريخ أول قسط', 'First installment date')}</label>${dmyField('id="mxl-f"', l && l.due ? l.due : '')}</div>
    <div class="fld"><label>${X('ملاحظة', 'Note')}</label><input id="mxl-n" maxlength="120" value="${esc(l ? l.note || '' : '')}"></div>
    <p class="muted">${X('لو استلفت: المبلغ بيتحسب فلوس داخلة في شهر الاستلاف، وكل سداد بتدفعه بيتحسب خارج. لو سلّفت حد: المبلغ بيتحسب خارج في شهره، ولما تستلمه بيرجع داخل. الباقي يفضل دين.', 'If you borrowed: the amount counts as cash in for the month you took it, and every repayment you make counts as cash out. If you lent: the amount counts as cash out in its month, and comes back in when it is repaid. The rest stays a debt.')}</p>
    <div class="big-btns"><button class="btn pri" data-mx="lsave" data-a="${id || ''}">${X('حفظ', 'Save')}</button><button class="btn" data-act="closesheet">${X('إلغاء', 'Cancel')}</button></div>`);
  }
  function openSheet() {
    const v = mxOpen();
    sheet(`<h3>🏁 ${X('رصيد البداية', 'Opening balance')}</h3><div class="fld"><label>${X('الفلوس اللي كانت معاك قبل ما تبدأ تسجّل هنا', 'The money you had before you started recording here')}</label><input id="mxo-a" inputmode="decimal" value="${v ? fm(v) : ''}" placeholder="0"></div>
    <p class="muted">${X('بيتاخد مرة واحدة كأساس. بعده كل شهر بيبدأ بالباقي من الشهر اللي قبله.', 'Taken once as a starting point. After that each month starts with what was left from the month before.')}</p>
    <p class="muted">${X('الترحيل بيبدأ من ', 'Rollover starts from ') + esc(mlabel(mxOpenFrom()))}</p>
    <div class="big-btns"><button class="btn pri" data-mx="opensave">${X('حفظ', 'Save')}</button><button class="btn" data-act="closesheet">${X('إلغاء', 'Cancel')}</button></div>`);
    setTimeout(() => { const el = $('#mxo-a'); if (el) el.focus(); }, 50);
  }
  function loanSave(id) {
    const a = mn($('#mxl-a').value), w = $('#mxl-who').value.trim(); if (!w || !(a > 0)) { toast(X('اكتب الاسم والمبلغ', 'Enter a name and amount')); return; }
    const inst = mn($('#mxl-i').value), dueIso = dateVal('#mxl-f'); if (dueIso === null) { badDate(); return; } const due = dueIso; if (inst > 0 && !due) { toast(X('حدد تاريخ أول قسط', 'Set the first installment date')); return; }
    const e = ex(); const prevL = id ? e.loans.find(x => x.id === id) : null; const dIso = dateVal('#mxl-d'); if (dIso === null) { badDate(); return; } if (!dIso) { toast(X('اكتب التاريخ', 'Enter the date')); return; } const o = { dir: $('#mxl-dir').value, who: w, amt: a, d: dIso, inst: inst > 0 ? inst : 0, due: inst > 0 ? due : '', note: $('#mxl-n').value.trim(), inc: prevL ? !!prevL.inc : false };
    if (id) Object.assign(e.loans.find(x => x.id === id), o); else e.loans.push(Object.assign({ id: uid(), pays: [] }, o));
    save(); closeSheet(); render();
  }
  function paySheet(id) {
    const l = ex().loans.find(x => x.id === id); if (!l) return; const left = loanLeft(l); const sug = l.inst > 0 ? Math.min(l.inst, left) : left;
    sheet(`<h3>${l.dir === 'taken' ? X('تسجيل سداد', 'Record repayment') : X('تسجيل استلام', 'Record money received')} · ${esc(l.who)}</h3><p class="muted">${X('المتبقي', 'Remaining')}: ${money(left)}</p>
    <div class="fld"><label>${X('المبلغ', 'Amount')}</label><input id="mxp-a" inputmode="decimal" value="${sug > 0 ? sug : ''}"></div>
    <div class="fld"><label>${X('التاريخ', 'Date')}</label>${dmyField('id="mxp-d"', today(), true)}</div>
    <div class="big-btns"><button class="btn pri" data-mx="psave" data-a="${id}">${X('حفظ', 'Save')}</button><button class="btn" data-act="closesheet">${X('إلغاء', 'Cancel')}</button></div>`);
  }
  function loanSched(l) {
    const left = loanLeft(l), paid = r2(mn(l.amt) - left); if (!(l.inst > 0) || !l.due) return '';
    const n = Math.ceil(mn(l.amt) / l.inst - 1e-9); if (n > 600) return ''; const rows = []; let cum = 0, nextIdx = -1;
    for (let i = 0; i < n; i++) { const amt = i === n - 1 ? r2(mn(l.amt) - l.inst * (n - 1)) : l.inst; cum = r2(cum + amt); const ok = paid >= cum - 0.005; if (!ok && nextIdx < 0) nextIdx = i; rows.push({ i, d: addMonths(l.due, i), amt, ok }); }
    const nx = nextIdx >= 0 ? rows[nextIdx] : null; const dl = nx ? C.daysLeft(nx.d, now()) : null;
    const end = rows.length ? rows[rows.length - 1].d : '';
    return `<div class="muted">${X('القسط', 'Installment')}: <bdi>${fm(l.inst)}</bdi> · ${X('أقساط باقية', 'left')}: ${rows.filter(r => !r.ok).length}/${n}${nx ? ` · ${X('القسط الجاي', 'next')}: ${mdf(nx.d)} ${dl < 0 ? `<span class="chip warn">${X('متأخر', 'overdue')} ${-dl} ${X('يوم', 'days')}</span>` : dl <= 3 ? `<span class="chip warn">${dl === 0 ? X('النهارده', 'today') : X('بعد', 'in') + ' ' + dl + ' ' + X('يوم', 'days')}</span>` : ''}` : ''}</div>
    <div class="muted">${X('متوقع تخلص في', 'Expected payoff')}: <b>${left <= 0.005 ? X('خلصت ✓', 'paid off ✓') : mdf(end) + ' ' + C.parse(end).getFullYear()}</b></div>
    <details><summary class="muted">${X('جدول الأقساط', 'Schedule')}</summary>${rows.map(r => `<div class="muted">${r.ok ? '✅' : r.i === nextIdx ? '⏳' : '▫️'} ${mdf(r.d)} ${C.parse(r.d).getFullYear()} · <bdi>${fm(r.amt)}</bdi></div>`).join('')}</details>`;
  }
  function mxLoans() {
    const e = ex(); const ow = r2(e.loans.filter(l => l.dir === 'taken').reduce((s, l) => s + Math.max(0, loanLeft(l)), 0)), tome = r2(e.loans.filter(l => l.dir === 'given').reduce((s, l) => s + Math.max(0, loanLeft(l)), 0));
    return `<div class="box mxgrid"><div><span class="muted">${X('إجمالي الديون عليّا', 'Total I owe')}</span><b>${money(ow)}</b></div><div><span class="muted">${X('ليّا', 'Owed to me')}</span><b>${money(tome)}</b></div></div>
    <div class="big-btns"><button class="btn pri" data-mx="ladd">＋ ${X('سلفة', 'Loan')}</button></div>
    ${e.loans.map(l => { const left = loanLeft(l), pd = r2(mn(l.amt) - left), p = Math.round(Math.min(1, pd / mn(l.amt)) * 100);
      return `<div class="box" style="margin-top:10px"><div class="row" style="border:0"><div class="t"><b>${esc(l.who)}</b> <span class="chip ${l.dir === 'taken' ? 'warn' : 'ac'}">${l.dir === 'taken' ? X('عليّا', 'I owe') : X('ليّا', 'Owed to me')}</span><span class="muted">${money(l.amt)} · ${mdf(l.d)}${l.note ? ' · ' + esc(l.note) : ''}</span></div>${ra2('l', l.id)}</div>
      <div class="bar ${p >= 100 ? 'ok' : ''}" style="margin:6px 0"><i style="width:${p}%"></i></div><div class="muted">${X('اتسدد', 'Paid')} <bdi>${fm(pd)}</bdi> · ${X('باقي', 'Remaining')} <b><bdi>${fm(Math.max(0, left))}</bdi></b> ${cur()} · ${p}%</div>${loanSched(l)}
      ${(l.pays || []).length ? `<details><summary class="muted">${X('الدفعات', 'Payments')} (${l.pays.length})</summary>${l.pays.slice().sort((a, b) => a.d < b.d ? 1 : -1).map(x => `<div class="muted">${mdf(x.d)} · <bdi>${fm(x.amt)}</bdi> <button class="ib2" data-mx="pdel" data-a="${l.id}|${x.id}" aria-label="${X('حذف', 'Delete')}">🗑</button></div>`).join('')}</details>` : ''}
      ${left > 0.005 ? `<button class="btn sm" data-mx="pay" data-a="${l.id}" style="margin-top:6px">＋ ${l.dir === 'taken' ? X('تسجيل سداد', 'Record repayment') : X('تسجيل استلام', 'Record received')}</button>` : ''}</div>`; }).join('') || `<p class="muted">${X('مفيش سلف مسجلة.', 'No loans recorded.')}</p>`}`;
  }
  // ---------- shopping lists ----------
  function mxLists() {
    const e = ex();
    return `<div class="box"><div class="muted" style="margin-bottom:6px">${X('قائمة جديدة', 'New list')}</div><div class="tl"><input id="mxl-title" maxlength="60" placeholder="${X('اسم القائمة (مثلاً: بقالة الأسبوع)', 'List name (e.g. weekly groceries)')}"><select id="mxl-cat">${catOpts('food')}</select><button class="btn pri" data-mx="lnew">${X('إنشاء', 'Create')}</button></div>
    <div class="chips"><button data-mx="lpre" data-a="food">🛒 ${X('بقالة', 'Groceries')}</button><button data-mx="lpre" data-a="med">💊 ${X('علاج', 'Medicine')}</button><button data-mx="lpre" data-a="tel">📱 ${X('باقات وتجديدات', 'Plan renewals')}</button></div></div>
    ${mxErrands()}<h2>🛒 ${X('قوائم الشراء', 'Shopping lists')}</h2>${e.lists.map(listBox).join('')}${fixedBox()}`;
  }
  function listBox(l) {
    const all = itemsSum(l.items), ck = itemsSum(l.items.filter(i => i.ck)), nck = l.items.filter(i => i.ck).length;
    return `<div class="box" style="margin-top:10px"><div class="row" style="border:0"><div class="t"><b>${esc(l.title)}</b> <span class="chip">${catIcon(l.cat)} ${esc(catName(l.cat))}</span></div><button class="ib2" data-mx="lstdel" data-a="${l.id}" aria-label="${X('حذف القائمة', 'Delete list')}">🗑</button></div>
    ${l.items.map(i => `<div class="row mxit"><button class="ck ${i.ck ? 'on' : ''}" data-mx="lck" data-a="${l.id}|${i.id}" aria-label="${X('اشتريته', 'Bought')}">${i.ck ? '✓' : ''}</button><div class="t ${i.ck ? 'mxdone' : ''}">${esc(i.n)}</div><input class="mxin" inputmode="decimal" data-mxi="li|${l.id}|${i.id}|q" value="${i.q == null ? 1 : i.q}" aria-label="${X('الكمية', 'Qty')}"><input class="mxin" inputmode="decimal" data-mxi="li|${l.id}|${i.id}|p" value="${i.p || ''}" placeholder="${X('سعر', 'price')}" aria-label="${X('سعر الوحدة', 'Unit price')}"><button class="ib2" data-mx="lidel" data-a="${l.id}|${i.id}" aria-label="${X('حذف', 'Delete')}">✕</button></div>`).join('')}
    <div class="tl" style="margin-top:8px"><input id="mxn-${l.id}" data-mxe="${l.id}" maxlength="80" placeholder="${X('صنف جديد', 'New item')}"><input class="mxin" id="mxq-${l.id}" inputmode="decimal" placeholder="${X('كمية', 'qty')}"><input class="mxin" id="mxpr-${l.id}" inputmode="decimal" placeholder="${X('سعر', 'price')}"><button class="btn" data-mx="liadd" data-a="${l.id}">＋</button></div>
    <div class="muted" style="margin-top:6px">${X('التقدير', 'Estimate')}: <b><bdi>${fm(all)}</bdi></b> · ${X('المعلّم', 'Checked')}: <b><bdi>${fm(ck)}</bdi></b> ${cur()}</div>
    ${nck ? `<button class="btn pri" data-mx="lbuy" data-a="${l.id}" style="margin-top:6px">✅ ${X('سجّل المعلّم كمشتريات', 'Record checked as purchase')} (${nck})</button>` : ''}</div>`;
  }
  const PRESET = { food: ['لبن', 'عيش', 'جبنة', 'بيض', 'رز', 'مكرونة', 'زيت', 'سكر', 'شاي', 'فراخ'], med: ['علاج الضغط', 'فيتامينات', 'مسكن'], tel: ['باقة موبايل', 'باقة الإنترنت المنزلي', 'كارت شحن'] };
  const PRE_EN = { food: ['Milk', 'Bread', 'Cheese', 'Eggs', 'Rice', 'Pasta', 'Oil', 'Sugar', 'Tea', 'Chicken'], med: ['Blood pressure meds', 'Vitamins', 'Painkiller'], tel: ['Mobile plan', 'Home internet plan', 'Recharge card'] };
  // ---------- receipt: parse / import ----------
  const impCatKey = cat => allCats().find(k => k === cat || catName(k) === cat || (MCATS.find(c => c[0] === k) || [])[3] === cat);

  function newDraft(r, src, over) {
    mx.draft = Object.assign({ d: r.date || today(), store: r.store || '', cat: r.cat || 'food', items: r.items.slice(), total: r.total, src }, over || {}); mx.tab = 'scan'; render();
    setTimeout(() => { const el = $('#mxdraft'); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'start' }); }, 30);
  }
  function mxDraft() {
    const d = mx.draft; if (!d) return '';
    return `<div class="box" id="mxdraft" style="margin-top:12px;border-color:var(--ac)"><h3 style="margin-top:0">📝 ${X('راجع قبل الحفظ', 'Review before saving')}</h3><p class="muted">${d.src === 'ocr' ? X('القراءة الآلية ممكن تغلط، راجع كل اسم ورقم بعينك.', 'Automatic reading can be wrong. Check every name and number yourself.') : X('راجع الأصناف والأسعار وعدّلها لو لازم.', 'Check the items and prices and fix them if needed.')}</p>
    <div class="mxg2"><div class="fld"><label>${X('التاريخ', 'Date')}</label>${dmyField('data-mxi="dd"', d.d, true)}</div><div class="fld"><label>${X('المحل', 'Store')}</label><input data-mxi="ds" maxlength="80" value="${esc(d.store)}"></div></div>
    <div class="fld"><label>${X('التصنيف', 'Category')}</label><select data-mxi="dc">${catOpts(d.cat)}</select></div>
    <div class="mxh muted"><span>${X('الصنف', 'Item')}</span><span>${X('كمية', 'Qty')}</span><span>${X('سعر الوحدة', 'Unit')}</span><span>${X('المجموع', 'Line')}</span><span></span></div>
    ${d.items.map((i, x) => `<div class="mxdr"><input data-mxi="dn|${x}" value="${esc(i.n)}" aria-label="${X('اسم الصنف', 'Item name')}"><input inputmode="decimal" data-mxi="dq|${x}" value="${i.q}" aria-label="${X('الكمية', 'Qty')}"><input inputmode="decimal" data-mxi="dp|${x}" value="${i.p}" aria-label="${X('سعر الوحدة', 'Unit price')}"><span id="mx-dl-${x}"><bdi>${fm(lineTot(i))}</bdi></span><button class="ib2" data-mx="drow" data-a="${x}" aria-label="${X('حذف', 'Delete')}">✕</button></div>`).join('')}
    <button class="btn sm" data-mx="dadd">＋ ${X('صنف', 'Item')}</button>
    <div style="margin-top:10px"><b>${X('الإجمالي', 'Total')}: <span id="mx-dsum"></span></b><div id="mx-dwarn"></div></div>
    <div class="phrow" style="margin-top:10px">${d.photo ? `<img class="phthumb" data-ph="${esc(d.photo.id)}" alt="${X('صورة الفاتورة', 'Receipt photo')}"><span class="muted">${phFmtBytes(d.photo.bytes)}</span><button class="btn sm" data-mx="phadd">${X('تغيير الصورة', 'Change photo')}</button><button class="ib2" data-mx="phdrop" aria-label="${X('شيل الصورة', 'Remove photo')}">✕</button>` : `<button class="btn sm" data-mx="phadd">📷 ${X('ضيف صورة الفاتورة', 'Add receipt photo')}</button><span class="muted">${X('اختياري، بتتخزن على الجهاز', 'optional, kept on this device')}</span>`}</div>
    <input type="file" id="mx-photo" accept="image/*" style="display:none">
    <div class="big-btns" style="margin-top:8px"><button class="btn pri" data-mx="dsave">${d.editId ? X('حفظ التعديل', 'Save changes') : X('حفظ كمشتريات (يتخصم من المرتب)', 'Save as purchase (deducted from salary)')}</button><button class="btn" data-mx="dcancel">${X('إلغاء', 'Cancel')}</button></div></div>`;
  }
  function updDraft() {
    const d = mx.draft; if (!d) return; const s = itemsSum(d.items); const el = $('#mx-dsum'); if (el) el.innerHTML = money(s);
    d.items.forEach((i, x) => { const e2 = $('#mx-dl-' + x); if (e2) e2.innerHTML = `<bdi>${fm(lineTot(i))}</bdi>`; });
    const w = $('#mx-dwarn'); if (!w) return; const diff = d.total != null ? r2(d.total - s) : 0;
    w.innerHTML = d.total != null && Math.abs(diff) > 0.5 ? `<p class="muted" style="color:var(--warn)">⚠️ ${X('إجمالي الفاتورة المقروء', 'Receipt total read')}: <bdi>${fm(d.total)}</bdi> · ${X('الفرق', 'difference')}: <bdi>${fm(diff)}</bdi> ${X('(ممكن صنف ناقص أو ضريبة)', '(maybe a missing item or tax)')} <button class="btn sm" data-mx="dfix">${X('ضيف الفرق كصنف', 'Add difference as an item')}</button></p>` : d.total != null ? `<p class="muted" style="color:var(--ok)">✓ ${X('بيطابق إجمالي الفاتورة', 'Matches the receipt total')}</p>` : '';
  }
  function draftSave() {
    const d = mx.draft; const items = d.items.filter(i => String(i.n).trim() && mn(i.p) > 0).map(i => ({ n: String(i.n).trim(), q: mn(i.q) > 0 ? mn(i.q) : 1, p: mn(i.p) })); const amt = itemsSum(items);
    if (!items.length || !(amt > 0)) { toast(X('مفيش أصناف بأسعار', 'No items with prices')); return; }
    if (!d.d) { toast(X('اكتب التاريخ', 'Enter the date')); return; }
    const e = ex(); const o = { d: d.d, amt, cat: d.cat, note: d.store, items, src: d.src };
    const ph = d.photo ? { id: d.photo.id, w: d.photo.w, h: d.photo.h, bytes: d.photo.bytes, up: d.photo.up ? 1 : 0 } : null;
    if (d.editId) { const t = e.tx.find(x => x.id === d.editId); if (t) { Object.assign(t, o); if (ph) t.ph = ph; else delete t.ph; } }
    else e.tx.push(Object.assign({ id: uid() }, o, ph ? { ph } : {}));
    mx.draft = null; mx.m = (o.d).slice(0, 7); mx.tab = 'buy'; save(); toast(X('اتسجلت المشتريات', 'Purchase saved')); render();
  }
  function mxScan() {
    return `<div class="box"><h3 style="margin-top:0">📷 ${X('قراءة فاتورة بالكاميرا (تجريبي)', 'Read a receipt photo (experimental)')}</h3><p class="muted">${X('بتحتاج إنترنت (بتنزّل محرك قراءة النصوص أول مرة، حوالي ٤٠ ميجا مع العربي) ودقتها مع الفواتير العربي مش مضمونة. هتراجع النتيجة قبل الحفظ.', 'Needs internet (downloads a text-recognition engine the first time, roughly 40 MB with Arabic) and accuracy on Arabic receipts is not guaranteed. You review the result before saving.')}</p>
    <label class="btn pri" style="cursor:pointer;display:inline-block">📷 ${X('صوّر أو اختار صورة', 'Take or choose a photo')}<input type="file" id="mx-file" accept="image/*" style="display:none"></label><div id="mx-st" class="muted" style="margin-top:6px">${esc(mx.st || '')}</div></div>
    <div class="box" style="margin-top:10px"><h3 style="margin-top:0">📋 ${X('الصق الأصناف', 'Paste line items')}</h3><p class="muted">${X('سطر لكل صنف. أمثلة: "لبن 2 × 35" أو "رز - 48" أو "زيت, 2, 60" (الاسم، الكمية، سعر الوحدة). سطر فيه "الإجمالي" بيتقرأ كإجمالي الفاتورة.', 'One line per item. Examples: "Milk 2 x 35", "Rice - 48" or "Oil, 2, 60" (name, qty, unit price). A line with "Total" is read as the receipt total.')}</p>
    <textarea id="mx-paste" data-mxi="pt" rows="6" style="width:100%" placeholder="${X('لبن 2 × 35&#10;رز - 48&#10;الإجمالي 118', 'Milk 2 x 35&#10;Rice - 48&#10;Total 118')}">${esc(mx.pasteTxt)}</textarea><button class="btn pri" data-mx="parse" style="margin-top:6px">${X('حلّل النص', 'Parse text')}</button></div>
    <div class="box" style="margin-top:10px"><h3 style="margin-top:0">{ } ${X('استيراد JSON (من الفاتورة اللي أقرأها لك)', 'Import JSON')}</h3><p class="muted">${X('ابعت صورة الفاتورة لمساعدك في الواتساب، وهو يرجّعلك نص JSON. الصقه هنا.', 'Send the receipt photo to your assistant on WhatsApp and paste the JSON it returns here.')}</p>
    <details><summary class="muted">${X('الشكل المطلوب', 'Expected format')}</summary><pre dir="ltr" style="white-space:pre-wrap;font-size:12px">{"date":"2026-11-26","store":"Carrefour","cat":"food","total":118,
 "items":[{"n":"لبن","q":2,"p":35},{"n":"رز","q":1,"p":48}]}</pre><p class="muted">n = ${X('الاسم', 'name')} · q = ${X('الكمية', 'qty')} · p = ${X('سعر الوحدة', 'unit price')} (${X('أو t = مجموع السطر', 'or t = line total')}) · cat: food, med, tel, bills, home, trans, kids, cloth, edu, fun, other</p></details>
    <textarea id="mx-json" data-mxi="jt" rows="5" dir="ltr" style="width:100%">${esc(mx.jsonTxt)}</textarea><button class="btn pri" data-mx="jimp" style="margin-top:6px">${X('استيراد', 'Import')}</button></div>${mxDraft()}`;
  }
  // ---------- receipt photos ----------
  // The bytes live in IndexedDB (js/photos.js); the expense only keeps {id,w,h,bytes,up} under its own `ph` key,
  // so the synced state stays small and a missing photo can never stop an expense from being saved.
  const PHOTO_BUCKET = () => { const c = state.settings && state.settings.photoCloud; return c && c.on && c.bucket ? String(c.bucket) : ''; };
  const phPath = id => '/storage/v1/object/' + encodeURIComponent(PHOTO_BUCKET()) + '/' + encodeURIComponent((sbSess && sbSess.uid) || 'u') + '/' + encodeURIComponent(id) + '.jpg';
  // A receipt that is gone must not leave its picture behind, on this device or in the cloud.
  async function phCloudDel(id) {
    if (!id || !PHOTO_BUCKET() || !sbSess) return;
    try { const tok = await sbToken(); if (!tok) return; await sbFetch(phPath(id), { method: 'DELETE', headers: { Authorization: 'Bearer ' + tok } }); } catch (e) { }
  }
  async function phDrop(id) { try { await phDel(id); } catch (e) { } phCloudDel(id); }
  // Retention: a picture no receipt points at any more, older than a week, is not worth keeping.
  async function phSweep() {
    try {
      const all = await phAll(); if (!all.length) return;
      const used = new Set(); ((state.exp || {}).tx || []).forEach(t => { if (t && t.ph && t.ph.id) used.add(t.ph.id); });
      const cut = Date.now() - 7 * 864e5;
      for (const r of all) { if (!r || !r.id || used.has(r.id)) continue; if (!(Number(r.at) > 0) || Number(r.at) > cut) continue; await phDrop(r.id); }
    } catch (e) { }
  }
  const photoUrls = new Map();
  async function photoUrl(id) {
    if (photoUrls.has(id)) return photoUrls.get(id);
    const u = await phObjectUrl(id); if (u) photoUrls.set(id, u); return u;
  }
  async function hydratePhotos(root) {
    try {
      const box = root || $('#view') || document;
      const els = [...box.querySelectorAll('img[data-ph]')].filter(i => !i.getAttribute('src'));
      for (const im of els) { const u = await photoUrl(im.getAttribute('data-ph')); if (u) im.src = u; }
    } catch (e) { }
  }
  async function photoAttach(file) {
    if (!file || !mx.draft) return;
    try { const meta = await phSave(file); if (!mx.draft) { await phDel(meta.id); return; } mx.draft.photo = meta; render(); toast(X('اتضافت الصورة مع الفاتورة', 'Photo added to the receipt')); }
    catch (e) { toast(X('مقدرتش أحفظ الصورة على الجهاز. المشتريات هتتسجل عادي من غير صورة.', 'Could not keep the photo on this device. The purchase saves normally without it.')); }
  }
  function photoSheet(id) {
    const t = ex().tx.find(x => x.ph && x.ph.id === id);
    sheet(`<h3>🧾 ${X('صورة الفاتورة', 'Receipt photo')}</h3><div class="phv"><img data-ph="${esc(id)}" alt="${X('صورة الفاتورة', 'Receipt photo')}"></div>
      <p class="muted">${t ? esc(t.note || X('مشتريات', 'Purchase')) + ' · ' : ''}${t ? money(t.amt) : ''}${t && t.ph ? ' · ' + phFmtBytes(t.ph.bytes) + ' · ' + (t.ph.up ? X('مرفوعة على السحابة', 'uploaded to the cloud') : X('على الجهاز ده بس', 'on this device only')) : ''}</p>
      <div class="big-btns"><button class="btn bad" data-mx="phdel" data-a="${esc(id)}">${X('امسح الصورة', 'Delete photo')}</button><button class="btn" data-act="closesheet">${X('إغلاق', 'Close')}</button></div>`);
    hydratePhotos(document.getElementById('sheet') || document);
  }
  async function photoDelete(id) {
    try { await phDel(id); } catch (e) { }
    ex().tx.forEach(t => { if (t.ph && t.ph.id === id) delete t.ph; });
    const u = photoUrls.get(id); if (u) { URL.revokeObjectURL(u); photoUrls.delete(id); }
    save(); render();
  }
  // Uploads only run when a bucket is configured and there is a session. Any failure (quota, policy, network)
  // stops the run and leaves the photo on the device, so nothing is ever lost and it is retried next time.
  async function photoFlush() {
    const bucket = PHOTO_BUCKET();
    if (!bucket || !sbSess || !navigator.onLine) return 0;
    let n = 0;
    try {
      const q = (await phPending()).slice(0, 3);
      for (const rec of q) {
        const tok = await sbToken(); if (!tok) break;
        const path = '/storage/v1/object/' + encodeURIComponent(bucket) + '/' + encodeURIComponent(sbSess.uid || 'u') + '/' + encodeURIComponent(rec.id) + '.jpg';
        const r = await sbFetch(path, { method: 'POST', headers: { 'Content-Type': 'image/jpeg', 'x-upsert': 'true', Authorization: 'Bearer ' + tok }, body: rec.blob });
        if (!r || !r.ok) break;
        await phMarkUp(rec.id); n++;
        ex().tx.forEach(t => { if (t.ph && t.ph.id === rec.id && !t.ph.up) t.ph.up = 1; });
      }
      if (n) save();
    } catch (e) { }
    return n;
  }
  // ---------- inbox: a pasted link becomes a saved item ----------
  const LK_BOOK = /(^|\.)(goodreads\.com|abjjad\.com|books\.google\.[a-z.]+|kitab\.com|noon\.com\/book)$/i;
  const LK_COURSE = /(^|\.)(udemy\.com|coursera\.org|edx\.org|udacity\.com|pluralsight\.com|skillshare\.com|frontendmasters\.com|almentor\.net|datacamp\.com)$/i;
  const LK_MOVIE = /(^|\.)(imdb\.com|netflix\.com|shahid\.net|disneyplus\.com|primevideo\.com|youtube\.com|youtu\.be|vimeo\.com|themoviedb\.org)$/i;
  function linkUrl(text) {
    const s = String(text || '').trim(); if (!s || s.length > 2048) return '';
    const m = s.match(/https?:\/\/[^\s<>"']+/i) || (/(^|\s)((?:www\.)?[a-z0-9-]+(\.[a-z0-9-]{2,})+([^\s<>"']*)?)$/i.test(s) ? [s.trim()] : null);
    if (!m) return '';
    let u = String(m[0] || '').trim();
    if (!/^https?:\/\//i.test(u)) u = 'https://' + u.replace(/^\/+/, '');
    try { const x = new URL(u); if (!/^https?:$/.test(x.protocol) || x.hostname.indexOf('.') < 0) return ''; return x.href; } catch (e) { return ''; }
  }
  function linkGuess(url) {
    let host = '', path = '';
    try { const x = new URL(url); host = x.hostname.replace(/^www\./, '').toLowerCase(); path = decodeURIComponent(x.pathname || ''); } catch (e) { }
    let type = 'note';
    if (LK_BOOK.test(host)) type = 'book';
    else if (LK_COURSE.test(host)) type = 'playlist';
    else if (LK_MOVIE.test(host)) type = (/\/playlist|list=/i.test(url)) ? 'playlist' : 'movie';
    else if (/amazon\./i.test(host) && /\/(dp|gp\/product)\//i.test(path)) type = 'book';
    const seg = path.split('/').filter(Boolean).filter(x => !/^(watch|playlist|dp|gp|product|p|course|learn|series|title|video|v|index)$/i.test(x)).pop() || '';
    let title = seg.replace(/\.(html?|php|aspx?|jsp)$/i, '').replace(/[-_+]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
    if (title.length < 2 || /^[0-9a-f]{8,}$/i.test(title) || /^[0-9]+$/.test(title)) title = '';
    if (!title) title = type === 'playlist' ? X('كورس على ' + host, 'Course on ' + host) : type === 'book' ? X('كتاب على ' + host, 'Book on ' + host) : type === 'movie' ? X('فيلم على ' + host, 'Movie on ' + host) : host;
    return { type, title: title.slice(0, 120), host };
  }
  async function linkTitle(url) {
    try {
      const x = new URL(url), h = x.hostname.replace(/^www\./, '');
      if (!/(^|\.)(youtube\.com|youtu\.be)$/i.test(h)) return '';
      const r = await fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(url), { cache: 'no-store' });
      if (!r || !r.ok) return '';
      const j = await r.json();
      return j && typeof j.title === 'string' ? j.title.trim().slice(0, 120) : '';
    } catch (e) { return ''; }
  }
  function linkSheet(url) {
    const g = linkGuess(url); mx.link = { url, type: g.type, title: g.title };
    sheet(`<h3>🔗 ${X('حفظ اللينك', 'Save the link')}</h3>
    <p class="muted" dir="ltr" style="word-break:break-all;font-size:12px">${esc(url)}</p>
    <div class="fld"><label>${X('العنوان', 'Title')}</label><input id="mxlk-t" maxlength="200" value="${esc(g.title)}"></div>
    <div class="fld"><label>${X('النوع', 'Type')}</label><select id="mxlk-k">${[['book', '📚 ' + X('كتاب', 'Book')], ['movie', '🎬 ' + X('فيلم', 'Movie')], ['playlist', '🎓 ' + X('كورس', 'Course')], ['note', '📝 ' + X('ملاحظة', 'Note')]].map(o => `<option value="${o[0]}" ${o[0] === g.type ? 'selected' : ''}>${o[1]}</option>`).join('')}</select></div>
    <div class="big-btns"><button class="btn pri" data-act="linkSave">${X('حفظ', 'Save')}</button><button class="btn" data-act="closesheet">${X('إلغاء', 'Cancel')}</button></div>`);
    linkTitle(url).then(t => { if (t && mx.link && mx.link.url === url) { mx.link.title = t; const el = $('#mxlk-t'); if (el && !el.value.trim()) el.value = t; } });
  }
  function linkSave() {
    const l = mx.link; if (!l) return;
    const te = $('#mxlk-t'), ke = $('#mxlk-k');
    const t = ((te && te.value.trim()) || l.title || 'لينك').slice(0, 200), k = (ke && ke.value) || l.type;
    if (k === 'note') { inboxItems().push({ id: uid(), text: t, url: l.url, kind: 'note', created: C.ymd(now()) }); mx.link = null; save(); closeSheet(); toast(X('اتحفظ اللينك في الوارد', 'Link saved to the inbox')); render(); return; }
    const it = Object.assign({ id: uid(), type: k, title: t, created: C.ymd(now()), todos: [], notes: '', done: {} }, DEFAULTS[k] || {});
    if (k === 'playlist') it.url = l.url; else it.link = l.url;
    state.items.push(it); mx.link = null; save(); closeSheet();
    toast(X('اتحفظ: ' + t, 'Saved: ' + t));
    go(k === 'book' ? '#/books' : k === 'movie' ? '#/movies' : '#/learning');
  }
  const linkHost = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
  // ---------- OCR ----------
  const { runOcr } = createOcr({ X: (a, e2) => X(a, e2), toast: m => toast(m), render: () => render(), newDraft: (r, s, o) => newDraft(r, s, o), mx });
  // ---------- family errands ----------
  const STORES = [['sm', '🏪', 'سوبر ماركت', 'Supermarket'], ['mall', '🏬', 'مول', 'Mall'], ['ph', '💊', 'صيدلية', 'Pharmacy'], ['ot', '📍', 'مكان تاني', 'Other']];
  const stName = k => { const s = STORES.find(x => x[0] === k) || STORES[3]; return s[1] + ' ' + X(s[2], s[3]); };
  const erq = () => { const e = ex(); if (!Array.isArray(e.errands)) e.errands = []; return e.errands; };
  const lastBuy = n => { const h = priceHist().find(o => normN(o.n) === normN(n)); return h ? { last: h.e[h.e.length - 1], all: h.e } : null; };
  const isUrg = x => x.prio === 'u';
  const ePrioRank = x => (isUrg(x) ? 0 : x.cat === 'med' ? 1 : 2);
  const PRIOS = (s) => `<option value="n" ${s !== 'u' ? 'selected' : ''}>${X('عادي', 'Normal')}</option><option value="u" ${s === 'u' ? 'selected' : ''}>${X('مستعجل', 'Urgent')}</option>`;
  function genRecurring() {
    const e = ex(); const tpl = e.errTpl || []; if (!tpl.length) return; e.tplDone = e.tplDone || []; const k = mkey(now()); let n = 0;
    tpl.forEach(t => { if (t.on === false || e.tplDone.includes(t.id + '|' + k)) return; e.tplDone.push(t.id + '|' + k); n++; if (erq().some(z => z.tpl === t.id && !z.done)) return; erq().unshift({ id: 'er_' + t.id + '_' + k, n: t.n, q: t.q || 1, cat: t.cat, store: t.store, who: t.who || '', prio: t.prio || 'n', done: false, d: today(), tpl: t.id }); n++; });
    if (n) save();
  }
  function hhSpent(k) { return r2(ex().tx.filter(t => (t.src === 'errand' || t.src === 'list') && String(t.d).slice(0, 7) === k).reduce((s, t) => s + mn(t.amt), 0)); }
  function errRow(x) {
    const lb = x.done ? null : lastBuy(x.n);
    return `<div class="row mxit" style="align-items:flex-start"><button class="ck ${x.done ? 'on' : ''}" data-mx="eck" data-a="${x.id}" aria-label="${X('اتشترى', 'Bought')}">${x.done ? '✓' : ''}</button><div class="t"><b class="${x.done ? 'mxdone' : ''}">${esc(x.n)}</b>${x.q > 1 ? ' × ' + x.q : ''}${isUrg(x) && !x.done ? ` <span class="chip warn">🔥 ${X('مستعجل', 'Urgent')}</span>` : ''}${x.tpl ? ` <span class="chip">🔁</span>` : ''}<span class="muted"><span class="chip">${catIcon(x.cat)} ${esc(catName(x.cat))}</span>${x.who ? ' <span class="chip ac">👤 ' + esc(x.who) + '</span>' : ''}${x.done ? ' · <b><bdi>' + fm(lineTot(x)) + '</bdi></b> ' + cur() + ' · ' + mdf(x.bd) : ''}</span>${lb ? `<details><summary class="muted">🕘 ${X('آخر شراء', 'Last bought')}: <bdi>${fm(lb.last.p)}</bdi> ${cur()} · ${mdf(lb.last.d)}</summary>${lb.all.slice().reverse().slice(0, 6).map(y => `<div class="muted">${mdf(y.d)} · <bdi>${fm(y.p)}</bdi>${y.s ? ' · ' + esc(y.s) : ''}</div>`).join('')}</details>` : ''}</div>${ra2('e', x.id)}</div>`;
  }
  function mxErrands() {
    const l = erq(); const f = mx.ef || {}; const whos = [...new Set(l.map(x => x.who).filter(Boolean))]; const e = ex();
    const v = l.filter(x => (!f.s || (f.s === 'open' ? !x.done : x.done)) && (!f.w || x.who === f.w) && (!f.t || x.store === f.t)).sort((a, b) => (a.done - b.done) || (ePrioRank(a) - ePrioRank(b)) || (a.d < b.d ? 1 : -1));
    const open = l.filter(x => !x.done).length; const k = mkey(now()), hs = hhSpent(k), hb = mn(e.hhBudget);
    const perWho = whos.map(w => [w, r2(l.filter(x => x.who === w && x.done).reduce((s, x) => s + lineTot(x), 0))]);
    const groups = STORES.map(s => [s, v.filter(x => (x.store || 'ot') === s[0])]).filter(g => g[1].length);
    const tpl = e.errTpl || [];
    return `<h2>🧺 ${X('طلبات الأسرة', 'Family errands')}</h2>
    <div class="box"><div class="muted">${X('ميزانية مشتريات البيت الشهرية', 'Monthly household shopping budget')} <button class="btn sm" data-mx="hhb">${hb > 0 ? '✏️' : X('حددها', 'Set')}</button></div>${hb > 0 ? `<div class="bar" style="margin:6px 0"><i style="width:${Math.min(100, Math.round(hs / hb * 100))}%;${hs >= hb ? 'background:var(--bad)' : hs >= hb * .8 ? 'background:var(--warn)' : ''}"></i></div><div class="muted">${X('اتصرف الشهر ده', 'Spent this month')} <b><bdi>${fm(hs)}</bdi></b> / <bdi>${fm(hb)}</bdi> ${cur()} (${Math.round(hs / hb * 100)}%)</div>` : `<div class="muted">${X('بتتحسب من مشتريات القوائم والطلبات.', 'Counts purchases from lists and errands.')}</div>`}</div>
    <div class="box" style="margin-top:8px"><div class="tl"><input id="mxe-n" data-mxe="errand" maxlength="80" placeholder="${X('الصنف (مثلاً: دوا للبابا)', 'Item (e.g. medicine for dad)')}"><input class="mxin" id="mxe-q" inputmode="decimal" placeholder="${X('كمية', 'qty')}"></div>
    <div class="mxg2" style="margin-top:6px"><select id="mxe-c" aria-label="${X('التصنيف', 'Category')}">${catOpts('food')}</select><select id="mxe-s" aria-label="${X('نوع المكان', 'Store type')}">${STORES.map(s => `<option value="${s[0]}">${s[1]} ${X(s[2], s[3])}</option>`).join('')}</select></div>
    <div class="mxg2" style="margin-top:6px"><select id="mxe-p" aria-label="${X('الأولوية', 'Priority')}">${PRIOS('n')}</select><label class="muted" style="display:flex;gap:6px;align-items:center;white-space:nowrap;font-size:13px"><input type="checkbox" id="mxe-r" style="width:auto"> 🔁 ${X('كل شهر', 'Every month')}</label></div>
    <div class="tl" style="margin-top:6px"><input id="mxe-w" list="mxwho" maxlength="40" placeholder="${X('مين طلبه؟ (ماما، مراتي…)', 'Who asked? (mom, wife…)')}"><datalist id="mxwho">${whos.map(w => `<option value="${esc(w)}">`).join('')}</datalist><button class="btn pri" data-mx="eadd">＋ ${X('سجّل الطلب', 'Add request')}</button></div></div>
    ${l.length ? `<div class="chips" style="margin-top:8px"><button class="${!f.s ? 'on' : ''}" data-mx="ef" data-a="s|">${X('الكل', 'All')} (${l.length})</button><button class="${f.s === 'open' ? 'on' : ''}" data-mx="ef" data-a="s|open">${X('لسه متشتراش', 'Not bought')} (${open})</button><button class="${f.s === 'done' ? 'on' : ''}" data-mx="ef" data-a="s|done">${X('اتشترى', 'Bought')} (${l.length - open})</button>${STORES.map(s => `<button class="${f.t === s[0] ? 'on' : ''}" data-mx="ef" data-a="t|${f.t === s[0] ? '' : s[0]}">${s[1]} ${X(s[2], s[3])}</button>`).join('')}${whos.map(w => `<button class="${f.w === w ? 'on' : ''}" data-mx="ef" data-a="w|${f.w === w ? '' : esc(w)}">👤 ${esc(w)}</button>`).join('')}</div>` : ''}
    ${groups.length ? groups.map(([s, g]) => `<div class="muted" style="margin:10px 0 2px"><b>${s[1]} ${X(s[2], s[3])}</b> (${g.filter(x => !x.done).length}/${g.length})</div><div class="box">${g.map(errRow).join('')}</div>`).join('') : `<div class="box"><p class="muted">${l.length ? X('مفيش نتايج للفلتر ده.', 'Nothing matches this filter.') : X('مفيش طلبات. سجّل اللي الأسرة طلبته منك وعلّم عليه لما تشتريه، والسعر بيتخصم من المرتب.', 'No requests yet. Log what family asked you to buy, tick it when bought, and the price is deducted from your salary.')}</p></div>`}
    ${perWho.some(p => p[1] > 0) ? `<p class="muted">${X('اشتريت لـ', 'Bought for')}: ${perWho.filter(p => p[1] > 0).map(p => `${esc(p[0])} <b><bdi>${fm(p[1])}</bdi></b>`).join(' · ')}</p>` : ''}
    ${tpl.length ? `<details style="margin-top:8px"><summary class="muted">🔁 ${X('طلبات متكررة كل شهر', 'Monthly recurring requests')} (${tpl.length})</summary><div class="box">${tpl.map(t => `<div class="row"><div class="t"><b>${esc(t.n)}</b><span class="muted">${catIcon(t.cat)} ${esc(catName(t.cat))} · ${stName(t.store)}${t.who ? ' · 👤 ' + esc(t.who) : ''}${t.prio === 'u' ? ' · 🔥' : ''}</span></div><button class="ib2" data-mx="tpldel" data-a="${t.id}" aria-label="${X('إلغاء التكرار', 'Stop repeating')}">🗑</button></div>`).join('')}<p class="muted">${X('بتتضاف لوحدها أول ما تفتح التطبيق في كل شهر جديد.', 'Added automatically the first time you open the app in each new month.')}</p></div></details>` : ''}`;
  }
  function errandPaySheet(id) {
    const x = erq().find(z => z.id === id); if (!x) return;
    sheet(`<h3>✅ ${X('اتشترى', 'Bought')}: ${esc(x.n)}</h3><div class="fld"><label>${X('الكمية', 'Quantity')}</label><input id="mxep-q" inputmode="decimal" value="${x.q || 1}"></div>
    <div class="fld"><label>${X('السعر (للوحدة)', 'Price (per unit)')}</label><input id="mxep-p" inputmode="decimal" value="${x.p || (lastBuy(x.n) ? lastBuy(x.n).last.p : '')}">${lastBuy(x.n) ? `<div class="muted">${X('آخر مرة اشتريته بـ', 'Last time you paid')} <bdi>${fm(lastBuy(x.n).last.p)}</bdi> (${mdf(lastBuy(x.n).last.d)})</div>` : ''}</div>
    <div class="fld"><label>${X('التاريخ', 'Date')}</label>${dmyField('id="mxep-d"', today(), true)}</div>
    <p class="muted">${X('هيتسجّل كمشتريات ويتخصم من مرتب الشهر.', 'It is recorded as a purchase and deducted from the month\'s salary.')}</p>
    <div class="big-btns"><button class="btn pri" data-mx="epsave" data-a="${id}">${X('تأكيد', 'Confirm')}</button><button class="btn" data-act="closesheet">${X('إلغاء', 'Cancel')}</button></div>`);
    setTimeout(() => { const e = $('#mxep-p'); if (e) e.focus(); }, 50);
  }
  function errandUndo(x) { const e = ex(); e.tx.filter(t => t.er === x.id).forEach(t => addTombstone('tx', t.id)); e.tx = e.tx.filter(t => t.er !== x.id); x.done = false; delete x.bd; }
  function errandSheet(id) {
    const x = erq().find(z => z.id === id); if (!x) return;
    sheet(`<h3>✏️ ${X('تعديل الطلب', 'Edit request')}</h3><div class="fld"><label>${X('الصنف', 'Item')}</label><input id="mxee-n" value="${esc(x.n)}" maxlength="80"></div><div class="fld"><label>${X('الكمية', 'Qty')}</label><input id="mxee-q" inputmode="decimal" value="${x.q || 1}"></div>
    <div class="fld"><label>${X('التصنيف', 'Category')}</label><select id="mxee-c">${catOpts(x.cat)}</select></div><div class="fld"><label>${X('نوع المكان', 'Store type')}</label><select id="mxee-s">${STORES.map(s => `<option value="${s[0]}" ${x.store === s[0] ? 'selected' : ''}>${s[1]} ${X(s[2], s[3])}</option>`).join('')}</select></div>
    <div class="fld"><label>${X('مين طلبه', 'Who asked')}</label><input id="mxee-w" value="${esc(x.who || '')}" maxlength="40"></div><div class="fld"><label>${X('الأولوية', 'Priority')}</label><select id="mxee-p">${PRIOS(x.prio)}</select></div>${x.done ? `<div class="fld"><label>${X('السعر (للوحدة)', 'Price (per unit)')}</label><input id="mxee-p" inputmode="decimal" value="${x.p || ''}"></div>` : ''}
    <div class="big-btns"><button class="btn pri" data-mx="eesave" data-a="${id}">${X('حفظ', 'Save')}</button><button class="btn" data-act="closesheet">${X('إلغاء', 'Cancel')}</button></div>`);
  }
  // ---------- sheets: income, purchase ----------
  function incSheet(kind, id) {
    const e = ex(); const i = id ? e.inc.find(x => x.id === id) : null; kind = i ? i.kind : kind; const last = e.inc.filter(x => x.kind === 'salary').sort((a, b) => a.d < b.d ? 1 : -1)[0];
    sheet(`<h3>${kind === 'salary' ? '💵 ' + X('المرتب', 'Salary') : '➕ ' + X('دخل تاني', 'Other income')}</h3><div class="fld"><label>${X('المبلغ', 'Amount')}</label><input id="mxi-a" inputmode="decimal" value="${i ? i.amt : kind === 'salary' && last ? last.amt : ''}"></div>
    <div class="fld"><label>${X('التاريخ', 'Date')}</label>${dmyField('id="mxi-d"', i ? i.d : dayIn(curM()), true)}</div><div class="fld"><label>${X('ملاحظة', 'Note')}</label><input id="mxi-n" maxlength="80" value="${esc(i ? i.note || '' : '')}"></div>
    <div class="big-btns"><button class="btn pri" data-mx="isave" data-a="${id || ''}|${kind}">${X('حفظ', 'Save')}</button><button class="btn" data-act="closesheet">${X('إلغاء', 'Cancel')}</button></div>`);
  }
  function buySheet(id) {
    const t = id ? ex().tx.find(x => x.id === id) : null;
    sheet(`<h3>🧾 ${t ? X('تعديل مشتريات', 'Edit purchase') : X('مشتريات جديدة', 'New purchase')}</h3><div class="fld"><label>${X('المبلغ', 'Amount')}</label><input id="mxb2-a" inputmode="decimal" value="${t ? t.amt : ''}"></div>
    <div class="fld"><label>${X('التصنيف', 'Category')}</label><select id="mxb2-c">${catOpts(t ? t.cat : 'food')}</select></div><div class="fld"><label>${X('بيان / المحل', 'Description / store')}</label><input id="mxb2-n" maxlength="100" value="${esc(t ? t.note || '' : '')}"></div>
    <div class="fld"><label>${X('التاريخ', 'Date')}</label>${dmyField('id="mxb2-d"', t ? t.d : dayIn(curM()), true)}</div>
    ${(!t || !t.items || t.items.length <= 1) ? `<div class="box" style="margin:8px 0"><div class="muted">${X('اختياري: اسم الصنف والكمية عشان تعرف بتشتري إيه أكتر وبيكفّي كام يوم', 'Optional: item name and quantity, to see what you buy most and how long it lasts')}</div>
    <div class="fld"><label>${X('اسم الصنف', 'Item name')}</label><input id="mxb2-i" list="mxitems" maxlength="60" value="${esc(t && t.items && t.items[0] ? t.items[0].n : '')}"><datalist id="mxitems">${[...new Set(ex().tx.flatMap(x => (x.items || []).map(i => i.n)))].slice(0, 80).map(n => `<option value="${esc(n)}">`).join('')}</datalist></div>
    <div class="mxg2"><div class="fld"><label>${X('الكمية', 'Quantity')}</label><input id="mxb2-q" inputmode="decimal" value="${t && t.items && t.items[0] ? t.items[0].q : ''}"></div><div class="fld"><label>${X('الوحدة', 'Unit')}</label><input id="mxb2-u" list="mxunits" maxlength="20" value="${esc(t && t.items && t.items[0] ? t.items[0].u || '' : '')}"><datalist id="mxunits">${UNITS.map(u => `<option value="${u}">`).join('')}</datalist></div></div></div>` : ''}
    <div class="big-btns"><button class="btn pri" data-mx="bsave2" data-a="${id || ''}">${X('حفظ', 'Save')}</button><button class="btn" data-act="closesheet">${X('إلغاء', 'Cancel')}</button></div>`);
    setTimeout(() => { const e = $('#mxb2-a'); if (e) e.focus(); }, 50);
  }
  // ---------- alerts + dashboard card ----------
  function loanRows(l) {
    if (!(l.inst > 0) || !l.due) return []; const left = loanLeft(l), paid = r2(mn(l.amt) - left), n = Math.ceil(mn(l.amt) / l.inst - 1e-9), rows = []; let cum = 0; if (n > 600) return [];
    for (let i = 0; i < n; i++) { const amt = i === n - 1 ? r2(mn(l.amt) - l.inst * (n - 1)) : l.inst; cum = r2(cum + amt); rows.push({ d: addMonths(l.due, i), amt, ok: paid >= cum - 0.005 }); } return rows;
  }
  function mxAlertItems(k) {
    const e = ex(), out = [], c = mxCalc(k), b = e.budgets || {};
    Object.keys(b).forEach(ck => { const sp = c.byCat[ck] || 0, p = sp / b[ck]; const nm = catName(ck); if (p >= 1) out.push({ l: 'bad', t: X(`تجاوزت ميزانية ${nm}: ${fm(sp)} من ${fm(b[ck])}`, `Over the ${nm} budget: ${fm(sp)} of ${fm(b[ck])}`) }); else if (p >= .8) out.push({ l: 'warn', t: X(`قربت من حد ${nm}: ${Math.round(p * 100)}% (${fm(sp)} من ${fm(b[ck])})`, `Close to the ${nm} limit: ${Math.round(p * 100)}% (${fm(sp)} of ${fm(b[ck])})`) }); });
    if (k === mkey(now()) && mn(e.hhBudget) > 0) { const hs = hhSpent(k), hb = mn(e.hhBudget); if (hs >= hb) out.push({ l: 'bad', t: X(`تجاوزت ميزانية مشتريات البيت: ${fm(hs)} من ${fm(hb)}`, `Over the household shopping budget: ${fm(hs)} of ${fm(hb)}`) }); else if (hs >= hb * .8) out.push({ l: 'warn', t: X(`قربت من ميزانية مشتريات البيت: ${Math.round(hs / hb * 100)}%`, `Close to the household shopping budget: ${Math.round(hs / hb * 100)}%`) }); }
    if (k === mkey(now())) {
      e.fixed.forEach(f => { if (f.on === false) return; const dl = C.daysLeft(nextDue(f), now()); if (dl <= 3) out.push({ l: 'warn', t: dl === 0 ? X(`${f.n} بيتجدد النهارده (${fm(f.amt)})`, `${f.n} renews today (${fm(f.amt)})`) : X(`${f.n} بيتجدد بعد ${dl} يوم (${fm(f.amt)})، جهّز المبلغ`, `${f.n} renews in ${dl} days (${fm(f.amt)}), get the money ready`) }); });
      e.loans.forEach(l => { const nx = loanRows(l).find(r => !r.ok); if (!nx) return; const dl = C.daysLeft(nx.d, now()); if (dl < 0) out.push({ l: 'bad', t: X(`قسط ${l.who} متأخر ${-dl} يوم (${fm(nx.amt)})`, `Installment for ${l.who} is ${-dl} days overdue (${fm(nx.amt)})`) }); else if (dl <= 3) out.push({ l: 'warn', t: X(`قسط ${l.who} ${dl === 0 ? 'النهارده' : 'بعد ' + dl + ' يوم'} (${fm(nx.amt)})`, `Installment for ${l.who} ${dl === 0 ? 'is due today' : 'in ' + dl + ' days'} (${fm(nx.amt)})`) }); });
    }
    return out;
  }
  const alertHtml = a => a.length ? `<div class="box" style="margin-top:10px">${a.map(x => `<div class="mxal ${x.l}">${x.l === 'bad' ? '🔴' : '🟠'} ${esc(x.t)}</div>`).join('')}</div>` : '';
  function mxMini() {
    const e = state.exp; if (!e || !(e.inc || []).length && !(e.tx || []).length && !(e.loans || []).length) return '';
    const k = mkey(now()), c = mxCalc(k), al = mxAlertItems(k);
    return `<a class="box mxhero ${c.bal < 0 ? 'neg' : ''}" href="#/money" style="display:block;margin-top:14px"><div class="muted">💰 ${X('الباقي من مرتب الشهر', 'Left from this month\'s salary')}</div><div class="mxbig" style="font-size:24px">${money(c.bal)}</div>${mxResText(c) ? `<div class="muted">${esc(mxResText(c))}</div>` : ''}${al.slice(0, 2).map(x => `<div class="mxal ${x.l}">${x.l === 'bad' ? '🔴' : '🟠'} ${esc(x.t)}</div>`).join('')}</a>`;
  }
  // ---------- demo ----------
  function mxDemo() {
    const e = ex(), t = now(), k = mkey(t), pk = mshift(k, -1), D = (m, d) => m + '-' + C.pad(d);
    e.inc.push({ id: uid(), d: D(k, 1), amt: 12000, kind: 'salary', note: '' }, { id: uid(), d: D(pk, 1), amt: 12000, kind: 'salary', note: '' });
    e.budgets = { food: 4000, med: 800, tel: 600 };
    e.tx.push({ id: uid(), d: D(pk, 12), amt: 214, cat: 'food', note: 'Carrefour', items: [{ n: 'لبن', q: 2, p: 32 }, { n: 'رز', q: 2, p: 45 }, { n: 'زيت', q: 1, p: 60 }], src: 'receipt' },
      { id: uid(), d: D(k, 2), amt: 236, cat: 'food', note: 'Spinneys', items: [{ n: 'لبن', q: 2, p: 36 }, { n: 'رز', q: 2, p: 48 }, { n: 'زيت', q: 1, p: 68 }], src: 'receipt' },
      { id: uid(), d: D(k, 3), amt: 350, cat: 'med', note: 'صيدلية', src: 'manual' }, { id: uid(), d: D(k, 4), amt: 3300, cat: 'food', note: 'بقالة', src: 'manual' });
    e.loans.push({ id: uid(), dir: 'taken', who: 'أحمد', amt: 6000, d: D(pk, 5), inst: 1000, due: D(pk, 20), note: 'سلفة', pays: [{ id: uid(), d: D(pk, 20), amt: 1000 }, { id: uid(), d: D(k, 2), amt: 1000 }] });
    e.fixed.push({ id: uid(), n: 'إنترنت البيت', amt: 350, cat: 'tel', day: Math.min(28, t.getDate() + 2), start: k, on: true });
    e.lists.push({ id: uid(), title: 'بقالة الأسبوع', cat: 'food', items: [{ id: uid(), n: 'بيض', q: 1, p: 90, ck: false }, { id: uid(), n: 'جبنة', q: 2, p: 55, ck: true }] });
    e.errands = [{ id: uid(), n: 'دوا الضغط', q: 1, cat: 'med', store: 'ph', who: 'بابا', done: false, d: D(k, 3) }, { id: uid(), n: 'فستان', q: 1, cat: 'cloth', store: 'mall', who: 'مراتي', done: false, d: D(k, 3) }];
    save(); toast(X('اتضافت بيانات تجريبية', 'Demo data added')); render();
  }
  // ---------- events ----------
  function mxClick(b) {
    if (extrasClick(b)) return;
    const a = b.dataset.mx, v = b.dataset.a, e = ex();
    const ask = (m, fn) => confirmDialog({ icon: '⚠️', title: X('تأكيد', 'Confirm'), body: esc(m), ok: X('تأكيد', 'Confirm'), cancel: X('إلغاء', 'Cancel'), danger: true }, fn);
    switch (a) {
      case 'tab': mx.tab = v; render(); break;
      case 'csv': exportExpensesCSV(); break;
      case 'mshare': waShare(monthShareText()); break;
      case 'lshare': { const l = (e.lists || []).find(x => x.id === v); if (l) waShare(listShareText(l)); break; }
      case 'sgadd': { (async () => { const name = await askText({ title: X('هدف ادخار جديد', 'New savings goal'), label: X('اسم هدف الادخار', 'Savings goal name'), ok: X('التالي', 'Next') }); if (!name || !name.trim()) return; const t = await askText({ title: X('هدف ادخار جديد', 'New savings goal'), label: X('المبلغ المستهدف بالجنيه', 'Target amount in EGP'), value: '1000', type: 'number' }); const target = mn(t); if (!(target > 0)) { toast('اكتب مبلغًا صحيحًا'); return; } e.savingsGoals = Array.isArray(e.savingsGoals) ? e.savingsGoals : []; e.savingsGoals.push({ id: uid(), name: name.trim().slice(0,80), target, saved: 0, created: today() }); save(); render(); })(); break; }
      case 'sgaddfund': { (async () => { const g = (e.savingsGoals || []).find(x => x.id === v); if (!g) return; const amt = mn(await askText({ title: esc(g.name), label: X('المبلغ المضاف للادخار', 'Amount added to savings'), type: 'number', ok: X('أضف', 'Add') })); if (!(amt > 0)) return; g.saved = r2(mn(g.saved) + amt); save(); render(); })(); break; }
      case 'sgdel': {
        const list = e.savingsGoals || []; const ix = list.findIndex(x => x.id === v); const snap = ix >= 0 ? Object.assign({}, list[ix]) : null;
        ask(X('تحذف هدف الادخار؟', 'Delete savings goal?'), () => {
          addTombstone('savingsGoals', v);
          const live = ex(); live.savingsGoals = (live.savingsGoals || []).filter(x => x.id !== v);
          save(); render();
          if (!snap) return;
          toastUndo(X('اتشال الهدف', 'Goal removed'), () => {
            // Read the live state at the moment of the undo: a sync or another tab can replace state between the
            // delete and the tap, and a captured object would take the restore into a copy nobody sees.
            const cur = ex();
            const goals = Array.isArray(cur.savingsGoals) ? cur.savingsGoals : (cur.savingsGoals = []);
            if (goals.some(x => x.id === snap.id || (x.name === snap.name && Number(x.target) === Number(snap.target) && x.created === snap.created))) return;
            // The delete marker stays and the goal comes back under a new id. The marker has usually reached the
            // cloud already, and a device holding it would put the deletion back on the next merge; a new id is not
            // covered by any marker, so the restore survives every device, including ones already out there.
            goals.splice(Math.min(ix, goals.length), 0, Object.assign({}, snap, { id: uid() }));
            save(); render();
          });
        });
        break;
      }
      case 'iper': mx.ip = +v; render(); break;
      case 'isort': mx.is = v; render(); break;
      case 'mon': mx.m = mshift(curM(), +v); render(); break;
      case 'fcat': mx.fcat = v; render(); break;
      case 'demo': mxDemo(); break;
      case 'open': openSheet(); break;
      case 'phadd': { const el = $('#mx-photo'); if (el) el.click(); break; }
      case 'phdrop': { const p = mx.draft && mx.draft.photo; if (mx.draft) { mx.draft.photo = null; if (p) phDel(p.id).catch(() => { }); render(); } break; }
      case 'phview': photoSheet(v); break;
      case 'phdel': ask(X('تمسح صورة الفاتورة؟', 'Delete the receipt photo?'), () => photoDelete(v)); break;
      case 'opensave': { const a = mn($('#mxo-a').value); ex().open = a; save(); closeSheet(); render(); break; }
      case 'wipe': ask(X('تمسح كل بيانات المصاريف؟ (باقي التطبيق مش هيتأثر)', 'Erase all expenses data? (the rest of the app is untouched)'), () => { if (state.exp) ['inc','loans','tx','lists','fixed','errands','errTpl'].forEach(k => (state.exp[k] || []).forEach(x => addTombstone(k, x.id))); delete state.exp; mx.draft = null; save(); render(); }); break;
      case 'incadd': incSheet(v); break;
      case 'incedit': incSheet('', v); break;
      case 'incdel': ask(X('تحذف؟', 'Delete?'), () => { e.inc = e.inc.filter(x => x.id !== v); addTombstone('inc', v); save(); render(); }); break;
      case 'isave': { const [id, kind] = v.split('|'); const amt = mn($('#mxi-a').value); if (!(amt > 0)) { toast(X('اكتب المبلغ', 'Enter the amount')); return; } const dIso = dateVal('#mxi-d'); if (dIso === null) { badDate(); return; } if (!dIso) { toast(X('اكتب التاريخ', 'Enter the date')); return; } const o = { amt, d: dIso, note: $('#mxi-n').value.trim(), kind }; if (id) Object.assign(e.inc.find(x => x.id === id), o); else e.inc.push(Object.assign({ id: uid() }, o)); mx.m = o.d.slice(0, 7); save(); closeSheet(); render(); break; }
      case 'buyadd': buySheet(); break;
      case 'txedit': { const t = e.tx.find(x => x.id === v); if (!t) break; if (t.items && t.items.length) newDraft({ items: t.items.map(i => Object.assign({}, i)), date: t.d, store: t.note, cat: t.cat }, t.src || 'manual', { editId: t.id, photo: t.ph ? Object.assign({}, t.ph) : null }); else buySheet(v); break; }
      case 'txdel': { const t = e.tx.find(x => x.id === v); if (t) ask(X('تحذف المشتريات دي؟', 'Delete this purchase?'), () => { if (t.fx) { e.fxskip = e.fxskip || []; e.fxskip.push(t.fx + '|' + t.fm); } if (t.er) { const x = erq().find(z => z.id === t.er); if (x) { x.done = false; delete x.bd; } } e.tx = e.tx.filter(x => x.id !== v); addTombstone('tx', v); if (t.ph && t.ph.id) phDrop(t.ph.id); save(); render(); }); break; }
      case 'bsave2': { const amt = mn($('#mxb2-a').value); if (!(amt > 0)) { toast(X('اكتب المبلغ', 'Enter the amount')); return; } const dIso = dateVal('#mxb2-d'); if (dIso === null) { badDate(); return; } if (!dIso) { toast(X('اكتب التاريخ', 'Enter the date')); return; } const o = { amt, cat: $('#mxb2-c').value, note: $('#mxb2-n').value.trim(), d: dIso }; { const inm = $('#mxb2-i'); if (inm) { const nm = inm.value.trim(); const q0 = mn(($('#mxb2-q') || {}).value); const q = q0 > 0 ? q0 : 1; if (nm) o.items = [{ n: nm, q, u: (($('#mxb2-u') || {}).value || '').trim(), p: Math.round(amt / q * 10000) / 10000 }]; else if (v) { const old = e.tx.find(x => x.id === v); if (old && old.items && old.items.length === 1) delete old.items; } } } if (v) Object.assign(e.tx.find(x => x.id === v), o); else e.tx.push(Object.assign({ id: uid(), src: 'manual' }, o)); mx.m = o.d.slice(0, 7); save(); closeSheet(); render(); break; }
      case 'bsave': budgetSave(); break;
      case 'budget': budgetSheet(); break;
      case 'fadd': fixedSheet(); break;
      case 'fedit': fixedSheet(v); break;
      case 'fdel': ask(X('تحذف المصروف الثابت؟ (المشتريات اللي اتسجلت قبل كده فاضلة)', 'Delete this fixed expense? (past purchases stay)'), () => { e.fixed = e.fixed.filter(x => x.id !== v); addTombstone('fixed', v); save(); render(); }); break;
      case 'fsave': fixedSave(v); break;
      case 'ladd': loanSheet(); break;
      case 'ledit': loanSheet(v); break;
      case 'ldel': ask(X('تحذف السلفة وكل دفعاتها؟', 'Delete this loan and its payments?'), () => { e.loans = e.loans.filter(x => x.id !== v); addTombstone('loans', v); save(); render(); }); break;
      case 'lsave': loanSave(v); break;
      case 'pay': paySheet(v); break;
      case 'psave': { const l = e.loans.find(x => x.id === v), amt = mn($('#mxp-a').value); if (!l || !(amt > 0)) { toast(X('اكتب المبلغ', 'Enter the amount')); return; } const dtIso = dateVal('#mxp-d'); if (dtIso === null) { badDate(); return; } if (!dtIso) { toast(X('اكتب التاريخ', 'Enter the date')); return; } const dt = dtIso; const add = () => { l.pays = l.pays || []; l.pays.push({ id: uid(), d: dt, amt }); save(); closeSheet(); render(); }; if (amt > loanLeft(l) + 0.005) { confirmOver({ icon: '⚠️', title: X('تأكيد', 'Confirm'), body: X('المبلغ أكبر من المتبقي. تكمل؟', 'More than the remaining amount. Continue?'), ok: X('تأكيد', 'Confirm'), cancel: X('إلغاء', 'Cancel'), danger: true }, add); return; } add(); break; }
      case 'pdel': { const [li, pi] = v.split('|'); const l = e.loans.find(x => x.id === li); if (l) ask(X('تحذف الدفعة؟', 'Delete this payment?'), () => { l.pays = l.pays.filter(x => x.id !== pi); addTombstone('pays', pi); save(); render(); }); break; }
      case 'lnew': { const t = $('#mxl-title').value.trim(); if (!t) { toast(X('اكتب اسم القائمة', 'Enter a list name')); return; } e.lists.push({ id: uid(), title: t, cat: $('#mxl-cat').value, items: [] }); save(); render(); break; }
      case 'lpre': { const names = (isEn() ? PRE_EN : PRESET)[v]; e.lists.push({ id: uid(), title: X(v === 'food' ? 'بقالة' : v === 'med' ? 'علاج' : 'باقات وتجديدات', v === 'food' ? 'Groceries' : v === 'med' ? 'Medicine' : 'Plan renewals'), cat: v, items: names.map(n => ({ id: uid(), n, q: 1, p: 0, ck: false })) }); save(); render(); break; }
      case 'lstdel': ask(X('تحذف القائمة؟', 'Delete the list?'), () => { e.lists = e.lists.filter(x => x.id !== v); addTombstone('lists', v); save(); render(); }); break;
      case 'liadd': addListItem(v); break;
      case 'lck': { const [li, ii] = v.split('|'); const it = (e.lists.find(x => x.id === li) || { items: [] }).items.find(x => x.id === ii); if (it) { it.ck = !it.ck; save(); render(); } break; }
      case 'lidel': { const [li, ii] = v.split('|'); const l = e.lists.find(x => x.id === li); if (l) { l.items = l.items.filter(x => x.id !== ii); addTombstone('listitems', ii); save(); render(); } break; }
      case 'lbuy': { const l = e.lists.find(x => x.id === v); if (!l) break; const ck = l.items.filter(i => i.ck); const noP = ck.filter(i => !(mn(i.p) > 0)).length; const items = ck.filter(i => mn(i.p) > 0).map(i => ({ n: i.n, q: mn(i.q) > 0 ? mn(i.q) : 1, p: mn(i.p) })); if (!items.length) { toast(X('اكتب سعر الأصناف المعلّمة الأول', 'Enter prices for the checked items first')); return; } e.tx.push({ id: uid(), d: today(), amt: itemsSum(items), cat: l.cat, note: l.title, items, src: 'list' }); l.items = l.items.filter(i => !i.ck || !(mn(i.p) > 0)); mx.m = today().slice(0, 7); save(); toast(X('اتسجلت المشتريات', 'Purchase recorded') + (noP ? X(` (${noP} من غير سعر فضلوا في القائمة)`, ` (${noP} without price stayed on the list)`) : '')); render(); break; }
      case 'eadd': { const n = $('#mxe-n').value.trim(); if (!n) { toast(X('اكتب الصنف', 'Enter the item')); return; } const o = { n, q: mn($('#mxe-q').value) > 0 ? mn($('#mxe-q').value) : 1, cat: $('#mxe-c').value, store: $('#mxe-s').value, who: $('#mxe-w').value.trim(), prio: $('#mxe-p').value }; const rec = $('#mxe-r').checked; const x = Object.assign({ id: uid(), done: false, d: today() }, o); if (rec) { e.errTpl = e.errTpl || []; const tid = uid(); e.errTpl.push(Object.assign({ id: tid, on: true }, o)); e.tplDone = e.tplDone || []; e.tplDone.push(tid + '|' + mkey(now())); x.tpl = tid; } erq().unshift(x); save(); render(); break; }
      case 'tpldel': e.errTpl = (e.errTpl || []).filter(t => t.id !== v); addTombstone('errTpl', v); save(); render(); break;
      case 'hhb': { (async () => { const cur0 = mn(e.hhBudget) || ''; const r = await askText({ title: X('ميزانية مشتريات البيت', 'Household shopping budget'), label: X('ميزانية مشتريات البيت الشهرية (اكتب 0 للإلغاء)', 'Monthly household shopping budget (0 to remove)'), value: cur0, type: 'number' }); if (r !== null) { e.hhBudget = Math.max(0, mn(r)); save(); render(); } })(); break; }
      case 'ef': { const [k, val] = v.split('|'); mx.ef = Object.assign({}, mx.ef || {}, { [k]: val }); render(); break; }
      case 'eck': { const x = erq().find(z => z.id === v); if (!x) break; if (x.done) { ask(X('تلغي علامة "اتشترى" وتشيل المشتريات المرتبطة؟', 'Un-mark as bought and remove its purchase?'), () => { errandUndo(x); save(); render(); }); } else errandPaySheet(v); break; }
      case 'epsave': { const x = erq().find(z => z.id === v); const p = mn($('#mxep-p').value), q = mn($('#mxep-q').value) > 0 ? mn($('#mxep-q').value) : 1; if (!x || !(p > 0)) { toast(X('اكتب السعر', 'Enter the price')); return; } const dIso = dateVal('#mxep-d'); if (dIso === null) { badDate(); return; } if (!dIso) { toast(X('اكتب التاريخ', 'Enter the date')); return; } const d = dIso; x.q = q; x.p = p; x.done = true; x.bd = d; e.tx.filter(t => t.er === x.id).forEach(t => addTombstone('tx', t.id)); e.tx = e.tx.filter(t => t.er !== x.id); e.tx.push({ id: uid(), d, amt: lineTot(x), cat: x.cat, note: stName(x.store) + (x.who ? ' · ' + x.who : ''), items: [{ n: x.n, q, p }], src: 'errand', er: x.id }); mx.m = d.slice(0, 7); save(); closeSheet(); toast(X('اتسجل وخُصم من المرتب', 'Recorded and deducted')); render(); break; }
      case 'eedit': errandSheet(v); break;
      case 'edel': { const x = erq().find(z => z.id === v); if (x) ask(X('تحذف الطلب؟ (لو اتشترى، مشترياته هتتشال كمان)', 'Delete the request? (if bought, its purchase is removed too)'), () => { if (x.done) errandUndo(x); e.errands = e.errands.filter(z => z.id !== v); addTombstone('errands', v); save(); render(); }); break; }
      case 'eesave': { const x = erq().find(z => z.id === v); const n = $('#mxee-n').value.trim(); if (!x || !n) return; Object.assign(x, { n, q: mn($('#mxee-q').value) > 0 ? mn($('#mxee-q').value) : 1, cat: $('#mxee-c').value, store: $('#mxee-s').value, who: $('#mxee-w').value.trim(), prio: $('#mxee-p').value }); const pe = $('#mxee-p'); if (pe && x.done && mn(pe.value) > 0) x.p = mn(pe.value); if (x.done) { const t = e.tx.find(z => z.er === x.id); if (t) { t.amt = lineTot(x); t.cat = x.cat; t.note = stName(x.store) + (x.who ? ' · ' + x.who : ''); t.items = [{ n: x.n, q: x.q, p: x.p }]; } } save(); closeSheet(); render(); break; }
      case 'parse': { const r = parseText($('#mx-paste').value); if (!r.items.length) { toast(X('مقدرتش ألاقي أصناف. اكتب سطر لكل صنف: الاسم ثم السعر', 'No items found. One line per item: name then price')); return; } newDraft(r, 'paste'); break; }
      case 'jimp': { try { const r = parseJsonImport($('#mx-json').value, impCatKey); if (!r.items.length) throw 0; newDraft(r, 'json'); } catch (x) { toast(X('الـ JSON مش مظبوط أو مفيش أصناف بأسعار', 'JSON is invalid or has no priced items')); } break; }
      case 'dadd': mx.draft.items.push({ n: '', q: 1, p: 0 }); render(); break;
      case 'drow': mx.draft.items.splice(+v, 1); render(); break;
      case 'dfix': { const d = mx.draft, diff = r2(d.total - itemsSum(d.items)); d.items.push({ n: X('ضريبة / فروق', 'Tax / difference'), q: 1, p: diff }); render(); break; }
      case 'dsave': draftSave(); break;
      case 'dcancel': mx.draft = null; render(); break;
    }
  }
  function addListItem(id) {
    const l = ex().lists.find(x => x.id === id), n = $('#mxn-' + id).value.trim(); if (!l || !n) return;
    const q = mn($('#mxq-' + id).value); l.items.push({ id: uid(), n, q: q > 0 ? q : 1, p: mn($('#mxpr-' + id).value), ck: false }); save(); render(); setTimeout(() => { const el = $('#mxn-' + id); if (el) el.focus(); }, 30);
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-mx]'); if (b) { e.preventDefault(); mxClick(b); } });
  // Clearing a date on a phone. The device's date input covers the field, so his box cannot be reached by touch to be
  // emptied; this small button sits above that input, appears only when a date is set, and empties both the box and the
  // input so the empty value is what gets saved.
  document.addEventListener('pointerdown', e => {
    const b = e.target && e.target.closest ? e.target.closest('.dtwrap .dtclear') : null;
    if (b) e.preventDefault();
  }, true);
  document.addEventListener('click', e => {
    const b = e.target && e.target.closest ? e.target.closest('.dtwrap .dtclear') : null; if (!b) return;
    e.preventDefault(); e.stopPropagation();
    const w = b.closest('.dtwrap'), t = w.querySelector('.dttext'), n = w.querySelector('input[type=date]');
    if (t) { t.value = ''; t.classList.add('ph'); }
    if (n) { n.value = ''; n.dispatchEvent(new Event('input', { bubbles: true })); n.dispatchEvent(new Event('change', { bubbles: true })); }
    w.classList.remove('hasval');
  });
  // The visible dd/mm/yyyy box follows its date input, on both the plain and the React-rendered screens. A native
  // date input also fires change as soon as one segment completes, which can be mid-edit: typing 11 into the month
  // of 2026-12-20 gives 2026-01-20, a valid date. Saving there re-renders and replaces the focused field, so the
  // rest of the digits are lost. A change is therefore held until the field loses focus, then replayed.
  ['input', 'change'].forEach(ev => document.addEventListener(ev, e => {
    const el = e.target;
    if (!el || !el.matches || !el.matches('.dtwrap input[type=date]')) return;
    dtSync(el);
    dtDraftSync(el);
    if (ev === 'change' && el === document.activeElement) { e.stopPropagation(); el.__dtHeld = true; }
  }, true));
  document.addEventListener('focusout', e => {
    const el = e.target;
    if (!el || !el.matches || !el.matches('.dtwrap input[type=date]')) return;
    // The picker can come back with nothing. dtSync would put the last saved date back in the box and the
    // typed date the tap interrupted would be gone, so the typed date is put back when the input's own value did not
    // move. A date that came back from the picker changes that value, and then the pick wins.
    if (el.__dtHeld) { el.__dtHeld = false; el.dispatchEvent(new Event('change', { bubbles: true })); }
    // Whatever the interaction reported or failed to report, the box is put back in step with the input here, so the
    // date on screen is always the date Save will write.
    dtSync(el);
    dtDraftSync(el);
  }, true);
  // His dd/mm/yyyy box itself. Digits only, the slashes go in as he types, and the ISO value reaches the date input
  // when he leaves the field: a half-typed date is never committed, and a date that is not a real date is refused and
  // the field goes back to the last one that was.
  document.addEventListener('input', e => {
    const t = e.target;
    if (!t || !t.matches || !t.matches('.dtwrap .dttext')) return;
    const m = dmyMask(t.value);
    // Text with no digits at all is not a date he is typing, so it never becomes an empty field: an empty field means
    // he cleared the date, and only deleting the value can say that. Not even a single space counts as a clear, and a
    // paste of something that is not a date puts back the date the field holds.
    if (!m && String(t.value) !== '') {
      const n = t.closest('.dtwrap') ? t.closest('.dtwrap').querySelector('input[type=date]') : null;
      t.value = n ? dmyOf(n.value) : '';
      t.classList.toggle('ph', !t.value); return;
    }
    if (t.value !== m) t.value = m;
    t.classList.toggle('ph', !m);
    { const w = t.closest('.dtwrap'); if (w) w.classList.toggle('hasval', !!m); }
  }, true);
  // What leaving the field does, and what the calendar button does first: hand a finished dd/mm/yyyy to the date input
  // as ISO. Only a complete dd/mm/yyyy counts. A two-digit year is what he has if he stopped halfway (15/12/20), and
  // reading that as 2020 would quietly replace a saved date, so a half-typed value commits nothing and the box goes
  // back to the date that is saved.
  const dtCommit = t => {
    const w = t && t.closest ? t.closest('.dtwrap') : null, n = w ? w.querySelector('input[type=date]') : null; if (!n) return;
    const raw = String(t.value || '').trim();
    if (raw && !/^\d{2}\/\d{2}\/\d{4}$/.test(raw)) { dtSync(n); return; }
    const iso = raw ? isoOfDmy(raw) : '';
    if (iso === null) { badDate(); dtSync(n); return; }
    if (String(n.value || '') !== iso) {
      n.value = iso;
      // input first: the money draft (mx.draft.d) and the other draft keepers only listen for input, and a change on
      // its own left them holding the old date while the box showed the new one.
      n.dispatchEvent(new Event('input', { bubbles: true }));
      n.dispatchEvent(new Event('change', { bubbles: true }));
    }
    dtSync(n);
  };
  // A rebuild removes the focused box along with the rest of the money screen. Firefox and Safari fire no focusout
  // for a field that is removed rather than left, so a receipt date typed while the photo was still saving never
  // reached mx.draft.d: the rebuilt field and Save both fell back to the older date. Chromium fires it during the
  // removal, after the new field was already built from the older date, so the screen showed one date and Save wrote
  // another. render() calls this before anything is unmounted, so the typed date is in the draft before the rebuild
  // reads it, and neither path depends on what the browser reports on removal.
  // A box inside the receipt draft belongs to the draft that was on screen when it was drawn (mx.draftAt, claimed by
  // renderInner once the new markup is in the page, never while that markup is still being built). A parse or an OCR
  // result replaces mx.draft and then re-renders, so a date typed into the box
  // of the draft that was just replaced belongs to a draft that is gone: neither the removal focusout nor the commit
  // below may write it into the new draft.
  const dtDraftStale = el => !!(el.closest && el.closest('#mxdraft') && (!mx.draft || mx.draft !== mx.draftAt));
  function dtDraftCommit() {
    const el = document.activeElement;
    if (!el || !el.matches || !el.matches('#mxdraft .dtwrap .dttext')) return;
    if (dtDraftStale(el)) return;
    dtCommit(el);
  }
  // A tap on the field is a tap on the device's date input under his box, and that input is what opens the picker. The
  // typed date is committed here, before the picker opens, so the picker opens on the date he typed: confirming it needs
  // no event because it is already the saved date, choosing another date fires change and wins, and cancelling leaves
  // the typed date saved rather than pending. A tap that commits and then redraws still lands on the new date input at
  // the same spot, which is why the picker is not lost to the redraw.
  document.addEventListener('pointerdown', e => {
    const el = e.target;
    if (el && el.matches && el.matches('.dtwrap input[type=date]')) {
      const w = el.closest('.dtwrap'), bx = w ? w.querySelector('.dttext') : null;
      if (bx && bx.value && dmyOf(el.value) !== bx.value) dtCommit(bx);
    }
  }, true);
  document.addEventListener('focusout', e => {
    const t = e.target;
    if (!t || !t.matches) return;
    if (!t.matches('.dtwrap .dttext')) return;
    if (dtDraftStale(t)) return;
    dtCommit(t);
  }, true);
  // No picker script at all: the date input over the whole field is the tap target, so the OS opens
  // its own picker and the typed field never has to commit before the tap lands.
  document.addEventListener('input', e => {
    const el = e.target, k = el.dataset && el.dataset.mxi;
    if (k === 'rvg' || k === 'rvh' || k === 'rvn') { rv[k === 'rvg' ? 'good' : k === 'rvh' ? 'hard' : 'next'] = el.value; return; }
    if (el && el.id && QKEEP.indexOf(el.id) !== -1) { qkeep[el.id] = el.value; }
    { const fk = fkey(el); if (fk) fkeep[fk] = el.value; }
    if (el && el.id && el.id.indexOf('newcat-') === 0) ckeep[el.id] = el.value;
    if (!k) return; const p = k.split('|');
    if (k === 'pt') mx.pasteTxt = el.value; else if (k === 'jt') mx.jsonTxt = el.value;
    else if (k === 'cq') { mx.cq = el.value; debounceSearch('mx-price', () => updateOnly('#mx-price-results', mxCompare())); }
    else if (k === 'buyq') { mx.buyq = el.value; debounceSearch('mx-buy', () => updateOnly('#buy-results', `<div id="buy-results">${mxBuyResults()}</div>`)); }
    else if (mx.draft) { const d = mx.draft; if (k === 'dd') { const iso = dateVal(el); d.d = iso || ''; } else if (k === 'ds') d.store = el.value; else if (k === 'dc') d.cat = el.value; else if (p[0] === 'dn') d.items[+p[1]].n = el.value; else if (p[0] === 'dq') d.items[+p[1]].q = el.value; else if (p[0] === 'dp') d.items[+p[1]].p = el.value; updDraft(); }
  });
  document.addEventListener('change', e => {
    const el = e.target; if (el.id === 'cfile') { onCoverFile(e); return; } // the cover picker lives on a React-rendered screen, so the handler is delegated here instead of being attached to the node
    if (el.id === 'mx-file') { const f = el.files[0]; if (f) runOcr(f); return; }
    if (el.id === 'mx-photo') { const f = el.files && el.files[0]; el.value = ''; if (f) photoAttach(f); return; }
    const k = el.dataset && el.dataset.mxi; if (k && k.startsWith('li|')) { const [, li, ii, f] = k.split('|'); const it = (ex().lists.find(x => x.id === li) || { items: [] }).items.find(x => x.id === ii); if (it) { it[f] = mn(el.value); save(); render(); } }
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return; const el = e.target;
    if (el.dataset && el.dataset.mxe) { e.preventDefault(); if (el.dataset.mxe === 'errand') mxClick({ dataset: { mx: 'eadd' } }); else addListItem(el.dataset.mxe); }
    if (el.id === 'mxl-title') mxClick({ dataset: { mx: 'lnew' } });
  });
  /*ENDMONEY*/
  /*EXTRAS*/
  // ---------- monthly report ----------
  const { rp, rpK, reportData, reportText, reportPage, reportPageData } = createReport({
    S: () => state, ex: () => ex(), isFin: it => isFin(it), mxCalc: k => mxCalc(k), erq: () => erq(),
    X: (a, e2) => X(a, e2), isEn: () => isEn(), mlabel: k => mlabel(k), mkey: d => mkey(d), cur: () => cur(),
    catName: k => catName(k), catIcon: k => catIcon(k), money: n => money(n), txRow: t => txRow(t), txVM: t => txVM(t)
  });
  // ---------- global search extension ----------
  function mxSearch(q) {
    if (!state.exp) return ''; const e = ex(), n = normN(q), out = [];
    e.tx.forEach(t => { if (normN((t.note || '') + ' ' + catName(t.cat) + ' ' + (t.items || []).map(i => i.n).join(' ')).includes(n)) out.push(['buy', t.d.slice(0, 7), `🧾 ${fm(t.amt)} ${cur()} · ${esc(t.note || catName(t.cat))}`, mdf(t.d) + (t.items ? ' · ' + t.items.map(i => esc(i.n)).join('، ') : '')]); });
    erq().forEach(x => { if (normN(x.n + ' ' + (x.who || '')).includes(n)) out.push(['lists', '', `🧺 ${esc(x.n)}${x.who ? ' · 👤 ' + esc(x.who) : ''}`, x.done ? X('اتشترى', 'Bought') : X('لسه', 'Open')]); });
    e.lists.forEach(l => l.items.forEach(i => { if (normN(i.n).includes(n)) out.push(['lists', '', `🛒 ${esc(i.n)}`, esc(l.title)]); }));
    e.loans.forEach(l => { if (normN(l.who + ' ' + (l.note || '')).includes(n)) out.push(['loans', '', `🤝 ${esc(l.who)}`, money(loanLeft(l))]); });
    return out.slice(0, 8).map(o => `<a class="row" href="#/money" data-mx="goto" data-a="${o[0]}|${o[1]}"><div class="t"><b>${o[2]}</b><span class="muted">${o[3]}</span></div></a>`).join('');
  }
  // ---------- lock ----------
  const { showLock, lockSettingsBox, pinSet, pinOff, pinTouch, pinAway, pinScheduleLock } = createLockUI({ X: (a, e2) => X(a, e2), toast: m => toast(m), render: () => render() });
  // ---------- install / offline ----------
  const pw = { prompt: null, sw: 'none' };
  function iconUrl(f) { return new URL(f, location.href).href; }
  const ACCENTS = ['green', 'blue', 'purple', 'orange', 'rose', 'teal'];
  function applyAccent(v, save) { if (!ACCENTS.includes(v)) v = 'green'; if (v === 'green') document.documentElement.removeAttribute('data-accent'); else document.documentElement.setAttribute('data-accent', v); if (save) { try { localStorage.setItem(KEY + '_accent', v); } catch (e) { } } if (window.dsApply) window.dsApply(); syncThemeColor(); }
  function syncThemeColor() { try { const r = document.documentElement; let c = getComputedStyle(r).getPropertyValue('--bg').trim(); if (!c) { const t = r.getAttribute('data-theme'); c = (t === 'dark' || (t !== 'light' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches)) ? '#111b18' : '#fbfcfa'; } document.querySelectorAll('meta[name="theme-color"]').forEach(m => m.remove()); const m = document.createElement('meta'); m.name = 'theme-color'; m.content = c; document.head.appendChild(m); } catch (e) { } }
  function pwaInit() {
    const web = /^https?:$/.test(location.protocol);
    
    
    if (!web) return;
    try { const u = location.href.split('#')[0]; const man = { name: 'سبيلي', short_name: 'سبيلي', start_url: u, scope: u.replace(/[^/]*$/, ''), display: 'standalone', dir: 'rtl', lang: 'ar', background_color: '#111b18', theme_color: '#000000', icons: [{ src: iconUrl('icon-192.png'), sizes: '192x192', type: 'image/png', purpose: 'any' }, { src: iconUrl('icon-512.png'), sizes: '512x512', type: 'image/png', purpose: 'any' }, { src: iconUrl('icon-maskable-512.png'), sizes: '512x512', type: 'image/png', purpose: 'maskable' }] }; const addMan = href => { const l = document.createElement('link'); l.rel = 'manifest'; l.href = href; document.head.appendChild(l); }; fetch('manifest.json', { cache: 'no-cache' }).then(r => { if (!r.ok) throw 0; return r.json(); }).then(() => addMan('manifest.json')).catch(() => { try { addMan(URL.createObjectURL(new Blob([JSON.stringify(man)], { type: 'application/manifest+json' }))); } catch (e) { } }); } catch (e) { }
    window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); pw.prompt = e; if (location.hash === '#/settings') render(); });
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then(() => { pw.sw = 'reg'; return navigator.serviceWorker.ready; }).then(() => { pw.sw = 'ready'; PREFETCH.forEach(f => fetch(f ? new URL(f, location.href.split('#')[0]).href : location.href.split('#')[0], { cache: 'reload' }).catch(() => { })); if (location.hash === '#/settings') render(); }).catch(() => { pw.sw = 'fail'; });
  }
  function installBox() {
    const web = /^https?:$/.test(location.protocol);
    const st = !web ? X('مفتوح كملف على الجهاز (file://): التثبيت وخدمة العمل بدون نت مش متاحين بالشكل ده.', 'Opened as a local file (file://): install and the offline service are not available this way.') : pw.sw === 'ready' ? X('✓ جاهز للعمل بدون نت وللتثبيت.', '✓ Ready for offline use and install.') : pw.sw === 'fail' ? X('ملف sw.js مش موجود جنب الصفحة على السيرفر، فالتخزين للعمل بدون نت مش شغال. ارفعه جنبها.', 'sw.js was not found next to this page on the server, so offline caching is off. Upload it next to the page.') : X('بيتجهّز…', 'Setting up…');
    return `<h2>📲 ${X('التثبيت والعمل بدون نت', 'Install and offline')}</h2><div class="box"><p class="muted">${X('الملف نفسه شغال بدون نت لأنه ملف واحد والبيانات على جهازك. الاستثناءات: قراءة الفاتورة بالكاميرا وأغلفة الكتب من النت بتحتاج اتصال. التثبيت كأيقونة على الشاشة الرئيسية بيحتاج إن الصفحة تكون مرفوعة على رابط https مع ملف sw.js جنبها، ومينفعش من ملف محلي.', 'The file itself works offline because it is one file and the data lives on your device. Exceptions: camera receipt reading and book covers from the net need a connection. Installing as a home-screen icon needs the page to be hosted at an https link with sw.js next to it, it cannot work from a local file.')}</p><p class="muted">${st}</p>
    <div class="big-btns">${pw.prompt ? `<button class="btn pri" data-mx="pwainstall">📲 ${X('ثبّت التطبيق', 'Install app')}</button>` : ''}<button class="btn" data-mx="swdl">⬇️ ${X('نزّل ملف sw.js', 'Download sw.js')}</button></div></div>`;
  }
  function dlText(name, txt, type) { const a = document.createElement('a'), url = URL.createObjectURL(new Blob([txt], { type: type || 'text/plain' })); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000); }
  function extrasClick(b) {
    const a = b.dataset.mx, v = b.dataset.a;
    switch (a) {
      case 'goto': { const [t, m] = v.split('|'); mx.tab = t; if (m) mx.m = m; if (location.hash === '#/money') render(); else location.hash = '#/money'; return true; }
      case 'rmon': rp.m = mshift(rpK(), +v); render(); return true;
      case 'rcopy': { const t = reportText(rpK()); if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(() => toast(X('اتنسخ التقرير', 'Report copied')), () => fb(t)); else fb(t); return true; }
      case 'rprint': window.print(); return true;
      case 'pinset': pinSet(); return true;
      case 'pinoff': pinOff(); return true;
      case 'swdl': dlText('sw.js', SWSRC, 'text/javascript'); return true;
      case 'pwainstall': if (pw.prompt) { pw.prompt.prompt(); pw.prompt = null; } return true;
    }
    return false;
    function fb(t) { sheet(`<h3>${X('انسخ التقرير', 'Copy the report')}</h3><textarea id="rptxt" rows="12" style="width:100%">${esc(t)}</textarea><div class="big-btns"><button class="btn" data-act="closesheet">${X('تم', 'Done')}</button></div>`); const el = $('#rptxt'); if (el) { el.focus(); el.select(); } }
  }
  /*ENDEXTRAS*/

  const RUNRE = /[\u0600-\u06FF]+(?:[ ،]+[\u0600-\u06FF]+)*/g;
  const HASAR = /[\u0600-\u06FF]/;
  let USET = new Set();
  const PAT = [[/متأخر عن الخطة (\d+) يوم/g, 'Behind plan by $1 days'], [/الشهادة بتنتهي بعد (\d+) يوم، جدّدها/g, 'Certificate expires in $1 days, renew it'], [/الربع (\d)/g, 'Quarter $1'], [/اللغة \/ Language/g, 'Language'], [/خطة \/ حدث جديد/g, 'New plan / event'], [/خطة \/ حدث/g, 'Plan / Event'], [/باقي (\d+) يوم/g, '$1 days left'], [/باقي (\d+) فيديو/g, '$1 videos left'], [/باقي (\d+) صفحة/g, '$1 pages left'], [/محتاج ([\d.]+) موضوع في اليوم/g, 'Need $1 topics per day']];
  const trs = str => { let r = str; PAT.forEach(([a, b]) => { r = r.replace(a, b); }); return r.replace(RUNRE, m => (USET.has(m) ? m : (EN[m] || m))); };
  const isEn = () => state.settings.lang === 'en';
  function buildUSET() {
    const set = new Set(); const add = v => { if (typeof v === 'string' && HASAR.test(v)) (v.match(RUNRE) || []).forEach(m => set.add(m)); };
    const each = (a, f) => { if (Array.isArray(a)) a.forEach(x => f(x)); };
    state.items.forEach(it => { ['title', 'author', 'channel', 'instr', 'place', 'code', 'provider', 'center'].forEach(k => add(it[k])); each(it.quotes, x => add(x && x.t)); });
        state.items.forEach(it => { add(it.notes); each(it.todos, x => add(x && x.t)); each(it.subtasks, x => add(x && x.t)); each(it.linkedNotes, x => add(x && x.text)); });
    each(state.settings.inbox, x => add(x && (x.text || x.t))); const wr = state.settings.weeklyReviews; if (wr && typeof wr === 'object') Object.keys(wr).forEach(k => { const r = wr[k]; if (r && typeof r === 'object') { add(r.good); add(r.hard); add(r.next); } });
    add(state.settings.name); each(state.settings.goals, g => add(g && g.title));
    const e = state.exp;
    if (e && typeof e === 'object') {
      each(e.inc, i => add(i && i.note)); each(e.tx, t => { if (!t) return; add(t.note); each(t.items, i => add(i && i.n)); });
      each(e.loans, l => { if (!l) return; add(l.who); add(l.note); }); each(e.lists, l => { if (!l) return; add(l.title); each(l.items, i => add(i && i.n)); });
      each(e.fixed, f => add(f && f.n)); each(e.errands, x => { if (!x) return; add(x.n); add(x.who); }); each(e.errTpl, x => { if (!x) return; add(x.n); add(x.who); }); each(e.cats, add);
    }
    return set;
  }
  const L = str => isEn() ? trs(str) : str;
  const TRATTR = ['placeholder', 'aria-label', 'title', 'alt'];
  function trNode(n) {
    if (n.nodeType === 3) { if (HASAR.test(n.data)) { if (n.__o === undefined || !HASAR.test(n.__o)) n.__o = n.data; else if (trs(n.__o) !== n.data) n.__o = n.data; const v = trs(n.__o); if (v !== n.data) n.data = v; } return; }
    if (n.nodeType !== 1) return;
    if (/^(SCRIPT|STYLE|TEXTAREA)$/.test(n.tagName)) { TRATTR.forEach(a => { const v = n.getAttribute && n.getAttribute(a); if (v && HASAR.test(v)) { n.__oa = n.__oa || {}; n.__oa[a] = v; n.setAttribute(a, trs(v)); } }); return; }
    TRATTR.forEach(a => { const v = n.getAttribute(a); if (v && HASAR.test(v)) { n.__oa = n.__oa || {}; n.__oa[a] = v; n.setAttribute(a, trs(v)); } });
    n.childNodes.forEach(trNode);
  }
  function revertNode(n) {
    if (n.nodeType === 3) { if (n.__o !== undefined) { n.data = n.__o; n.__o = undefined; } return; }
    if (n.nodeType !== 1) return;
    if (n.__oa) { for (const a in n.__oa) n.setAttribute(a, n.__oa[a]); n.__oa = null; }
    n.childNodes.forEach(revertNode);
  }
  let obs = null;
  function startObs() {
    if (obs) return;
    obs = new MutationObserver(ms => { ms.forEach(m => { if (m.type === 'characterData') trNode(m.target); else m.addedNodes.forEach(trNode); }); });
    obs.observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  function setLang(l, init) {
    state.settings.lang = l === 'en' ? 'en' : 'ar'; if (!init) save();
    document.documentElement.lang = state.settings.lang; document.documentElement.dir = l === 'en' ? 'ltr' : 'rtl';
    if (l === 'en') { USET = buildUSET(); trNode(document.body); startObs(); document.title = 'My Tracker'; }
    else { if (obs) { obs.disconnect(); obs = null; } revertNode(document.body); document.title = 'سبيلي'; }
    if (!init) render();
  }
  function markBackup() { state.settings.lastBackup = Date.now(); save(); setTimeout(render, 50); }
  function backupSheet() {
    sheet(`<h3>💾 النسخة الاحتياطية</h3><p class="muted">البيانات محفوظة على جهازك فقط. اعمل نسخة احتياطية من وقت للتاني.</p><div class="big-btns"><button class="btn pri" data-act="export">تصدير ملف</button><label class="btn" style="cursor:pointer">استيراد ملف<input type="file" id="bkifile" accept=".json,.txt,application/json,text/plain" hidden></label></div>`);
    const bi = $('#bkifile'); if (bi) bi.onchange = (e) => { onImportFile(e); closeSheet(); };
  }
  const stateHtml = (kind, msg, extra) => `<div class="state state-${kind}" role="${kind === 'error' ? 'alert' : 'status'}">${kind === 'loading' ? '<i class="spin" aria-hidden="true"></i>' : kind === 'error' ? '<b aria-hidden="true">⚠️</b>' : ''}<p>${msg}</p>${extra || ''}</div>`;
  function confirmDialog(o, onYes) {
    sheet(`<h3>${o.icon ? o.icon + ' ' : ''}${o.title}</h3>${o.body ? `<p>${o.body}</p>` : ''}${o.item ? `<p><b>${esc(o.item)}</b></p>` : ''}<div class="big-btns"><button class="btn ${o.danger ? 'bad' : 'pri'}" id="cdel-y">${o.ok}</button><button class="btn" id="cdel-n">${o.cancel}</button></div>`);
    $('#cdel-y').onclick = () => { closeSheet(); onYes(); };
    $('#cdel-n').onclick = () => closeSheet();
  }
  const confirmAsk = o => new Promise(res => { confirmDialog(o, () => res(true)); const n = $('#cdel-n'); if (n) n.onclick = () => { closeSheet(); res(false); }; });
  function confirmDel(title, onYes) {
    confirmDialog({ icon: '🗑', title: 'حذف', body: 'متأكد إنك عايز تحذف العنصر ده؟', item: title, ok: 'حذف', cancel: 'إلغاء', danger: true }, onYes);
  }
  function confirmOver(o, onYes, onNo) {
    const d = document.createElement('div'); d.className = 'sheet sheet-over'; d.id = 'cdlg'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
    d.innerHTML = `<div><h3>${o.icon ? o.icon + ' ' : ''}${o.title}</h3>${o.body ? `<p>${o.body}</p>` : ''}${o.item ? `<p><b>${esc(o.item)}</b></p>` : ''}<div class="big-btns"><button class="btn ${o.danger ? 'bad' : 'pri'}" id="cdel-y">${o.ok}</button><button class="btn" id="cdel-n">${o.cancel}</button></div></div>`;
    d.addEventListener('click', e => { if (e.target === d) { d.remove(); if (onNo) onNo(); } });
    document.body.appendChild(d);
    const y = d.querySelector('#cdel-y'), n = d.querySelector('#cdel-n');
    if (y) y.onclick = () => { d.remove(); if (onYes) onYes(); };
    if (n) n.onclick = () => { d.remove(); if (onNo) onNo(); };
    ensureButtonLabels();
    return d;
  }
  const confirmOverAsk = o => new Promise(res => { confirmOver(o, () => res(true), () => res(false)); });
  function dlgOver(html) {
    const d = document.createElement('div'); d.className = 'sheet sheet-over'; d.id = 'dlgx';
    d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
    d.innerHTML = `<div>${html}</div>`;
    document.body.appendChild(d);
    return { d, close: () => d.remove() };
  }
  const askText = o => new Promise(res => {
    const { d, close } = dlgOver(`<h3>${o.title}</h3><div class="fld"><label>${o.label}</label><input id="as-t" type="${o.type === 'number' ? 'number' : 'text'}" inputmode="${o.type === 'number' ? 'decimal' : 'text'}" value="${esc(o.value == null ? '' : String(o.value))}"></div><div class="big-btns"><button class="btn pri" id="as-y">${o.ok || X('حفظ', 'Save')}</button><button class="btn" id="as-n">${o.cancel || X('إلغاء', 'Cancel')}</button></div>`);
    const inp = d.querySelector('#as-t');
    const fin = v => { close(); res(v); };
    d.querySelector('#as-y').onclick = () => fin(inp ? inp.value : '');
    d.querySelector('#as-n').onclick = () => fin(null);
    d.addEventListener('click', e => { if (e.target === d) fin(null); });
    if (inp) { try { inp.focus(); inp.select(); } catch (e) { } inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); fin(inp.value); } }; }
  });
  const askChoice = o => new Promise(res => {
    const btns = o.options.map((x, i) => `<button class="btn ${i === 0 ? 'pri' : ''}" id="ac-${i}">${x[1]}</button>`).join('');
    const { d, close } = dlgOver(`<h3>${o.title}</h3><p>${o.body}</p><div class="big-btns">${btns}<button class="btn" id="ac-n">${o.cancel || X('إلغاء', 'Cancel')}</button></div>`);
    const fin = v => { close(); res(v); };
    o.options.forEach((x, i) => { const b = d.querySelector('#ac-' + i); if (b) b.onclick = () => fin(x[0]); });
    d.querySelector('#ac-n').onclick = () => fin(null);
    d.addEventListener('click', e => { if (e.target === d) fin(null); });
  });
  function bkBanner() {
    const st = state.settings; if (!state.items.length || (st.bkSnooze && st.bkSnooze > Date.now())) return '';
    const age = st.lastBackup ? (Date.now() - st.lastBackup) / 864e5 : null;
    if (age != null && age < 7) return '';
    return `<div class="bk" id="bkbar"><span style="font-size:22px">💾</span><b>${age == null ? 'لسه معملتش نسخة احتياطية، اعملها دلوقتي عشان بياناتك ما تضيعش' : 'عدّى أكتر من أسبوع على آخر نسخة احتياطية'}</b><button class="btn pri sm" data-act="export">تصدير نسخة احتياطية</button><button class="btn sm" data-act="snooze">فكّرني بكرة</button></div>`;
  }
  function editSheet(id) {
    const it = find(id); if (!it) return;
    const fq = it.type === 'habit' ? HFREQ : FREQ;
    sheet(`<h3>✏️ تعديل</h3><div class="fld"><label>العنوان</label><input id="e-title" value="${esc(it.title)}" maxlength="200"></div>
    <div class="fld"><label>التكرار</label><select id="e-freq">${fq.map(([f, l]) => `<option value="${f}" ${it.freq === f ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    <div class="fld"><label>التصنيف</label><input id="e-cat" value="${esc(it.cat || '')}" maxlength="60"></div>
    ${it.type === 'task' ? `<div class="fld"><label>الأهمية</label><select id="e-prio">${PRIO.map(([f, l]) => `<option value="${f}" ${prioOf(it) === f ? 'selected' : ''}>${l}</option>`).join('')}</select></div><div class="fld"><label>الموعد</label>${dmyField('id="e-due"', it.due || '')}</div><div class="fld"><label>وقت البداية</label><input type="time" id="e-start" value="${esc(it.startTime || '')}"></div><div class="fld"><label>المدة بالدقائق</label><input type="number" min="1" max="1440" id="e-duration" value="${esc(it.durationMin || '')}"></div>` : ''}
    ${['book','playlist','cert'].includes(it.type) ? `<div class="fld"><label>${X('وقت متوقع أسبوعيًا بالدقائق (اختياري)','Weekly estimated time in minutes (optional)')}</label><input type="number" min="1" max="1000000" id="e-weekestimate" value="${esc(it.weeklyEstimateMin || '')}"></div>` : ''}
    <div class="big-btns"><button class="btn pri" data-act="rsave" data-id="${id}">حفظ</button><button class="btn" data-act="closesheet">إلغاء</button><a class="btn" href="#/item/${id}" data-act="closesheet">تفاصيل</a></div>`);
    setTimeout(() => { const e = $('#e-title'); if (e) e.focus(); }, 50);
  }
  function saveEdit(id) {
    const it = find(id); if (!it) return; const t = $('#e-title').value.trim();
    if (!t) { toast('العنوان مينفعش يبقى فاضي'); return; }
    it.title = t; it.freq = $('#e-freq').value; it.cat = $('#e-cat').value.trim();
    if (it.type === 'task') { it.prio = $('#e-prio').value; const dv = dateVal('#e-due'); if (dv === null) { badDate(); return; } if (it.freq === 'once') { if (dv) it.due = dv; else delete it.due; } else delete it.due; const st = $('#e-start').value, du = C.num($('#e-duration').value); if (st && /^([01]\d|2[0-3]):[0-5]\d$/.test(st)) { it.startTime = st; removeTombstone('taskField_startTime', id); } else { delete it.startTime; addTombstone('taskField_startTime', id); } if (du >= 1 && du <= 1440) { it.durationMin = du; removeTombstone('taskField_durationMin', id); } else { delete it.durationMin; addTombstone('taskField_durationMin', id); } }
    if (['book','playlist','cert'].includes(it.type)) { const we = C.num($('#e-weekestimate').value), had = it.weeklyEstimateMin != null; if (we >= 1 && we <= 1000000) { it.weeklyEstimateMin = we; removeTombstone('itemField_weeklyEstimateMin', id); } else { delete it.weeklyEstimateMin; if (had) addTombstone('itemField_weeklyEstimateMin', id); } }
    save(); closeSheet(); toast('تم التعديل'); render();
  }
  const TPLS = [
    { ic: '🎓', n: 'تحضير شهادة', d: 'شهادة بمواضيع ومهمة مذاكرة أسبوعية بمهام فرعية', name: true },
    { ic: '🚀', n: 'مشروع بمهام فرعية', d: 'مهمة بتخطيط وتنفيذ ومراجعة وتسليم', name: true },
    { ic: '🌅', n: 'روتين يومي', d: 'ثلاث عادات يومية جاهزة' },
    { ic: '🗓️', n: 'مراجعة الأسبوع', d: 'مهمة أسبوعية بمهام فرعية' }
  ];
  function tplSheet() {
    sheet(`<h3>📋 قوالب جاهزة</h3><div class="fld"><label>الاسم (اختياري)</label><input id="tpl-name" maxlength="120"></div>${TPLS.map((t, i) => `<button class="tpl" data-act="tpl" data-i="${i}"><b>${t.ic} ${t.n}</b><br><span class="muted">${t.d}</span></button>`).join('')}<div class="big-btns"><button class="btn" data-act="closesheet">إلغاء</button></div>`);
  }
  function useTpl(i) {
    const nm = ($('#tpl-name') && $('#tpl-name').value.trim()) || ''; const today = C.ymd(now());
    const base = (type, title, o) => Object.assign({ id: uid(), type, title: L(title), created: today, todos: [], notes: '' }, DEFAULTS[type], o);
    const subs = a => a.map(x => ({ t: L(x), d: false }));
    const add = [];
    if (i === 0) {
      add.push(base('cert', nm || 'شهادة جديدة', { status: 'planned', todos: subs(['المفاهيم الأساسية', 'الإعداد والتثبيت', 'الأمان', 'الشبكات', 'التخزين والنسخ الاحتياطي', 'حل المشاكل']) }));
      add.push(base('task', 'مذاكرة الشهادة', { freq: 'weekly', done: {}, prio: 'h', todos: subs(['قراءة الدليل الرسمي', 'مشاهدة كورس الفيديو', 'لاب عملي', 'اختبارات تجريبية', 'مراجعة المواضيع الضعيفة', 'حجز الامتحان']) }));
    } else if (i === 1) {
      add.push(base('task', nm || 'مشروع جديد', { freq: 'once', done: {}, prio: 'h', todos: subs(['تخطيط', 'تنفيذ', 'مراجعة', 'تسليم']) }));
    } else if (i === 2) {
      ['شرب ٢ لتر ميه', 'مشي أو تمرين', 'قراءة قبل النوم'].forEach(x => add.push(base('habit', x, { done: {} })));
    } else {
      add.push(base('task', 'مراجعة الأسبوع', { freq: 'weekly', done: {}, todos: subs(['مراجعة نوتة الأسبوع', 'تخطيط الأسبوع الجاي', 'عمل نسخة احتياطية']) }));
    }
    state.items.push(...add); save(); closeSheet(); toast('تمت الإضافة');
    if (add.length === 1 || i === 0) go('#/item/' + add[add.length - 1].id); else go('#/habits');
  }

  // ---------- yearly goals ----------
  const GTYPES = [['link', '🔗 مرتبط بعناصر معينة'], ['books', '📚 عدد كتب أخلصها'], ['movies', '🎬 عدد أفلام أشوفها'], ['courses', '🎓 عدد كورسات وشهادات أخلصها']];
  const isFin = it => it.type === 'book' ? it.status === 'done' : it.type === 'movie' ? it.status === 'watched' : it.type === 'cert' ? it.status === 'passed' : it.type === 'playlist' ? C.statusOf(it) === 'done' : false;
  function stampDone() {
    const first = !state.settings.goalsInit; const today = C.ymd(now());
    state.items.forEach(it => { if (isFin(it)) { if (!it.doneDate) it.doneDate = first ? '0000-00-00' : today; } else if (it.doneDate && ['book', 'movie', 'cert', 'playlist'].includes(it.type)) delete it.doneDate; });
    if (first) { state.settings.goalsInit = true; }
  }
  const gItemProg = it => {
    if (['book', 'playlist', 'cert'].includes(it.type)) return C.progress(it);
    if (it.type === 'movie') return it.status === 'watched' ? 1 : 0;
    if (it.type === 'task') { const p = subPct(it); if (p != null && !C.isDone(it, now())) return p / 100; return (it.freq === 'once' ? !!(it.done && it.done.once) : C.isDone(it, now())) ? 1 : 0; }
    return 0;
  };
  function gProg(g) {
    const goalType = g.type || 'link';
    if (goalType === 'link') {
      const its = (g.links || []).map(find).filter(Boolean); if (!its.length) return { p: 0, txt: '' };
      const p = its.reduce((a, x) => a + gItemProg(x), 0) / its.length; const dn = its.filter(x => gItemProg(x) >= 1).length;
      return { p, txt: `${dn}/${its.length}` };
    }
    const kinds = goalType === 'books' ? ['book'] : goalType === 'movies' ? ['movie'] : ['cert', 'playlist'];
    const n = C.num(g.off) + state.items.filter(i => kinds.includes(i.type) && isFin(i) && i.doneDate && i.doneDate >= ((g.start && g.start.slice(0, 4) === String(g.year)) ? g.start : String(g.year) + '-01-01') && i.doneDate <= String(g.year) + '-12-31' && i.doneDate !== '0000-00-00').length;
    const tg = Math.max(1, C.num(g.target));
    return { p: Math.min(1, n / tg), txt: `${n}/${tg}` };
  }
  const gRow = g => { const r = gProg(g); const pc = Math.round(r.p * 100); return `<div class="box" style="margin-bottom:8px"><div style="display:flex;gap:8px;align-items:center"><b style="flex:1">🎯 ${esc(g.title)} <small class="muted">${esc(g.year || '')}</small></b><span class="chip ${pc >= 100 ? 'ok' : 'ac'}">${r.txt ? r.txt + ' · ' : ''}${pc}%</span><span class="ra"><button class="ib2" data-act="gedit" data-id="${g.id}" aria-label="تعديل">✏️</button><button class="ib2" data-act="gdel" data-id="${g.id}" aria-label="حذف">🗑</button></span></div><div class="bar ${pc >= 100 ? 'ok' : ''}"><i style="width:${pc}%"></i></div></div>`; };
  const goalsList = () => (state.settings.goals || []);
  const sortedGoals = () => goalsList().slice().sort((a, b) => String(b.year).localeCompare(String(a.year)));
  const goalRowData = g => { const r = gProg(g); return { id: g.id, title: g.title, year: g.year || '', pc: Math.round(r.p * 100), txt: r.txt }; };
  function goalsBox() {
    const gs = goalsList().filter(g => String(g.year) === String(now().getFullYear())); if (!gs.length) return `<h2>🎯 أهداف السنة <small><a href="#/goals">＋ هدف جديد</a></small></h2>`;
    return `<h2>🎯 أهداف السنة <small><a href="#/goals">الكل</a></small></h2><div>${gs.slice(0, 4).map(gRow).join('')}</div>`;
  }
  function goalsPage() {
    const gs = sortedGoals();
    return `<div class="pg-head"><div class="pg-title"><h1>أهداف السنة</h1></div><button class="btn pri" data-act="gedit" data-id="">＋ هدف جديد</button></div>
    <p class="muted">التقدم بيتحسب تلقائي من الكتب والكورسات والمهام المرتبطة. لأهداف العدد، بيتحسب اللي تخلصه بعد إنشاء الهدف مع رقم تبدأ بيه.</p>
    ${gs.length ? gs.map(gRow).join('') : '<div class="empty"><b>🎯</b>مفيش أهداف لسه. اضغط هدف جديد</div>'}`;
  }
  function goalSheet(id) {
    const g = goalsList().find(x => x.id === id) || { type: 'link', year: String(now().getFullYear()), links: [], target: 20, off: 0 };
    const cand = state.items.filter(i => ['book', 'cert', 'playlist', 'task', 'movie'].includes(i.type));
    sheet(`<h3>🎯 ${id ? 'تعديل هدف' : 'هدف جديد'}</h3><div class="fld"><label>اسم الهدف</label><input id="g-title" value="${esc(g.title || '')}" maxlength="120"></div>
    <div class="fld"><label>السنة</label><input id="g-year" type="number" value="${esc(g.year)}"></div>
    <div class="fld"><label>نوع الهدف</label><select id="g-type">${GTYPES.map(([v, l]) => `<option value="${v}" ${(g.type || 'link') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    <div id="g-count" style="display:none"><div class="fld"><label>المستهدف (عدد)</label><input id="g-target" type="number" min="1" value="${esc(g.target || 20)}"></div><div class="fld"><label>خلصت قبل كده (رقم تبدأ بيه)</label><input id="g-off" type="number" min="0" value="${esc(g.off || 0)}"></div></div>
    <div id="g-link"><label class="muted">اختر العناصر المرتبطة</label><div style="max-height:220px;overflow:auto">${cand.length ? cand.map(i => `<label style="display:flex;gap:8px;align-items:center;padding:6px 2px"><input type="checkbox" class="gl" style="flex:none;width:18px;height:18px;margin:0" value="${i.id}" ${(g.links || []).includes(i.id) ? 'checked' : ''}><span style="flex:1;min-width:0">${T[i.type].icon} ${esc(i.title)}</span></label>`).join('') : '<span class="muted">مفيش عناصر لسه</span>'}</div></div>
    <div class="big-btns"><button class="btn pri" data-act="gsave" data-id="${id}">حفظ</button><button class="btn" data-act="closesheet">إلغاء</button></div>`);
    const ty = $('#g-type'); const sync = () => { $('#g-count').style.display = ty.value === 'link' ? 'none' : ''; $('#g-link').style.display = ty.value === 'link' ? '' : 'none'; };
    ty.onchange = sync; sync();
  }
  function goalSave(id) {
    const title = $('#g-title').value.trim(); if (!title) { toast('اكتب اسم الهدف الأول'); return; }
    const ty = $('#g-type').value; const gs = state.settings.goals = state.settings.goals || [];
    let g = gs.find(x => x.id === id); if (!g) { g = { id: uid(), start: C.ymd(now()) }; gs.push(g); }
    g.title = title; g.year = String($('#g-year').value || now().getFullYear()); g.type = ty;
    g.links = [...document.querySelectorAll('#sheet .gl:checked')].map(x => x.value);
    g.target = Math.max(1, C.num($('#g-target').value)); g.off = Math.max(0, C.num($('#g-off').value));
    save(); closeSheet(); toast('تمت الإضافة'); render();
  }

  // ---------- alerts ----------
  const isCourse = it => it.type === 'playlist' || it.type === 'cert';
  function behindDays(it, d) {
    if (!isCourse(it) || isFin(it) || !it.edate) return 0;
    const today = C.ymd(d); if (it.edate < today) return C.daysBetween(C.parse(it.edate), d);
    const fd = it.type === 'playlist' ? C.finishDate(it, d) : null;
    return fd && fd > it.edate ? C.daysBetween(C.parse(it.edate), C.parse(fd)) : 0;
  }
  function alertsList(d) {
    const out = [];
    state.items.forEach(it => {
      if (!isCourse(it)) return;
      const bd = behindDays(it, d);
      if (bd > 0) out.push(`<a class="row" href="#/item/${it.id}"><span>⏰</span><div class="t"><b>${esc(it.title)}</b><span class="muted">متأخر عن الخطة ${bd} يوم</span></div></a>`);
      if (it.type === 'cert' && it.expiry) { const dl = C.daysLeft(it.expiry, d); if (dl != null && dl <= 90) out.push(`<a class="row" href="#/item/${it.id}"><span>🔔</span><div class="t"><b>${esc(it.code || it.title)}</b><span class="muted">${dl < 0 ? 'الشهادة انتهت، جدّدها' : dl === 0 ? 'الشهادة بتنتهي النهارده' : 'الشهادة بتنتهي بعد ' + dl + ' يوم، جدّدها'}</span></div></a>`); }
    });
    return out;
  }
  function detAlert(it, d) {
    if (!isCourse(it)) return ''; const o = []; const bd = behindDays(it, d);
    if (bd > 0) o.push(`⏰ متأخر عن الخطة ${bd} يوم${it.type === 'playlist' && C.finishDate(it, d) ? ' · التوقع تخلص ' + dfmt(C.finishDate(it, d), { day: 'numeric', month: 'long', year: 'numeric' }) : ''}`);
    if (it.type === 'cert' && it.expiry) { const dl = C.daysLeft(it.expiry, d); if (dl != null && dl <= 90) o.push(dl < 0 ? '🔔 الشهادة انتهت، جدّدها' : dl === 0 ? '🔔 الشهادة بتنتهي النهارده' : `🔔 الشهادة بتنتهي بعد ${dl} يوم، جدّدها`); }
    return o.length ? `<div class="box warn-b" id="detalert" style="margin-top:12px">${o.map(x => `<div>${x}</div>`).join('')}</div>` : '';
  }
  const alertsBox = d => { const a = alertsList(d); return a.length ? `<h2>🔔 تنبيهات</h2><div class="box list warn-b" id="alerts">${a.join('')}</div>` : ''; };

  // ---------- period views ----------
  const RNG = [['day', 'اليوم'], ['week', 'أسبوع'], ['month', 'شهر'], ['quarter', 'ربع سنة'], ['year', 'سنة']];
  function rangeOf(r, off, d) {
    let from, to, label, bk = [];
    const mk = (a, b) => { const o = []; for (let x = a; C.ymd(x) <= C.ymd(b); x = C.addDays(x, 1)) o.push(C.ymd(x)); return o; };
    const base = C.noon ? C.noon(d) : d;
    if (r === 'day') { const x = C.addDays(d, off); from = to = C.ymd(x); label = dfmt(from, { weekday: 'long', day: 'numeric', month: 'long' }); bk = [[from, dfmt(from, { day: 'numeric' }), [from]]]; }
    else if (r === 'week') { const a = C.addDays(C.weekStart(d), off * 7), b = C.addDays(a, 6); from = C.ymd(a); to = C.ymd(b); label = dfmt(from) + ' - ' + dfmt(to); bk = mk(a, b).map(x => [x, dfmt(x, { weekday: 'short' }), [x]]); }
    else if (r === 'month') { const a = new Date(d.getFullYear(), d.getMonth() + off, 1, 12), b = new Date(a.getFullYear(), a.getMonth() + 1, 0, 12); from = C.ymd(a); to = C.ymd(b); label = dfmt(from, { month: 'long', year: 'numeric' }); bk = mk(a, b).map(x => [x, String(+x.slice(8)), [x]]); }
    else if (r === 'quarter') { const q = Math.floor(d.getMonth() / 3) + off; const y = d.getFullYear() + Math.floor(q / 4), qq = ((q % 4) + 4) % 4; const a = new Date(y, qq * 3, 1, 12), b = new Date(y, qq * 3 + 3, 0, 12); from = C.ymd(a); to = C.ymd(b); label = 'الربع ' + (qq + 1) + ' · ' + y; for (let m = 0; m < 3; m++) { const ma = new Date(y, qq * 3 + m, 1, 12), mb = new Date(y, qq * 3 + m + 1, 0, 12); bk.push([C.ymd(ma), dfmt(C.ymd(ma), { month: 'short' }), mk(ma, mb)]); } }
    else { const y = d.getFullYear() + off; from = y + '-01-01'; to = y + '-12-31'; label = String(y); for (let m = 0; m < 12; m++) { const ma = new Date(y, m, 1, 12), mb = new Date(y, m + 1, 0, 12); bk.push([C.ymd(ma), dfmt(C.ymd(ma), { month: 'short' }), mk(ma, mb)]); } }
    return { from, to, label, bk };
  }
  const inR = (s, R) => !!s && s !== '0000-00-00' && s >= R.from && s <= R.to;
  function periodBox(d) {
    const r = state.settings.rng || 'day', off = state.settings.roff || 0; const R = rangeOf(r, off, d);
    const logs = state.log.filter(l => inR(l.d, R));
    const typeOf = id => { const x = find(id); return x ? x.type : ''; };
    const tk = logs.filter(l => l.k !== 'p' && l.k !== 'b' && typeOf(l.id) === 'task').length;
    const hb = logs.filter(l => l.k !== 'p' && l.k !== 'b' && typeOf(l.id) === 'habit').length;
    const focus = logs.filter(l => l.k === 'p' && l.kind !== 'break').reduce((a, l) => a + C.num(l.m), 0);
    const fin = t => state.items.filter(i => t.includes(i.type) && isFin(i) && inR(i.doneDate, R)).length;
    const bks = fin(['book']), crs = fin(['cert', 'playlist']), mv = fin(['movie']);
    const due = ofType('task').filter(t => t.freq === 'once' && inR(t.due, R));
    const dueDone = due.filter(t => t.done && t.done.once).length;
    const exams = ofType('cert').filter(c => inR(c.date, R));
    const dayIdx = {}; state.log.forEach(l => { if (l.k !== 'p' && l.k !== 'b') dayIdx[l.d] = (dayIdx[l.d] || 0) + 1; });
    const max = Math.max(1, ...R.bk.map(b => b[2].reduce((a, x) => a + (dayIdx[x] || 0), 0)));
    const bars = R.bk.map(b => { const n = b[2].reduce((a, x) => a + (dayIdx[x] || 0), 0); return `<div class="c"><small>${n || ''}</small><div class="b" style="height:${Math.round(n / max * 100)}%"></div><div class="lb">${esc(b[1])}</div></div>`; }).join('');
    const nav = `<div class="rngbar"><div class="seg">${RNG.map(([v, l]) => `<button class="${r === v ? 'on' : ''}" data-act="rng" data-v="${v}">${l}</button>`).join('')}</div><div class="calh"><button class="btn sm" data-act="roff" data-v="-1" aria-label="السابق">${isEn() ? '←' : '→'}</button><b id="rlabel">${esc(R.label)}</b><button class="btn sm" data-act="roff" data-v="1" aria-label="التالي">${isEn() ? '→' : '←'}</button>${off ? `<button class="btn sm" data-act="roff" data-v="0">الحالي</button>` : ''}</div></div>`;
    const cell = (n, l, id) => `<div class="box stat"><div><div class="n" ${id ? `id="${id}"` : ''}>${n}</div><div class="muted">${l}</div></div></div>`;
    const lst = (arr, f) => arr.length ? `<div class="box list">${arr.map(f).join('')}</div>` : '';
    const finItems = state.items.filter(i => ['book', 'movie', 'cert', 'playlist'].includes(i.type) && isFin(i) && inR(i.doneDate, R));
    return `<h2>🗓 ملخص الفترة</h2>${nav}
    <div class="grid g4" id="pstats">${cell(tk, 'مهام اتنفذت', 'ps-tasks')}${cell(hb, 'عادات اتعملت', 'ps-habits')}${cell(dueDone + '/' + due.length, 'مهام ميعادها في الفترة', 'ps-due')}${cell(Math.round(focus / 6) / 10 + ' س', 'وقت مذاكرة', 'ps-focus')}${cell(bks, 'كتب خلصتها', 'ps-books')}${cell(crs, 'كورسات وشهادات خلصتها', 'ps-courses')}${cell(mv, 'أفلام شفتها', 'ps-movies')}${cell(exams.length, 'امتحانات في الفترة', 'ps-exams')}</div>
    <div class="box"><div class="wbars" id="pbars">${bars}</div></div>
    ${due.length ? `<h3>مهام الفترة</h3>${lst(due, t => taskRow(t, d))}` : ''}
    ${exams.length ? `<h3>امتحانات الفترة</h3>${lst(exams, rowItem)}` : ''}
    ${finItems.length ? `<h3>اللي خلصته في الفترة</h3>${lst(finItems, rowItem)}` : ''}`;
  }

  // ---------- annual plan ----------
  const yp = { y: null };
  const qOf = s => s ? 'Q' + (Math.floor((+s.slice(5, 7) - 1) / 3) + 1) : '';
  const inPlan = (it, y) => it.py === String(y) || (it.type === 'playlist' && (it.edate || '').slice(0, 4) === String(y)) || (it.type === 'cert' && (it.date || '').slice(0, 4) === String(y)) ;
  function planRow(it, y) {
    const dt = it.type === 'cert' ? it.date : it.edate; const dl = it.type === 'cert' ? it.date : it.edate;
    return `<div class="row" style="flex-wrap:wrap"><a href="#/item/${it.id}" style="display:flex;gap:8px;align-items:center;flex:1 1 100%;min-width:0"><div style="width:36px;flex:none">${coverEl(it)}</div><div class="t"><b>${esc(it.title)}</b><span class="muted">${sub(it)}</span><div style="margin-top:4px">${bar(it)}</div></div></a>${dt ? `<span class="chip">${qOf(dt)} · ${dfmt(dt)}</span>` : ''}<span class="chip ${isFin(it) ? 'ok' : ''}">${esc(statusLabel(it))}</span>${it.py === String(y) ? `<button class="ib2" data-act="ypdel" data-id="${it.id}" aria-label="شيل من الخطة">✕</button>` : ''}</div>`;
  }
  function yearPlanData() {
    const y = yp.y || String(now().getFullYear()); yp.y = y;
    const cs = ofType('playlist').filter(i => inPlan(i, y)).sort((a, b) => (a.edate || '9') < (b.edate || '9') ? -1 : 1);
    const bk = ofType('book').filter(i => i.py === String(y));
    const ex = ofType('cert').filter(i => inPlan(i, y)).sort((a, b) => (a.date || '9') < (b.date || '9') ? -1 : 1);
    const all = cs.concat(bk, ex); const tot = all.length ? Math.round(all.reduce((a, x) => a + C.progress(x), 0) / all.length * 100) : 0;
    const dn = all.filter(isFin).length;
    const rowVM = i => { const dt = i.type === 'cert' ? i.date : i.edate; return Object.assign(itemVM(i), { dtChip: dt ? qOf(dt) + ' · ' + dfmt(dt) : null, fin: isFin(i), canDel: i.py === String(y) }); };
    const sec = (t, arr, empty) => ({ title: t, counts: arr.filter(isFin).length + '/' + arr.length, items: arr.map(rowVM), empty });
    return {
      y, prevArrow: isEn() ? '←' : '→', nextArrow: isEn() ? '→' : '←',
      counts: dn + '/' + all.length, progressText: 'خلصت من الخطة · ' + tot + '%', tot,
      sections: [sec('🎓 كورسات للإنجاز', cs, 'مفيش كورسات في خطة السنة دي. اضغط ضيف للخطة'), sec('📚 كتب للقراءة', bk, 'مفيش كتب في خطة السنة دي'), sec('🏅 امتحانات شهادات', ex, 'مفيش امتحانات في خطة السنة دي')]
    };
  }
  function yearPlan() {
    const y = yp.y || String(now().getFullYear()); yp.y = y;
    const cs = ofType('playlist').filter(i => inPlan(i, y)).sort((a, b) => (a.edate || '9') < (b.edate || '9') ? -1 : 1);
    const bk = ofType('book').filter(i => i.py === String(y));
    const ex = ofType('cert').filter(i => inPlan(i, y)).sort((a, b) => (a.date || '9') < (b.date || '9') ? -1 : 1);
    const all = cs.concat(bk, ex); const tot = all.length ? Math.round(all.reduce((a, x) => a + C.progress(x), 0) / all.length * 100) : 0;
    const dn = all.filter(isFin).length;
    const sec = (t, arr, empty) => `<h2>${t} <small class="muted">${arr.filter(isFin).length}/${arr.length}</small></h2>${arr.length ? `<div class="box list">${arr.map(i => planRow(i, y)).join('')}</div>` : `<div class="box muted">${empty}</div>`}`;
    return `<div class="pg-head"><div class="pg-title"><h1>الخطة السنوية</h1></div><button class="btn pri" data-act="yplan">＋ ضيف للخطة</button></div>
    <div class="calh"><button class="btn sm" data-act="ypn" data-v="-1" aria-label="السابق">${isEn() ? '←' : '→'}</button><b id="ylabel">${esc(y)}</b><button class="btn sm" data-act="ypn" data-v="1" aria-label="التالي">${isEn() ? '→' : '←'}</button></div>
    <div class="box"><b id="ypall">${dn}/${all.length}</b> <span class="muted">خلصت من الخطة · ${tot}%</span><div class="bar ${tot >= 100 ? 'ok' : ''}"><i style="width:${tot}%"></i></div></div>
    ${sec('🎓 كورسات للإنجاز', cs, 'مفيش كورسات في خطة السنة دي. اضغط ضيف للخطة')}
    ${sec('📚 كتب للقراءة', bk, 'مفيش كتب في خطة السنة دي')}
    ${sec('🏅 امتحانات شهادات', ex, 'مفيش امتحانات في خطة السنة دي')}
    <p class="muted"><a href="#/goals" style="color:var(--ac)">🎯 أهداف السنة</a></p>`;
  }
  function planSheet() {
    const y = yp.y || String(now().getFullYear());
    const cand = state.items.filter(i => ['book', 'playlist', 'cert'].includes(i.type) && !inPlan(i, y) && !isFin(i));
    sheet(`<h3>🧭 ضيف للخطة السنوية ${esc(y)}</h3><div style="max-height:300px;overflow:auto">${cand.length ? cand.map(i => `<label style="display:flex;gap:8px;align-items:center;padding:6px 2px"><input type="checkbox" class="ypc" style="flex:none;width:18px;height:18px;margin:0" value="${i.id}"><span style="flex:1;min-width:0">${T[i.type].icon} ${esc(i.title)}</span></label>`).join('') : '<span class="muted">مفيش عناصر متاحة. أضف كتاب أو كورس أو شهادة الأول</span>'}</div>
    <div class="big-btns"><button class="btn pri" data-act="ypsave">حفظ</button><button class="btn" data-act="closesheet">إلغاء</button></div>`);
  }
  function courseSync() {
    const today = C.ymd(now());
    state.items.forEach(it => {
      if (it.type !== 'playlist' && it.type !== 'cert') return;
      if (it.type === 'playlist') { const t = C.num(it.total), w = C.num(it.watched); const st = C.statusOf(it); it.cs = st; if (st === 'done' && t > 0 && w < t) it.cs = 'going'; }
      const st2 = C.statusOf(it); const started = st2 === 'going' || st2 === 'studying' || st2 === 'done' || st2 === 'passed';
      if (isFin(it) && !it.edate && it.doneDate && it.doneDate !== '0000-00-00') it.edate = it.doneDate;
    });
  }
  let lastRoute = null;
  // Quick-add rows sit on screens that re-render on a timer and after every tap, and each render remounts the
  // React tree, so a half-typed task or habit used to vanish. Keep what is typed per field and put it back after
  // each render; each handler clears its own key once the item is added.
  const qkeep = {};
  const QKEEP = ['qat', 'qah', 'newtodo', 'inbox-input', 'inbox-quick'];
  function qRestore() {
    for (const id of QKEEP) {
      const el = document.getElementById(id);
      if (el && qkeep[id] != null && el.value !== qkeep[id]) el.value = qkeep[id];
    }
  }
  function qClear(id) { qkeep[id] = ''; }
  // The detail property fields and the English-plan score inputs commit on change, and every render remounts the
  // React tree, so text typed but not yet committed used to disappear. Keep it per field and put it back after each
  // render; each commit path clears its own key so a saved value is never overwritten by a stale draft.
  const fkeep = {};
  function fkey(el) {
    if (!el || !el.dataset) return null;
    if (el.dataset.enTest != null) return 'en|' + el.dataset.enTest;
    if (el.dataset.f && !el.dataset.new) return 'f|' + (location.hash.split('/')[2] || '') + '|' + el.dataset.f;
    return null;
  }
  function fRestore() {
    document.querySelectorAll('[data-en-test],[data-f]').forEach(el => {
      const k = fkey(el);
      if (k && fkeep[k] != null && el.value !== fkeep[k]) el.value = fkeep[k];
    });
  }
  // The new-category fields commit on Enter or the add button, and every render remounts the React tree, so a
  // category name typed but not yet added used to vanish. Keep it per field and put it back after each render;
  // catAdd clears its own key once the category is added.
  const ckeep = {};
  function cRestore() {
    for (const id in ckeep) {
      const el = document.getElementById(id);
      if (el && el.value !== ckeep[id]) el.value = ckeep[id];
    }
  }
  function render() {
    dtDraftCommit(); // the receipt draft's date box is about to be removed; commit it while it is still here
    const y = window.scrollY, route = location.hash || '#/';
    try { renderInner(); } catch (err) { console.error(err); showCrash(err); }
    hydratePhotos();
    try { window.scrollTo(0, route === lastRoute ? y : 0); } catch (e) { }
    lastRoute = route;
    qRestore();
    fRestore();
    cRestore();
  }
  function showCrash(err) {
    const v = $('#view'); if (!v) return;
    v.innerHTML = `<div class="box warn-b state-error" role="alert"><h2>⚠️ حصلت مشكلة غير متوقعة</h2><p class="muted">بياناتك لسه محفوظة. صدّر نسخة احتياطية قبل أي حاجة.</p><pre dir="ltr" style="white-space:pre-wrap;font-size:12px">${esc(String(err && err.message || err))}</pre><div class="big-btns"><button class="btn pri" data-act="export">تصدير نسخة احتياطية</button><button class="btn" data-act="reloadapp">إعادة تحميل</button><a class="btn" href="#/">الرئيسية</a></div></div>`;
  }
  // A wrong or stale link used to fall through to the dashboard, so a broken bookmark looked like the home screen.
  // Unknown routes get their own page instead, with the link spelled out and a way back.
  function notFoundPage(h) {
    const want = String(h || '').replace(/^#\/?/, '');
    return `<div class="box state-error" role="alert" data-notfound="1"><h2>${X('الصفحة مش موجودة', 'Page not found')}</h2><p class="muted">${X('الرابط ده مش موجود في التطبيق. يمكن يكون قديم أو فيه غلطة في الكتابة.', 'This link does not exist in the app. It may be old, or mistyped.')}</p>${want ? `<p class="muted" dir="ltr">#/${esc(want)}</p>` : ''}<div class="big-btns"><a class="btn pri" href="#/">${X('الرئيسية', 'Home')}</a></div></div>`;
  }
  // One table owns the render lifecycle for every screen: the route it answers, how React mounts it, the old
  // template that renders when React is unavailable, and the unmount that clears it. The router and the
  // unmount sweep both read this table, so a screen is registered in one place instead of three.
  const MONEY_TABS = ['sum', 'buy', 'loans', 'lists', 'scan', 'items'];
  const SCREENS = [
    { route: '#/', strip: 'home', mount: () => mountDashboard($('#view'), dashboardData()), unmount: unmountDashboard, old: () => dashboard() + mxMini() },
    { route: '#/report', mount: () => mountReport($('#view'), reportPageData()), unmount: unmountReport, old: () => reportPage() },
    { route: '#/inbox', mount: () => mountInbox($('#view'), inboxItems(), dfmt), unmount: unmountInbox, old: () => inboxPage() },
    { route: '#/more', mount: () => mountMore($('#view')), unmount: unmountMore, old: () => morePage() },
    { route: '#/review', mount: () => mountReview($('#view'), reviewData()), unmount: unmountReview, old: () => reviewPage() },
    { route: '#/goals', mount: () => mountGoals($('#view'), sortedGoals().map(goalRowData)), unmount: unmountGoals, old: () => goalsPage() },
    { route: '#/books', mount: () => mountCollection($('#view'), collectionData(['book'], 'الكتب', '📚')), unmount: unmountCollection, old: () => collection(['book'], 'الكتب', '📚') },
    { route: '#/movies', mount: () => mountCollection($('#view'), collectionData(['movie'], 'الأفلام والمسلسلات', '🎬')), unmount: unmountCollection, old: () => collection(['movie'], 'الأفلام والمسلسلات', '🎬') },
    { route: '#/plans', mount: () => mountCollection($('#view'), collectionData(['plan'], 'الخطط والإجازات', '🗺️')), unmount: unmountCollection, old: () => collection(['plan'], 'الخطط والإجازات', '🗺️') },
    { route: '#/learning', mount: () => mountLearning($('#view'), englishPlanData(), collectionData(['cert', 'playlist'], 'التعلّم', '🎓')), unmount: unmountLearning, old: () => englishPlanCard() + collection(['cert', 'playlist'], 'التعلّم', '🎓') },
    { route: '#/tasks', mount: () => mountTasks($('#view'), tasksData()), unmount: unmountTasks, old: () => tasks() },
    { route: '#/habits', strip: 'habits', mount: () => mountHabits($('#view'), habitsData()), unmount: unmountHabits, old: () => habits() },
    { route: '#/week', mount: () => mountWeek($('#view'), weekData()), unmount: unmountWeek, old: () => week() },
    { route: '#/calendar', mount: () => mountCalendar($('#view'), calendarData()), unmount: unmountCalendar, old: () => calendar() },
    { route: '#/day', mount: () => mountDay($('#view'), dayData()), unmount: unmountDay, old: () => dayView() },
    { route: '#/yearplan', mount: () => mountYearPlan($('#view'), yearPlanData()), unmount: unmountYearPlan, old: () => yearPlan() },
    // every money tab mounts on React; money_() is the old template that renders when React is unavailable
    { route: '#/money', react: () => MONEY_TABS.indexOf(mx.tab) > -1, mount: () => mountMoney($('#view'), moneyData()), unmount: unmountMoney, old: () => money_() },
    { route: '#/settings', mount: () => mountSettings($('#view'), settingsData()), unmount: unmountSettings, old: () => settings() },
    { pattern: /^#\/item\/(.+)$/, mount: m => mountDetail($('#view'), detailData(m[1])), unmount: unmountDetail, old: m => detail(m[1]) },
  ];
  const screenFor = h => SCREENS.find(s => (s.pattern ? s.pattern.test(h) : s.route === h));
  const REACT_MOUNT = { '#/': () => mountDashboard($('#view'), dashboardData()), '#/report': () => mountReport($('#view'), reportPageData()), '#/inbox': () => mountInbox($('#view'), { items: inboxItems(), dfmt }), '#/more': () => mountMore($('#view')), '#/review': () => mountReview($('#view'), reviewData()), '#/goals': () => mountGoals($('#view'), sortedGoals().map(goalRowData)), '#/books': () => mountCollection($('#view'), collectionData(['book'], 'الكتب', '📚')), '#/movies': () => mountCollection($('#view'), collectionData(['movie'], 'الأفلام والمسلسلات', '🎬')), '#/plans': () => mountCollection($('#view'), collectionData(['plan'], 'الخطط والإجازات', '🗺️')), '#/learning': () => mountLearning($('#view'), englishPlanData(), collectionData(['cert', 'playlist'], 'التعلّم', '🎓')), '#/tasks': () => mountTasks($('#view'), tasksData()), '#/habits': () => mountHabits($('#view'), habitsData()), '#/week': () => mountWeek($('#view'), weekData()), '#/calendar': () => mountCalendar($('#view'), calendarData()), '#/day': () => mountDay($('#view'), dayData()), '#/yearplan': () => mountYearPlan($('#view'), yearPlanData()), '#/money': () => mountMoney($('#view'), moneyData()), '#/settings': () => mountSettings($('#view'), settingsData()) };
  function unmountReactPages() { unmountInbox(); unmountMore(); unmountReview(); unmountGoals(); unmountCollection(); unmountLearning(); unmountTasks(); unmountHabits(); unmountWeek(); unmountCalendar(); unmountDay(); unmountYearPlan(); unmountDashboard(); unmountReport(); unmountDetail(); unmountMoney(); unmountSettings(); }
  // A React mount that throws would leave the screen blank because the router renders nothing for this route.
  // forceOld makes the next pass use the old string templates instead.
  let forceOld = false;
  const reactOK = () => !forceOld && !!(window.React && window.ReactDOM && window.htm);
  // A device can hold a renderer module older than this app.js, because sw.js fetches each module on its own. The row
  // shipped in #35 reads each last7 entry directly, so beside this app.js it would drop the date and the future flag
  // from unmarked squares. Each strip renderer announces the strip version it can draw; when the copy that loaded is
  // older, that screen is drawn by this file's own template, which still carries both.
  const STRIP_VERSION = 2;
  const stripOK = s => !s.strip || (s.strip === 'habits' ? window.__habStrip : window.__dashStrip) === STRIP_VERSION;
  // A React mount that throws falls back to the old templates, and that fallback used to leave nothing behind but a
  // console line: the screen looked fine, so nobody could tell a converted screen had stopped working. This keeps the
  // last 20 failures in memory, with which route, which renderer ended up on screen and the error, and exposes them as
  // window.__renderDiag for inspection. Nothing is shown to him and nothing is stored.
  const renderDiag = [];
  function diagPush(entry) { try { renderDiag.push(entry); if (renderDiag.length > 20) renderDiag.shift(); window.__renderDiag = renderDiag; } catch (e) { } }
  const diagNow = () => { try { return new Date().toISOString(); } catch (e) { return ''; } };
  function renderInner() {
    if (isEn()) USET = buildUSET();
    syncCats(); stampDone(); courseSync(); if (state.exp) { pinOpenFrom(); autoLog(); genRecurring(); }
    const h = location.hash || '#/'; const m = h.match(/^#\/item\/(.+)$/);
    const hit = screenFor(h);
    if (!hit && !m) {
      unmountReactPages();
      $('#view').innerHTML = notFoundPage(h);
      document.querySelectorAll('[data-nav]').forEach(a => a.classList.toggle('on', false));
      document.body.classList.remove('menu');
      $('#top-title').textContent = X('الصفحة مش موجودة', 'Page not found');
      return;
    }
    const screen = hit || SCREENS[0];
    const cur = hit ? h : '#/';
    const useReact = reactOK() && stripOK(screen) && (!screen.react || screen.react());
    const html = useReact ? null : screen.old(m);
    const reactFn = useReact ? () => screen.mount(m) : null;
    if (html === null) {
      unmountReactPages();
      try { reactFn(); }
      catch (err) {
        console.error('React mount failed, falling back to the old templates', err);
        diagPush({ at: diagNow(), route: h, renderer: 'react', error: String((err && err.message) || err) });
        forceOld = true;
        try { renderInner(); diagPush({ at: diagNow(), route: h, renderer: 'old', fallback: 'ok' }); }
        catch (err2) { diagPush({ at: diagNow(), route: h, renderer: 'old', fallback: 'failed', error: String((err2 && err2.message) || err2) }); throw err2; }
        finally { forceOld = false; }
        return;
      }
      $('#view').dataset.renderer = 'react'; // which renderer drew this screen, so the mixed-version check can see it
    } else { unmountReactPages(); $('#view').innerHTML = html; $('#view').dataset.renderer = 'old'; }
    // The date box now in the page belongs to the draft that was just drawn, and that is the identity the removal
    // focusout and dtDraftCommit compare against. It is claimed here, once the new markup is in the page, and never
    // where the markup is built: the old template builds its markup while the old box is still in the page, so
    // claiming the replacement draft there left a box that was removed rather than left (Chromium fires its focusout
    // during the removal) with nothing to look stale against, and it wrote the date typed into the draft it replaced
    // into the new one. A tab with no receipt draft on it draws no date box, so nothing there depends on the claim.
    if (h === '#/money') { mx.draftAt = mx.draft; updDraft(); }
    if (!m && !['#/settings', '#/money', '#/report', '#/week', '#/goals', '#/yearplan', '#/tasks', '#/day', '#/more', '#/inbox', '#/review', '#/habits', '#/books', '#/movies', '#/learning', '#/plans', '#/calendar', '#/'].includes(cur) && !$('#view .fab')) { const fb = document.createElement('button'); fb.className = 'fab'; fb.dataset.act = 'add'; if (cur === '#/tasks') fb.dataset.t = 'task'; if (cur === '#/habits') fb.dataset.t = 'habit'; fb.setAttribute('aria-label', 'إضافة'); fb.textContent = '+'; $('#view').appendChild(fb); }
    document.querySelectorAll('[data-nav]').forEach(a => a.classList.toggle('on', a.getAttribute('href') === cur || (a.closest('.tabs') && a.getAttribute('href') === '#/more' && !['#/','#/tasks','#/habits','#/books','#/money'].includes(cur))));
    ensureButtonLabels();
    document.body.classList.remove('menu');
    const ii = $('#ifile'); if (ii) ii.onchange = onImportFile;
    $('#top-title').textContent = (NAV.find(n => n[0] === cur) || [0, 0, m ? 'تفاصيل' : 'سبيلي'])[2];
  }
  let sheetBack = 0, pendingGo = null, backTimer = null;
  // while a closing sheet's history.back() is still on its way, a navigation would be undone by it: wait for it first
  function flushGo() { clearTimeout(backTimer); if (pendingGo != null) { const h = pendingGo; pendingGo = null; go(h); } }
  function go(h) { if (sheetBack > 0) { pendingGo = h; return; } if (location.hash === h) render(); else location.hash = h; }

  // ---------- add form ----------
  function dropSheet() { const s = $('#sheet'); if (s) { const pv = s.__prev; s.remove(); try { if (pv && pv.focus && document.contains(pv)) pv.focus(); } catch (e) { } } return s; }
  function sheet(html) {
    const old = dropSheet(); const had = !!(old && old.__hist);
    const s = document.createElement('div'); s.className = 'sheet'; s.id = 'sheet'; s.setAttribute('role', 'dialog'); s.setAttribute('aria-modal', 'true'); s.__prev = old ? old.__prev : document.activeElement; s.innerHTML = `<div>${html}</div>`;
    s.addEventListener('click', e => { if (e.target === s) closeSheet(); });
    const box = s.firstElementChild; let y0 = null, dy = 0;
    box.addEventListener('touchstart', e => { const r = box.getBoundingClientRect(), t = e.touches[0]; y0 = (box.scrollTop <= 0 && t.clientY - r.top < 56) ? t.clientY : null; dy = 0; }, { passive: true });
    box.addEventListener('touchmove', e => { if (y0 === null) return; dy = e.touches[0].clientY - y0; if (dy > 0) box.style.transform = 'translateY(' + dy + 'px)'; }, { passive: true });
    box.addEventListener('touchend', () => { if (y0 === null) return; if (dy > 90) closeSheet(); else box.style.transform = ''; y0 = null; dy = 0; }, { passive: true });
    document.body.appendChild(s); document.documentElement.classList.add('noscroll');
    try { if (had) s.__hist = true; else { history.pushState({ sabeeliSheet: 1 }, ''); s.__hist = true; } } catch (e) { }
    ensureButtonLabels(); return s;
  }
  function closeSheet() { const s = dropSheet(); document.documentElement.classList.remove('noscroll'); setTimeout(extCheck, 0); if (s && s.__hist) { try { if (history.state && history.state.sabeeliSheet) { sheetBack++; history.back(); clearTimeout(backTimer); backTimer = setTimeout(() => { sheetBack = 0; flushGo(); }, 800); } } catch (e) { } } if (pomo) { pomo.run = false; } }
  function addChooser() { sheet(`<h3>إضافة جديد</h3><div class="types">${Object.entries(T).map(([k, v]) => `<button data-act="add" data-t="${k}">${v.icon}<br>${v.label}</button>`).join('')}<button data-act="tpls">📋<br>قوالب جاهزة</button></div>`); }
  function addForm(type, preset) {
    const t = T[type]; preset = preset || {};
    sheet(`<h3>${t.icon} ${t.label} جديد</h3><div class="fld"><label>العنوان</label><input id="f-title" autofocus placeholder="${type === 'task' ? 'مثلاً: مذاكرة AZ-104 ساعة' : type === 'book' ? 'اسم الكتاب' : type === 'movie' ? 'اسم الفيلم' : type === 'playlist' ? 'اسم البلاي ليست' : ''}"></div>
    ${t.fields.map(f => `<div class="fld" ${f[0] === 'due' ? 'id="fld-due" style="display:none"' : f[0] === 'wd' ? 'id="fld-wd" style="display:none"' : ''}><label>${f[1]}</label>${fieldInput(f, preset[f[0]] != null ? preset[f[0]] : DEFAULTS[type][f[0]], 'data-new="1"')}</div>`).join('')}
    <div class="big-btns"><button class="btn pri" data-act="create" data-t="${type}">حفظ</button><button class="btn" data-act="closesheet">إلغاء</button></div>`);
    const fr = $('#sheet [data-f=freq]');
    const syncFreq = () => { const dd = $('#fld-due'), ww = $('#fld-wd'); if (dd) dd.style.display = fr.value === 'once' ? '' : 'none'; if (ww) ww.style.display = fr.value === 'weekly' ? '' : 'none'; };
    if (fr) { fr.onchange = syncFreq; syncFreq(); }
    setTimeout(() => { const e = $('#f-title'); if (e) e.focus(); }, 50);
  }
  function create(type) {
    const title = $('#f-title').value.trim();
    if (!title) { toast('اكتب العنوان الأول'); $('#f-title').focus(); return; }
    const it = Object.assign({ id: uid(), type, title, created: C.ymd(now()), todos: [], notes: '' }, DEFAULTS[type]);
    document.querySelectorAll('#sheet [data-new]').forEach(el => { const k = el.dataset.f; const f = T[type].fields.find(x => x[0] === k); let v = el.value; if (f[2] === 'date') { const iso = dateVal(el); if (iso === null) return; v = iso; } if (f[2] === 'num' || k === 'rating') v = C.num(v); if ((k === 'startTime' || k === 'durationMin') && (el.value === '' || (k === 'durationMin' && (!(v > 0) || v > 1440)))) return; if (k === 'weeklyEstimateMin' && (el.value === '' || !(v >= 1) || v > 1000000)) return; it[k] = v; });
    if (it.type === 'task' || it.type === 'habit') it.done = {};
    if (it.type === 'task' && it.freq !== 'once') delete it.due;
    if (it.type === 'task' && it.freq !== 'weekly') delete it.wd;
    state.items.push(it); save(); closeSheet(); toast('تمت الإضافة'); render();
  }

  // ---------- cover handling ----------
  function onCoverFile(e) {
    const f = e.target.files[0]; const id = location.hash.split('/')[2]; const it = find(id); if (!f || !it) return;
    const img = new Image(); const url = URL.createObjectURL(f);
    img.onload = () => {
      try {
        const max = 640; const s = Math.min(1, max / Math.max(img.width, img.height));
        const cv = document.createElement('canvas'); cv.width = Math.round(img.width * s); cv.height = Math.round(img.height * s);
        const ctx = cv.getContext('2d'); if (!ctx) throw new Error('canvas');
        ctx.drawImage(img, 0, 0, cv.width, cv.height);
        it.cover = cv.toDataURL('image/jpeg', 0.8); save(); render(); toast('تم تغيير الصورة');
      } catch (err) { toast('تعذّر معالجة الصورة'); }
      finally { URL.revokeObjectURL(url); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); toast('الملف ده مش صورة صالحة'); };
    img.src = url;
  }
  function coverUrlForm(id) {
    sheet(`<h3>رابط الصورة</h3><div class="fld"><input id="curl" dir="ltr" placeholder="https://..."></div><div class="muted">الصورة بتتحمّل من النت كل مرة. للتخزين الدائم ارفعها من الجهاز.</div><div class="big-btns" style="margin-top:10px"><button class="btn pri" data-act="coversave" data-id="${id}">حفظ</button><button class="btn" data-act="closesheet">إلغاء</button></div>`);
  }

  // ---------- demo / backup ----------
  function demo() {
    const d = now(), day = n => C.ymd(C.addDays(d, n));
    const mk = (type, title, o) => Object.assign({ id: uid(), type, title, created: day(0), todos: [], notes: '' }, DEFAULTS[type], o);
    const tk = (title, freq, cat, o) => mk('task', title, Object.assign({ freq, cat, done: {} }, o));
    state.items.push(
      tk('مذاكرة ساعة (AZ-104)', 'daily', 'شهادة'), tk('قراءة 20 صفحة', 'daily', 'قراءة'), tk('متابعة أخبار AI و Infrastructure', 'daily', 'AI'),
      tk('مراجعة أسبوعية للمواضيع', 'weekly', 'مذاكرة'), tk('لاب عملي على Azure', 'weekly', 'SysAdmin'), tk('خروجة مع الأسرة', 'weekly', 'أسرة'),
      tk('تجديد اشتراكات الدراسة', 'monthly', 'شخصي'), tk('تحديث السيرة الذاتية', 'yearly', 'شخصي'), tk('حجز امتحان الشهادة', 'once', 'شهادة', { due: day(2) }),
      tk('مراجعة نوتة الأسبوع', 'weekly', 'شخصي', { wd: 6 }),
      mk('habit', 'شرب ٢ لتر ميه', { freq: 'daily', cat: 'صحة', done: {} }),
      mk('habit', 'قراءة قبل النوم', { freq: 'daily', cat: 'قراءة', done: {} }),
      mk('habit', 'مشي أو تمرين', { freq: 'weekly', cat: 'صحة', done: {} }),
      mk('book', 'Clean Code', { author: 'Robert C. Martin', pages: 464, read: 120, status: 'reading', pace: 20, genre: 'برمجة' }),
      mk('book', 'The Phoenix Project', { author: 'Gene Kim', pages: 432, read: 0, status: 'want', genre: 'DevOps' }),
      mk('book', 'Atomic Habits', { author: 'James Clear', pages: 320, read: 320, status: 'done', rating: 5, genre: 'تطوير ذات', isbn: '0735211299' }),
      mk('movie', 'Interstellar', { year: '2014', status: 'want', genre: 'خيال علمي', who: 'family' }),
      mk('movie', 'The Social Network', { year: '2010', status: 'watched', rating: 4, genre: 'دراما' }),
      mk('playlist', 'AZ-104 Full Course', { channel: 'John Savill', total: 48, watched: 17, pace: 3, url: '', instr: 'John Savill', platform: 'YouTube', sdate: day(-14), edate: day(30), cs: 'going', py: String(d.getFullYear()) }),
      mk('playlist', 'Linux Essentials', { channel: 'Tech Course', total: 40, watched: 5, url: '', instr: 'Ahmed', platform: 'Udemy', sdate: day(-20), edate: day(20), cs: 'going', genre: 'شبكات' }),
      mk('cert', 'Azure Administrator', { code: 'AZ-104', provider: 'Microsoft', status: 'studying', date: day(45), price: 165, center: 'Pearson VUE - Cairo', expiry: day(60), instr: 'Microsoft Learn', platform: 'Coursera', sdate: day(-10), py: String(d.getFullYear()), todos: [{ t: 'Identity & Governance', d: true }, { t: 'Storage', d: true }, { t: 'Compute', d: false }, { t: 'Networking', d: false }, { t: 'Monitoring & Backup', d: false }] }),
      mk('plan', 'مؤتمر Cloud Summit', { kind: 'event', date: day(10), place: 'القاهرة' }),
      mk('plan', 'خروجة الويك إند', { kind: 'outing', date: day(3), place: 'الأسرة' })
    );
    state.fresh = false; save(); toast('تمت إضافة بيانات تجريبية'); go('#/');
  }
  function exportJson() {
    const blob = new Blob([JSON.stringify(state)], { type: 'application/json' }); const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'mutabeti-backup-' + C.ymd(now()) + '.json'; document.body.appendChild(a); a.click(); a.remove(); toast('تم التصدير');
  }
  let pendingImport = null;
  function doImport(text) {
    pendingImport = null;
    let raw = null, v = null, total = 0;
    try { raw = JSON.parse(text); total = Array.isArray(raw && raw.items) ? raw.items.length : 0; v = C.validate(raw); } catch (e) { }
    if (!v) { toast(X('الملف مش نسخة احتياطية صالحة','This is not a valid backup file')); return false; }
    const lost = Math.max(0, total - v.items.length);
    const types = [['task','المهام','Tasks'],['habit','العادات','Habits'],['book','الكتب','Books'],['movie','الأفلام','Movies'],['playlist','الكورسات','Courses'],['cert','الشهادات','Certificates'],['plan','الخطط','Plans']];
    const counts = types.map(([k,a,e]) => ({ label: X(a,e), n: v.items.filter(i => i.type === k).length })).filter(x => x.n);
    const expCounts = v.exp ? ['tx','inc','loans','lists','fixed','errands','savingsGoals'].reduce((n,k)=>n+(Array.isArray(v.exp[k])?v.exp[k].length:0),0) : 0;
    pendingImport = v;
    sheet(`<h3>📦 ${X('معاينة النسخة الاحتياطية','Backup preview')}</h3><p class="muted">${X('راجع محتويات الملف قبل استبدال بيانات التطبيق.','Review the backup contents before replacing app data.')}</p><div class="import-preview-grid"><div class="box"><b>${v.items.length}</b><div class="muted">${X('عنصر','Items')}</div></div><div class="box"><b>${(v.log||[]).filter(l=>l.k==='p'&&l.kind!=='break').length}</b><div class="muted">${X('جلسة تركيز','Focus sessions')}</div></div><div class="box"><b>${expCounts}</b><div class="muted">${X('سجل مالي','Finance records')}</div></div><div class="box"><b>${lost}</b><div class="muted">${X('عناصر غير صالحة تم استبعادها','Invalid items excluded')}</div></div></div><div class="box list">${counts.length ? counts.map(x=>`<div class="row"><span>${x.label}</span><b>${x.n}</b></div>`).join('') : `<div class="empty">${X('لا توجد عناصر','No items')}</div>`}</div><div class="muted">${X('البيانات الحالية على هذا الجهاز','Current items on this device')}: ${state.items.length}. ${X('سيتم حفظ نسخة منها قبل الاستبدال.','A copy will be saved before replacement.')}</div>${lost ? `<p class="muted" style="color:var(--warn)">⚠️ ${X('بعض السجلات غير الصالحة سيتم استبعادها.','Some invalid records will be excluded.')}</p>` : ''}<div class="big-btns"><button class="btn pri" data-act="importConfirm">${X('تأكيد الاستعادة','Confirm restore')}</button><button class="btn" data-act="importCancel">${X('إلغاء','Cancel')}</button></div>`);
    return true;
  }
  // The import used to end on a one-line toast. It now says what actually changed on this device: per type before -> after,
  // plus focus sessions and money records, so a restore can be checked instead of trusted.
  let lastImportReport = null;
  const moneyCount = e => e ? ['tx','inc','loans','lists','fixed','errands','savingsGoals'].reduce((n,k)=>n+(Array.isArray(e[k])?e[k].length:0),0) : 0;
  const countByType = items => { const m = {}; (items||[]).forEach(i => { if (i && i.type) m[i.type] = (m[i.type]||0)+1; }); return m; };
  const importSnapshot = s => ({ items: (s.items||[]).length, byType: countByType(s.items), log: (s.log||[]).length, money: moneyCount(s.exp) });
  function showImportReport(before, after) {
    const types = [['task','المهام','Tasks'],['habit','العادات','Habits'],['book','الكتب','Books'],['movie','الأفلام','Movies'],['playlist','الكورسات','Courses'],['cert','الشهادات','Certificates'],['plan','الخطط','Plans']];
    const rows = types.map(([k,a,e]) => ({ label: X(a,e), b: before.byType[k]||0, a: after.byType[k]||0 })).map(r => Object.assign(r, { d: r.a - r.b })).filter(r => r.b || r.a);
    lastImportReport = { before, after, rows };
    const dl = d => d === 0 ? '—' : (d > 0 ? '+' + d : String(d));
    sheet(`<h3>📦 ${X('تقرير الاستيراد','Import report')}</h3><p class="muted">${X('إيه اللي اتغير على الجهاز بعد الاستعادة.','What changed on this device after the restore.')}</p><div class="box list">${rows.length ? rows.map(r => `<div class="row"><span>${esc(r.label)}</span><b>${r.b} → ${r.a} <small class="muted">${dl(r.d)}</small></b></div>`).join('') : `<div class="empty">${X('مفيش عناصر','No items')}</div>`}</div><div class="box list"><div class="row"><span>${X('جلسات التركيز','Focus sessions')}</span><b>${before.log} → ${after.log} <small class="muted">${dl(after.log - before.log)}</small></b></div><div class="row"><span>${X('سجلات مالية','Finance records')}</span><b>${before.money} → ${after.money} <small class="muted">${dl(after.money - before.money)}</small></b></div></div><div class="big-btns"><button class="btn pri" data-act="importdone">${X('تمام','Done')}</button></div>`);
  }
  function confirmImport() {
    const v = pendingImport; if (!v) return;
    pendingImport = null;
    try { localStorage.setItem(KEY + '_prev', JSON.stringify(state)); } catch (e) { }
    const before = importSnapshot(state);
    v.items.forEach(it => { if (['book', 'movie', 'cert', 'playlist'].includes(it.type) && isFin(it) && !it.doneDate) it.doneDate = '0000-00-00'; });
    rvForget(); rvMarkReplace(); state = v; save();
    showImportReport(before, importSnapshot(state)); // replaces the preview sheet in place; the home screen comes when he closes it
  }
  function onImportFile(e) { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => doImport(String(r.result)); r.readAsText(f); e.target.value = ''; }

  function quickAdd() {
    const i = $('#qat'); const v = i.value.trim(); if (!v) { toast('اكتب المهمة الأول'); i.focus(); return; }
    qClear('qat');
    qaFreq = $('#qaf').value;
    const it = Object.assign({ id: uid(), type: 'task', title: v, created: C.ymd(now()), todos: [], notes: '', done: {} }, DEFAULTS.task, { freq: qaFreq });
    if (tf.cat !== 'all') it.cat = tf.cat;
    state.items.push(it); state.fresh = false; save(); toast('تمت إضافة المهمة'); render(); const n = $('#qat'); if (n) n.focus();
  }
  function quickAddHabit() {
    const i = $('#qah'); const v = i.value.trim(); if (!v) { toast('اكتب العادة الأول'); i.focus(); return; }
    qClear('qah');
    qhFreq = $('#qahf').value;
    state.items.push(Object.assign({ id: uid(), type: 'habit', title: v, created: C.ymd(now()), todos: [], notes: '', done: {} }, DEFAULTS.habit, { freq: qhFreq }));
    state.fresh = false; save(); toast('تمت إضافة العادة'); render(); const n = $('#qah'); if (n) n.focus();
  }
  async function autoCover(it, btn) {
    const old = btn.textContent; btn.textContent = '...'; btn.disabled = true;
    try {
      let url = '';
      if (it.type === 'book') {
        for (const au of (it.author ? [it.author, ''] : [''])) {
          const r = await fetch('https://openlibrary.org/search.json?limit=5&fields=cover_i,title&title=' + encodeURIComponent(it.title) + (au ? '&author=' + encodeURIComponent(au) : ''));
          const j = await r.json(); const h = (j.docs || []).find(x => x.cover_i); if (h) { url = 'https://covers.openlibrary.org/b/id/' + h.cover_i + '-L.jpg'; break; }
        }
      } else {
        const q = it.title + ' film' + (it.year ? ' ' + it.year : '');
        const r = await fetch('https://en.wikipedia.org/w/api.php?action=query&list=search&format=json&origin=*&srlimit=1&srsearch=' + encodeURIComponent(q));
        const j = await r.json(); const t = j.query && j.query.search && j.query.search[0] && j.query.search[0].title;
        if (t) { const r2 = await fetch('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(t.replace(/ /g, '_'))); const j2 = await r2.json(); if (j2.thumbnail) url = j2.thumbnail.source.replace(/\?.*$/, ''); }
      }
      if (url) { it.cover = url; save(); render(); toast('تم جلب الصورة'); } else { toast('ملقيتش صورة مناسبة، ارفعها بنفسك'); btn.textContent = old; btn.disabled = false; }
    } catch (e) { toast('محتاج إنترنت عشان الصورة التلقائية'); btn.textContent = old; btn.disabled = false; }
  }
  // ---------- pomodoro ----------
  let pomo = null;
  const pfmt = s => Math.floor(s / 60) + ':' + String(Math.max(0, s) % 60).padStart(2, '0');
  function pomoSheet(id) {
    const it = find(id); if (!it) return;
    pomo = { id, left: 25 * 60, mins: 25, run: false, mode: 'focus' };
    sheet(`<h3>⏱ مؤقت مذاكرة</h3><div class="muted" style="margin-bottom:2px">${esc(it.title)}</div><div class="pomo" id="ptime">25:00</div>
    <div class="big-btns" style="justify-content:center"><button class="btn pri" data-act="pstart" id="pstartbtn">ابدأ</button><button class="btn" data-act="preset" data-m="25">25 د</button><button class="btn" data-act="preset" data-m="5" data-mode="break">5 استراحة</button><button class="btn" data-act="preset" data-m="50">50 د</button></div>
    <div class="muted" style="text-align:center;margin-top:8px">لما الوقت يخلص، المدة بتتسجل تلقائياً في مجموع ساعات مذاكرة العنصر ده وبتظهر في مراجعة الأسبوع.</div>
    <div style="text-align:center;margin-top:10px"><button class="btn" data-act="closesheet">قفل</button></div>`);
  }
  function pomoDone() {
    const it = pomo && find(pomo.id); if (!it || !pomo) return;
    if (pomo.mode !== 'break') it.focus = (it.focus || 0) + pomo.mins;
    state.log.push({ sid: uid(), d: C.ymd(now()), id: it.id, k: 'p', m: pomo.mins, kind: pomo.mode === 'break' ? 'break' : 'focus' });
    save(); toast('🎉 خلصت الجلسة، اتسجلت ' + pomo.mins + ' دقيقة');
    pomo.left = pomo.mins * 60; pomo.run = false;
    const el = $('#ptime'); if (el) el.textContent = pfmt(pomo.left);
    const bb = $('#pstartbtn'); if (bb) bb.textContent = 'ابدأ';
    render();
  }
  setInterval(() => {
    if (!pomo || !pomo.run) return;
    pomo.left = Math.max(0, Math.ceil((pomo.end - Date.now()) / 1000));
    const el = $('#ptime'); if (el) el.textContent = pfmt(pomo.left);
    if (pomo.left <= 0) pomoDone();
  }, 1000);

  // ---------- events ----------
  let pendingDel = null;
  document.addEventListener('click', e => {
    const tr = e.target.closest('tr[data-href]'); if (tr) { location.hash = tr.dataset.href; return; }
    const wd = e.target.closest('[data-weekday]'); if (wd) { dayViewDate = wd.dataset.weekday; go('#/day'); return; }
    const b = e.target.closest('[data-act]'); if (!b) { if (e.target.id === 'scrim') document.body.classList.remove('menu'); return; }
    const a = b.dataset.act, id = b.dataset.id, d = now();
    const it = id && find(id);
    switch (a) {
      case 'tday': { tf.day = b.dataset.v || 'all'; tf.page = 1; render(); break; }
      case 'tpage': { const v = b.dataset.v; if (v === 'prev') tf.page--; else if (v === 'next') tf.page++; else tf.page = +v || 1; render(); break; }
      case 'tick': {
        // The tick answers for today whatever day chip is showing, so it toggles today's completion in both directions
        // and never writes another day. A row under another day says so with its own label, so the box a press changes
        // is the box on screen. The calendar's own day view keeps its date, because there the date is the screen.
        C.toggleTask(state, it, location.hash === '#/day' ? C.parse(dayViewDate || C.ymd(now())) : d);
        save(); if ((location.hash || '#/') === '#/tasks') updateTaskResults(); else render(); break;
      }
      case 'bump': {
        const dl = +b.dataset.d;
        if (it.type === 'playlist') C.bump(it, 'watched', 'total', dl); else C.bump(it, 'read', 'pages', dl);
        if (dl > 0) state.log.push({ d: C.ymd(d), id: it.id, k: 'b' });
        if (it.type === 'playlist' && dl > 0 && !it.sdate) it.sdate = C.ymd(d);
        if (it.type === 'book' && it.status === 'want' && C.num(it.read) > 0) it.status = 'reading';
        if (it.type === 'book' && C.num(it.pages) > 0 && C.num(it.read) >= C.num(it.pages)) it.status = 'done';
        if (it.type === 'book' && dl < 0 && it.status === 'done' && C.num(it.pages) > 0 && C.num(it.read) < C.num(it.pages)) it.status = 'reading';
        save(); render(); break;
      }
      case 'todo': it.todos[+b.dataset.i].d = !it.todos[+b.dataset.i].d; save(); render(); break;
      case 'deltodo': it.todos.splice(+b.dataset.i, 1); save(); render(); break;
      case 'addtodo': { const i = $('#newtodo'); if (i.value.trim()) { qClear('newtodo'); it.todos = it.todos || []; it.todos.push({ t: i.value.trim(), d: false }); save(); render(); $('#newtodo').focus(); } break; }
      case 'subtaskAdd': { const el = $('#new-subtask'), v = el && el.value.trim(); if (!it || !v) break; it.subtasks = Array.isArray(it.subtasks) ? it.subtasks : []; it.subtasks.push({ id: uid(), t: v.slice(0,500), done: false, updated: Date.now() }); save(); render(); break; }
      case 'subtaskTick': { if (!it || !Array.isArray(it.subtasks)) break; const st = it.subtasks.find(x => x.id === b.dataset.subid); if (!st) break; st.done = !st.done; st.updated = Date.now(); save(); render(); break; }
      case 'subtaskDel': { if (!it || !Array.isArray(it.subtasks)) break; const sid = b.dataset.subid; addTombstone('subtask', sid); it.subtasks = it.subtasks.filter(x => x.id !== sid); save(); render(); break; }
      case 'linkedNoteAdd': { if (!it || !['book','playlist','cert'].includes(it.type)) break; const el = $('#new-linked-note'), v = el && el.value.trim(); if (!v) break; it.linkedNotes = Array.isArray(it.linkedNotes) ? it.linkedNotes : []; it.linkedNotes.push({ id: uid(), text: v.slice(0,10000), created: C.ymd(now()), updated: Date.now() }); save(); render(); break; }
      case 'linkedNoteSave': { if (!it || !Array.isArray(it.linkedNotes)) break; const n = it.linkedNotes.find(x => x.id === b.dataset.noteid), el = document.querySelector('[data-linked-note-edit="' + b.dataset.noteid + '"]'); if (!n || !el) break; const v = el.value.trim(); if (!v) { toast('الملاحظة لا يمكن أن تكون فارغة'); break; } n.text = v.slice(0,10000); n.updated = Date.now(); save(); toast('تم حفظ الملاحظة'); render(); break; }
      case 'linkedNoteDel': { if (!it || !Array.isArray(it.linkedNotes)) break; const nid = b.dataset.noteid; addTombstone('linkedNote', nid); it.linkedNotes = it.linkedNotes.filter(x => x.id !== nid); save(); render(); break; }
      case 'dayToday': dayViewDate = C.ymd(now()); render(); break;
      case 'dayAddTask': addForm('task', { freq: 'once', due: dayViewDate || C.ymd(now()) }); break;
      case 'fav': it.fav = !it.fav; save(); render(); break;
      case 'back': if (history.length > 1) history.back(); else go('#/'); break;
      case 'qadd': quickAdd(); break;
      case 'inboxAdd': case 'inboxAddQuick': { const el = a === 'inboxAddQuick' ? $('#inbox-quick') : $('#inbox-input'); const text = el && el.value.trim(); if (!text) { if (el) el.focus(); break; } if (el && el.id) qClear(el.id); const u = linkUrl(text); if (u) { linkSheet(u); break; } inboxItems().push({ id: uid(), text, created: C.ymd(now()) }); save(); toast('اتضافت لصندوق الوارد'); render(); break; }
      case 'linkSave': linkSave(); break;
      case 'inboxDel': {
        // A captured thought used to disappear on one tap with no question and no way back. It goes at once, but the
        // toast offers the way back, in the place it held, under a new id and with the delete marker left alone, for
        // the same reason as the savings goal below: a marker that has reached another device cannot be cancelled
        // here, and the restore has to survive the merge that brings it back.
        const list = inboxItems(); const ix = list.findIndex(x => x.id === id); if (ix < 0) break;
        const snap = Object.assign({}, list[ix]); addTombstone('inbox', id); state.settings.inbox = list.filter(x => x.id !== id); save(); render();
        toastUndo(X('اتشال من الصندوق', 'Removed from the inbox'), () => {
          const l2 = inboxItems();
          if (l2.some(x => x.id === snap.id || (x.text === snap.text && x.created === snap.created && (x.url || '') === (snap.url || '')))) return;
          l2.splice(Math.min(ix, l2.length), 0, Object.assign({}, snap, { id: uid() }));
          save(); render();
        });
        break;
      }
      case 'inboxTask': { const x = inboxItems().find(z => z.id === id); if (!x) break; addTombstone('inbox', id); state.items.push(Object.assign({ id: uid(), type: 'task', title: x.text, created: C.ymd(now()), todos: [], notes: '', done: {} }, DEFAULTS.task, { freq: 'once', due: C.ymd(now()) })); state.settings.inbox = inboxItems().filter(z => z.id !== id); save(); toast('اتحولت لمهمة'); go('#/tasks'); break; }
      case 'reviewSave': saveWeeklyReview(); break;
      case 'rvweek': { const w = b.dataset.w || null, curW = rv.ws || C.ymd(C.weekStart(now())); if (!w || w === curW) break; rv = { ws: rv.ws, sel: w, base: rv.base, good: rv.good, hard: rv.hard, next: rv.next }; render(); const nb = document.querySelector('[data-act="rvweek"][data-w="' + w + '"]'); if (nb) { try { nb.focus(); } catch (e) { } } break; }
      case 'enStartPlan': { const p = enPlanState(); if (!p.start) { p.start = C.ymd(now()); save(); render(); } break; }
      case 'enWeekTick': { const p = enPlanState(), w = String(Math.max(1, Math.min(12, Number(b.dataset.w) || 1))), old = p.weeks[w] || {}; if (!p.start) p.start = C.ymd(now()); p.weeks[w] = { done: old.done ? 0 : 1, _u: Date.now() }; save(); render(); break; }
      case 'weekShift': weekOffset = Math.max(-260, Math.min(260, weekOffset + Number(b.dataset.v || 0))); render(); break;
      case 'weekNow': weekOffset = 0; render(); break;
      case 'icsExport': exportCalendarICS(); break;
      case 'qhadd': quickAddHabit(); break;
      case 'cpl': qs[b.dataset.k] = Object.assign(qs[b.dataset.k] || {}, { pl: b.dataset.v }); render(); break;
      case 'cgn': qs[b.dataset.k] = Object.assign(qs[b.dataset.k] || {}, { g: b.dataset.v }); render(); break;
      case 'caladd': { const t2 = b.dataset.t, dy = b.dataset.d; if (t2 === 'task') addForm('task', { freq: 'once', due: dy }); else addForm(t2, { date: dy }); break; }
      case 'habtick': C.toggleTask(state, it, C.parse(b.dataset.d)); save(); render(); break;
      case 'pomo': pomoSheet(id); break;
      case 'pstart': if (pomo) { if (!pomo.run) { pomo.end = Date.now() + pomo.left * 1000; pomo.run = true; } else { pomo.left = Math.max(0, Math.ceil((pomo.end - Date.now()) / 1000)); pomo.run = false; } b.textContent = pomo.run ? 'وقفة' : 'كمل'; } break;
      case 'preset': if (pomo) { pomo.mins = +b.dataset.m; pomo.mode = b.dataset.mode === 'break' ? 'break' : 'focus'; pomo.left = pomo.mins * 60; pomo.run = false; const el2 = $('#ptime'); if (el2) el2.textContent = pfmt(pomo.left); const bb2 = $('#pstartbtn'); if (bb2) bb2.textContent = 'ابدأ'; } break;
      case 'addquote': { const iq = $('#newquote'); if (iq && iq.value.trim()) { it.quotes = it.quotes || []; it.quotes.push({ t: iq.value.trim() }); save(); render(); } break; }
      case 'delquote': it.quotes.splice(+b.dataset.i, 1); save(); render(); break;
      case 'calsel': cal.sel = b.dataset.v; render(); break;
      case 'calnav': { const n = new Date(cal.y, cal.m + (+b.dataset.v), 1); cal.y = n.getFullYear(); cal.m = n.getMonth(); render(); break; }
      case 'calplan': addForm('plan', { date: cal.sel || C.ymd(d) }); break;
      case 'autocover': autoCover(it, b); break;
      case 'rdel': { const rid = b.dataset.id; const it0 = state.items.find(x => x.id === rid); if (!it0) break; confirmDel(it0.title, () => { const ix = state.items.findIndex(x => x.id === rid); if (ix < 0) return; const snap = state.items[ix]; const logs = state.log.filter(l => l.id === rid); state.items.splice(ix, 1); state.log = state.log.filter(l => l.id !== rid); addTombstone('item', rid); save(); render(); toastUndo('تم الحذف', () => { state.items.splice(Math.min(ix, state.items.length), 0, snap); state.log.push(...logs); state.settings._tombstones = tombstones().filter(x => !(x.kind === 'item' && x.id === rid)); save(); render(); }); }); break; }
      case 'redit': editSheet(b.dataset.id); break;
      case 'rsave': saveEdit(b.dataset.id); break;
      case 'lang': setLang(b.dataset.v); break;
      case 'tpl': useTpl(+b.dataset.i); break;
      case 'tpls': tplSheet(); break;
      case 'dlraw': { try { const raw = localStorage.getItem(KEY + '_corrupt') || localStorage.getItem(KEY + '_dropped'); if (raw) dlText('mutabeti-recovered-' + C.ymd(now()) + '.json', raw, 'application/json'); else toast('مفيش نسخة محفوظة'); } catch (e) { toast('تعذّر قراءة النسخة'); } break; }
      case 'dismissraw': loadInfo.corrupt = false; loadInfo.dropped = 0; render(); break;
      case 'restoreprev': { try { const raw = localStorage.getItem(KEY + '_prev'); if (raw) doImport(raw); } catch (e) { } break; }
      case 'snaprest': { snapRestore(+(b.dataset.i || 0)); break; }
      case 'importConfirm': confirmImport(); break;
      case 'importdone': closeSheet(); go('#/'); break;
      case 'importCancel': pendingImport = null; closeSheet(); break;
      case 'reloadapp': location.reload(); break;
      case 'snooze': state.settings.bkSnooze = Date.now() + 864e5; save(); render(); break;
      case 'gedit': goalSheet(b.dataset.id); break;
      case 'gsave': goalSave(b.dataset.id); break;
      case 'gdel': { const id = b.dataset.id; const g0 = goalsList().find(x => x.id === id); confirmDel(g0 ? g0.title : '', () => { state.settings.goals = goalsList().filter(x => x.id !== id); pendingDel = null; save(); toast('تم الحذف'); render(); }); break; }
      case 'rng': state.settings.rng = b.dataset.v; state.settings.roff = 0; save(); render(); break;
      case 'roff': state.settings.roff = +b.dataset.v === 0 ? 0 : (state.settings.roff || 0) + (+b.dataset.v); save(); render(); break;
      case 'ypn': yp.y = String(+(yp.y || now().getFullYear()) + (+b.dataset.v)); render(); break;
      case 'yplan': planSheet(); break;
      case 'ypsave': { const y = yp.y || String(now().getFullYear()); document.querySelectorAll('#sheet .ypc:checked').forEach(x => { const t = find(x.value); if (t) t.py = y; }); save(); closeSheet(); toast('تمت الإضافة'); render(); break; }
      case 'ypdel': if (it) { delete it.py; save(); render(); } break;
      case 'tsort': tf.sort = b.dataset.v; render(); break;
      case 'tfreq': tf.freq = b.dataset.v; render(); break;
      case 'tcat': tf.cat = b.dataset.v; render(); break;
      case 'ctype': qs[b.dataset.k] = Object.assign(qs[b.dataset.k] || {}, { t: b.dataset.v, st: 'all' }); render(); break;
      case 'cst': qs[b.dataset.k] = Object.assign(qs[b.dataset.k] || {}, { st: b.dataset.v }); render(); break;
      case 'view': state.settings.views = state.settings.views || {}; state.settings.views[b.dataset.t] = b.dataset.v; save(); render(); break;
      case 'add': b.dataset.t ? addForm(b.dataset.t) : addChooser(); break;
      case 'create': create(b.dataset.t); break;
      case 'closesheet': { const hr = b.tagName === 'A' && b.getAttribute('href'); if (hr && hr[0] === '#') { e.preventDefault(); closeSheet(); go(hr); } else closeSheet(); break; }
      case 'cmdadd': closeSheet(); addForm(b.dataset.t); break;
      case 'coverurl': coverUrlForm(id); break;
      case 'coversave': { const v = $('#curl').value.trim(); if (!/^https?:\/\//i.test(v)) { toast('الرابط لازم يبدأ بـ http'); break; } it.cover = v; save(); closeSheet(); render(); break; }
      case 'coverrm': delete it.cover; save(); render(); break;
      case 'del': { const it0 = state.items.find(x => x.id === id); if (!it0) break; confirmDel(it0.title, () => { const ix = state.items.findIndex(x => x.id === id); if (ix < 0) return; const snap = state.items[ix]; const logs = state.log.filter(l => l.id === id); state.items.splice(ix, 1); state.log = state.log.filter(l => l.id !== id); addTombstone('item', id); save(); go('#/'); toastUndo('تم الحذف', () => { state.items.splice(Math.min(ix, state.items.length), 0, snap); state.log.push(...logs); state.settings._tombstones = tombstones().filter(x => !(x.kind === 'item' && x.id === id)); save(); go('#/item/' + id); }); }); break; }
      case 'catadd': catAdd(b.dataset.g); break;
      case 'catdel': { const g = b.dataset.g; const nm = catList(g)[+b.dataset.i]; confirmDel(nm || '', () => { const l = catList(g).slice(); l.splice(+b.dataset.i, 1); setCats(g, l); }); break; }
      case 'catreset': setCats(b.dataset.g, null); toast('رجعت القائمة الأصلية'); break;
      case 'accent': applyAccent(b.dataset.v, true); render(); break;
      case 'theme': if (b.dataset.v === 'auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', b.dataset.v); try { localStorage.setItem(KEY + '_theme', b.dataset.v); } catch (e) { } if (window.dsApply) window.dsApply(); syncThemeColor(); render(); break;
      case 'export': exportJson(); markBackup(); break;
      case 'saveretry': save(); if (!saveFailed) toast(X('اتحفظ خلاص', 'Saved now')); break;
      case 'showjson': $('#jsonbox').innerHTML = `<textarea id="jtxt" rows="6" dir="ltr" style="margin-top:8px"></textarea><div class="big-btns"><button class="btn" data-act="copyjson">نسخ</button><button class="btn pri" data-act="importtxt">استيراد من النص</button></div>`; $('#jtxt').value = JSON.stringify(state); break;
      case 'copyjson': $('#jtxt').select(); try { document.execCommand('copy'); toast('تم النسخ'); } catch (e) { toast('حدد النص وانسخه'); } break;
      case 'importtxt': doImport($('#jtxt').value); break;
      case 'demo': demo(); break;
      case 'wipe':
        if (b.dataset.sure) { rvForget(); rvMarkReplace(); state = { v: 2, items: [], log: [], settings: { name: '', views: {} } }; save(); toast('تم المسح'); go('#/'); }
        else { b.dataset.sure = '1'; b.textContent = wipeSignedIn() ? 'هيمسح السحابة وكل أجهزتك. اضغط تاني للتأكيد' : 'اضغط تاني للتأكيد'; }
        break;
    }
  });
  const CMD_ITEMS = [
    ['#/','🏠','الرئيسية'],['#/tasks','✅','المهام'],['#/day','🕒','جدول اليوم'],['#/habits','🔁','العادات'],['#/books','📚','الكتب'],['#/learning','🎓','التعلّم والكورسات'],['#/movies','🎬','الأفلام'],['#/plans','🗺️','الخطط'],['#/calendar','📅','التقويم'],['#/money','💰','المصاريف'],['#/inbox','📥','صندوق الوارد'],['#/review','📝','المراجعة الأسبوعية'],['#/goals','🎯','أهداف السنة'],['#/report','📈','التقرير الشهري'],['#/settings','⚙️','الإعدادات'],[null,'＋','إضافة مهمة','task'],[null,'📚','إضافة كتاب','book'],[null,'🎓','إضافة كورس','playlist']
  ];
  function commandPalette() {
    sheet(`<h3>⌘ لوحة الأوامر</h3><p class="muted">ابحث عن صفحة أو إجراء بسرعة</p><input id="cmdq" type="search" placeholder="اكتب اسم الصفحة أو الإجراء…" autocomplete="off"><div id="cmdresults" class="box list" style="margin-top:10px"></div><div class="muted" style="margin-top:8px">اختصار لوحة المفاتيح: Ctrl + K أو ⌘ + K</div>`);
    const renderCmd = () => { const q = ($('#cmdq').value || '').trim().toLowerCase(); const found = CMD_ITEMS.filter(x => !q || (x[1] + ' ' + x[2]).toLowerCase().includes(q)); $('#cmdresults').innerHTML = found.map(x => x[0] ? `<a class="row" href="${x[0]}" data-act="closesheet"><b>${x[1]}</b><span class="t">${esc(x[2])}</span><span class="muted">فتح ←</span></a>` : `<button class="row" style="width:100%;text-align:right" data-act="cmdadd" data-t="${x[3]}"><b>${x[1]}</b><span class="t">${esc(x[2])}</span><span class="muted">إضافة ←</span></button>`).join('') || '<div class="empty">مفيش نتائج</div>'; };
    renderCmd(); $('#cmdq').addEventListener('input', renderCmd); setTimeout(() => $('#cmdq') && $('#cmdq').focus(), 40);
  }
  function setCats(g, l) { state.settings.cats = state.settings.cats || {}; if (l) state.settings.cats[g] = l; else delete state.settings.cats[g]; save(); render(); }
  function catAdd(g) { const el = $('#newcat-' + g); const v = el && el.value.trim(); if (!v) return; const l = catList(g).slice(); if (l.includes(v)) { toast('التصنيف موجود'); return; } l.push(v); delete ckeep['newcat-' + g]; setCats(g, l); }
  document.addEventListener('change', e => {
    if (e.target && e.target.dataset && e.target.dataset.enDay) {
      const p = enPlanState(), k = e.target.dataset.enDay;
      if (!['w','l','s','r'].includes(k)) return;
      if (!p.start) p.start = C.ymd(now());
      const d = C.ymd(now()), rec = p.days[d] || {};
      rec[k] = e.target.checked ? 1 : 0; rec['_u' + k] = Date.now(); rec._u = Math.max(rec._u || 0, rec['_u' + k]);
      p.days[d] = rec; save(); render(); return;
    }
    if (e.target && e.target.dataset && e.target.dataset.enTest != null) {
      const p = enPlanState(), w = String(Math.max(1, Math.min(12, Number(e.target.dataset.enTest) || 1))), raw = e.target.value.trim();
      if (raw !== '' && (!/^\d+$/.test(raw) || Number(raw) < 0 || Number(raw) > 15)) { delete fkeep['en|' + w]; e.target.value = p.tests[w] && p.tests[w].score != null ? p.tests[w].score : ''; toast(X('الدرجة لازم تكون من 0 إلى 15','Score must be from 0 to 15')); return; }
      const score = raw === '' ? null : Number(raw);
      delete fkeep['en|' + w];
      p.tests[w] = { score, _u: Date.now() }; save(); toast(X('تم حفظ الدرجة','Score saved')); return;
    }
    if (e.target.id === 'day-date') { const iso = dateVal(e.target); if (iso === null) return; if (iso) { dayViewDate = iso; render(); } return; }
    if (e.target.dataset && e.target.dataset.subtaskEdit) { const it0 = find(e.target.dataset.id), st = it0 && (it0.subtasks || []).find(x => x.id === e.target.dataset.subtaskEdit), v = e.target.value.trim(); if (st && v) { st.t = v.slice(0,500); st.updated = Date.now(); save(); } else if (st) { e.target.value = st.t; toast('اكتب اسم المهمة الفرعية'); } return; }
    if (e.target.dataset && e.target.dataset.fsel) { const d = e.target.dataset, v = e.target.value, q0 = qs[d.k] || {}; if (d.fsel === 'ctype') qs[d.k] = Object.assign(q0, { t: v, st: 'all' }); else if (d.fsel === 'cst') qs[d.k] = Object.assign(q0, { st: v }); else if (d.fsel === 'cgn') qs[d.k] = Object.assign(q0, { g: v }); else if (d.fsel === 'cpl') qs[d.k] = Object.assign(q0, { pl: v }); else if (d.fsel === 'tsort') { tf.sort = v; tf.page = 1; } else if (d.fsel === 'tfreq') { tf.freq = v; tf.page = 1; } else if (d.fsel === 'tcat') { tf.cat = v; tf.page = 1; } else if (d.fsel === 'mxtab') mx.tab = v; else if (d.fsel === 'iper') mx.ip = +v; else if (d.fsel === 'isort') mx.is = v; render(); return; }
    if (e.target.dataset && e.target.dataset.te != null && e.target.dataset.id) {
      const it0 = find(e.target.dataset.id); const v0 = e.target.value.trim();
      if (it0 && it0.todos && it0.todos[+e.target.dataset.te]) { if (v0) { it0.todos[+e.target.dataset.te].t = v0; save(); toast('تم التعديل'); } render(); } return;
    }
    if (e.target.dataset && e.target.dataset.cr) {
      const [g, ix] = e.target.dataset.cr.split('|'); const l = catList(g).slice(); const old = l[+ix]; const nv = e.target.value.trim();
      if (!nv || nv === old) { render(); return; } if (l.includes(nv)) { toast('التصنيف موجود'); render(); return; }
      l[+ix] = nv; { const fld = g === 'platform' ? 'platform' : 'genre', gg = g === 'platform' ? 'course' : g; state.items.forEach(it => { if (catGroup(it.type) === gg && it[fld] === old) it[fld] = nv; }); } setCats(g, l); toast('تم التعديل'); return;
    }
    const el = e.target; const k = el.dataset && el.dataset.f; if (!k || el.dataset.new) return;
    const id = location.hash.split('/')[2]; const it = find(id); if (!it) return;
    delete fkeep['f|' + id + '|' + k];
    const f = T[it.type].fields.find(x => x[0] === k);
    let v = el.value; if (f && f[2] === 'date') { const iso = dateVal(el); if (iso === null) { toast('التاريخ لازم يكون يوم/شهر/سنة'); return; } v = iso; } if (f && (f[2] === 'num')) v = C.num(v); if (k === 'rating') v = C.num(v);
    if (it.type === 'task' && (k === 'startTime' || k === 'durationMin') && (el.value === '' || (k === 'durationMin' && (!(v > 0) || v > 1440)))) { delete it[k]; addTombstone(k === 'startTime' ? 'taskField_startTime' : 'taskField_durationMin', it.id); save(); render(); return; }
    if (it.type === 'task' && k === 'startTime' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(String(v))) { delete it[k]; save(); render(); return; }
    if (k === 'title') { v = v.replace(/\s+/g, ' ').trim(); if (!v) { el.value = it.title; toast('العنوان مينفعش يبقى فاضي'); return; } }
    it[k] = v;
    if (it.type === 'task' && k === 'startTime') removeTombstone('taskField_startTime', it.id);
    if (it.type === 'task' && k === 'durationMin') removeTombstone('taskField_durationMin', it.id);
    if (['book','playlist','cert'].includes(it.type) && k === 'weeklyEstimateMin') { if (!(v >= 1 && v <= 1000000)) { const had = it.weeklyEstimateMin != null; delete it.weeklyEstimateMin; if (had) addTombstone('itemField_weeklyEstimateMin', it.id); save(); render(); return; } removeTombstone('itemField_weeklyEstimateMin', it.id); }
    if (it.type === 'playlist' && k === 'cs' && v === 'done' && C.num(it.total) > 0) it.watched = C.num(it.total);
    if (it.type === 'playlist' && k === 'cs' && v === 'new') it.watched = 0;
    if ((k === 'cs' && v !== 'new') || (k === 'status' && it.type === 'cert' && v !== 'planned')) { if (!it.sdate) it.sdate = C.ymd(now()); }
    if (it.type === 'task' && k === 'freq' && v !== 'once') delete it.due;
    if (it.type === 'book' && k === 'read' && C.num(it.pages) > 0 && C.num(v) >= C.num(it.pages)) it.status = 'done';
    if (it.type === 'book' && k === 'read' && it.status === 'done' && C.num(it.pages) > 0 && C.num(v) < C.num(it.pages)) it.status = 'reading';
    if (it.type === 'book' && it.status === 'done' && !C.num(it.rating)) setTimeout(() => toast('خلصته! قيّمه ⭐ من حقل التقييم'), 60);
    save(); render();
  });
  document.addEventListener('input', e => {
    const el = e.target;
    if (el.id === 'notes') { const it = find(el.dataset.id); if (it) { it.notes = el.value; clearTimeout(window.__nt); window.__nt = setTimeout(save, 300); } }
    if (el.id === 'tq') { tf.q = el.value; tf.page = 1; debounceSearch('tasks', updateTaskResults); }
    // The picked date is answered at once, not on a timer: a delayed redraw would leave the previous day's rows on
    // screen while the tick handler already answers for the new day, so a tick landing in that window would toggle
    // the wrong day's completion.
    if (el.id === 'tdaydate') { tf.dayDate = el.value; tf.day = 'custom'; tf.page = 1; updateTaskResults(); }
    if (el.id === 'cq') { const k = el.dataset.k; qs[k] = Object.assign(qs[k] || {}, { q: el.value }); debounceSearch('collection-' + k, () => updateCollectionResults(k)); }
    if (el.id === 'gq') { debounceSearch('global', () => { const q = el.value.trim().toLowerCase(); const box = $('#gres'); if (!box) return; if (!q) { box.innerHTML = ''; return; } const r = state.items.filter(i => (i.title + ' ' + (i.author || '') + ' ' + (i.code || '') + ' ' + (i.cat || '') + ' ' + (i.notes || '') + ' ' + (i.subtasks || []).map(x => x.t).join(' ') + ' ' + (i.linkedNotes || []).map(x => x.text).join(' ')).toLowerCase().includes(q)).slice(0, 8); const xr = mxSearch(q); box.innerHTML = `<div class="box list" style="margin-top:8px">${r.length || xr ? r.map(rowItem).join('') + xr : '<div class="empty">مفيش نتائج</div>'}</div>`; }); }
    if (el.id === 'sname') { state.settings.name = el.value; save(); }
  });
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); commandPalette(); return; }
    if (e.key === 'Enter' && e.target.id === 'newtodo') { const id = location.hash.split('/')[2]; const it = find(id); const v = e.target.value.trim(); if (it && v) { it.todos = it.todos || []; it.todos.push({ t: v, d: false }); save(); render(); $('#newtodo').focus(); } }
    if (e.key === 'Enter' && e.target.id === 'new-subtask') { e.preventDefault(); const id = location.hash.split('/')[2], it = find(id), v = e.target.value.trim(); if (it && v) { it.subtasks = Array.isArray(it.subtasks) ? it.subtasks : []; it.subtasks.push({ id: uid(), t: v.slice(0,500), done: false, updated: Date.now() }); save(); render(); $('#new-subtask').focus(); } }
    if (e.key === 'Enter' && e.target.id && e.target.id.startsWith('newcat-')) catAdd(e.target.id.slice(7));
    if (e.key === 'Enter' && e.target.id === 'qat') quickAdd();
    if (e.key === 'Enter' && (e.target.id === 'inbox-input' || e.target.id === 'inbox-quick')) { e.preventDefault(); const b = e.target.id === 'inbox-quick' ? document.querySelector('[data-act=\"inboxAddQuick\"]') : document.querySelector('[data-act=\"inboxAdd\"]'); if (b) b.click(); }
    if (e.key === 'Enter' && e.target.id === 'qah') quickAddHabit();
    if (e.key === 'Enter' && e.target.id === 'newquote') { const id2 = location.hash.split('/')[2]; const it2 = find(id2); const v2 = e.target.value.trim(); if (it2 && v2) { it2.quotes = it2.quotes || []; it2.quotes.push({ t: v2 }); save(); render(); } }
    if (e.key === 'Enter' && e.target.id === 'f-title') { const b = $('#sheet [data-act=create]'); if (b) create(b.dataset.t); }
    if (e.key === 'Escape') closeSheet();
  });
  window.addEventListener('hashchange', render);
  $('#menubtn').onclick = () => document.body.classList.toggle('menu');
  $('#scrim').onclick = () => document.body.classList.remove('menu');
  $('#topadd').onclick = () => addChooser();
  $('#cmdbtn').onclick = () => commandPalette();
  try { const th = localStorage.getItem(KEY + '_theme'); if (th && th !== 'auto') document.documentElement.setAttribute('data-theme', th); } catch (e) { }
  if (state.settings.lang === 'en') setLang('en', true);
  try { applyAccent(localStorage.getItem(KEY + '_accent') || 'green', false); } catch (e) { }
  try { if (history.state && history.state.sabeeliSheet) history.replaceState(null, ''); } catch (e) { }
  window.addEventListener('popstate', () => { if (sheetBack > 0) { sheetBack--; if (sheetBack === 0) flushGo(); return; } const sh = $('#sheet'); if (sh) { sh.__hist = false; closeSheet(); } });
  syncThemeColor(); try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', syncThemeColor); } catch (e) { }
  pwaInit();
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { }
  // Another tab changed the data while this one has a form open: the state is already the newer one, the screen is not.
  // Say so plainly instead of leaving him looking at stale numbers, and catch up as soon as the form closes.
  let extStale = false;
  // A replacement the marker handler has already accounted for is still in flight for the KEY handler that follows,
  // so it is remembered here until that handler reads it, or for a moment when no KEY event is written at all.
  let rvReplacedPending = false, rvPendT = null;
  function extBar(show) {
    let b = document.getElementById('extbar');
    if (!show) { if (b) b.remove(); return; }
    if (b) return;
    b = document.createElement('div'); b.id = 'extbar'; b.className = 'extbar'; b.setAttribute('role', 'status');
    const sp = document.createElement('span'); sp.textContent = X('البيانات اتغيّرت في تاب تاني', 'Data changed in another tab');
    const bt = document.createElement('button'); bt.type = 'button'; bt.textContent = X('تحديث', 'Refresh');
    bt.onclick = () => { extStale = false; extBar(false); try { render(); } catch (e) { } };
    b.appendChild(sp); b.appendChild(bt); document.body.appendChild(b);
  }
  function extCheck() { if (!extStale) return; extStale = false; extBar(false); try { render(); } catch (e) { } }
  window.addEventListener('storage', ev => {
    if (ev.key !== KEY || !ev.newValue) return;
    try {
      const v = C.validate(JSON.parse(ev.newValue)); if (!v) return;
      const replaced = rvTakeReplace() || rvReplacedPending;
      rvReplacedPending = false; clearTimeout(rvPendT);
      if (replaced) rvForget();
      state = v; dataRevision++; summaryCache.clear(); const ae = document.activeElement;
      // A replacement also redraws the screen even if a field had the caret: the data it was showing is gone, so
      // leaving the old text there would be a form that no longer belongs to anything.
      if (replaced || (!$('#sheet') && !(ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)))) { extStale = false; extBar(false); render(); }
      else { extStale = true; extBar(true); }
    } catch (e) { }
  });
  // A replacement whose state happens to equal this tab's saved bytes writes no KEY event at all, because setItem
  // does not broadcast an unchanged value. The marker is a signal in its own right, so it drops the drafts here and
  // is accounted for at once: left pending, the next ordinary save would consume it and delete a draft typed after
  // the replacement. The form already on screen is put back to the saved text in place, so what he types next is a
  // draft again instead of text that Save would throw away. It does not render: the KEY event that carries the
  // replacement follows this one, and a redraw from here would run against the state this tab still holds and could
  // save that old-derived state over it. That KEY event is still told a replacement is in flight, so it redraws even
  // when a field has the caret.
  window.addEventListener('storage', ev => {
    if (ev.key !== KEY + '_replaced' || !ev.newValue) return;
    try {
      if (rvTakeReplace()) {
        rvResetForm();
        rvReplacedPending = true; clearTimeout(rvPendT); rvPendT = setTimeout(() => { rvReplacedPending = false; }, 500);
      }
    } catch (e) { }
  });
  // Another tab signed in or out: follow it here instead of keeping a stale session until reload.
  window.addEventListener('storage', ev => {
    if (ev.key !== SKEY) return;
    let s = null; try { s = JSON.parse(ev.newValue || 'null'); } catch (e) { }
    const next = s && s.rt && s.at ? s : null; sbSess = next;
    const scr = document.getElementById('authscr');
    if (!next) { if (!scr) showAuth(); return; }
    if (scr) { unmountAuth(); scr.remove(); if (!document.getElementById('lock')) document.body.classList.remove('locked'); }
    const ae = document.activeElement;
    if (!$('#sheet') && !(ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName))) render();
  });
  window.addEventListener('pagehide', () => { clearTimeout(window.__nt); save(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { clearTimeout(window.__nt); save(); } });
  document.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target && e.target.matches && e.target.matches('tr[data-href]')) { location.hash = e.target.dataset.href; return; }
    if (e.key !== 'Tab') return; const sh = $('#sheet'); if (!sh) return;
    const f = [...sh.querySelectorAll('button,input,select,textarea,a[href],[tabindex]:not([tabindex="-1"])')].filter(x => !x.disabled && x.offsetParent !== null); if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (!sh.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
  // ---------- cloud sync (Supabase) ----------
  const SBU = 'https://vflpbpjxxpyqobksabde.supabase.co', SBK = 'sb_publishable_SfXmk38uQDNN2m5FwP2dtg_uRIkcdL0';
  const SKEY = KEY + '_sb', MKEY = KEY + '_sbmeta';
  let sbSess = null, sbMeta = { rev: 0, uid: null, dirty: false, last: 0 }, sbBusy = false, sbRetryPending = false, sbMsg = '', sbT = null, sbVer = 0, sbSent = '';
  let sbTokWhy = '';
  try { sbSess = JSON.parse(localStorage.getItem(SKEY) || 'null'); } catch (e) { }
  try { sbMeta = Object.assign(sbMeta, JSON.parse(localStorage.getItem(MKEY) || 'null') || {}); } catch (e) { }
  const sbSaveMeta = () => { try { localStorage.setItem(MKEY, JSON.stringify(sbMeta)); } catch (e) { } };
  const wipeSignedIn = () => { try { return !!sbSess; } catch (e) { return false; } };
  const sbSaveSess = () => { try { if (sbSess) localStorage.setItem(SKEY, JSON.stringify(sbSess)); else localStorage.removeItem(SKEY); } catch (e) { } };
  const sbJson = () => { const s = Object.assign({}, state); delete s.fresh; return JSON.stringify(s); };
  async function sbFetch(path, opt) {
    opt = opt || {};
    const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 20000);
    try {
      const r = await fetch(SBU + path, Object.assign({ cache: 'no-store' }, opt, { signal: ac.signal, headers: Object.assign({ apikey: SBK, 'Content-Type': 'application/json' }, opt.headers || {}) }));
      const ct = r.headers.get('content-type') || '';
      if (!ct.includes('json')) throw new Error('net');
      let j = null; try { j = await r.json(); } catch (e) { }
      if (ac.signal.aborted) throw new Error('net');
      return { ok: r.ok, status: r.status, json: j };
    } catch (e) { if (e && e.name === 'AbortError') throw new Error('net'); throw e; }
    finally { clearTimeout(tm); }
  }
  function sbSetSess(j) { sbSess = { at: j.access_token, rt: j.refresh_token, exp: Date.now() + (j.expires_in || 3600) * 1000, uid: j.user && j.user.id, email: j.user && j.user.email }; sbSaveSess(); }
  // another tab may have refreshed the (single-use) refresh token already: read what it saved before using or burning ours
  function sbStored() { try { const x = JSON.parse(localStorage.getItem(SKEY) || 'null'); return x && typeof x.rt === 'string' && sbSess && x.uid === sbSess.uid ? x : null; } catch (e) { return null; } }
  async function sbToken(again) {
    if (!sbSess) return null;
    if (Date.now() > sbSess.exp - 60000) {
      const st = sbStored();
      if (st && st.rt !== sbSess.rt) { sbSess = st; if (Date.now() <= sbSess.exp - 60000) return sbSess.at; }
      const usedRt = sbSess.rt;
      const r = await sbFetch('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: JSON.stringify({ refresh_token: usedRt }) });
      if (r.ok && r.json && r.json.access_token) { sbSetSess(r.json); sbTokWhy = ''; }
      else if (r.status === 400 || r.status === 401) {
        const st2 = sbStored();
        if (st2 && st2.rt !== usedRt && !again) { sbSess = st2; return sbToken(true); } // the other tab won the race: use its session instead of signing out
        sbTokWhy = r.status === 400 ? 'rev' : 'out';
        sbSess = null; sbSaveSess(); return null;
      }
      else throw new Error('netx');
    }
    return sbSess.at;
  }
  function tombstones() { state.settings = state.settings || {}; return Array.isArray(state.settings._tombstones) ? state.settings._tombstones : (state.settings._tombstones = []); }
  // Tombstones stop a deleted row coming back from another device's copy, but they are carried in every full sync,
  // so they are trimmed: entries older than the window go, and the list keeps only the newest TOMB_MAX.
  // The trade-off is deliberate: a device that stays offline longer than TOMB_DAYS could bring back a delete.
  const TOMB_DAYS = 90, TOMB_MAX = 400;
  function pruneTombstones() {
    const a = tombstones(); if (a.length < 2) return;
    const cut = Date.now() - TOMB_DAYS * 864e5;
    let keep = a.filter(x => x && x.kind && x.id && (!x.at || x.at >= cut));
    if (keep.length > TOMB_MAX) keep = keep.slice().sort((p, q) => (q.at || 0) - (p.at || 0)).slice(0, TOMB_MAX);
    if (keep.length !== a.length) state.settings._tombstones = keep;
  }
  function addTombstone(kind, id) { if (!id) return; const a = tombstones(); if (!a.some(x => x && x.kind === kind && x.id === id)) a.push({ kind, id, at: Date.now() }); }
  function removeTombstone(kind, id) { state.settings._tombstones = tombstones().filter(x => !(x && x.kind === kind && x.id === id)); }
  function applyTombstones(data) {
    const s = data.settings || {}, ts = Array.isArray(s._tombstones) ? s._tombstones : [];
    const dead = new Set(ts.filter(x => x && typeof x.kind === 'string' && typeof x.id === 'string').map(x => x.kind + '|' + x.id));
    data.items = (data.items || []).filter(x => !dead.has('item|' + x.id));
    data.items.forEach(x => {
      if (Array.isArray(x.subtasks)) x.subtasks = x.subtasks.filter(n => !dead.has('subtask|' + n.id));
      if (Array.isArray(x.linkedNotes)) x.linkedNotes = x.linkedNotes.filter(n => !dead.has('linkedNote|' + n.id));
      if (dead.has('taskField_startTime|' + x.id)) delete x.startTime;
      if (dead.has('taskField_durationMin|' + x.id)) delete x.durationMin;
      if (dead.has('itemField_weeklyEstimateMin|' + x.id)) delete x.weeklyEstimateMin;
    });
    data.log = (data.log || []).filter(x => !dead.has('item|' + x.id));
    if (Array.isArray(s.inbox)) s.inbox = s.inbox.filter(x => !dead.has('inbox|' + x.id));
    if (data.exp) {
      ['tx','inc','loans','lists','fixed','errands','errTpl','savingsGoals'].forEach(k => { if (Array.isArray(data.exp[k])) data.exp[k] = data.exp[k].filter(x => !dead.has(k + '|' + x.id)); });
      (data.exp.loans || []).forEach(x => { if (Array.isArray(x.pays)) x.pays = x.pays.filter(p => !dead.has('pays|' + p.id)); });
      (data.exp.lists || []).forEach(x => { if (Array.isArray(x.items)) x.items = x.items.filter(i => !dead.has('listitems|' + i.id)); });
    }
    return data;
  }
  function sbMerge(a, b) {
    const sa = a.settings || {}, sb = b.settings || {};
    const ts = (Array.isArray(sa._tombstones) ? sa._tombstones : []).concat(Array.isArray(sb._tombstones) ? sb._tombstones : []);
    const tm = new Map(); ts.filter(x => x && typeof x.kind === 'string' && typeof x.id === 'string').forEach(x => tm.set(x.kind + '|' + x.id, x));
    const dead = new Set([...tm.values()].map(x => x.kind + '|' + x.id));
    const settings = Object.assign({}, sb, sa, { _tombstones: [...tm.values()] });
    if (Array.isArray(sa.inbox) || Array.isArray(sb.inbox)) { const im = new Map(); (sa.inbox || []).forEach(x => im.set(x.id, x)); (sb.inbox || []).forEach(x => { if (!im.has(x.id)) im.set(x.id, x); }); settings.inbox = [...im.values()].filter(x => !dead.has('inbox|' + x.id)); }
    if (sa.weeklyReviews || sb.weeklyReviews) {
      // Per week, the copy written last wins. A plain Object.assign let this device's week always beat the other's,
      // even when the other device wrote that week later.
      const wr = {}, A = sa.weeklyReviews || {}, B = sb.weeklyReviews || {};
      new Set([...Object.keys(A), ...Object.keys(B)]).forEach(k => {
        const x = A[k], y = B[k];
        if (!x) { wr[k] = y; return; }
        if (!y) { wr[k] = x; return; }
        wr[k] = (Number(x.updated) || 0) >= (Number(y.updated) || 0) ? x : y;
      });
      settings.weeklyReviews = wr;
    }
    if (Array.isArray(sa.goals) || Array.isArray(sb.goals)) {
      // goals merge per record by newest edit instead of the whole array from this device winning
      const gm = new Map();
      (sb.goals || []).forEach(g => { if (g && g.id) gm.set(g.id, g); });
      (sa.goals || []).forEach(g => { if (!g || !g.id) return; const prev = gm.get(g.id); if (!prev || utOf(g) >= utOf(prev)) gm.set(g.id, g); });
      settings.goals = [...gm.values()];
    }
    if (sa.weeklyReviews || sb.weeklyReviews) settings.weeklyReviews = Object.assign({}, sb.weeklyReviews || {}, sa.weeklyReviews || {});
    const mergeEnPlan = (left, right) => {
      if (!left && !right) return undefined;
      const x = left && typeof left === 'object' ? left : {}, y = right && typeof right === 'object' ? right : {};
      const out = { start: [x.start,y.start].filter(Boolean).sort()[0] || '', days: {}, weeks: {}, tests: {} };
      const mergeMap = (aa, bb, kind) => {
        const keys = new Set([...Object.keys(aa || {}), ...Object.keys(bb || {})]);
        keys.forEach(k => {
          const a0 = aa && aa[k], b0 = bb && bb[k];
          if (!a0) { out[kind][k] = Object.assign({}, b0); return; }
          if (!b0) { out[kind][k] = Object.assign({}, a0); return; }
          if (kind === 'days') {
            const z = {};
            ['w','l','s','r'].forEach(f => {
              const ua = Number(a0['_u'+f] || a0._u || 0), ub = Number(b0['_u'+f] || b0._u || 0);
              const pick = ub > ua ? b0 : a0;
              if (pick[f] != null) z[f] = pick[f];
              const u = Math.max(ua,ub); if (u) z['_u'+f] = u;
            });
            z._u = Math.max(Number(a0._u || 0), Number(b0._u || 0)); out[kind][k] = z;
          } else {
            out[kind][k] = Number(b0._u || 0) > Number(a0._u || 0) ? Object.assign({}, b0) : Object.assign({}, a0);
          }
        });
      };
      mergeMap(x.days,y.days,'days'); mergeMap(x.weeks,y.weeks,'weeks'); mergeMap(x.tests,y.tests,'tests');
      return out;
    };
    const ep = mergeEnPlan(sa.enPlan, sb.enPlan); if (ep) settings.enPlan = ep;
    const itemMap = new Map();
    a.items.forEach(i => itemMap.set(i.id, i));
    b.items.forEach(i => {
      const old = itemMap.get(i.id);
      if (!old) { itemMap.set(i.id, i); return; }
      // newest edit wins per record; with no edit time on either side this device keeps winning, as before
      const newer = utOf(i) > utOf(old) ? i : old, older = newer === i ? old : i;
      const mergedItem = Object.assign({}, older, newer);
      { const da = old.done, db = i.done, isM = x => x && typeof x === 'object' && !Array.isArray(x); if (isM(da) || isM(db)) mergedItem.done = Object.assign({}, isM(db) ? db : {}, isM(da) ? da : {}); } // ticks from both devices are kept
      for (const key of ['subtasks','linkedNotes']) {
        if (Array.isArray(old[key]) || Array.isArray(i[key])) {
          const cm = new Map();
          (old[key] || []).forEach(n => cm.set(n.id, n));
          (i[key] || []).forEach(n => { const prev = cm.get(n.id); if (!prev || Number(n.updated || 0) > Number(prev.updated || 0)) cm.set(n.id, n); });
          mergedItem[key] = [...cm.values()].filter(n => !dead.has((key === 'subtasks' ? 'subtask' : 'linkedNote') + '|' + n.id));
        }
      }
      itemMap.set(i.id, mergedItem);
    });
    const items = [...itemMap.values()];
    const logMap = new Map(); const logKey = l => l.sid ? 'sid|' + l.sid : l.d + '|' + l.id; a.log.forEach(l => logMap.set(logKey(l), l)); b.log.forEach(l => { const k = logKey(l); if (!logMap.has(k)) logMap.set(k, l); }); const log = [...logMap.values()];
    const merged = C.validate(Object.assign({}, b, a, { items, log, settings, exp: mergeExpense(a.exp, b.exp, settings._tombstones) }));
    return merged ? applyTombstones(merged) : null;
  }
  function mergeExpense(a, b, ts) {
    if (!a && !b) return undefined;
    const out = Object.assign({}, b || {}, a || {}), dead = new Set((ts || []).map(x => x.kind + '|' + x.id));
    ['tx','inc','loans','lists','fixed','errands','errTpl','savingsGoals'].forEach(k => {
      const aa = a && Array.isArray(a[k]) ? a[k] : [], bb = b && Array.isArray(b[k]) ? b[k] : [], seen = new Set(aa.map(x => x.id));
      out[k] = aa.concat(bb.filter(x => !seen.has(x.id))).filter(x => !dead.has(k + '|' + x.id));
    });
    if (Array.isArray(out.tx)) { const fxSeen = new Set(); out.tx = out.tx.filter(x => { if (!x || !x.fx || !x.fm) return true; const key = x.fx + '|' + x.fm; if (fxSeen.has(key)) return false; fxSeen.add(key); return true; }); } // one fixed expense per item per month, even if an older build created it twice
    ['fxskip', 'tplDone'].forEach(k => { const la = a && Array.isArray(a[k]) ? a[k] : null, lb = b && Array.isArray(b[k]) ? b[k] : null; if (la || lb) out[k] = [...new Set((la || []).concat(lb || []))]; });
    return out;
  }
  function sbApplyLocal(v) {
    state = applyTombstones(v); dataRevision++; summaryCache.clear(); try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { }
    const ae = document.activeElement;
    if (!$('#sheet') && !(ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName))) render();
  }
  const sbEmptyOf = s => !s.items.length && !(s.log && s.log.length) && !(s.settings.inbox && s.settings.inbox.length) && !(s.settings.weeklyReviews && Object.keys(s.settings.weeklyReviews).length) && !(s.settings.enPlan && (s.settings.enPlan.start || Object.keys(s.settings.enPlan.days || {}).length || Object.keys(s.settings.enPlan.weeks || {}).length || Object.keys(s.settings.enPlan.tests || {}).length)) && !(s.exp && ['inc','loans','tx','lists','fixed','errands','errTpl','savingsGoals'].some(k => Array.isArray(s.exp[k]) && s.exp[k].length));
  const sbEmpty = () => sbEmptyOf(state);
  function sbStat(t) { sbMsg = t; const el = $('#sbstat'); if (el) el.innerHTML = sbStatHtml(); }
  function sbStatKind() {
    if (sbMsg === 'busy') return 'loading';
    if (sbMsg === 'err' || sbMsg === 'newer' || sbMsg === 'out' || sbMsg === 'rev') return 'error';
    return '';
  }
  function sbStatHtml() {
    if (!sbSess && sbMsg !== 'out' && sbMsg !== 'rev') return '';
    return stateHtml(sbStatKind(), sbStatText());
  }
  function sbStatText() {
    if (!sbSess && sbMsg !== 'out' && sbMsg !== 'rev') return '';
    if (sbMsg === 'busy') return X('بيتزامن...', 'Syncing...');
    if (sbMsg === 'off') return X('مفيش نت دلوقتي. التعديلات متحفوظة على الجهاز وهتتزامن أول ما النت يرجع.', 'Offline. Changes are saved on this device and will sync when you are back online.');
    if (sbMsg === 'err') return X('حصلت مشكلة في المزامنة. التعديلات لسه على جهازك، وهنحاول تاني.', 'Sync problem. Your changes are still on this device; will retry.');
    if (sbMsg === 'newer') return X('بيانات السحابة محفوظة بنسخة أحدث من التطبيق ده. حدّث التطبيق (أغلقه وافتحه تاني). المزامنة موقوفة ولم يتم تغيير أي حاجة.', 'Cloud data was saved by a newer version of the app. Update the app (close and reopen it). Sync is paused and nothing was changed.');
    if (sbMsg === 'offx') return X('مفيش نت والجلسة محتاجة تتجدد. بياناتك على الجهاز زي ما هي، وهنحاول تاني أول ما النت يرجع.', 'No connection and the session needs to refresh. Your data is still on this device; we will try again when you are back online.');
    if (sbMsg === 'out') return X('الجلسة انتهت. بياناتك على الجهاز زي ما هي — سجّل دخول تاني عشان تتزامن.', 'Session ended. Your data is still on this device — sign in again to sync.');
    if (sbMsg === 'rev') return X('الجلسة اتلغت من السيرفر (يمكن سجّلت خروج من جهاز تاني). بياناتك على الجهاز زي ما هي — سجّل دخول تاني.', 'The session was revoked on the server (maybe you signed out on another device). Your data is still on this device — sign in again.');
    const t = sbMeta.last ? new Date(sbMeta.last).toLocaleTimeString(isEn() ? 'en-US' : 'ar-EG-u-nu-latn', { hour: '2-digit', minute: '2-digit' }) : '';
    return (sbMeta.dirty ? X('فيه تعديلات لسه متتزامنتش', 'Changes pending sync') : X('متزامن ✓', 'Synced ✓')) + (t ? ' · ' + t : '');
  }
  function syncDirty() {
    if (!sbSess) return;
    const j = sbJson(); if (j === sbSent) return;
    sbSent = j; sbMeta.dirty = true; sbVer++; sbSaveMeta();
    clearTimeout(sbT); sbT = setTimeout(sbSync, 1500);
  }
  async function sbSync() {
    if (!sbSess) return;
    if (sbBusy) { sbRetryPending = true; return; }
    sbBusy = true;
    try { await sbSyncLocked(); }
    catch (e) { }
    finally { sbBusy = false; const retry = sbRetryPending; sbRetryPending = false; if (retry && sbSess && sbMeta.dirty && navigator.onLine !== false) { clearTimeout(sbT); sbT = setTimeout(sbSync, 350); } }
  }
  // The lock covers the whole run, the account-switch question included, so a second tab, a sign-in and an
  // automatic sync can never reach that question at the same time and write twice.
  async function sbSyncLocked() {
    const accountChanged = sbMeta.uid !== sbSess.uid;
    let switchChoice = 'merge';
    if (accountChanged && !sbEmpty()) {
      const choice = await askChoice({ title: X('حساب مختلف', 'Different account'), body: X('الحساب الحالي مختلف عن آخر حساب تمت مزامنته. لا يتم أي تغيير قبل اختيارك.', 'This is a different cloud account than the last one synced. Nothing changes until you choose.'), options: [['cloud', X('استخدم بيانات السحابة واستبدل الجهاز', 'Use cloud data, replace this device')], ['merge', X('ادمج بيانات هذا الجهاز مع الحساب الجديد', 'Merge this device data into the new account')]], cancel: X('إلغاء المزامنة', 'Cancel sync') });
      if (choice === 'cloud') switchChoice = 'cloud'; else if (choice === 'merge') switchChoice = 'merge'; else { sbStat(''); return; }
    }
    if (navigator.onLine === false) { sbStat('off'); return; }
    sbStat('busy');
    try {
      for (let round = 0; round < 3; round++) {
        const tok = await sbToken(); if (!tok) { sbStat(sbTokWhy || 'out'); return; }
        const H = { Authorization: 'Bearer ' + tok };
        // cheap check first: when this device is in sync and has nothing to send, ask only for the revision number
        if (sbMeta.uid === sbSess.uid && !sbMeta.dirty && !sbEmpty()) {
          const q = await sbFetch('/rest/v1/app_state?select=rev&user_id=eq.' + sbSess.uid, { headers: H });
          if (!q.ok) throw new Error('srv');
          const r0 = q.json && q.json[0];
          if (r0 && Number(r0.rev) <= sbMeta.rev) { sbMeta.last = Date.now(); sbSaveMeta(); break; }
        }
        const g = await sbFetch('/rest/v1/app_state?select=data,rev&user_id=eq.' + sbSess.uid, { headers: H });
        if (!g.ok) throw new Error('srv');
        const row = g.json && g.json[0];
        // data written by a newer app version: never merge it through this older code or write over it
        if (row && row.data && Number(row.data.v) > 2) { sbStat('newer'); return; }
        const same = sbMeta.uid === sbSess.uid;
        if (!row) {
          if (!same && switchChoice === 'cloud' && !sbEmpty()) { const goEmpty = await confirmOverAsk({ icon: '⚠️', title: X('تأكيد', 'Confirm'), body: X('الحساب السحابي الجديد لا يحتوي على بيانات. هل تريد بدءه فارغًا ومسح بيانات هذا الجهاز؟', 'The new cloud account is empty. Start it empty and replace this device data?'), ok: X('ابدأ فارغًا', 'Start empty'), cancel: X('إلغاء', 'Cancel'), danger: true }); if (!goEmpty) { sbStat(''); return; } rvForget(); rvMarkReplace(); state = { v: 2, items: [], log: [], settings: { name: '', views: {}, _tombstones: [] } }; sbApplyLocal(state); }
          if (sbEmpty() && !same) { sbMeta = { rev: 0, uid: sbSess.uid, dirty: false, last: Date.now() }; sbSaveMeta(); sbSent = sbJson(); break; }
          try { localStorage.setItem(KEY + '_presync', JSON.stringify(state)); } catch (e) { }
          const ver = sbVer;
          const p = await sbFetch('/rest/v1/app_state', { method: 'POST', headers: Object.assign({ Prefer: 'return=representation' }, H), body: JSON.stringify({ user_id: sbSess.uid, data: JSON.parse(sbJson()), rev: 1 }) });
          if (p.status === 409) continue;
          if (!p.ok) throw new Error('srv');
          sbSent = sbJson(); sbMeta = { rev: 1, uid: sbSess.uid, dirty: ver !== sbVer, last: Date.now() }; sbSaveMeta();
          if (sbMeta.dirty) continue; break;
        }
        const remote = C.validate(row.data); if (!remote) throw new Error('srv');
        if (!same) {
          if (switchChoice === 'cloud') { rvForget(); rvMarkReplace(); sbApplyLocal(remote); sbMeta = { rev: row.rev, uid: sbSess.uid, dirty: false, last: Date.now() }; sbSent = sbJson(); sbSaveMeta(); break; }
          if (sbEmpty()) { rvForget(); rvMarkReplace(); sbApplyLocal(remote); sbMeta = { rev: row.rev, uid: sbSess.uid, dirty: false, last: Date.now() }; sbSent = sbJson(); sbSaveMeta(); break; }
          try { localStorage.setItem(KEY + '_presync', JSON.stringify(state)); } catch (e) { }
          const m = sbMerge(remote, state); if (!m) throw new Error('srv');
          sbApplyLocal(m); sbMeta = { rev: row.rev, uid: sbSess.uid, dirty: sbJson() !== JSON.stringify(row.data) && true, last: Date.now() }; sbSaveMeta();
        } else if (row.rev > sbMeta.rev) {
          if (sbMeta.dirty) { const m = sbMerge(state, remote); if (!m) throw new Error('srv'); sbApplyLocal(m); sbMeta.dirty = true; }
          else { sbApplyLocal(remote); sbSent = sbJson(); }
          sbMeta.rev = row.rev; sbMeta.last = Date.now(); sbSaveMeta();
        } else if (!sbMeta.dirty && sbEmpty() && !sbEmptyOf(remote)) {
          // local data is gone (cleared storage, corrupt load) but the cloud still has it: pull, never push the empty state over it
          sbApplyLocal(remote); sbMeta = { rev: row.rev, uid: sbSess.uid, dirty: false, last: Date.now() }; sbSent = sbJson(); sbSaveMeta(); break;
        } else if (!sbMeta.dirty) { sbMeta.last = Date.now(); sbSaveMeta(); break; }
        if (!sbMeta.dirty) break;
        const ver = sbVer, base = sbMeta.rev; const payload = sbJson();
        const u = await sbFetch('/rest/v1/app_state?user_id=eq.' + sbSess.uid + '&rev=eq.' + base, { method: 'PATCH', headers: Object.assign({ Prefer: 'return=representation' }, H), body: JSON.stringify({ data: JSON.parse(payload), rev: base + 1, updated_at: new Date().toISOString() }) });
        if (!u.ok) throw new Error('srv');
        if (!u.json || !u.json.length) continue; // someone else wrote first: pull, merge, retry
        sbSent = payload; sbMeta.rev = base + 1; sbMeta.last = Date.now(); sbMeta.dirty = ver !== sbVer; sbSaveMeta();
        if (!sbMeta.dirty) break;
      }
      sbStat('');
    } catch (e) { sbStat(navigator.onLine === false || (e && e.message === 'net') || (e && e.name === 'TypeError') ? 'off' : (e && e.message === 'netx' ? 'offx' : 'err')); }
    finally { sbBusy = false; const retry = sbRetryPending; sbRetryPending = false; if (retry && sbSess && sbMeta.dirty && navigator.onLine !== false) { clearTimeout(sbT); sbT = setTimeout(sbSync, 350); } }
  }
  async function sbLogin() {
    const em = ($('#sbem') || {}).value, pw = ($('#sbpw') || {}).value; const m = $('#sbmsg');
    if (!em || !pw) { if (m) m.textContent = X('اكتب الإيميل والباسورد', 'Enter email and password'); return; }
    if (m) m.textContent = X('بيسجّل دخول...', 'Signing in...');
    try {
      const r = await sbFetch('/auth/v1/token?grant_type=password', { method: 'POST', body: JSON.stringify({ email: em.trim(), password: pw }) });
      if (!r.ok || !r.json || !r.json.access_token) { if (m) m.textContent = X('الإيميل أو الباسورد غلط', 'Wrong email or password'); return; }
      sbSetSess(r.json); sbMsg = ''; toast(X('اتسجّل الدخول، بيتزامن...', 'Signed in, syncing...')); render(); await sbSync(); render();
    } catch (e) { if (m) m.textContent = X('مفيش اتصال بالنت', 'No internet connection'); }
  }
  async function sbLogout() {
    if (!(await confirmAsk({ icon: '🚪', title: X('خروج', 'Sign out'), body: X('هتخرج من الحساب السحابي. بياناتك هتفضل على الجهاز ده، ومش هتتزامن لحد ما تسجّل دخول تاني. تكمل؟', 'Sign out of cloud sync? Your data stays on this device but will not sync until you sign in again.'), ok: X('خروج', 'Sign out'), cancel: X('إلغاء', 'Cancel') }))) return;
    try { if (sbSess) await sbFetch('/auth/v1/logout', { method: 'POST', headers: { Authorization: 'Bearer ' + sbSess.at } }); } catch (e) { }
    sbSess = null; sbSaveSess(); sbMsg = ''; try { localStorage.removeItem(NOACCT); } catch (e) { } render(); showAuth();
  }

  const NOACCT = KEY + '_noacct';
  function showAuth() {
    if (sbSess || document.getElementById('authscr')) return; try { if (localStorage.getItem(NOACCT)) return; } catch (e) { }
    document.body.classList.add('locked');
    const d = document.createElement('div'); d.id = 'authscr'; let mode = 'in';
    const close = () => { unmountAuth(); d.remove(); if (!document.getElementById('lock')) document.body.classList.remove('locked'); };
    const paint = () => {
      const up = mode === 'up';
      if (window.React && window.ReactDOM && window.htm) {
        mountAuth(d, {
          up, title: up ? X('حساب جديد', 'Create account') : X('سجّل دخول', 'Sign in'),
          desc: X('بياناتك بتتحفظ على حسابك وتظهر على كل أجهزتك.', 'Your data is saved to your account and shows on all your devices.'),
          emailPh: X('الإيميل', 'Email'),
          pwPh: up ? X('باسورد (٨ حروف على الأقل)', 'Password (at least 8 characters)') : X('الباسورد', 'Password'),
          pw2Ph: X('أكّد الباسورد', 'Confirm password'),
          submit: up ? X('إنشاء الحساب', 'Create account') : X('تسجيل الدخول', 'Sign in'),
          modeLabel: up ? X('عندي حساب، سجّل دخول', 'I have an account, sign in') : X('مستخدم جديد؟ اعمل حساب', 'New here? Create an account'),
          skip: X('كمّل من غير حساب', 'Continue without an account')
        });
      } else d.innerHTML = `<div class="lockbox"><div style="font-size:42px">☁️</div><h2>${up ? X('حساب جديد', 'Create account') : X('سجّل دخول', 'Sign in')}</h2><p class="muted">${X('بياناتك بتتحفظ على حسابك وتظهر على كل أجهزتك.', 'Your data is saved to your account and shows on all your devices.')}</p><input id="aem" type="email" autocomplete="username" dir="ltr" placeholder="${X('الإيميل', 'Email')}"><input id="apw" type="password" autocomplete="${up ? 'new-password' : 'current-password'}" dir="ltr" placeholder="${up ? X('باسورد (٨ حروف على الأقل)', 'Password (at least 8 characters)') : X('الباسورد', 'Password')}">${up ? `<input id="apw2" type="password" autocomplete="new-password" dir="ltr" placeholder="${X('أكّد الباسورد', 'Confirm password')}">` : ''}<div id="amsg" class="muted" style="min-height:20px"></div><button class="btn pri" id="ago">${up ? X('إنشاء الحساب', 'Create account') : X('تسجيل الدخول', 'Sign in')}</button><p><button class="btn sm" id="amode">${up ? X('عندي حساب، سجّل دخول', 'I have an account, sign in') : X('مستخدم جديد؟ اعمل حساب', 'New here? Create an account')}</button></p><p><button class="btn sm" id="askip">${X('كمّل من غير حساب', 'Continue without an account')}</button></p></div>`;
      const em = d.querySelector('#aem'), pw = d.querySelector('#apw'), pw2 = d.querySelector('#apw2'), m = d.querySelector('#amsg');
      const go = async () => {
        const e1 = em.value.trim(), p1 = pw.value;
        if (!e1 || !p1) { m.textContent = X('اكتب الإيميل والباسورد', 'Enter email and password'); return; }
        if (up) { if (p1.length < 8) { m.textContent = X('الباسورد لازم ٨ حروف على الأقل', 'Password must be at least 8 characters'); return; } if (p1 !== pw2.value) { m.textContent = X('الباسوردين مش متطابقين', 'Passwords do not match'); return; } }
        m.textContent = up ? X('بيعمل الحساب...', 'Creating account...') : X('بيسجّل دخول...', 'Signing in...');
        try {
          const r = up ? await sbFetch('/auth/v1/signup', { method: 'POST', body: JSON.stringify({ email: e1, password: p1 }) }) : await sbFetch('/auth/v1/token?grant_type=password', { method: 'POST', body: JSON.stringify({ email: e1, password: p1 }) });
          if (r.ok && r.json && r.json.access_token) { sbSetSess(r.json); sbMsg = ''; close(); toast(X('اتسجّل الدخول، بيتزامن...', 'Signed in, syncing...')); render(); await sbSync(); render(); return; }
          if (up && r.ok && r.json) {
            mode = 'in'; paint(); d.querySelector('#aem').value = e1;
            const m2 = d.querySelector('#amsg');
            if (m2) {
              m2.textContent = X('بعتنالك إيميل تأكيد. افتحه واضغط على الرابط، وبعدين سجّل دخول هنا. (بص في الرسايل المزعجة لو ما لقيتهوش) لو الإيميل ما وصلش بعد ٥ دقايق، ابعت تاني.', "We sent you a confirmation email. Open it and tap the link, then sign in here. (Check spam if you cannot find it.) If it has not arrived in 5 minutes, send it again.");
              const rb = document.createElement('button'); rb.type = 'button'; rb.className = 'btn sm'; rb.id = 'aresend'; rb.textContent = X('ابعت تاني', 'Send again');
              rb.onclick = async () => {
                rb.disabled = true;
                try {
                  const rr = await sbFetch('/auth/v1/resend', { method: 'POST', body: JSON.stringify({ email: e1, type: 'signup' }) });
                  m2.textContent = rr.status === 429 ? X('محاولات كتير في وقت قصير. استنى دقيقة وحاول تاني.', 'Too many attempts in a short time. Wait a minute and try again.') : rr.ok ? X('بعتناه تاني. بص في الرسايل المزعجة.', 'Sent again. Check spam.') : X('معرفناش نبعت تاني دلوقتي. حاول بعد شوية.', 'Could not send it again now. Try again in a bit.');
                } catch (err) { m2.textContent = X('مفيش اتصال بالنت.', 'No connection.'); }
                finally { rb.disabled = false; }
              };
              m2.parentNode.insertBefore(rb, m2.nextSibling);
            }
            return;
          }
          if (up) m.textContent = r.status === 429 ? X('طلبات كتير، استنى شوية وحاول تاني', 'Too many requests, wait a bit and retry') : (r.json && /already|registered/i.test(JSON.stringify(r.json)) ? X('الإيميل ده عنده حساب، سجّل دخول', 'This email already has an account, sign in') : /password/i.test(JSON.stringify(r.json || '')) ? X('الباسورد ضعيف، جرّب باسورد أطول', 'Password too weak, try a longer one') : X('معرفناش نعمل الحساب. اتأكد من الإيميل وحاول تاني', 'Could not create the account. Check the email and retry'));
          else m.textContent = r.status === 429 ? X('محاولات كتير في وقت قصير. استنى دقيقة وحاول تاني.', 'Too many attempts in a short time. Wait a minute and try again.') : /confirm/i.test(JSON.stringify(r.json || '')) ? X('لازم تأكّد الإيميل الأول من الرسالة اللي وصلتلك', 'Please confirm your email first using the message we sent') : X('الإيميل أو الباسورد غلط', 'Wrong email or password');
        } catch (e) { m.textContent = X('مفيش اتصال بالنت. تقدر تكمّل من غير حساب.', 'No internet. You can continue without an account.'); }
      };
      d.querySelector('#ago').onclick = go; (pw2 || pw).onkeydown = e => { if (e.key === 'Enter') go(); }; em.onkeydown = e => { if (e.key === 'Enter') pw.focus(); };
      d.querySelector('#amode').onclick = () => { mode = up ? 'in' : 'up'; paint(); };
      d.querySelector('#askip').onclick = () => { try { localStorage.setItem(NOACCT, '1'); } catch (e) { } close(); };
    };
    paint(); document.body.appendChild(d);
    if (sbTokWhy === 'out' || sbTokWhy === 'rev') { const am = d.querySelector('#amsg'); if (am) am.textContent = sbStatText(); }
    setTimeout(() => { const e = d.querySelector('#aem'); if (e && !document.getElementById('lock')) e.focus(); }, 80);
  }
  function cloudBox() {
    const h = `<h2>☁️ ${X('الحفظ السحابي', 'Cloud sync')}</h2><div class="box">`;
    if (sbSess) return h + `<p class="muted">${X('متصل بحساب', 'Signed in as')} <b dir="ltr">${esc(sbSess.email || '')}</b></p><div id="sbstat">${sbStatHtml()}</div><div class="big-btns"><button class="btn pri" data-sb="now">${X('زامن دلوقتي', 'Sync now')}</button><button class="btn" data-sb="out">${X('تسجيل الخروج', 'Sign out')}</button></div><div class="big-btns"><button class="btn" data-sb="hist">${X('استرجاع نسخة قديمة', 'Restore an older version')}</button></div></div>`;
    return h + `<div id="sbstat">${sbStatHtml()}</div><p class="muted">${X('سجّل دخول عشان بياناتك تتحفظ على السحابة وتظهر على كل أجهزتك. التطبيق بيفضل شغال على الجهاز حتى من غير نت.', 'Sign in to save your data in the cloud and see it on all your devices. The app keeps working on this device even offline.')}</p>
    <div class="fld"><label>${X('الإيميل', 'Email')}</label><input id="sbem" type="email" autocomplete="username" dir="ltr"></div>
    <div class="fld"><label>${X('الباسورد', 'Password')}</label><input id="sbpw" type="password" autocomplete="current-password" dir="ltr"></div>
    <div class="big-btns"><button class="btn pri" data-sb="in">${X('تسجيل الدخول', 'Sign in')}</button></div><p class="muted" id="sbmsg"></p></div>`;
  }
  // ---------- restore an older cloud version (reads the server-side history; nothing is deleted) ----------
  const histWhen = t => { try { return new Date(t).toLocaleString(isEn() ? 'en-GB' : 'ar-EG-u-nu-latn', { dateStyle: 'medium', timeStyle: 'short' }); } catch (e) { return String(t); } };
  const histSummary = v => { const e = v.exp || {}; const n = k => Array.isArray(e[k]) ? e[k].length : 0; return X(v.items.length + ' عنصر، ' + (v.log || []).length + ' سجل نشاط، ' + (n('tx') + n('inc')) + ' حركة مصاريف', v.items.length + ' items, ' + (v.log || []).length + ' activity entries, ' + (n('tx') + n('inc')) + ' expense entries'); };
  async function sbHistList() {
    if (!sbSess) return;
    const sh = sheet(`<h3>🕘 ${X('استرجاع نسخة قديمة', 'Restore an older version')}</h3>${stateHtml('loading', X('بيحمّل النسخ المحفوظة...', 'Loading saved versions...'))}`);
    try {
      const tok = await sbToken(); if (!tok) { sbStat(sbTokWhy || 'out'); closeSheet(); return; }
      const r = await sbFetch('/rest/v1/app_state_history?select=id,rev,saved_at&user_id=eq.' + sbSess.uid + '&order=id.desc&limit=40', { headers: { Authorization: 'Bearer ' + tok } });
      if (!r.ok || !Array.isArray(r.json)) throw new Error('srv');
      const rows = r.json.filter(x => x && Number.isInteger(Number(x.id)));
      const html = rows.length ? `<p class="muted">${X('اختار النسخة. هتشوف ملخصها وتأكد قبل أي تغيير.', 'Pick a version. You will see its summary and confirm before anything changes.')}</p><div class="box">${rows.map(x => `<div class="row"><div class="t"><b>${esc(histWhen(x.saved_at))}</b><span class="muted"> #${esc(String(x.rev))}</span></div><button class="btn sm" data-hid="${Number(x.id)}">${X('اختار', 'Pick')}</button></div>`).join('')}</div>` : `<p class="muted">${X('مفيش نسخ قديمة محفوظة لسه.', 'No older versions saved yet.')}</p>`;
      sheet(`<h3>🕘 ${X('استرجاع نسخة قديمة', 'Restore an older version')}</h3>${html}<div class="big-btns"><button class="btn" id="hist-x">${X('إغلاق', 'Close')}</button></div>`);
      $('#hist-x').onclick = () => closeSheet();
      document.querySelectorAll('#sheet [data-hid]').forEach(b => { b.onclick = () => sbHistPick(Number(b.dataset.hid)); });
    } catch (e) { sheet(`<h3>🕘 ${X('استرجاع نسخة قديمة', 'Restore an older version')}</h3>${stateHtml('error', X('مقدرتش أحمّل النسخ. اتأكد من النت وجرب تاني.', 'Could not load versions. Check your connection and try again.'))}<div class="big-btns"><button class="btn" id="hist-x">${X('إغلاق', 'Close')}</button></div>`); $('#hist-x').onclick = () => closeSheet(); }
  }
  async function sbHistPick(id) {
    if (!sbSess || !Number.isInteger(id)) return;
    try {
      const tok = await sbToken(); if (!tok) { sbStat(sbTokWhy || 'out'); return; }
      const r = await sbFetch('/rest/v1/app_state_history?select=data,rev,saved_at&id=eq.' + id + '&user_id=eq.' + sbSess.uid, { headers: { Authorization: 'Bearer ' + tok } });
      const row = r.ok && Array.isArray(r.json) && r.json[0];
      if (!row || !row.data || Number(row.data.v) > 2) throw new Error('bad');
      const v = C.validate(row.data); if (!v) throw new Error('bad');
      sheet(`<h3>🕘 ${X('تأكيد الاسترجاع', 'Confirm restore')}</h3><p><b>${esc(histWhen(row.saved_at))}</b></p><p>${X('النسخة دي فيها:', 'This version has:')} ${esc(histSummary(v))}</p><p>${X('نسختك الحالية فيها:', 'Your current data has:')} ${esc(histSummary(state))}</p><p class="muted">${X('هنحفظ نسختك الحالية على الجهاز قبل ما نغيّر حاجة، والنسخة الحالية على السحابة هتتحفظ في السجل برضه. التعديلات اللي اتعملت بعد النسخة دي هتتشال.', 'Your current data is saved on this device first, and the current cloud copy is kept in the history too. Changes made after this version will be removed.')}</p><div class="big-btns"><button class="btn bad" id="hist-go">${X('استرجع النسخة دي', 'Restore this version')}</button><button class="btn" id="hist-no">${X('إلغاء', 'Cancel')}</button></div>`);
      $('#hist-no').onclick = () => closeSheet();
      $('#hist-go').onclick = async () => {
        $('#hist-go').disabled = true;
        try { localStorage.setItem(KEY + '_prerestore', JSON.stringify(state)); } catch (e) { toast(X('مقدرتش أحفظ نسخة أمان، الاسترجاع اتلغى', 'Could not save a safety copy, restore cancelled')); closeSheet(); return; }
        await sbSync(); // push anything pending first so the cloud history holds your latest state
        rvForget(); rvMarkReplace(); sbApplyLocal(v); sbMeta.dirty = true; sbSaveMeta();
        closeSheet(); toast(X('اتسترجعت النسخة، بيتزامن...', 'Version restored, syncing...'));
        sbSync();
      };
    } catch (e) { toast(X('مقدرتش أفتح النسخة دي', 'Could not open that version')); }
  }
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-sb]'); if (!b) return; const a = b.dataset.sb; if (a === 'in') sbLogin(); else if (a === 'out') sbLogout(); else if (a === 'hist') sbHistList(); else if (a === 'now') { sbMeta.dirty = sbMeta.dirty || sbJson() !== sbSent; sbSync().then(() => { const el = $('#sbstat'); if (el) el.innerHTML = sbStatHtml(); }); } });
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target && e.target.id === 'sbpw') sbLogin(); });
  window.addEventListener('online', () => { sbSync(); photoFlush(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sbSync(); });
  setInterval(() => { if (!document.hidden) sbSync(); }, 60000);
  if (sbSess) { sbSent = sbMeta.dirty ? '' : sbJson(); setTimeout(sbSync, 400); }
  window.__app = { get state() { return state; }, get saveFailed() { return saveFailed; }, get lastImportReport() { return lastImportReport; },
    Core: C, Money: { fm, lineTot, itemsSum, loanLeft, r2 }, habitCells, habitVM, render, go, photoFlush, sync: sbSync, importText: doImport,
    screens: () => SCREENS.map(s => ({ route: s.route || String(s.pattern), mount: typeof s.mount, unmount: typeof s.unmount, old: typeof s.old })),
    renderDiag: () => renderDiag.slice() };
  render();
  setTimeout(() => { photoFlush(); }, 1500);
  setTimeout(() => { phSweep(); }, 4000);
  if (pinRec() && pinAway()) showLock(); else { pinTouch(); pinScheduleLock(); }
  showAuth();
})();
