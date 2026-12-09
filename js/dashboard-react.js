/* React: the Dashboard screen (🏠) rendered with React 18 via js/reactpage.js (vendored UMD + htm, no build step). Markup, attributes and behavior match the old dashboard() + mxMini() string templates exactly; all data and text are computed in app.js (dashboardData) and actions still flow through the delegated data-act/data-fsel handlers. */
import { makePage, imgOnerr, X } from './reactpage.js';

const dashPg = makePage(), dashH = dashPg.h, dashSt = dashPg.st;
const dashOnerr = el => { if (el) el.setAttribute('onerror', 'this.remove()'); };

function DashCover(props) {
  const it = props.it, cls = props.cls || '';
  return dashH`<div class=${'cov ' + cls} ref=${dashSt('--g:' + it.coverGrad)}><div class="ph"><b>${it.icon}</b>${it.title}</div>${it.coverSrc ? dashH`<img src=${it.coverSrc} alt="" loading="lazy" ref=${dashOnerr} />` : ''}</div>`;
}

function DashSub(props) {
  const parts = props.parts || [];
  return parts.map(x => x[0] === 'stars' ? dashH`<span class="stars">${'★'.repeat(x[1])}</span>` : x[1]);
}

function DashBar(props) {
  const p = props.pct;
  return dashH`<div class=${'bar ' + (p >= 100 ? 'ok' : '')}><i ref=${dashSt('width:' + p + '%')}></i></div>`;
}

function DashRowItem(props) {
  const it = props.it;
  return dashH`<a class="row" href=${'#/item/' + it.id}><div ref=${dashSt('width:40px;flex:none')}><${DashCover} it=${it} /></div><div class="t"><b>${it.title}</b><span class="muted"><${DashSub} parts=${it.subParts} /></span></div><span class="chip">${it.statusLabel}</span></a>`;
}

function DashMiniCard(props) {
  const it = props.it;
  return dashH`<a class="card" href=${'#/item/' + it.id}><${DashCover} it=${it} /><div class="meta"><div class="nm">${it.title}</div><div class="muted"><${DashSub} parts=${it.subParts} /></div></div></a>`;
}

function DashTaskRow(props) {
  const t = props.t;
  return dashH`<div class=${'row' + (t.done ? ' done' : '')}><button class=${'ck' + (t.done ? ' on' : '')} data-act="tick" data-id=${t.id} aria-label="${X('تم', 'Done')}">${t.done ? '✓' : ''}</button><div class="t"><a href=${'#/item/' + t.id}><i class=${'pd p-' + t.prio} title=${t.prio}></i>${t.title}</a><span class="muted">${t.muted}</span></div>${t.sub ? dashH`<span class="sp" title=${t.sub.p + '%'}><span class=${'chip ' + (t.sub.p >= 100 ? 'ok' : 'ac')}>${t.sub.text}</span><span class=${'bar' + (t.sub.p >= 100 ? ' ok' : '')}><i ref=${dashSt('width:' + t.sub.p + '%')}></i></span></span>` : ''}${t.subt ? dashH`<span class=${'chip ' + (t.subt.p === 100 ? 'ok' : 'ac')} title="${X('المهام الفرعية المستقلة', 'Independent subtasks')}">${t.subt.text}</span>` : ''}${t.streak ? dashH`<span class="chip warn">${t.streak}</span>` : ''}<span class="ra"><button class="ib2" data-act="redit" data-id=${t.id} aria-label="${X('تعديل', 'Edit')}">✏️</button><button class="ib2" data-act="rdel" data-id=${t.id} aria-label="${X('حذف', 'Delete')}">🗑</button></span></div>`;
}

function DashHabitRow(props) {
  const h = props.h;
  return dashH`<div class=${'row' + (h.done ? ' done' : '')}><button class=${'ck' + (h.done ? ' on' : '')} data-act="tick" data-id=${h.id} aria-label="${X('تم', 'Done')}">${h.done ? '✓' : ''}</button><div class="t"><a href=${'#/item/' + h.id}>${h.title}</a><span class="muted">${h.muted}</span></div>${h.last7 ? dashH`<span class="h7">${h.last7.map((on, i) => dashH`<i key=${i} class=${on ? 'on' : ''}></i>`)}</span>` : ''}<span class="ra"><button class="ib2" data-act="redit" data-id=${h.id} aria-label="${X('تعديل', 'Edit')}">✏️</button><button class="ib2" data-act="rdel" data-id=${h.id} aria-label="${X('حذف', 'Delete')}">🗑</button></span></div>`;
}

