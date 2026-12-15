/* React: the Habits screen (🔁) rendered with React 18 via js/reactpage.js (vendored UMD + htm, no build step). Markup, attributes and behavior match the old habits() string template exactly; data is computed in app.js (habitsData/habitVM) and actions still flow through the delegated data-act handlers. */
import { makePage, pageHead } from './reactpage.js';

const habPg = makePage(), habH = habPg.h;
const habSel = el => { if (el) el.setAttribute('selected', ''); };

// The strip data arrives in two shapes, because a device can hold a new app.js beside an older cached renderer or an
// older app.js beside a newer one: week carries the day details ({ d, t, on, fut }) and last7 the plain booleans the
// older renderers read. This picks whichever arrived, so a day entry is never handed to a renderer that reads it as a
// bare truthy value, which would draw a full green week from an empty one. Kept in this file, not imported, because
// each module is cached on its own and a newer renderer can run beside an older util.js.
const habCells = h => {
  const w = h && h.week;
  if (w && w.length) return w;
  const b = h && h.last7;
  return b ? b.map(on => ({ on: !!on })) : [];
};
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
