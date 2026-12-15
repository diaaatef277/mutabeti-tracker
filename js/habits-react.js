/* React: the Habits screen (🔁) rendered with React 18 via js/reactpage.js (vendored UMD + htm, no build step). Markup, attributes and behavior match the old habits() string template exactly; data is computed in app.js (habitsData/habitVM) and actions still flow through the delegated data-act handlers. */
import { makePage, pageHead } from './reactpage.js';

const habPg = makePage(), habH = habPg.h;
const habSel = el => { if (el) el.setAttribute('selected', ''); };
// This file is cached on its own, so a newer app.js can sit beside an older copy of it. The marker says this row can
// draw the week day details; without it app.js draws the strip with its own template instead of letting an older copy
// drop the date and the future flag from unmarked squares.
const HAB_STRIP_VERSION = 2;
if (typeof window !== 'undefined') window.__habStrip = HAB_STRIP_VERSION;

// The strip data can arrive in three shapes, because a device can hold any mix of cached modules: week carries the
// day details ({ d, t, on, fut }); last7 carries a day object for a marked day and false for a missed one; and an app
// older than the Saturday-first week carries plain booleans. A renderer that reads an entry as a bare truthy value
// draws every day green, and one that reads .on on a boolean draws nothing, so every entry is normalised here first.
// Kept in this file, not imported: each module is cached on its own, and a newer renderer can sit beside an older
// util.js.
const habDay = x => {
  if (x && typeof x === 'object') return x;
  return { on: x === true };
};
const habCells = h => {
  const w = h && h.week;
  if (w && w.length) return w.map(habDay);
  const b = h && h.last7;
  return b ? b.map(habDay) : [];
};
if (typeof window !== 'undefined') { window.__habCells = habCells; window.__habRow = () => HabitRow; }
function HabitRow(props) {
  const h = props.h, cells = habCells(h);
  return habH`<div class=${'row' + (h.done ? ' done' : '')}><button class=${'ck' + (h.done ? ' on' : '')} data-act="tick" data-id=${h.id} aria-label="تم">${h.done ? '✓' : ''}</button><div class="t"><a href=${'#/item/' + h.id}>${h.title}</a><span class="muted">${h.muted}</span></div>${cells.length ? habH`<span class="h7">${cells.map((x, i) => habH`<i key=${i} data-d=${x.d || ''} title=${x.t || ''} class=${(x.on ? 'on' : '') + (x.fut ? ' fut' : '')}></i>`)}</span>` : ''}<span class="ra"><button class="ib2" data-act="redit" data-id=${h.id} aria-label="تعديل">✏️</button><button class="ib2" data-act="rdel" data-id=${h.id} aria-label="حذف">🗑</button></span></div>`;
}

function HabitsScreen(props) {
  const d = props.data;
  return [pageHead(habH, d.head),
    habH`<div class="qa"><input id="qah" placeholder="＋ اكتب عادة جديدة واضغط Enter" maxLength="200" /><select id="qahf" aria-label="التكرار">${d.freqOpts.map(([f, l]) => habH`<option key=${f} value=${f} ref=${f === d.qhFreq ? habSel : null}>${l}</option>`)}</select><button class="btn pri" data-act="qhadd">إضافة</button></div>`,
    d.groups.length ? d.groups.map(g => [habH`<h2 key=${g.f}>${g.title}<small class="muted">${g.counts}</small></h2>`, habH`<div class="box list mobrow" key=${g.f + 'b'}>${g.rows.map(h => habH`<${HabitRow} key=${h.id} h=${h} />`)}</div>`]) : habH`<div class="empty"><b>🔁</b>مفيش عادات لسه. اكتب عادة فوق أو اضغط +</div>`];
}

export function mountHabits(view, data) { habPg.mount(view, n => habH`<${HabitsScreen} key=${n} data=${data} />`); }

export function unmountHabits() { habPg.unmount(); }
