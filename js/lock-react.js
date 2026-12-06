/* React: the PIN lock overlay (🔒). Like the sign-in overlay it is not a routed screen: lockui.js still creates the #lock container and owns the verification, the attempt counter, the block timer and the handlers; this file only renders its markup with React. Element ids, attributes, text and behaviour are identical to the old string template, which stays as the fallback. */
import { makePage } from './reactpage.js';

const lkPg = makePage(), lkH = lkPg.h, lkSt = lkPg.st, lkOrd = lkPg.ord;
const lkInRef = el => { if (!el) return; lkOrd('id', 'type', 'inputmode', 'autocomplete', 'maxlength', 'placeholder')(el); };

function LockBody(props) {
  const m = props.m;
  return lkH`<div class="lockbox"><div ref=${lkSt('font-size:42px')}>🔒</div><h2>${m.title}</h2><input id="lockin" type="password" inputMode="numeric" autoComplete="off" maxLength="12" placeholder=${m.ph} ref=${lkInRef} /><div id="lockmsg" class="muted" ref=${lkSt('min-height:20px')}></div><button class="btn pri" id="lockgo">${m.unlock}</button><p><button class="btn sm" id="lockforgot">${m.forgot}</button></p></div>`;
}

export function mountLock(el, m) { lkPg.mount(el, n => lkH`<${LockBody} key=${n} m=${m} />`); }

export function unmountLock() { lkPg.unmount(); }
