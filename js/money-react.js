/* React: the Money screen (💰) rendered with React 18 via js/reactpage.js (vendored UMD + htm, no build step), one tab group at a time. This file covers the summary tab; the other tabs still render from the old string templates in app.js and are converted in later commits. Markup, attributes and behavior match the old money_()/mxSum() string templates exactly; all data and text are computed in app.js (moneyData) with txRow view-models from app.js (txVM), and actions still flow through the delegated data-mx handlers. */
import { makePage } from './reactpage.js';
import { RpTxRow } from './report-react.js';

const mxPg = makePage(), mxH = mxPg.h, mxSt = mxPg.st, mxOrd = mxPg.ord;
const mxSelAttr = el => { if (el) el.setAttribute('selected', ''); };
const mxBuyqRef = el => { if (!el) return; mxOrd('type', 'data-mxi', 'value', 'placeholder', 'aria-label')(el); };
const mxCqRef = el => { if (!el) return; mxOrd('type', 'data-mxi', 'value', 'placeholder')(el); mxSt('width:100%')(el); };

function MxBuyBody(props) {
  const b = props.b;
  return [mxH`<div class="tool" key="tool"><input type="search" data-mxi="buyq" defaultValue=${b.searchVal} placeholder=${b.searchPh} aria-label=${b.searchAria} ref=${mxBuyqRef} /><button class="btn sm" data-mx="csv">⬇ CSV</button></div>`,
    mxH`<div id="buy-results" key="res">${b.chips ? mxH`<div class="chips">${b.chips.map(c => mxH`<button key=${c.v} class=${c.on ? 'on' : ''} data-mx="fcat" data-a=${c.v}>${c.label}</button>`)}</div>` : ''}<div class="box">${b.rows.length ? b.rows.map(t => mxH`<${RpTxRow} key=${t.id} t=${t} labels=${b.labels} />`).concat(mxH`<div class="row" key="tot"><div class="t"><b>${b.totLabel}: <bdi>${b.tot}</bdi> ${b.cur}</b></div></div>`) : mxH`<p class="muted">${b.emptyText}</p>`}</div></div>`,
    mxH`<h2 key="cmph">💲 ${b.cmp.title}</h2>`,
    mxH`<div class="box" key="cmp"><input type="search" data-mxi="cq" defaultValue=${b.cmp.searchVal} placeholder=${b.cmp.searchPh} ref=${mxCqRef} /><div id="mx-price-results">${b.cmp.rows.length ? b.cmp.rows.map(r => mxH`<details class="mxcmp" key=${r.name}><summary><b>${r.name}</b> <span class="muted">${r.summaryPre}<bdi>${r.lastP}</bdi> ${r.arrow.style ? mxH`<span ref=${mxSt(r.arrow.style)}>${r.arrow.text}</span>` : r.arrow.text}${r.summaryPost}</span></summary>
      <div class="muted">${r.loPre}<b><bdi>${r.loP}</bdi></b>${r.loPost}<b><bdi>${r.hiP}</bdi></b>${r.hiPost}</div>
      ${r.entries.map((x, ix) => mxH`<div class="muted" key=${ix}>${x.pre}<bdi>${x.p}</bdi>${x.post}</div>`)}</details>`) : mxH`<p class="muted">${b.cmp.emptyText}</p>`}</div></div>`];
}

