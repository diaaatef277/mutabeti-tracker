/* React trial: the Inbox screen rendered with React 18, loaded from vendored UMD builds (js/vendor/) as classic scripts - no build step, works on GitHub Pages and offline through the service worker. Markup, attributes and behavior match the previous string-template rendering exactly; events still flow through the app's delegated data-act handlers. */
// Same guard as js/reactpage.js: a missing React or htm global must not throw while this module evaluates.
const inboxHtm = (typeof htm === 'function' && typeof React === 'object' && React && typeof React.createElement === 'function') ? htm.bind(React.createElement) : null;
import { makePage } from './reactpage.js';

// Same page helper as every other React screen: it owns the root, the render pass and the cleanup, and it applies
// the markup-fidelity fixes (authored style strings, attribute order) that the inbox markup needs as much as the rest.
const inboxPg = makePage();
const inboxHtm = inboxPg.h;
const inboxHost = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };

function InboxScreen(props) {
  const items = props.items, dfmt = props.dfmt;
  const rows = items.slice().reverse().map(x => inboxHtm`<div class="row"><div class="t"><b>${x.url ? inboxHtm`<a href=${x.url} target="_blank" rel="noopener noreferrer">${x.text}</a>` : x.text}</b><span class="muted">${x.url ? '🔗 ' + inboxHost(x.url) + ' · ' : ''}${x.created ? dfmt(x.created) : ''}</span></div><button class="btn sm" data-act="inboxTask" data-id=${x.id}>تحويل لمهمة</button><button class="ib2" data-act="inboxDel" data-id=${x.id} aria-label="حذف">🗑</button></div>`);
  return [inboxHtm`<div class="pg-head"><div class="pg-title"><h1>صندوق الوارد</h1></div><span class="chip">${items.length}</span></div>`,
    inboxHtm`<p class="muted">اجمع أي فكرة أو مهمة بسرعة، ورتّبها لاحقًا.</p>`,
    inboxHtm`<div class="qa"><input id="inbox-input" maxLength="240" placeholder="اكتب أي حاجة عايز تفتكرها…" /><button class="btn pri" data-act="inboxAdd">＋ إضافة</button></div>`,
    inboxHtm`<div class="box list">${items.length ? rows : inboxHtm`<div class="empty">📭 صندوق الوارد فارغ حاليًا</div>`}</div>`];
}

export function mountInbox(view, data) { inboxPg.mount(view, n => inboxHtm`<${InboxScreen} key=${n} items=${data.items} dfmt=${data.dfmt} />`); }

export function unmountInbox() { inboxPg.unmount(); }
