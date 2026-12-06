/* React: the Calendar screen (📅) rendered with React 18 via js/reactpage.js (vendored UMD + htm, no build step). Markup, attributes and behavior match the old calendar() string template exactly; all data and text are computed in app.js (calendarData) and actions still flow through the delegated data-act handlers. */
import { makePage } from './reactpage.js';

const calPg = makePage(), calH = calPg.h, calSt = calPg.st;
const calOnerr = el => { if (el) el.setAttribute('onerror', 'this.remove()'); };

function CalCover(props) {
  const it = props.it;
  return calH`<div class="cov " ref=${calSt('--g:' + it.coverGrad)}><div class="ph"><b>${it.icon}</b>${it.title}</div>${it.coverSrc ? calH`<img src=${it.coverSrc} alt="" loading="lazy" ref=${calOnerr} />` : ''}</div>`;
}

function CalSub(props) {
  const parts = props.parts || [];
  return parts.map(x => x[0] === 'stars' ? calH`<span class="stars">${'★'.repeat(x[1])}</span>` : x[1]);
}

function CalRow(props) {
  const it = props.it;
  return calH`<a class="row" href=${'#/item/' + it.id}><div ref=${calSt('width:40px;flex:none')}><${CalCover} it=${it} /></div><div class="t"><b>${it.title}</b><span class="muted"><${CalSub} parts=${it.subParts} /></span></div><span class="chip">${it.statusLabel}</span></a>`;
}

function CalCell(props) {
  const c = props.c;
  return calH`<button class=${c.cls} data-act="calsel" data-v=${c.k}>${c.day}<span class="dots">${c.dots.map((col, i) => calH`<i key=${i} ref=${calSt('background:' + col)}></i>`)}</span></button>`;
}

function CalHabitRow(props) {
  const h2 = props.h;
  return calH`<div class=${'row ' + (h2.done ? 'done' : '')}><button class=${'ck ' + (h2.done ? 'on' : '')} data-act="habtick" data-id=${h2.id} data-d=${h2.d} aria-label="تم">${h2.done ? '✓' : ''}</button><div class="t"><a href=${'#/item/' + h2.id}>${h2.title}</a></div></div>`;
}

function CalendarScreen(props) {
  const d = props.data;
  return [calH`<div class="pg-head"><div class="pg-title"><h1>التقويم</h1></div><span><button class="btn" data-act="icsExport">⬇ ICS</button> <a class="btn" href="#/day">🕒 جدول اليوم</a> <button class="btn pri" data-act="calplan">＋ خطة في اليوم المحدد</button></span></div>`,
    calH`<div class="calh"><button class="btn" data-act="calnav" data-v="-1" aria-label="الشهر اللي فات">›</button><b>${d.title}</b><button class="btn" data-act="calnav" data-v="1" aria-label="الشهر الجاي">‹</button></div>`,
    calH`<div class="cal">${d.names.map((n, i) => calH`<div class="hd" key=${i}>${n}</div>`)}${d.cells.map(c => calH`<${CalCell} key=${c.k} c=${c} />`)}</div>`,
    calH`<div class="stat2 muted">${d.legend.map(x => calH`<span key=${x.color}><i ref=${calSt('color:' + x.color)}>●</i>${x.text}</span>`)}</div>`,
    calH`<h2>${d.selTitle}</h2>`,
    calH`<div class="acts2" ref=${calSt('margin:0 0 10px')}><button class="btn sm pri" data-act="caladd" data-t="task" data-d=${d.sel}>＋ مهمة</button><button class="btn sm" data-act="caladd" data-t="plan" data-d=${d.sel}>＋ خطة</button><button class="btn sm" data-act="caladd" data-t="cert" data-d=${d.sel}>＋ امتحان</button></div>`,
    calH`<div class="box list">${d.selItems.length ? d.selItems.map(it => calH`<${CalRow} key=${it.id} it=${it} />`) : calH`<div class="empty"><b>🗓️</b>مفيش حاجة في اليوم ده</div>`}</div>`,
    d.habits.length ? [calH`<h2 key="h">🔁 عادات اليوم ده</h2>`, calH`<div class="box list" key="b">${d.habits.map(h2 => calH`<${CalHabitRow} key=${h2.id} h=${h2} />`)}</div>`] : ''];
}

export function mountCalendar(view, data) { calPg.mount(view, n => calH`<${CalendarScreen} key=${n} data=${data} />`); }

export function unmountCalendar() { calPg.unmount(); }
