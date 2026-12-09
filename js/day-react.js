/* React: the Day schedule screen (🕒) rendered with React 18 via js/reactpage.js (vendored UMD + htm, no build step). Markup, attributes and behavior match the old dayView() string template exactly; all data and text are computed in app.js (dayData) and actions still flow through the delegated data-act handlers. */
import { makePage, dmyOf } from './reactpage.js';

const dayPg = makePage(), dayH = dayPg.h, daySt = dayPg.st;

function DayRow(props) {
  const t = props.t;
  return dayH`<div class="row"><span class="chip" ref=${daySt('min-width:76px;text-align:center')}>${t.chip}</span><div class="t"><a href=${'#/item/' + t.id}><b>${t.title}</b></a><span class="muted">${t.muted}</span></div><button class=${'ck ' + (t.done ? 'on' : '')} data-act="tick" data-id=${t.id} aria-label="تم">${t.done ? '✓' : ''}</button></div>`;
}

function DayScreen(props) {
  const d = props.data;
  return [dayH`<div class="pg-head"><div class="pg-title"><h1>جدول اليوم</h1></div><button class="btn pri" data-act="dayAddTask">＋ مهمة بوقت</button></div>`,
    dayH`<div class="box"><div class="fld"><label for="day-date">اليوم</label><input id="day-date" type="text" inputmode="numeric" autocomplete="off" placeholder="dd/mm/yyyy" maxlength="10" defaultValue=${dmyOf(d.dstr)} /></div><button class="btn sm" data-act="dayToday">العودة للنهارده</button></div>`,
    dayH`<h2>${d.timedTitle}</h2>`,
    dayH`<div class="box list">${d.timed.length ? d.timed.map(t => dayH`<${DayRow} key=${t.id} t=${t} />`) : dayH`<div class="empty">مفيش مهام محددة بوقت في اليوم ده</div>`}</div>`,
    dayH`<h2>${d.untimedTitle}</h2>`,
    dayH`<div class="box list">${d.untimed.length ? d.untimed.map(t => dayH`<${DayRow} key=${t.id} t=${t} />`) : dayH`<div class="empty">كل المهام محددة بوقت أو لا توجد مهام</div>`}</div>`];
}

export function mountDay(view, data) { dayPg.mount(view, n => dayH`<${DayScreen} key=${n} data=${data} />`); }

export function unmountDay() { dayPg.unmount(); }
