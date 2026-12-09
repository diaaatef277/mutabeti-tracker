/* React: the Settings screen (⚙️) rendered with React 18 via js/reactpage.js (vendored UMD + htm, no build step). Markup, attributes and behavior match the old settings()/cloudBox()/lockSettingsBox()/installBox() string templates exactly; all data and text are computed in app.js (settingsData), and actions still flow through the delegated data-act / data-sb / data-mx handlers. */
import { makePage } from './reactpage.js';

const stPg = makePage(), stH = stPg.h, stSt = stPg.st, stOrd = stPg.ord;
const stNameRef = el => { if (!el) return; stOrd('id', 'value')(el); };
const stCrRef = el => { if (!el) return; stOrd('data-cr', 'value', 'aria-label')(el); stSt('width:7.5em')(el); };
const stNewRef = el => { if (!el) return; stOrd('type', 'id', 'placeholder')(el); };
const stFileRef = el => { if (!el) return; stOrd('type', 'id', 'accept')(el); el.setAttribute('hidden', ''); };

function StHead(props) {
  const d = props.d;
  return [stH`<div class="pg-head" key="t"><div class="pg-title"><h1>${d.title}</h1></div></div>`,
    stH`<div class="box" key="b"><div class="fld"><label>${d.nameLabel}</label><input id="sname" defaultValue=${d.name} ref=${stNameRef} /></div>
    <div class="fld"><label>${d.langLabel}</label><div class="seg" ref=${stSt('display:inline-flex')}>${d.langs.map(x => stH`<button key=${x.v} class=${x.on ? 'on' : ''} data-act="lang" data-v=${x.v}>${x.l}</button>`)}</div></div>
    <div class="fld"><label>${d.themeLabel}</label><div class="seg" ref=${stSt('display:inline-flex')}>${d.themes.map(x => stH`<button key=${x.v} class=${x.on ? 'on' : ''} data-act="theme" data-v=${x.v}>${x.l}</button>`)}</div></div>
    <div class="fld"><label>${d.accentLabel}</label><div class="swatches">${d.accents.map(x => stH`<button key=${x.v} class=${'sw' + (x.on ? ' on' : ' ')} ref=${el => { if (!el) return; stOrd('class')(el); stSt('--c:' + x.c)(el); stOrd('data-act', 'data-v', 'aria-label', 'aria-pressed')(el); }} data-act="accent" data-v=${x.v} aria-label=${x.l} aria-pressed=${x.pressed}></button>`)}</div></div></div>`];
}

function StCats(props) {
  const d = props.d;
  return [stH`<h2 key="h">${d.catsTitle}</h2>`,
    stH`<div class="box" key="b"><p class="muted">${d.catsDesc}</p>
    ${d.groups.map(g => stH`<div class="fld" key=${g.g}><label>${g.label}</label><div class="chips" ref=${stSt('flex-wrap:wrap')}>${g.cats.map(c => stH`<span class="catrow" key=${c.i} ref=${stSt('display:inline-flex;gap:4px;margin:2px')}><input data-cr=${g.g + '|' + c.i} defaultValue=${c.c} aria-label=${g.editAria} ref=${stCrRef} /><button class="btn sm bad" data-act="catdel" data-g=${g.g} data-i=${c.i} aria-label=${g.delAria}>🗑</button></span>`)}</div>
    <div class="tl" ref=${stSt('margin-top:6px')}><input type="text" id=${'newcat-' + g.g} placeholder=${g.ph} ref=${stNewRef} /><button class="btn" data-act="catadd" data-g=${g.g}>${g.add}</button></div>
    <button class="btn sm" data-act="catreset" data-g=${g.g} ref=${stSt('margin-top:6px')}>${g.reset}</button></div>`)}</div>`];
}

function StCloud(props) {
  const c = props.c;
  return [stH`<h2 key="h">☁️ ${c.title}</h2>`,
    c.signedIn
      ? stH`<div class="box" key="b"><p class="muted">${c.signedAs} <b dir="ltr">${c.email}</b></p><div id="sbstat">${c.stat ? stH`<div class=${'state state-' + c.statKind} role=${c.statKind === 'error' ? 'alert' : 'status'}>${c.statKind === 'loading' ? stH`<i class="spin" aria-hidden="true"></i>` : c.statKind === 'error' ? stH`<b aria-hidden="true">⚠️</b>` : ''}<p>${c.stat}</p></div>` : ''}</div><div class="big-btns"><button class="btn pri" data-sb="now">${c.now}</button><button class="btn" data-sb="out">${c.out}</button></div><div class="big-btns"><button class="btn" data-sb="hist">${c.hist}</button></div></div>`
      : stH`<div class="box" key="b"><p class="muted">${c.desc}</p>
    <div class="fld"><label>${c.emailLabel}</label><input id="sbem" type="email" autoComplete="username" dir="ltr" /></div>
    <div class="fld"><label>${c.pwLabel}</label><input id="sbpw" type="password" autoComplete="current-password" dir="ltr" /></div>
    <div class="big-btns"><button class="btn pri" data-sb="in">${c.signIn}</button></div><p class="muted" id="sbmsg"></p></div>`];
}