function DashGoalBox(props) {
  const g = props.g, pc = g.pc;
  return dashH`<div class="box" ref=${dashSt('margin-bottom:8px')}><div ref=${dashSt('display:flex;gap:8px;align-items:center')}><b ref=${dashSt('flex:1')}>🎯 ${g.title} <small class="muted">${g.year}</small></b><span class=${'chip ' + (pc >= 100 ? 'ok' : 'ac')}>${g.txt ? g.txt + ' · ' : ''}${pc}%</span><span class="ra"><button class="ib2" data-act="gedit" data-id=${g.id} aria-label="${X('تعديل', 'Edit')}">✏️</button><button class="ib2" data-act="gdel" data-id=${g.id} aria-label="${X('حذف', 'Delete')}">🗑</button></span></div><div class=${'bar' + (pc >= 100 ? ' ok' : '')}><i ref=${dashSt('width:' + pc + '%')}></i></div></div>`;
}

function DashPlayRow(props) {
  const it = props.it;
  return dashH`<div class="row"><div ref=${dashSt('width:52px;flex:none')}><${DashCover} it=${it} cls="wide" /></div><div class="t"><a href=${'#/item/' + it.id}>${it.title}</a><span class="muted"><${DashSub} parts=${it.subParts} /></span><div ref=${dashSt('margin-top:4px')}><${DashBar} pct=${it.pct} /></div></div><button class="btn sm" data-act="bump" data-id=${it.id} data-d="1">+1</button><button class="btn sm" data-act="bump" data-id=${it.id} data-d="5">+5</button></div>`;
}

function DashCertBox(props) {
  const c = props.c;
  return dashH`<a class="box" href=${'#/item/' + c.id}><b>${c.code}</b> <span class="muted">${c.title}</span><div ref=${dashSt('margin:6px 0')}><${DashBar} pct=${c.pct} /></div><span class="muted">${c.muted}</span></a>`;
}

function DashPeriod(props) {
  const p = props.p;
  return [dashH`<h2 key="h">🗓 ${X('ملخص الفترة', 'Period summary')}</h2>`,
    dashH`<div class="rngbar" key="nav"><div class="seg">${p.rng.map(([v, l]) => dashH`<button key=${v} class=${p.r === v ? 'on' : ''} data-act="rng" data-v=${v}>${l}</button>`)}</div><div class="calh"><button class="btn sm" data-act="roff" data-v="-1" aria-label="${X('السابق', 'Previous')}">${p.prevArrow}</button><b id="rlabel">${p.label}</b><button class="btn sm" data-act="roff" data-v="1" aria-label="${X('التالي', 'Next')}">${p.nextArrow}</button>${p.off ? dashH`<button class="btn sm" data-act="roff" data-v="0">${X('الحالي', 'Current')}</button>` : ''}</div></div>`,
    dashH`<div class="grid g4" id="pstats" key="stats">${p.cells.map(c2 => dashH`<div class="box stat" key=${c2.id}><div><div class="n" id=${c2.id}>${c2.n}</div><div class="muted">${c2.l}</div></div></div>`)}</div>`,
    dashH`<div class="box" key="bars"><div class="wbars" id="pbars">${p.bars.map((b, i) => dashH`<div class="c" key=${i}><small>${b.n || ''}</small><div class="b" ref=${dashSt('height:' + b.h + '%')}></div><div class="lb">${b.lb}</div></div>`)}</div></div>`,
    p.due.length ? [dashH`<h3 key="dh">${X('مهام الفترة', 'Tasks in this period')}</h3>`, dashH`<div class="box list" key="db">${p.due.map(t => dashH`<${DashTaskRow} key=${t.id} t=${t} />`)}</div>`] : '',
    p.exams.length ? [dashH`<h3 key="eh">${X('امتحانات الفترة', 'Exams in this period')}</h3>`, dashH`<div class="box list" key="eb">${p.exams.map(it => dashH`<${DashRowItem} key=${it.id} it=${it} />`)}</div>`] : '',
    p.fin.length ? [dashH`<h3 key="fh">${X('اللي خلصته في الفترة', 'Finished in this period')}</h3>`, dashH`<div class="box list" key="fb">${p.fin.map(it => dashH`<${DashRowItem} key=${it.id} it=${it} />`)}</div>`] : ''];
}

