/* React: the Monthly report screen (📈) rendered with React 18 via js/reactpage.js (vendored UMD + htm, no build step). Markup, attributes and behavior match the old reportPage() string template exactly; all data and text are computed in js/report.js (reportPageData) with txRow view-models from app.js (txVM), and actions still flow through the delegated data-mx handlers. */
import { makePage } from './reactpage.js';

const rpPg = makePage(), rpH = rpPg.h, rpSt = rpPg.st;

export function RpTxRow(props) {
  const t = props.t, L = props.labels;
  return rpH`<div class="row" ref=${rpSt('align-items:flex-start')}><div class="t"><b><bdi>${t.amt.v}</bdi> ${t.amt.c}</b> <span class="chip">${t.chip}</span>${t.fx ? [' ', rpH`<span key="fx" class="chip ac">${L.fixed}</span>`] : ''}${t.items ? rpH`<div class="itn"><b>${t.items.parts.length === 1 && t.items.parts[0].qtyText ? [t.items.parts[0].n, rpH`<span key="q" ref=${rpSt('font-weight:400;opacity:.65;white-space:nowrap')}>${t.items.parts[0].qtyText}</span>`] : t.items.parts.map(p2 => p2.n).join('، ') + t.items.more}</b></div>` : ''}<span class="muted">${t.muted}</span>${t.ph ? rpH`<button class="txph" data-mx="phview" data-a=${t.ph} aria-label=${t.phAria}><img data-ph=${t.ph} alt="" /></button>` : ''}${t.details ? rpH`<details><summary class="muted">${L.itemsSummary}</summary>${t.details.map((i2, ix) => rpH`<div class="muted" key=${ix}>${i2.n} · ${i2.q} × ${i2.p} = <bdi>${i2.tot}</bdi></div>`)}</details>` : ''}</div><span class="ra"><button class="ib2" data-mx="txedit" data-a=${t.id} aria-label=${L.edit}>✏️</button><button class="ib2" data-mx="txdel" data-a=${t.id} aria-label=${L.del}>🗑</button></span></div>`;
}

function RpLi(props) {
  const rows = props.rows;
  return rows.length ? rows.map(i => rpH`<a class="row" href=${'#/item/' + i.id} key=${i.id}><div class="t"><b>${i.title}</b></div></a>`) : rpH`<p class="muted">${props.noneText}</p>`;
}

function ReportScreen(props) {
  const d = props.data;
  return [rpH`<div class="pg-head" key="t"><div class="pg-title"><h1>${d.title}</h1></div></div>`,
    rpH`<div class="mxmon" key="mon"><button class="ib2" data-mx="rmon" data-a="-1" aria-label=${d.prevAria}>${d.prevArrow}</button><b>${d.month}</b><button class="ib2" data-mx="rmon" data-a="1" aria-label=${d.nextAria}>${d.nextArrow}</button></div>`,
    rpH`<h2 key="lh">📚 ${d.learnTitle}</h2>`,
    rpH`<div class="box mxgrid" key="lg">${d.statCells.map(([l, n], ix) => rpH`<div key=${ix}><span class="muted">${l}</span><b>${n}</b></div>`)}</div>`,
    rpH`<h3 key="fh">${d.finTitle}</h3>`,
    rpH`<div class="box" key="fb"><${RpLi} rows=${d.fin} noneText=${d.noneText} /></div>`,
    d.started.length ? [rpH`<h3 key="sh">${d.startedTitle}</h3>`, rpH`<div class="box" key="sb"><${RpLi} rows=${d.started} noneText=${d.noneText} /></div>`] : '',
    rpH`<h2 key="mh">💰 ${d.spendTitle}</h2>`,
    rpH`<div class="box mxgrid" key="mg">${d.moneyCells.map(([l, v, c], ix) => rpH`<div key=${ix}><span class="muted">${l}</span><b><bdi>${v}</bdi> ${c}</b></div>`)}</div>`,
    d.cats.length ? rpH`<div class="box" ref=${rpSt('margin-top:8px')} key="cats">${d.cats.map((c, ix) => rpH`<div class="mxcat" key=${ix}><span>${c.name}</span><span><bdi>${c.v}</bdi>${c.bd ? [' / ', rpH`<bdi key="bd">${c.bd}</bdi>`] : ''}</span><div class="bar"><i ref=${rpSt('width:' + c.pct + '%')}></i></div></div>`)}</div>` : rpH`<p class="muted" key="cats">${d.noPurch}</p>`,
    d.top.length ? [rpH`<h3 key="th">${d.topTitle}</h3>`, rpH`<div class="box" key="tb">${d.top.map(t => rpH`<${RpTxRow} key=${t.id} t=${t} labels=${d.labels} />`)}</div>`] : '',
    rpH`<p class="muted" key="err">${d.errands}</p>`,
    rpH`<div class="big-btns noprint" key="btns"><button class="btn pri" data-mx="rcopy">📋 ${d.copyText}</button><button class="btn" data-mx="rprint">🖨 ${d.printText}</button></div>`];
}

export function mountReport(view, data) { rpPg.mount(view, n => rpH`<${ReportScreen} key=${n} data=${data} />`); }

export function unmountReport() { rpPg.unmount(); }