function MxSumBody(props) {
  const s = props.s;
  return [mxH`<div class=${s.heroClass} key="hero"><div class="muted">${s.left}</div><div class="mxbig"><bdi>${s.bal}</bdi> ${s.cur}</div>
      <div class=${s.barClass} ref=${mxSt('margin:8px 0')}><i ref=${mxSt(s.barStyle)}></i></div>
      <div class="mxgrid"><div><span class="muted">${s.salaryLabel}</span><b><bdi>${s.sal}</bdi> ${s.cur}</b></div><div><span class="muted">${s.otherLabel}</span><b><bdi>${s.oth}</bdi> ${s.cur}</b></div><div><span class="muted">${s.purchasesLabel}</span><b><bdi>${s.spent}</bdi> ${s.cur}</b></div><div><span class="muted">${s.loansLabel}</span><b><bdi>${s.lin}</bdi> / <bdi>${s.lout}</bdi></b></div></div>
      ${s.negWarn ? mxH`<p class="muted" ref=${mxSt('color:var(--bad)')}>⚠️ ${s.negWarn}</p>` : ''}</div>`,
    s.alerts.length ? mxH`<div class="box" ref=${mxSt('margin-top:10px')} key="alerts">${s.alerts.map((x, ix) => mxH`<div class=${'mxal ' + x.l} key=${ix}>${x.l === 'bad' ? '🔴' : '🟠'} ${x.t}</div>`)}</div>` : '',
    mxH`<h2 key="cmph">📊 ${s.cmp.title}</h2>`,
    mxH`<div class="box" key="cmp"><div class="grid g2"><div><span class="muted">${s.cmp.spentLabel}</span><b ref=${mxSt('display:block')}><bdi>${s.cmp.spent}</bdi> ${s.cur}</b><small class="muted">${s.cmp.spentSmall}</small></div><div><span class="muted">${s.cmp.incLabel}</span><b ref=${mxSt('display:block')}><bdi>${s.cmp.inc}</bdi> ${s.cur}</b><small class="muted">${s.cmp.incSmall}</small></div></div></div>`,
    mxH`<h2 key="sgh">🎯 ${s.sg.title} <button class="btn sm" data-mx="sgadd">＋ ${s.sg.addLabel}</button></h2>`,
    s.sg.goals.length ? mxH`<div class="box list" key="sg">${s.sg.goals.map(g => mxH`<div class="row" key=${g.id}><div class="t"><b>${g.name}</b><span class="muted"><bdi>${g.saved}</bdi> ${s.cur} / <bdi>${g.target}</bdi> ${s.cur}</span><div class="bar"><i ref=${mxSt('width:' + g.pct + '%')}></i></div></div><button class="btn sm" data-mx="sgaddfund" data-a=${g.id}>＋</button><button class="ib2" data-mx="sgdel" data-a=${g.id} aria-label=${s.sg.delAria}>🗑</button></div>`)}</div>` : mxH`<p class="muted" key="sg">${s.sg.noneText}</p>`,
    mxH`<div class="big-btns" key="btns"><button class="btn" data-mx="csv">⬇ ${s.csvLabel}</button><button class="btn pri" data-mx="incadd" data-a="salary">＋ ${s.salaryAdd}</button><button class="btn" data-mx="incadd" data-a="other">＋ ${s.otherAdd}</button><button class="btn" data-mx="buyadd">＋ ${s.purchaseAdd}</button></div>`,
    s.incRows.length ? [mxH`<h2 key="inch">${s.incTitle}</h2>`, mxH`<div class="box" key="inc">${s.incRows.map(i => mxH`<div class="row" key=${i.id}><div class="t"><b><bdi>${i.amt}</bdi> ${s.cur}</b><span class="muted">${i.muted}</span></div><span class="ra"><button class="ib2" data-mx="incedit" data-a=${i.id} aria-label=${s.editAria}>✏️</button><button class="ib2" data-mx="incdel" data-a=${i.id} aria-label=${s.delAria}>🗑</button></span></div>`)}</div>`] : mxH`<p class="muted" key="inc">${s.incNone}</p>`,
    mxH`<h2 key="cath">${s.catTitle} <button class="btn sm" data-mx="budget" ref=${mxSt('float:inline-end')}>🎯 ${s.budgetsLabel}</button></h2>`,
    s.cats.length ? mxH`<div class="box" key="cats">${s.cats.map((c2, ix) => mxH`<div class="mxcat" key=${ix}><span>${c2.name}</span><span><bdi>${c2.v}</bdi>${c2.bd ? [' / ', mxH`<bdi key="bd">${c2.bd}</bdi>`] : ''} <small class="muted">${c2.pctSmall}%</small></span><div class="bar"><i ref=${mxSt(c2.barStyle)}></i></div></div>`)}</div>` : mxH`<p class="muted" key="cats">${s.catNone}</p>`,
    s.recent.length ? [mxH`<h2 key="rch">${s.recentTitle}</h2>`, mxH`<div class="box" key="rc">${s.recent.map(t => mxH`<${RpTxRow} key=${t.id} t=${t} labels=${s.labels} />`)}</div>`] : '',
    s.empty ? mxH`<div class="box" key="empty"><p class="muted">${s.emptyText}</p><button class="btn" data-mx="demo">${s.demoBtn}</button></div>` : '',
    s.wipe ? mxH`<p ref=${mxSt('margin-top:14px')} key="wipe"><button class="btn bad sm" data-mx="wipe">${s.wipeLabel}</button></p>` : ''];
}

