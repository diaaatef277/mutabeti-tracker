/* React: the collection screens (books, movies, plans, and learning) rendered with React 18 via js/reactpage.js (vendored UMD + htm, no build step). Markup, attributes and behavior match the previous collection() string template exactly; all data is computed in app.js (collectionData/itemVM) and actions still flow through the delegated data-act/data-fsel handlers. Inline event attributes (onerror) and <option selected> are set as real attributes because that is what the old markup serialized. */
import { makePage } from './reactpage.js';

const collPg = makePage(), collH = collPg.h, collSt = collPg.st;
const collSelAttr = el => { if (el) el.setAttribute('selected', ''); };
const collOnerr = el => { if (el) el.setAttribute('onerror', 'this.remove()'); };

function CollBar(props) {
  const p = props.pct;
  return collH`<div class=${'bar' + (p >= 100 ? ' ok' : '')}><i ref=${collSt('width:' + p + '%')}></i></div>`;
}

function CollCover(props) {
  const it = props.it, cls = props.cls || '';
  return collH`<div class=${'cov ' + cls} ref=${collSt('--g:' + it.coverGrad)}><div class="ph"><b>${it.icon}</b>${it.title}</div>${it.coverSrc ? collH`<img src=${it.coverSrc} alt="" loading="lazy" ref=${collOnerr} />` : ''}</div>`;
}

function CollSub(props) {
  const parts = props.parts || [];
  return parts.map(x => x[0] === 'stars' ? collH`<span class="stars">${'★'.repeat(x[1])}</span>` : x[1]);
}

function CollCard(props) {
  const it = props.it;
  return collH`<a class="card" href=${'#/item/' + it.id}><${CollCover} it=${it} /><div class="meta"><div class="nm">${it.title}</div><div class="muted"><${CollSub} parts=${it.subParts} /></div>${it.showBar ? collH`<${CollBar} pct=${it.pct} />` : ''}</div></a>`;
}

function CollRow(props) {
  const it = props.it;
  return collH`<a class="row" href=${'#/item/' + it.id}><div ref=${collSt('width:40px;flex:none')}><${CollCover} it=${it} /></div><div class="t"><b>${it.title}</b><span class="muted"><${CollSub} parts=${it.subParts} /></span></div><span class="chip">${it.statusLabel}</span></a>`;
}

function CollBoard(props) {
  return collH`<div class="board">${props.stl.map(([s, l]) => { const g = props.items.filter(i => i.statusOf === s); return collH`<div class="col" key=${s}><h3>${l + ' (' + g.length + ')'}</h3>${g.length ? g.map(i => collH`<a class="card" href=${'#/item/' + i.id} key=${i.id}><${CollCover} it=${i} /><div class="meta"><div class="nm">${i.title}</div><div class="muted"><${CollSub} parts=${i.subParts} /></div></div></a>`) : collH`<div class="muted" ref=${collSt('padding:6px')}>فاضي</div>`}</div>`; })}</div>`;
}

function CollTable(props) {
  const fields = props.fields;
  return collH`<div class="tblw"><table class="tbl"><thead><tr><th>الاسم</th>${fields.map(f => collH`<th key=${f[0]}>${f[1]}</th>`)}<th>التقدم</th></tr></thead><tbody>${props.items.map(it => collH`<tr class="lk" tabindex="0" role="link" data-href=${'#/item/' + it.id} key=${it.id}><td><b>${(it.fav ? '⭐ ' : '') + it.icon + ' ' + it.title}</b></td>${it.tableCells.map((c, i) => collH`<td key=${i}>${c}</td>`)}<td ref=${collSt('min-width:90px')}>${it.showBar ? [it.pct + '%', collH`<${CollBar} pct=${it.pct} />`] : ''}</td></tr>`)}</tbody></table></div>`;
}

function CollFilter(props) {
  const f = props.f;
  return collH`<select data-fsel=${f.act} data-k=${props.k} aria-label=${f.all}>${f.noAll ? '' : collH`<option value="all">${f.all}</option>`}${f.opts.map(([v, l]) => collH`<option key=${v} value=${v} ref=${f.cur === v ? collSelAttr : null}>${l}</option>`)}</select>`;
}

function CollBody(props) {
  const d = props.data;
  if (!d.items.length) return collH`<div class="empty"><b>${d.typeIcon}</b>${d.emptyText}</div>`;
  if (d.view === 'gallery') return collH`<div class="gallery">${d.items.map(it => collH`<${CollCard} key=${it.id} it=${it} />`)}</div>`;
  if (d.view === 'table') return collH`<${CollTable} items=${d.items} fields=${d.tableFields} />`;
  if (d.view === 'board') return collH`<${CollBoard} items=${d.items} stl=${d.stl} />`;
  return collH`<div class="box list">${d.items.map(it => collH`<${CollRow} key=${it.id} it=${it} />`)}</div>`;
}

export function CollScreen(props) {
  const d = props.data;
  const seg = [['gallery', '▦'], ['board', '☰'], ['list', '≡'], ['table', '▤']];
  return [collH`<div class="hrow"><h1>${d.iconTitle}</h1><button class="btn pri" data-act="add" data-t=${d.type}>${d.addText}</button></div>`,
    collH`<div class="tool"><input type="search" id="cq" data-k=${d.key} placeholder="بحث" defaultValue=${d.q} /><div class="seg">${seg.map(([v, l]) => collH`<button key=${v} class=${d.view === v ? 'on' : ''} data-act="view" data-t=${d.type} data-v=${v} aria-label=${d.segLabels[v]}>${l}</button>`)}</div></div>`,
    d.filters.length ? collH`<div class="fsel">${d.filters.map(f => collH`<${CollFilter} key=${f.act} f=${f} k=${d.key} />`)}</div>` : '',
    collH`<div id="collection-results"><${CollBody} data=${d} /></div>`,
    collH`<button class="fab" data-act="add" data-t=${d.type} aria-label="إضافة">+</button>`];
}

export function mountCollection(view, data) { collPg.mount(view, n => collH`<${CollScreen} key=${n} data=${data} />`); }

export function unmountCollection() { collPg.unmount(); }
