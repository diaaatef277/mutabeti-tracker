/* React: the Year plan screen (🧭) rendered with React 18 via js/reactpage.js (vendored UMD + htm, no build step). Markup, attributes and behavior match the old yearPlan() string template exactly; all data and text are computed in app.js (yearPlanData) and actions still flow through the delegated data-act handlers. */
import { makePage } from './reactpage.js';

const ypPg = makePage(), ypH = ypPg.h, ypSt = ypPg.st;
const ypOnerr = el => { if (el) el.setAttribute('onerror', 'this.remove()'); };

function YpCover(props) {
  const it = props.it;
  return ypH`<div class="cov " ref=${ypSt('--g:' + it.coverGrad)}><div class="ph"><b>${it.icon}</b>${it.title}</div>${it.coverSrc ? ypH`<img src=${it.coverSrc} alt="" loading="lazy" ref=${ypOnerr} />` : ''}</div>`;
}

function YpSub(props) {
  const parts = props.parts || [];
  return parts.map(x => x[0] === 'stars' ? ypH`<span class="stars">${'★'.repeat(x[1])}</span>` : x[1]);
}

function YpBar(props) {
  const p = props.pct;
  return ypH`<div class=${'bar ' + (p >= 100 ? 'ok' : '')}><i ref=${ypSt('width:' + p + '%')}></i></div>`;
}

function YpRow(props) {
  const it = props.it;
  return ypH`<div class="row" ref=${ypSt('flex-wrap:wrap')}><a href=${'#/item/' + it.id} ref=${ypSt('display:flex;gap:8px;align-items:center;flex:1 1 100%;min-width:0')}><div ref=${ypSt('width:36px;flex:none')}><${YpCover} it=${it} /></div><div class="t"><b>${it.title}</b><span class="muted"><${YpSub} parts=${it.subParts} /></span><div ref=${ypSt('margin-top:4px')}><${YpBar} pct=${it.pct} /></div></div></a>${it.dtChip ? ypH`<span class="chip">${it.dtChip}</span>` : ''}<span class=${'chip ' + (it.fin ? 'ok' : '')}>${it.statusLabel}</span>${it.canDel ? ypH`<button class="ib2" data-act="ypdel" data-id=${it.id} aria-label="شيل من الخطة">✕</button>` : ''}</div>`;
}

function YpSection(props) {
  const s = props.s;
  return [ypH`<h2 key="h">${s.title} <small class="muted">${s.counts}</small></h2>`,
    s.items.length ? ypH`<div class="box list" key="b">${s.items.map(it => ypH`<${YpRow} key=${it.id} it=${it} />`)}</div>` : ypH`<div class="box muted" key="b">${s.empty}</div>`];
}

function YearPlanScreen(props) {
  const d = props.data;
  return [ypH`<div class="pg-head"><div class="pg-title"><h1>الخطة السنوية</h1></div><button class="btn pri" data-act="yplan">＋ ضيف للخطة</button></div>`,
    ypH`<div class="calh"><button class="btn sm" data-act="ypn" data-v="-1" aria-label="السابق">${d.prevArrow}</button><b id="ylabel">${d.y}</b><button class="btn sm" data-act="ypn" data-v="1" aria-label="التالي">${d.nextArrow}</button></div>`,
    ypH`<div class="box"><b id="ypall">${d.counts}</b> <span class="muted">${d.progressText}</span><${YpBar} pct=${d.tot} /></div>`,
    d.sections.map(s => ypH`<${YpSection} key=${s.title} s=${s} />`),
    ypH`<p class="muted"><a href="#/goals" ref=${ypSt('color:var(--ac)')}>🎯 أهداف السنة</a></p>`];
}

export function mountYearPlan(view, data) { ypPg.mount(view, n => ypH`<${YearPlanScreen} key=${n} data=${data} />`); }

export function unmountYearPlan() { ypPg.unmount(); }