function MxLoanSched(props) {
  const s = props.s;
  return [mxH`<div class="muted" key="h">${s.head}<bdi>${s.inst}</bdi>${s.mid}${s.chip ? mxH`<span class="chip warn">${s.chip}</span>` : ''}</div>`,
    mxH`<div class="muted" key="p">${s.payoff}<b>${s.payoffVal}</b></div>`,
    mxH`<details key="d"><summary class="muted">${s.title}</summary>${s.rows.map((r, ix) => mxH`<div class="muted" key=${ix}>${r.mark}<bdi>${r.amt}</bdi></div>`)}</details>`];
}

function MxLoansBody(props) {
  const L = props.l;
  return [mxH`<div class="box mxgrid" key="tot"><div><span class="muted">${L.oweLabel}</span><b><bdi>${L.owe}</bdi>${' ' + L.cur}</b></div><div><span class="muted">${L.owedLabel}</span><b><bdi>${L.owed}</bdi>${' ' + L.cur}</b></div></div>`,
    mxH`<div class="big-btns" key="add"><button class="btn pri" data-mx="ladd">${L.add}</button></div>`,
    L.loans.length ? L.loans.map(l => mxH`<div class="box" ref=${mxSt('margin-top:10px')} key=${l.id}><div class="row" ref=${mxSt('border:0')}><div class="t"><b>${l.who}</b>${' '}<span class=${l.dirClass}>${l.dirLabel}</span><span class="muted"><bdi>${l.amt}</bdi>${' ' + L.cur + l.meta}</span></div><span class="ra"><button class="ib2" data-mx="ledit" data-a=${l.id} aria-label=${L.editAria}>✏️</button><button class="ib2" data-mx="ldel" data-a=${l.id} aria-label=${L.delAria}>🗑</button></span></div>
      <div class=${l.barClass} ref=${mxSt('margin:6px 0')}><i ref=${mxSt(l.barStyle)}></i></div><div class="muted">${l.paidLabel + ' '}<bdi>${l.paid}</bdi>${' · ' + l.leftLabel + ' '}<b><bdi>${l.left}</bdi></b>${' ' + L.cur + ' · ' + l.p + '%'}</div>
      ${l.sched ? mxH`<${MxLoanSched} key="sch" s=${l.sched} />` : ''}
      ${l.pays.length ? mxH`<details key="pays"><summary class="muted">${l.paysTitle}</summary>${l.pays.map(x => mxH`<div class="muted" key=${x.key}>${x.d + ' · '}<bdi>${x.amt}</bdi>${' '}<button class="ib2" data-mx="pdel" data-a=${x.key} aria-label=${L.delAria}>🗑</button></div>`)}</details>` : ''}
      ${l.payLabel ? mxH`<button class="btn sm" data-mx="pay" data-a=${l.id} ref=${mxSt('margin-top:6px')} key="pay">${l.payLabel}</button>` : ''}</div>`) : mxH`<p class="muted" key="none">${L.none}</p>`
  ];
}

function MoneyScreen(props) {
  const d = props.data;
  return [mxH`<h1 key="t">💰 ${d.title}</h1>`,
    mxH`<div class="fsel" key="tabs"><select data-fsel="mxtab" aria-label=${d.sectionAria}>${d.tabs.map(t => mxH`<option key=${t.v} value=${t.v} ref=${d.curTab === t.v ? mxSelAttr : null}>${t.label}</option>`)}</select></div>`,
    d.monthBar ? mxH`<div class="mxmon" key="mon"><button class="ib2" data-mx="mon" data-a="-1" aria-label=${d.monthBar.prevAria}>${d.monthBar.prevArrow}</button><b>${d.monthBar.label}</b><button class="ib2" data-mx="mon" data-a="1" aria-label=${d.monthBar.nextAria}>${d.monthBar.nextArrow}</button></div>` : '',
    d.sum ? mxH`<${MxSumBody} key="sum" s=${d.sum} />` : '',
    d.buy ? mxH`<${MxBuyBody} key="buy" b=${d.buy} />` : '',
    d.loans ? mxH`<${MxLoansBody} key="loans" l=${d.loans} />` : '',
    d.fab ? mxH`<button class="fab" data-mx="buyadd" aria-label=${d.fab} key="fab">＋</button>` : ''];
}

export function mountMoney(view, data) { mxPg.mount(view, n => mxH`<${MoneyScreen} key=${n} data=${data} />`); }

export function unmountMoney() { mxPg.unmount(); }