function DashScreen(props) {
  const d = props.data;
  return [dashH`<div class="banner" key="banner"><div class="pg-head"><div class="pg-title"><h1>${d.bannerTitle}</h1><p class="pg-sub">${d.bannerDate}</p></div></div>
    <div class="acts2"><button class="btn pri" data-act="add" data-t="task">＋ ${X('مهمة', 'Task')}</button><button class="btn" data-act="add" data-t="book">＋ ${X('كتاب', 'Book')}</button><button class="btn" data-act="add" data-t="movie">＋ ${X('فيلم', 'Movie')}</button><button class="btn" data-act="add" data-t="plan">＋ ${X('خطة', 'Plan')}</button><button class="btn" data-act="add">＋ ${X('حاجة تانية', 'Something else')}</button></div>
    <div class="gs"><input type="search" id="gq" placeholder="${X('🔎 دوّر في كل حاجة (مهام، كتب، شهادات، مصاريف، طلبات...)', '🔎 Search everything (tasks, books, certificates, expenses, errands...)')}" /></div><div id="gres"></div><div class="qa" ref=${dashSt('margin-top:10px')}><input id="inbox-quick" maxLength="240" placeholder="${X('📥 التقط فكرة أو حاجة بسرعة…', '📥 Capture a thought or task quickly…')}" /><button class="btn" data-act="inboxAddQuick">＋</button></div></div>`,
    d.recovery ? dashH`<div class="bk" key="rec"><span ref=${dashSt('font-size:22px')}>⚠️</span><b>${d.recovery}</b><button class="btn pri sm" data-act="dlraw">${X('تنزيل النسخة المحفوظة', 'Download the saved copy')}</button><button class="btn sm" data-act="dismissraw">${X('تمام', 'OK')}</button></div>` : '',
    d.backup ? dashH`<div class="bk" id="bkbar" key="bk"><span ref=${dashSt('font-size:22px')}>💾</span><b>${d.backup}</b><button class="btn pri sm" data-act="export">${X('تصدير نسخة احتياطية', 'Export a backup')}</button><button class="btn sm" data-act="snooze">${X('فكّرني بكرة', 'Remind me tomorrow')}</button></div>` : '',
    d.alerts.length ? [dashH`<h2 key="ah">🔔 ${X('تنبيهات', 'Alerts')}</h2>`, dashH`<div class="box list warn-b" id="alerts" key="ab">${d.alerts.map(a => dashH`<a class="row" href=${'#/item/' + a.id} key=${a.id + a.icon}><span>${a.icon}</span><div class="t"><b>${a.title}</b><span class="muted">${a.muted}</span></div></a>`)}</div>`] : '',
    d.isDay ? dashH`<div class="grid g4" ref=${dashSt('margin-top:14px')} key="g4">
     <div class="box stat"><div class="ring" ref=${dashSt('--p:' + d.ring.p)}><i>${d.ring.p}%</i></div><div><div class="n" id="st-today">${d.ring.text}</div><div class="muted">${X('مهام النهارده', 'Today\'s tasks')}</div></div></div>
     <div class="box stat"><div class="emo">⚡</div><div><div class="n" id="st-week">${d.weekN}</div><div class="muted">${X('إنجازات آخر 7 أيام', 'Completions in the last 7 days')}</div></div></div>
     <div class="box stat"><div class="emo">🔥</div><div><div class="n" id="st-streak">${d.streakN}</div><div class="muted">${X('أطول سلسلة التزام', 'Longest streak')}</div></div></div>
     <div class="box stat"><div class="emo">🎓</div><div><div class="n" id="st-exam">${d.examN}</div><div class="muted">${d.examLabel}</div></div></div>
    </div>` : '',
    d.over.length ? [dashH`<h2 key="oh">⚠️ ${X('مهام متأخرة', 'Overdue tasks')}</h2>`, dashH`<div class="box warn-b list" key="ob">${d.over.map(t => dashH`<${DashTaskRow} key=${t.id} t=${t} />`)}</div>`] : '',
    d.isDay ? [dashH`<h2 key="th">✅ ${X('مهام النهارده', 'Today\'s tasks')} <small><a href="#/tasks">${X('الكل', 'All')}</a> · <a href="#/calendar">${X('التقويم', 'Calendar')}</a> · <a href="#/day">🕒 ${X('جدول اليوم', 'Day schedule')}</a></small></h2>`,
      dashH`<div class="box list" key="tb">${d.today.length ? d.today.map(t => dashH`<${DashTaskRow} key=${t.id} t=${t} />`) : dashH`<div class="empty"><b>🌿</b>${X('مفيش مهام النهارده. أضف مهمة بزر +','No tasks today. Add one with the + button')}</div>`}</div>`]
      : dashH`<p class="muted" key="th"><a href="#/tasks" ref=${dashSt('color:var(--ac)')}>✅ ${X('كل المهام', 'All tasks')}</a></p>`,
    d.habits.length ? [dashH`<h2 key="hh">🔁 ${X('العادات', 'Habits')} <small><a href="#/habits">${X('الكل', 'All')}</a></small></h2>`, dashH`<div class="box list" key="hb">${d.habits.map(h => dashH`<${DashHabitRow} key=${h.id} h=${h} />`)}</div>`] : '',
    d.goalsHeaderOnly ? dashH`<h2 key="gh">🎯 ${X('أهداف السنة', 'Year goals')} <small><a href="#/goals">＋ ${X('هدف جديد', 'New goal')}</a></small></h2>` : [dashH`<h2 key="gh">🎯 ${X('أهداف السنة', 'Year goals')} <small><a href="#/goals">${X('الكل', 'All')}</a></small></h2>`, dashH`<div key="gb">${d.goals.map(g => dashH`<${DashGoalBox} key=${g.id} g=${g} />`)}</div>`],
    dashH`<${DashPeriod} key="period" p=${d.period} />`,
    d.favs.length ? [dashH`<h2 key="fh">⭐ ${X('المفضلة', 'Favorites')}</h2>`, dashH`<div class="shelf" key="fb">${d.favs.map(it => dashH`<${DashMiniCard} key=${it.id} it=${it} />`)}</div>`] : '',
    d.cont.length ? [dashH`<h2 key="ch">📖 ${X('كمّل من حيث وقفت', 'Continue where you left off')}</h2>`, dashH`<div class="shelf" key="cb">${d.cont.map(it => dashH`<${DashMiniCard} key=${it.id} it=${it} />`)}</div>`] : '',
    d.playlists.length ? [dashH`<h2 key="ph">▶️ ${X('البلاي ليست', 'Playlists')} <small><a href="#/learning">${X('الكل', 'All')}</a></small></h2>`, dashH`<div class="box list" key="pb">${d.playlists.map(it => dashH`<${DashPlayRow} key=${it.id} it=${it} />`)}</div>`] : '',
    d.certs.length ? [dashH`<h2 key="xh">🎓 ${X('العد التنازلي للامتحانات', 'Exam countdown')}</h2>`, dashH`<div class="grid g2" key="xb">${d.certs.map(c => dashH`<${DashCertBox} key=${c.id} c=${c} />`)}</div>`] : '',
    d.plans.length ? [dashH`<h2 key="lh">🗺️ ${X('قريب', 'Coming up')} <small><a href="#/plans">${X('الكل', 'All')}</a></small></h2>`, dashH`<div class="box list" key="lb">${d.plans.map(it => dashH`<${DashRowItem} key=${it.id} it=${it} />`)}</div>`] : '',
    dashH`<h2 key="hh2">📈 ${X('نشاطك آخر 14 يوم', 'Your activity, last 14 days')} <small><a href="#/week">📊 ${X('مراجعة الأسبوع', 'Weekly review')}</a></small></h2>`,
    dashH`<div class="box" key="heat"><div class="heat">${d.heat.map((a, i) => dashH`<i key=${i} class=${a.cls} title=${a.title}></i>`)}</div></div>`,
    d.showEmpty ? dashH`<div class="box" ref=${dashSt('margin-top:14px;text-align:center')} key="empty"><p>${X('ابدأ فاضي أو جرّب بيانات تجريبية', 'Start empty or try sample data')}</p><button class="btn pri" data-act="demo">${X('حمّل بيانات تجريبية', 'Load sample data')}</button></div>` : '',
    d.mx ? dashH`<a class=${'box mxhero ' + (d.mx.neg ? 'neg' : '')} href="#/money" ref=${dashSt('display:block;margin-top:14px')} key="mx"><div class="muted">💰 ${d.mx.label}</div><div class="mxbig" ref=${dashSt('font-size:24px')}><bdi>${d.mx.bal}</bdi> ${d.mx.cur}</div>${d.mx.res ? dashH`<div class="muted" key="rs">${d.mx.res}</div>` : ''}${d.mx.alerts.map((x, i) => dashH`<div key=${i} class=${'mxal ' + x.l}>${x.icon} ${x.t}</div>`)}</div>` : ''];
}

export function mountDashboard(view, data) { dashPg.mount(view, n => dashH`<${DashScreen} key=${n} data=${data} />`); }

export function unmountDashboard() { dashPg.unmount(); }
