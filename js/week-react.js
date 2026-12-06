/* React: the Week screen (📊) rendered with React 18 via js/reactpage.js (vendored UMD + htm, no build step). Markup, attributes and behavior match the old week() string template exactly; all data and text are computed in app.js (weekData) and navigation still flows through the delegated data-act handlers. */
import { makePage } from './reactpage.js';

const weekPg = makePage(), weekH = weekPg.h, weekSt = weekPg.st;

function WeekScreen(props) {
  const d = props.data;
  return [weekH`<div class="pg-head"><div class="pg-title"><h1>${d.title}</h1></div></div>`,
    weekH`<div class="week-nav"><button class="btn" data-act="weekShift" data-v="-1" aria-label=${d.prevAria}>›</button><button class="btn" data-act="weekNow">${d.nowText}</button><span class="range">${d.range}</span><button class="btn" data-act="weekShift" data-v="1" aria-label=${d.nextAria}>‹</button></div>`,
    weekH`<div class="muted">${d.weekStartText} · <b id="wknum">${d.wkText}</b></div>`,
    weekH`<div class="grid g4" ref=${weekSt('margin-top:10px')}>
     <div class="box stat"><div class="emo">✅</div><div><div class="n">${d.stats.total}</div><div class="muted">${d.statLabels[0]}</div></div></div>
     <div class="box stat"><div class="emo">🏆</div><div><div class="n" ref=${weekSt('font-size:18px')}>${d.stats.bestName}</div><div class="muted">${d.statLabels[1]} ${d.stats.bestN}</div></div></div>
     <div class="box stat"><div class="emo">⏱</div><div><div class="n">${d.stats.focus}</div><div class="muted">${d.statLabels[2]}</div></div></div>
     <div class="box stat"><div class="emo">🔁</div><div><div class="n">${d.stats.habits}</div><div class="muted">${d.statLabels[3]}</div></div></div>
    </div>`,
    weekH`<h2>${d.timelineTitle}</h2>`,
    weekH`<div class="muted">${d.timelineNote}</div>`,
    weekH`<div class="week-timeline">${d.timeline.map(day => weekH`<section class=${'wt-day' + (day.isToday ? ' today' : '')} key=${day.date}><div class="wt-head"><span>${day.head}</span><a href="#/day" data-weekday=${day.date} class="muted">${d.dayLink}</a></div><div class="wt-events">${day.events.length ? day.events.map(t => weekH`<div class="wt-event" key=${t.id}><span class="wt-time">${t.startTime}</span><div class="t"><a href=${'#/item/' + t.id}><b>${t.title}</b></a><div class="muted">${t.muted}</div></div></div>`) : weekH`<div class="muted">${d.noneText}</div>`}</div></section>`)}</div>`,
    d.flexible.length ? weekH`<div class="box list" ref=${weekSt('margin-top:8px')}><b>${d.flexibleTitle}</b>${d.flexible.map(t => weekH`<div class="row" key=${t.id}><span class="wt-time">${t.startTime}</span><div class="t"><a href=${'#/item/' + t.id}>${t.title}</a><span class="muted">${t.dur}</span></div></div>`)}</div>` : '',
    weekH`<h2>${d.analyticsTitle}</h2>`,
    weekH`<div class="grid g2"><div class="box stat"><div><div class="n">${d.totEstimate}</div><div class="muted">${d.totLabels[0]}</div></div></div><div class="box stat"><div><div class="n">${d.totActual}</div><div class="muted">${d.totLabels[1]}</div></div></div></div>`,
    weekH`<p class="muted">${d.note1}</p>`,
    weekH`<p class="muted">${d.note2}</p>`,
    weekH`<h3>${d.byTask}</h3>`,
    weekH`<div class="box">${d.taskRows.length ? weekH`<div ref=${weekSt('overflow-x:auto')}><table class="analytics-table"><thead><tr><th>${d.taskHead[0]}</th><th class="num">${d.taskHead[1]}</th><th class="num">${d.taskHead[2]}</th><th>${d.taskHead[3]}</th></tr></thead><tbody>${d.taskRows.map(r => weekH`<tr key=${r.id}><td><a href=${'#/item/' + r.id}>${r.title}</a><div class="muted">${r.subject}</div></td><td class="num">${r.est}</td><td class="num">${r.act}</td><td>${r.diff}</td></tr>`)}</tbody></table></div>` : weekH`<div class="empty">${d.taskEmpty}</div>`}</div>`,
    weekH`<h3>${d.bySubject}</h3>`,
    weekH`<div class="box">${d.subjRows.length ? weekH`<div ref=${weekSt('overflow-x:auto')}><table class="analytics-table"><thead><tr><th>${d.subjHead[0]}</th><th class="num">${d.subjHead[1]}</th><th class="num">${d.subjHead[2]}</th><th>${d.subjHead[3]}</th></tr></thead><tbody>${d.subjRows.map((r, i) => weekH`<tr key=${i}><td>${r.subject}</td><td class="num">${r.est}</td><td class="num">${r.act}</td><td><div class="analytics-bar"><i ref=${weekSt('width:' + r.barPct + '%')}></i></div></td></tr>`)}</tbody></table></div>` : weekH`<div class="empty">${d.subjEmpty}</div>`}</div>`,
    weekH`<h2>${d.activityTitle}</h2>`,
    weekH`<div class="box"><div class="wbars">${d.bars.map((x, i) => weekH`<div class="c" key=${i}><div class="b" ref=${weekSt(x.style, true)} title=${x.title}></div><div class="lb">${x.label}</div></div>`)}</div></div>`,
    weekH`<h2>${d.streaksTitle}</h2>`,
    weekH`<div class="box list">${d.streaks.length ? d.streaks.map(s2 => weekH`<a class="row" href=${'#/item/' + s2.id} key=${s2.id}><div class="t"><b>${s2.title}</b><span class="muted">${s2.typeLabel}</span></div><span class="chip warn">${s2.chip}</span></a>`) : weekH`<div class="empty"><b>🌱</b>${d.streaksEmpty}</div>`}</div>`,
    weekH`<h2>${d.reflectTitle}</h2>`,
    weekH`<a class="btn pri" href="#/review">${d.reflectBtn}</a>`];
}

export function mountWeek(view, data) { weekPg.mount(view, n => weekH`<${WeekScreen} key=${n} data=${data} />`); }

export function unmountWeek() { weekPg.unmount(); }
