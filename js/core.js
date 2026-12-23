/*CORE*/
const Core = (() => {
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);
  const noon = d => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12);
  // الأسبوع بيبدأ السبت
  const weekStart = d => { const x = noon(d); return addDays(x, -((x.getDay() + 1) % 7)); };
  // week number in the year, using the app's Saturday-start weeks: week 1 is the week that contains January 1; a week belongs to the year of its last day (Friday)
  const weekNumber = d => { const ws = weekStart(d), we = addDays(ws, 6), y = we.getFullYear(), j = weekStart(new Date(y, 0, 1, 12)); return { year: y, n: Math.round((Date.UTC(ws.getFullYear(), ws.getMonth(), ws.getDate()) - Date.UTC(j.getFullYear(), j.getMonth(), j.getDate())) / 864e5 / 7) + 1 }; };
  const daysBetween = (a, b) => Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5);
  const periodKey = (freq, d) => {
    if (freq === 'daily') return ymd(d);
    if (freq === 'weekly') return 'w' + ymd(weekStart(d));
    if (freq === 'monthly') return d.getFullYear() + '-' + pad(d.getMonth() + 1);
    if (freq === 'yearly') return String(d.getFullYear());
    return 'once';
  };
  const prevPeriod = (freq, d) => {
    if (freq === 'daily') return addDays(d, -1);
    if (freq === 'weekly') return addDays(d, -7);
    if (freq === 'monthly') return new Date(d.getFullYear(), d.getMonth() - 1, 15, 12);
    return new Date(d.getFullYear() - 1, 6, 1, 12);
  };
  const isDone = (t, d) => !!(t.done && t.done[periodKey(t.freq, d)]);
  const streak = (t, d) => {
    if (t.freq === 'once') return 0;
    let cur = noon(d), n = 0;
    if (!isDone(t, cur)) cur = prevPeriod(t.freq, cur);
    while (isDone(t, cur) && n < 5000) { n++; cur = prevPeriod(t.freq, cur); }
    return n;
  };
  // المهمة تظهر النهارده؟
  const showsToday = (t, d) => {
    if (t.type !== 'task') return false;
    if (t.freq === 'once') {
      if (t.done && t.done.once) return t.doneDate === ymd(d);
      return !t.due || t.due <= ymd(d);
    }
    if (t.freq === 'weekly' && t.wd !== undefined && t.wd !== null && t.wd !== '') return d.getDay() === +t.wd;
    return true;
  };
  const toggleTask = (state, t, d) => {
    const k = periodKey(t.freq, d), day = ymd(d);
    t.done = t.done || {};
    if (t.done[k]) {
      delete t.done[k];
      if (t.freq === 'once') delete t.doneDate;
      const i = state.log.map(l => l.id + '|' + l.k).lastIndexOf(t.id + '|' + k);
      if (i >= 0) state.log.splice(i, 1);
    } else {
      t.done[k] = day;
      if (t.freq === 'once') t.doneDate = day;
      state.log.push({ d: day, id: t.id, k });
    }
  };
  const clamp = (n, a, b) => Math.min(b, Math.max(a, Number.isFinite(n) ? n : a));
  const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
  const progress = it => {
    if (it.type === 'book') return num(it.pages) > 0 ? clamp(num(it.read) / num(it.pages), 0, 1) : (it.status === 'done' ? 1 : 0);
    if (it.type === 'playlist') return num(it.total) > 0 ? clamp(num(it.watched) / num(it.total), 0, 1) : (it.cs === 'done' ? 1 : 0);
    if (it.type === 'cert') { const l = it.todos || []; return l.length ? l.filter(x => x.d).length / l.length : (it.status === 'passed' ? 1 : 0); }
    if (it.type === 'movie') return it.status === 'watched' ? 1 : 0;
    if (it.type === 'plan') return it.status === 'done' ? 1 : 0;
    return 0;
  };
  const statusOf = it => {
    if (it.type === 'playlist') {
      const t = num(it.total), w = num(it.watched);
      if (t > 0 && w >= t) return 'done';
      if (it.cs === 'done' && !(t > 0)) return 'done';
      if (it.cs === 'paused') return 'paused';
      return (w > 0 || it.cs === 'going') ? 'going' : 'new';
    }
    return it.status || '';
  };
  const bump = (it, key, total, delta) => {
    it[key] = clamp(num(it[key]) + delta, 0, num(it[total]) > 0 ? num(it[total]) : 1e9);
  };
  const remaining = it => it.type === 'playlist' ? Math.max(0, num(it.total) - num(it.watched)) : it.type === 'book' ? Math.max(0, num(it.pages) - num(it.read)) : 0;
  const finishDate = (it, d) => {
    let pace = num(it.pace); const r = remaining(it);
    if (!(pace > 0) && it.type === 'playlist' && it.sdate && num(it.watched) > 0) pace = num(it.watched) / Math.max(1, daysBetween(parse(it.sdate), d));
    if (!(pace > 0) || r <= 0) return null;
    return ymd(addDays(d, Math.ceil(r / pace)));
  };
  const daysLeft = (dateStr, d) => dateStr ? daysBetween(noon(d), parse(dateStr)) : null;
  const topicsPerDay = (it, d) => {
    const dl = daysLeft(it.date, d); const left = (it.todos || []).filter(x => !x.d).length;
    if (dl == null || dl <= 0 || !left) return null;
    return Math.round(left / dl * 10) / 10;
  };
  // The longest streak on Home is a streak of any commitment, task or habit. Counting tasks only made the card
  // read 0 for someone whose only streak is a habit, while the Habits screen showed that same streak as 1.
  const maxStreak = (state, d) => state.items.filter(t => t.type === 'task' || t.type === 'habit').reduce((m, t) => Math.max(m, streak(t, d)), 0);
  const activity = (state, d, days) => {
    const idx = {}; state.log.forEach(l => { if (l.k !== 'p' && l.k !== 'b') idx[l.d] = (idx[l.d] || 0) + 1; });
    const out = [];
    for (let i = days - 1; i >= 0; i--) { const day = ymd(addDays(d, -i)); out.push({ d: day, n: idx[day] || 0 }); }
    return out;
  };
  const FQ = ['daily', 'weekly', 'monthly', 'yearly', 'once'];
  const fixItem = i => {
    i.todos = (Array.isArray(i.todos) ? i.todos : []).filter(x => x && typeof x === 'object').map(x => ({ t: String(x.t == null ? '' : x.t), d: !!x.d }));
    if (i.type === 'task' || i.type === 'habit') {
      if (!i.done || typeof i.done !== 'object' || Array.isArray(i.done)) i.done = {};
      if (!FQ.includes(i.freq) || (i.type === 'habit' && i.freq === 'once')) i.freq = 'daily';
    }
    if (i.notes != null && typeof i.notes !== 'string') i.notes = String(i.notes);
    if (i.quotes != null) i.quotes = Array.isArray(i.quotes) ? i.quotes.filter(x => x && typeof x === 'object').map(x => ({ t: String(x.t == null ? '' : x.t) })) : [];
    // Stage 3 additions are optional: older records remain untouched when fields are absent.
    if (i.type === 'task' && Array.isArray(i.subtasks)) i.subtasks = i.subtasks.filter(x => x && typeof x === 'object' && validId(x.id) && typeof x.t === 'string' && x.t.trim() && x.t.length <= 5000).map(x => ({ id: x.id, t: x.t, done: !!x.done, updated: Number.isFinite(Number(x.updated)) ? Number(x.updated) : 0 }));
    else if (i.type === 'task' && i.subtasks != null) delete i.subtasks;
    if (['book','playlist','cert'].includes(i.type) && Array.isArray(i.linkedNotes)) i.linkedNotes = i.linkedNotes.filter(x => x && typeof x === 'object' && validId(x.id) && typeof x.text === 'string' && x.text.trim() && x.text.length <= 10000).map(x => ({ id: x.id, text: x.text, created: validDate(x.created) ? x.created : '', updated: Number.isFinite(Number(x.updated)) ? Number(x.updated) : 0 }));
    else if (i.linkedNotes != null && !['book','playlist','cert'].includes(i.type)) delete i.linkedNotes;
    if (i.startTime != null && !/^([01]\d|2[0-3]):[0-5]\d$/.test(String(i.startTime))) delete i.startTime;
    if (i.durationMin != null) { if (!Number.isFinite(Number(i.durationMin)) || Number(i.durationMin) < 1 || Number(i.durationMin) > 1440) delete i.durationMin; else i.durationMin = Number(i.durationMin); }
    if (i.weeklyEstimateMin != null) { if (!Number.isFinite(Number(i.weeklyEstimateMin)) || Number(i.weeklyEstimateMin) < 1 || Number(i.weeklyEstimateMin) > 1000000) delete i.weeklyEstimateMin; else i.weeklyEstimateMin = Number(i.weeklyEstimateMin); }
    return i;
  };
  const validId = v => typeof v === 'string' && /^[A-Za-z0-9_-]{1,80}$/.test(v);
  const validDate = v => v == null || v === '' || v === '0000-00-00' || (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v + 'T12:00:00Z')) && new Date(v + 'T12:00:00Z').toISOString().slice(0, 10) === v);
  const safeUrl = v => v == null || v === '' || (typeof v === 'string' && ((v.length <= 2048 && /^https?:\/\//i.test(v)) || (v.length <= 8388608 && /^data:image\/(?:png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(v))));
  const validRecord = o => o && typeof o === 'object' && !Array.isArray(o) && validId(o.id);
  const validate = data => {
    if (!data || typeof data !== 'object' || Array.isArray(data) || !Array.isArray(data.items)) return null;
    const ok = ['task', 'habit', 'book', 'movie', 'playlist', 'cert', 'plan'];
    const dateKeys = ['created','due','date','sdate','edate','expiry','doneDate'];
    const numKeys = ['pages','read','pace','total','watched','rating','year','price'];
    const items = data.items.filter(i => {
      if (!validRecord(i) || !ok.includes(i.type) || typeof i.title !== 'string' || !i.title.trim()) return false;
      if (i.title.length > 500) i.title = i.title.slice(0, 500);
      dateKeys.forEach(k => { if (i[k] != null && !validDate(i[k])) delete i[k]; });
      numKeys.forEach(k => {
        if (i[k] == null || i[k] === '') return;
        if (k === 'year' && (typeof i[k] === 'string' || typeof i[k] === 'number')) { i[k] = String(i[k]).slice(0, 30); return; } // year is free text on movies ("2019-2023", Arabic digits)
        if (!Number.isFinite(Number(i[k])) || Number(i[k]) < 0 || Number(i[k]) > 1000000000) delete i[k];
      });
      ['url', 'link', 'cover'].forEach(k => { if (!safeUrl(i[k])) delete i[k]; });
      if (i.done != null && (typeof i.done !== 'object' || Array.isArray(i.done))) delete i.done;
      return true;
    }).map(fixItem);
    const settings = Object.assign({ name: '', views: {} }, data.settings && typeof data.settings === 'object' && !Array.isArray(data.settings) ? data.settings : {});
    // Optional English-learning plan is stored under settings so older app versions preserve it.
    if (settings.enPlan && typeof settings.enPlan === 'object' && !Array.isArray(settings.enPlan)) {
      const ep = settings.enPlan, clean = {};
      if (validDate(ep.start)) clean.start = ep.start;
      clean.days = {};
      if (ep.days && typeof ep.days === 'object' && !Array.isArray(ep.days)) {
        Object.keys(ep.days).slice(0, 4000).forEach(day => {
          const v = ep.days[day];
          if (!validDate(day) || !v || typeof v !== 'object' || Array.isArray(v)) return;
          const r = {};
          ['w','l','s','r'].forEach(k => { if (v[k] === 0 || v[k] === 1 || v[k] === false || v[k] === true) r[k] = v[k] ? 1 : 0; });
          ['_uw','_ul','_us','_ur','_u'].forEach(k => { if (Number.isFinite(Number(v[k])) && Number(v[k]) >= 0) r[k] = Number(v[k]); });
          if (Object.keys(r).length) clean.days[day] = r;
        });
      }
      clean.weeks = {};
      if (ep.weeks && typeof ep.weeks === 'object' && !Array.isArray(ep.weeks)) {
        Object.keys(ep.weeks).forEach(k => {
          const n = Number(k), v = ep.weeks[k];
          if (!Number.isInteger(n) || n < 1 || n > 12 || !v || typeof v !== 'object' || Array.isArray(v)) return;
          clean.weeks[n] = { done: v.done ? 1 : 0, _u: Number.isFinite(Number(v._u)) && Number(v._u) >= 0 ? Number(v._u) : 0 };
        });
      }
      clean.tests = {};
      if (ep.tests && typeof ep.tests === 'object' && !Array.isArray(ep.tests)) {
        Object.keys(ep.tests).forEach(k => {
          const n = Number(k), v = ep.tests[k];
          if (!Number.isInteger(n) || n < 1 || n > 12 || !v || typeof v !== 'object' || Array.isArray(v)) return;
          const score = v.score === null ? null : Number(v.score);
          if (score !== null && (!Number.isInteger(score) || score < 0 || score > 15)) return;
          clean.tests[n] = { score, _u: Number.isFinite(Number(v._u)) && Number(v._u) >= 0 ? Number(v._u) : 0 };
        });
      }
      settings.enPlan = clean;
    } else if (settings.enPlan != null) delete settings.enPlan;
    const log = Array.isArray(data.log) ? data.log.filter(l => l && typeof l === 'object' && validId(l.id) && validDate(l.d) && (l.k == null || typeof l.k === 'string') && (l.sid == null || validId(l.sid)) && (l.m == null || (Number.isFinite(Number(l.m)) && Number(l.m) >= 0 && Number(l.m) <= 1440)) && (l.kind == null || l.kind === 'focus' || l.kind === 'break')) : [];
    if (Array.isArray(settings._tombstones)) settings._tombstones = settings._tombstones.filter(x => x && typeof x.kind === 'string' && x.kind.length <= 32 && validId(x.id) && (x.at == null || Number.isFinite(Number(x.at))));
    let exp = data.exp && typeof data.exp === 'object' && !Array.isArray(data.exp) ? data.exp : undefined;
    if (exp) {
      exp = Object.assign({}, exp);
      if (exp.open != null) { const o = Number(exp.open); exp.open = Number.isFinite(o) && Math.abs(o) <= 1000000000000 ? o : 0; }
      if (exp.openFrom != null && !/^\d{4}-(0[1-9]|1[0-2])$/.test(String(exp.openFrom))) delete exp.openFrom;
      const arrays = ['inc','loans','tx','lists','fixed','errands','errTpl'];
      arrays.forEach(k => { if (Array.isArray(exp[k])) exp[k] = exp[k].filter(validRecord); });
      ['inc','tx','loans'].forEach(k => { if (Array.isArray(exp[k])) exp[k].forEach(x => { if (x.d == null || !validDate(x.d)) x.d = ymd(new Date()); const a = Number(x.amt); if (x.amt == null || !Number.isFinite(a) || a < 0 || a > 1000000000000) x.amt = 0; }); });
      (exp.tx || []).forEach(x => { if (Array.isArray(x.items)) x.items = x.items.filter(i => i && typeof i.n === 'string' && i.n.trim() && i.n.length <= 500 && Number.isFinite(Number(i.q == null ? 1 : i.q)) && Number(i.q == null ? 1 : i.q) > 0 && Number.isFinite(Number(i.p)) && Number(i.p) >= 0 && Number(i.p) <= 1000000000); });
      (exp.loans || []).forEach(x => { if (Array.isArray(x.pays)) x.pays = x.pays.filter(p => validRecord(p) && (p.d == null || validDate(p.d)) && Number.isFinite(Number(p.amt)) && Number(p.amt) >= 0 && Number(p.amt) <= 1000000000000); });
      // Fixed expenses and recurring errands feed the auto-generated ledger entries, so their numbers are cleaned too:
      // a fixed expense needs a usable amount, a day inside the month and a month it starts in; a template needs a positive quantity.
      (exp.fixed || []).forEach(x => { const a = Number(x.amt); x.amt = Number.isFinite(a) && a >= 0 && a <= 1000000000000 ? a : 0; const dy = Math.floor(Number(x.day)); x.day = Number.isFinite(dy) && dy >= 1 && dy <= 31 ? dy : 1; if (x.start != null && !/^\d{4}-(0[1-9]|1[0-2])$/.test(String(x.start))) delete x.start; });
      (exp.errTpl || []).forEach(x => { const q = Math.floor(Number(x.q)); x.q = Number.isFinite(q) && q >= 1 && q <= 100000 ? q : 1; const a = Number(x.amt); if (x.amt != null) x.amt = Number.isFinite(a) && a >= 0 && a <= 1000000000000 ? a : 0; });
      (exp.lists || []).forEach(x => { if (Array.isArray(x.items)) x.items = x.items.filter(i => validRecord(i) && typeof i.n === 'string' && i.n.trim() && i.n.length <= 500 && Number.isFinite(Number(i.q == null ? 1 : i.q)) && Number(i.q == null ? 1 : i.q) >= 0 && Number.isFinite(Number(i.p == null ? 0 : i.p)) && Number(i.p == null ? 0 : i.p) >= 0); });
    }
    return { v: 2, items, log, settings, exp };
  };
  return { pad, ymd, parse, addDays, weekStart, weekNumber, daysBetween, periodKey, prevPeriod, isDone, streak, showsToday, toggleTask, progress, statusOf, bump, remaining, finishDate, daysLeft, topicsPerDay, maxStreak, activity, validate, clamp, num };
})();
/*ENDCORE*/
