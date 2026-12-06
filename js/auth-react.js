/* React: the sign-in / create-account overlay (☁️). The overlay is not a routed screen: app.js still creates the #authscr container, owns the logic, the values, the messages and the handlers exactly as before; this file only renders its markup with React so every piece of UI markup lives in a component. Element ids, attributes, text and behaviour are identical to the old string template. */
import { makePage } from './reactpage.js';

const auPg = makePage(), auH = auPg.h, auSt = auPg.st;

function AuthBody(props) {
  const m = props.m;
  return auH`<div class="lockbox"><div ref=${auSt('font-size:42px')}>☁️</div><h2>${m.title}</h2><p class="muted">${m.desc}</p><input id="aem" type="email" autoComplete="username" dir="ltr" placeholder=${m.emailPh} /><input id="apw" type="password" autoComplete=${m.up ? 'new-password' : 'current-password'} dir="ltr" placeholder=${m.pwPh} />${m.up ? auH`<input id="apw2" type="password" autoComplete="new-password" dir="ltr" placeholder=${m.pw2Ph} />` : ''}<div id="amsg" class="muted" ref=${auSt('min-height:20px')}></div><button class="btn pri" id="ago">${m.submit}</button><p><button class="btn sm" id="amode">${m.modeLabel}</button></p><p><button class="btn sm" id="askip">${m.skip}</button></p></div>`;
}

export function mountAuth(el, m) { auPg.mount(el, n => auH`<${AuthBody} key=${n} m=${m} />`); }

export function unmountAuth() { auPg.unmount(); }
