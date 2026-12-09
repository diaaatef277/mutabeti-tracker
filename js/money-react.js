/* React: the Money screen (💰) rendered with React 18 via js/reactpage.js (vendored UMD + htm, no build step), one tab group at a time. This file covers the summary tab; the other tabs still render from the old string templates in app.js and are converted in later commits. Markup, attributes and behavior match the old money_()/mxSum() string templates exactly; all data and text are computed in app.js (moneyData) with txRow view-models from app.js (txVM), and actions still flow through the delegated data-mx handlers. */
import { makePage, dmyOf } from './reactpage.js';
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
  return [mxH`<div class=${s.heroClass} key="hero"><div class="muted">${s.left}</div><div class="mxbig"><bdi>${s.bal}</bdi> ${s.cur}</div>${s.res ? mxH`<div class="muted" key="res">${s.res}</div>` : ''}
      <div class=${s.barClass} ref=${mxSt('margin:8px 0')}><i ref=${mxSt(s.barStyle)}></i></div>
      <div class="mxgrid"><div><span class="muted">${s.salaryLabel}</span><b><bdi>${s.sal}</bdi> ${s.cur}</b></div><div><span class="muted">${s.otherLabel}</span><b><bdi>${s.oth}</bdi> ${s.cur}</b></div><div><span class="muted">${s.purchasesLabel}</span><b><bdi>${s.spent}</bdi> ${s.cur}</b></div><div><span class="muted">${s.loansLabel}</span><b><bdi>${s.lin}</bdi> / <bdi>${s.lout}</bdi></b></div></div>
      ${s.openShown ? mxH`<div class="muted" key="open">${s.openLabel}: <bdi>${s.openVal}</bdi> ${s.cur} <button class="btn sm" data-mx="open">${s.openEdit}</button></div>` : ''}
      ${s.negWarn ? mxH`<p class="muted" ref=${mxSt('color:var(--bad)')}>⚠️ ${s.negWarn}</p>` : ''}</div>`,
    s.alerts.length ? mxH`<div class="box" ref=${mxSt('margin-top:10px')} key="alerts">${s.alerts.map((x, ix) => mxH`<div class=${'mxal ' + x.l} key=${ix}>${x.l === 'bad' ? '🔴' : '🟠'} ${x.t}</div>`)}</div>` : '',
    mxH`<h2 key="cmph">📊 ${s.cmp.title}</h2>`,
    mxH`<div class="box" key="cmp"><div class="grid g2"><div><span class="muted">${s.cmp.spentLabel}</span><b ref=${mxSt('display:block')}><bdi>${s.cmp.spent}</bdi> ${s.cur}</b><small class="muted">${s.cmp.spentSmall}</small></div><div><span class="muted">${s.cmp.incLabel}</span><b ref=${mxSt('display:block')}><bdi>${s.cmp.inc}</bdi> ${s.cur}</b><small class="muted">${s.cmp.incSmall}</small></div></div></div>`,
    mxH`<h2 key="sgh">🎯 ${s.sg.title} <button class="btn sm" data-mx="sgadd">＋ ${s.sg.addLabel}</button></h2>`,
    s.sg.goals.length ? mxH`<div class="box list" key="sg">${s.sg.goals.map(g => mxH`<div class="row" key=${g.id}><div class="t"><b>${g.name}</b><span class="muted"><bdi>${g.saved}</bdi> ${s.cur} / <bdi>${g.target}</bdi> ${s.cur}</span><div class="bar"><i ref=${mxSt('width:' + g.pct + '%')}></i></div></div><button class="btn sm" data-mx="sgaddfund" data-a=${g.id}>＋</button><button class="ib2" data-mx="sgdel" data-a=${g.id} aria-label=${s.sg.delAria}>🗑</button></div>`)}</div>` : mxH`<p class="muted" key="sg">${s.sg.noneText}</p>`,
    mxH`<div class="big-btns" key="btns"><button class="btn" data-mx="csv">⬇ ${s.csvLabel}</button><button class="btn" data-mx="mshare">${s.shareLabel}</button><button class="btn pri" data-mx="incadd" data-a="salary">＋ ${s.salaryAdd}</button><button class="btn" data-mx="incadd" data-a="other">＋ ${s.otherAdd}</button><button class="btn" data-mx="buyadd">＋ ${s.purchaseAdd}</button></div>`,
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

function MxErrRow(props) {
  const r = props.r;
  return mxH`<div class="row mxit" ref=${mxSt('align-items:flex-start')}><button class=${'ck ' + (r.done ? 'on' : '')} data-mx="eck" data-a=${r.id} aria-label=${r.boughtAria} ref=${mxOrd('class', 'data-mx', 'data-a', 'aria-label')}>${r.done ? '✓' : ''}</button><div class="t"><b class=${r.done ? 'mxdone' : ''}>${r.name}</b>${r.qty}${r.urgent ? [' ', mxH`<span class="chip warn" key="u">🔥 ${r.urgentLabel}</span>`] : ''}${r.tpl ? [' ', mxH`<span class="chip" key="t">🔁</span>`] : ''}<span class="muted"><span class="chip">${r.chip}</span>${r.who ? [' ', mxH`<span class="chip ac" key="w">👤 ${r.who}</span>`] : ''}${r.doneAmt ? [' · ', mxH`<b key="b"><bdi>${r.doneAmt}</bdi></b>`, r.donePost] : ''}</span>${r.last ? mxH`<details key="lb"><summary class="muted">${r.last.pre}<bdi>${r.last.p}</bdi>${r.last.post}</summary>${r.last.rows.map((y, ix) => mxH`<div class="muted" key=${ix}>${y.d} · <bdi>${y.p}</bdi>${y.s ? ' · ' + y.s : ''}</div>`)}</details>` : ''}</div><span class="ra"><button class="ib2" data-mx="eedit" data-a=${r.id} aria-label=${r.editAria}>✏️</button><button class="ib2" data-mx="edel" data-a=${r.id} aria-label=${r.delAria}>🗑</button></span></div>`;
}

function MxErrandGroup(props) {
  const g = props.g;
  return [mxH`<div class="muted" ref=${mxSt('margin:10px 0 2px')} key="h"><b>${g.label}</b> ${g.count}</div>`,
    mxH`<div class="box" key="b">${g.rows.map(r => mxH`<${MxErrRow} key=${r.id} r=${r} />`)}</div>`];
}

function MxErrands(props) {
  const e = props.e;
  return [mxH`<h2 key="h">🧺 ${e.title}</h2>`,
    mxH`<div class="box" key="hh"><div class="muted">${e.hhLabel} <button class="btn sm" data-mx="hhb">${e.hhBtn}</button></div>${e.hasBudget ? [mxH`<div class="bar" ref=${mxSt('margin:6px 0')} key="bar"><i ref=${mxSt(e.barStyle)}></i></div>`, mxH`<div class="muted" key="sp">${e.spentPre}<b><bdi>${e.spent}</bdi></b> / <bdi>${e.budget}</bdi>${e.pctPost}</div>`] : mxH`<div class="muted" key="sp">${e.hint}</div>`}</div>`,
    mxH`<div class="box" ref=${mxSt('margin-top:8px')} key="form"><div class="tl"><input id="mxe-n" data-mxe="errand" maxLength="80" placeholder=${e.nPh} ref=${mxOrd('id', 'data-mxe', 'maxlength', 'placeholder')} /><input class="mxin" id="mxe-q" inputMode="decimal" placeholder=${e.qPh} ref=${mxOrd('class', 'id', 'inputmode', 'placeholder')} /></div>
    <div class="mxg2" ref=${mxSt('margin-top:6px')}><select id="mxe-c" aria-label=${e.catAria}>${e.cats.map(c => mxH`<option key=${c.v} value=${c.v} ref=${c.on ? mxSelAttr : null}>${c.label}</option>`)}</select><select id="mxe-s" aria-label=${e.storeAria}>${e.stores.map(s => mxH`<option key=${s.v} value=${s.v}>${s.label}</option>`)}</select></div>
    <div class="mxg2" ref=${mxSt('margin-top:6px')}><select id="mxe-p" aria-label=${e.prioAria}>${e.prios.map(p => mxH`<option key=${p.v} value=${p.v} ref=${p.on ? mxSelAttr : null}>${p.label}</option>`)}</select><label class="muted" ref=${mxSt('display:flex;gap:6px;align-items:center;white-space:nowrap;font-size:13px')}><input type="checkbox" id="mxe-r" ref=${mxSt('width:auto')} />${e.monthlyPre}</label></div>
    <div class="tl" ref=${mxSt('margin-top:6px')}><input id="mxe-w" list="mxwho" maxLength="40" placeholder=${e.whoPh} ref=${mxOrd('id', 'list', 'maxlength', 'placeholder')} /><datalist id="mxwho">${e.whos.map(w => mxH`<option key=${w} value=${w}></option>`)}</datalist><button class="btn pri" data-mx="eadd">${e.add}</button></div></div>`,
    e.hasList ? mxH`<div class="chips" ref=${mxSt('margin-top:8px')} key="chips">${e.chips.map(c => mxH`<button key=${c.k} class=${c.on ? 'on' : ''} data-mx="ef" data-a=${c.a} ref=${mxOrd('class', 'data-mx', 'data-a')}>${c.label}</button>`)}</div>` : '',
    e.groups.length ? e.groups.map(g => mxH`<${MxErrandGroup} key=${g.k} g=${g} />`) : mxH`<div class="box" key="none"><p class="muted">${e.noneText}</p></div>`,
    e.perWho.length ? mxH`<p class="muted" key="pw">${e.perWhoPre}${e.perWho.map((p, ix) => [ix ? ' · ' : '', p.name + ' ', mxH`<b key=${ix}><bdi>${p.amt}</bdi></b>`])}</p>` : '',
    e.tpl.length ? mxH`<details ref=${mxSt('margin-top:8px')} key="tpl"><summary class="muted">${e.tplTitle}</summary><div class="box">${e.tpl.map(t => mxH`<div class="row" key=${t.id}><div class="t"><b>${t.n}</b><span class="muted">${t.meta}</span></div><button class="ib2" data-mx="tpldel" data-a=${t.id} aria-label=${e.tplDelAria}>🗑</button></div>`)}<p class="muted">${e.tplHint}</p></div></details>` : ''];
}

function MxListBox(props) {
  const b = props.b;
  return mxH`<div class="box" ref=${mxSt('margin-top:10px')}><div class="row" ref=${mxSt('border:0')}><div class="t"><b>${b.title}</b> <span class="chip">${b.chip}</span></div><button class="ib2" data-mx="lshare" data-a=${b.id} aria-label=${b.shareAria}>📤</button><button class="ib2" data-mx="lstdel" data-a=${b.id} aria-label=${b.delAria}>🗑</button></div>
    ${b.rows.map(i => mxH`<div class="row mxit" key=${i.key}><button class=${'ck ' + (i.ck ? 'on' : '')} data-mx="lck" data-a=${i.key} aria-label=${i.boughtAria} ref=${mxOrd('class', 'data-mx', 'data-a', 'aria-label')}>${i.ck ? '✓' : ''}</button><div class=${'t ' + (i.ck ? 'mxdone' : '')}>${i.n}</div><input class="mxin" inputMode="decimal" data-mxi=${'li|' + i.key + '|q'} defaultValue=${i.q} aria-label=${i.qtyAria} ref=${mxOrd('class', 'inputmode', 'data-mxi', 'value', 'aria-label')} /><input class="mxin" inputMode="decimal" data-mxi=${'li|' + i.key + '|p'} defaultValue=${i.p} placeholder=${i.pricePh} aria-label=${i.unitAria} ref=${mxOrd('class', 'inputmode', 'data-mxi', 'value', 'placeholder', 'aria-label')} /><button class="ib2" data-mx="lidel" data-a=${i.key} aria-label=${i.delAria}>✕</button></div>`)}
    <div class="tl" ref=${mxSt('margin-top:8px')}><input id=${'mxn-' + b.id} data-mxe=${b.id} maxLength="80" placeholder=${b.newPh} ref=${mxOrd('id', 'data-mxe', 'maxlength', 'placeholder')} /><input class="mxin" id=${'mxq-' + b.id} inputMode="decimal" placeholder=${b.qtyPh} ref=${mxOrd('class', 'id', 'inputmode', 'placeholder')} /><input class="mxin" id=${'mxpr-' + b.id} inputMode="decimal" placeholder=${b.pricePh} ref=${mxOrd('class', 'id', 'inputmode', 'placeholder')} /><button class="btn" data-mx="liadd" data-a=${b.id}>＋</button></div>
    <div class="muted" ref=${mxSt('margin-top:6px')}>${b.estPre}<b><bdi>${b.est}</bdi></b>${b.ckPre}<b><bdi>${b.ck}</bdi></b> ${b.cur}</div>
    ${b.buy ? mxH`<button class="btn pri" data-mx="lbuy" data-a=${b.id} ref=${mxSt('margin-top:6px')}>${b.buy}</button>` : ''}</div>`;
}

function MxFixed(props) {
  const f = props.f;
  return [mxH`<h2 key="h">🔁 ${f.title}</h2>`,
    mxH`<div class="box" key="b">${f.rows.length ? f.rows.map(r => mxH`<div class="row" key=${r.id}><div class="t"><b>${r.n}</b> <span class="chip">${r.chip}</span><span class="muted"><bdi>${r.amt}</bdi>${r.meta}</span></div><span class="ra"><button class="ib2" data-mx="fedit" data-a=${r.id} aria-label=${r.editAria}>✏️</button><button class="ib2" data-mx="fdel" data-a=${r.id} aria-label=${r.delAria}>🗑</button></span></div>`) : mxH`<p class="muted" key="none">${f.none}</p>`}<button class="btn" data-mx="fadd" ref=${mxSt('margin-top:8px')}>${f.add}</button></div>`];
}

function MxListsBody(props) {
  const L = props.l, nl = L.newList;
  return [mxH`<div class="box" key="nl"><div class="muted" ref=${mxSt('margin-bottom:6px')}>${nl.label}</div><div class="tl"><input id="mxl-title" maxLength="60" placeholder=${nl.ph} ref=${mxOrd('id', 'maxlength', 'placeholder')} /><select id="mxl-cat">${nl.cats.map(c => mxH`<option key=${c.v} value=${c.v} ref=${c.on ? mxSelAttr : null}>${c.label}</option>`)}</select><button class="btn pri" data-mx="lnew">${nl.create}</button></div>
    <div class="chips">${nl.chips.map(c => mxH`<button key=${c.v} data-mx="lpre" data-a=${c.v}>${c.label}</button>`)}</div></div>`,
    mxH`<${MxErrands} key="er" e=${L.errands} />`,
    mxH`<h2 key="lh">🛒 ${L.listsTitle}</h2>`,
    L.lists.map(b => mxH`<${MxListBox} key=${b.id} b=${b} />`),
    mxH`<${MxFixed} key="fx" f=${L.fixed} />`];
}

// React writes some attributes in a different order than the authored templates; mxRS sets the authored style first, then re-orders the listed attributes into the old order.
const mxRS = (s, ...order) => el => { if (!el) return; if (s != null) mxSt(s)(el); if (order.length) mxOrd(...order)(el); };

function MxDraft(props) {
  const d = props.d;
  return mxH`<div class="box" id="mxdraft" ref=${mxSt('margin-top:12px;border-color:var(--ac)')}><h3 ref=${mxSt('margin-top:0')}>📝 ${d.title}</h3><p class="muted">${d.desc}</p>
    <div class="mxg2"><div class="fld"><label>${d.dateLabel}</label><input type="text" data-mxi="dd" inputmode="numeric" placeholder="dd/mm/yyyy" maxlength="10" defaultValue=${dmyOf(d.dstr)} ref=${mxOrd('type', 'data-mxi', 'value')} /></div><div class="fld"><label>${d.storeLabel}</label><input data-mxi="ds" maxLength="80" defaultValue=${d.store} ref=${mxOrd('data-mxi', 'maxlength', 'value')} /></div></div>
    <div class="fld"><label>${d.catLabel}</label><select data-mxi="dc">${d.cats.map(c => mxH`<option key=${c.v} value=${c.v} ref=${c.on ? mxSelAttr : null}>${c.label}</option>`)}</select></div>
    <div class="mxh muted">${d.head.map((t, ix) => mxH`<span key=${ix}>${t}</span>`)}</div>
    ${d.rows.map(r => mxH`<div class="mxdr" key=${r.x}><input data-mxi=${'dn|' + r.x} defaultValue=${r.n} aria-label=${r.nameAria} ref=${mxOrd('data-mxi', 'value', 'aria-label')} /><input inputMode="decimal" data-mxi=${'dq|' + r.x} defaultValue=${r.q} aria-label=${r.qtyAria} ref=${mxOrd('inputmode', 'data-mxi', 'value', 'aria-label')} /><input inputMode="decimal" data-mxi=${'dp|' + r.x} defaultValue=${r.p} aria-label=${r.unitAria} ref=${mxOrd('inputmode', 'data-mxi', 'value', 'aria-label')} /><span id=${'mx-dl-' + r.x}><bdi>${r.line}</bdi></span><button class="ib2" data-mx="drow" data-a=${r.x} aria-label=${r.delAria}>✕</button></div>`)}
    <button class="btn sm" data-mx="dadd">${d.add}</button>
    <div ref=${mxSt('margin-top:10px')}><b>${d.totalPre}<span id="mx-dsum"></span></b><div id="mx-dwarn"></div></div>
    <div class="phrow" ref=${mxSt('margin-top:10px')}>${d.photo ? [mxH`<img class="phthumb" data-ph=${d.photo.id} alt=${d.photoAlt} key="t" />`, mxH`<span class="muted" key="s">${d.photo.size}</span>`, mxH`<button class="btn sm" data-mx="phadd" key="c">${d.photoChange}</button>`, mxH`<button class="ib2" data-mx="phdrop" aria-label=${d.photoDropAria} key="x">✕</button>`] : [mxH`<button class="btn sm" data-mx="phadd" key="a">${d.photoAdd}</button>`, mxH`<span class="muted" key="h">${d.photoHint}</span>`]}</div>
    <input type="file" id="mx-photo" accept="image/*" ref=${mxSt('display:none')} />
    <div class="big-btns" ref=${mxSt('margin-top:8px')}><button class="btn pri" data-mx="dsave">${d.save}</button><button class="btn" data-mx="dcancel">${d.cancel}</button></div></div>`;
}

function MxScanBody(props) {
  const s = props.s;
  return [mxH`<div class="box" key="ocr"><h3 ref=${mxSt('margin-top:0')}>📷 ${s.title}</h3><p class="muted">${s.desc}</p>
    <label class="btn pri" ref=${mxSt('cursor:pointer;display:inline-block')}>${s.photoLabel}<input type="file" id="mx-file" accept="image/*" ref=${mxSt('display:none')} /></label><div id="mx-st" class="muted" ref=${mxSt('margin-top:6px')}>${s.st}</div></div>`,
    mxH`<div class="box" ref=${mxSt('margin-top:10px')} key="paste"><h3 ref=${mxSt('margin-top:0')}>📋 ${s.pasteTitle}</h3><p class="muted">${s.pasteDesc}</p>
    <textarea id="mx-paste" data-mxi="pt" rows="6" placeholder=${s.pastePh} defaultValue=${s.pasteVal} ref=${mxRS('width:100%', 'id', 'data-mxi', 'rows', 'style', 'placeholder')}></textarea><button class="btn pri" data-mx="parse" ref=${mxSt('margin-top:6px')}>${s.parse}</button></div>`,
    mxH`<div class="box" ref=${mxSt('margin-top:10px')} key="json"><h3 ref=${mxSt('margin-top:0')}>{ } ${s.jsonTitle}</h3><p class="muted">${s.jsonDesc}</p>
    <details><summary class="muted">${s.fmtTitle}</summary><pre dir="ltr" ref=${mxRS('white-space:pre-wrap;font-size:12px', 'dir', 'style')}>${s.fmtPre}</pre><p class="muted">${s.fmtPost}</p></details>
    <textarea id="mx-json" data-mxi="jt" rows="5" dir="ltr" defaultValue=${s.jsonVal} ref=${mxRS('width:100%', 'id', 'data-mxi', 'rows', 'dir', 'style')}></textarea><button class="btn pri" data-mx="jimp" ref=${mxSt('margin-top:6px')}>${s.imp}</button></div>`,
    s.draft ? mxH`<${MxDraft} key="draft" d=${s.draft} />` : ''];
}

function MxItemsBody(props) {
  const I = props.i;
  return [mxH`<div class="fsel" key="sel"><select data-fsel="iper" aria-label=${I.perAria}>${I.periods.map(p => mxH`<option key=${p.v} value=${p.v} ref=${p.on ? mxSelAttr : null}>${p.label}</option>`)}</select><select data-fsel="isort" aria-label=${I.sortAria}>${I.sorts.map(p => mxH`<option key=${p.v} value=${p.v} ref=${p.on ? mxSelAttr : null}>${p.label}</option>`)}</select></div>`,
    mxH`<div class="box" key="b">${I.rows.length ? I.rows.map(r => mxH`<div class="row" ref=${mxSt('align-items:flex-start')} key=${r.key}><div class="t"><b>${r.n}</b>${r.u ? [' ', mxH`<span class="chip" key="u">${r.u}</span>`] : ''}<div class="muted">${r.line1pre}<bdi>${r.qty}</bdi>${r.line1mid}<bdi>${r.spent}</bdi>${r.line1post}<bdi>${r.avg}</bdi></div>
      <div class="muted">${r.hasGap ? [r.gapPre, mxH`<b key="g"><bdi>${r.gap}</bdi></b>`, r.gapMid, r.perDay ? mxH`<bdi key="pd">${r.perDay}</bdi>` : '', r.gapTail] : r.noGap}</div></div></div>`) : mxH`<p class="muted" key="e">${I.emptyText}</p>`}</div>`,
    mxH`<p class="muted" key="hint">${I.hint}</p>`];
}

function MoneyScreen(props) {
  const d = props.data;
  return [mxH`<div class="pg-head" key="t"><div class="pg-title"><h1>${d.title}</h1><p class="pg-sub">${d.sub}</p></div>${d.add ? mxH`<button class="btn pri" data-mx="buyadd">${d.add}</button>` : ''}</div>`,
    mxH`<div class="fsel" key="tabs"><select data-fsel="mxtab" aria-label=${d.sectionAria}>${d.tabs.map(t => mxH`<option key=${t.v} value=${t.v} ref=${d.curTab === t.v ? mxSelAttr : null}>${t.label}</option>`)}</select></div>`,
    d.monthBar ? mxH`<div class="mxmon" key="mon"><button class="ib2" data-mx="mon" data-a="-1" aria-label=${d.monthBar.prevAria}>${d.monthBar.prevArrow}</button><b>${d.monthBar.label}</b><button class="ib2" data-mx="mon" data-a="1" aria-label=${d.monthBar.nextAria}>${d.monthBar.nextArrow}</button></div>` : '',
    d.sum ? mxH`<${MxSumBody} key="sum" s=${d.sum} />` : '',
    d.buy ? mxH`<${MxBuyBody} key="buy" b=${d.buy} />` : '',
    d.loans ? mxH`<${MxLoansBody} key="loans" l=${d.loans} />` : '',
    d.lists ? mxH`<${MxListsBody} key="lists" l=${d.lists} />` : '',
    d.scan ? mxH`<${MxScanBody} key="scan" s=${d.scan} />` : '',
    d.items ? mxH`<${MxItemsBody} key="items" i=${d.items} />` : ''];
}

export function mountMoney(view, data) { mxPg.mount(view, n => mxH`<${MoneyScreen} key=${n} data=${data} />`); }

export function unmountMoney() { mxPg.unmount(); }