function StBackup(props) {
  const d = props.d;
  return [stH`<h2 key="h">${d.backupTitle}</h2>`,
    stH`<div class="box" key="b"><p class="muted">${d.backupPre + d.backupTail}</p>
    <div class="big-btns"><button class="btn pri" data-act="export">${d.exportBtn}</button><button class="btn" data-act="showjson">${d.jsonBtn}</button><label class="btn" ref=${stSt('cursor:pointer')}>${d.importBtn}<input type="file" id="ifile" accept=".json,.txt,application/json,text/plain" ref=${stFileRef} /></label>${d.restoreBtn ? stH`<button class="btn" data-act="restoreprev" key="r">${d.restoreBtn}</button>` : ''}${d.rawBtn ? stH`<button class="btn" data-act="dlraw" key="w">${d.rawBtn}</button>` : ''}</div>
    <p class="muted" key="sh">${d.snapsTitle} <small>${d.snapsHint}</small></p>
    ${d.snaps.length ? stH`<div class="box list" key="sl">${d.snaps.map(r => stH`<div class="row" key=${r.i}><span class="t">${r.when}</span><button class="btn sm" data-act="snaprest" data-i=${r.i}>${r.restore}</button></div>`)}</div>` : stH`<p class="muted" key="se">${d.snapsEmpty}</p>`}
    <div id="jsonbox"></div></div>`,
    stH`<h2 key="dh">${d.dataTitle}</h2>`,
    stH`<div class="box" key="d"><div class="big-btns"><button class="btn" data-act="demo">${d.demoBtn}</button><button class="btn bad" data-act="wipe">${d.wipeBtn}</button></div>${d.wipeWarn ? stH`<p class="muted" key="w">${d.wipeWarn}</p>` : ''}</div>`];
}

function StLock(props) {
  const L = props.l;
  return [stH`<h2 key="h">${L.title}</h2>`,
    stH`<div class="box" key="b"><p class="pinlab"><b>${L.label}</b></p><p class="muted">${L.desc}</p>
    <div class="fld"><label>${L.l1}</label><input id="pin1" type="password" inputMode="numeric" maxLength="12" autoComplete="off" /></div>
    <div class="fld"><label>${L.l2}</label><input id="pin2" type="password" inputMode="numeric" maxLength="12" autoComplete="off" /></div>
    ${L.has ? stH`<div class="fld" key="cur"><label>${L.l0}</label><input id="pin0" type="password" inputMode="numeric" maxLength="12" autoComplete="off" /></div>` : ''}
    <p class="muted pinhint">${L.hint}</p>
    <div class="big-btns"><button class="btn pri" data-mx="pinset">${L.set}</button>${L.off ? stH`<button class="btn bad" data-mx="pinoff" key="off">${L.off}</button>` : ''}</div></div>`];
}

function StInstall(props) {
  const I = props.i;
  return [stH`<h2 key="h">${I.title}</h2>`,
    stH`<div class="box" key="b"><p class="muted">${I.desc}</p><p class="muted">${I.st}</p>
    <div class="big-btns">${I.prompt ? stH`<button class="btn pri" data-mx="pwainstall" key="p">${I.install}</button>` : ''}<button class="btn" data-mx="swdl">${I.dl}</button></div></div>`];
}

function SettingsScreen(props) {
  const d = props.data;
  return [stH`<${StHead} key="head" d=${d} />`,
    stH`<${StCats} key="cats" d=${d} />`,
    stH`<${StCloud} key="cloud" c=${d.cloud} />`,
    stH`<${StBackup} key="backup" d=${d} />`,
    stH`<${StLock} key="lock" l=${d.lock} />`,
    stH`<${StInstall} key="inst" i=${d.install} />`,
    stH`<p class="muted" key="rep"><a class="btn" href="#/report">${d.reportLink}</a></p>`,
    stH`<p class="muted" ref=${stSt('margin-top:20px')} key="ver">${d.version}</p>`];
}

export function mountSettings(view, data) { stPg.mount(view, n => stH`<${SettingsScreen} key=${n} data=${data} />`); }

export function unmountSettings() { stPg.unmount(); }
