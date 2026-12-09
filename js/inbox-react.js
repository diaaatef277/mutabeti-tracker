/* React trial: the Inbox screen rendered with React 18, loaded from vendored UMD builds (js/vendor/) as classic scripts - no build step, works on GitHub Pages and offline through the service worker. Markup, attributes and behavior match the previous string-template rendering exactly; events still flow through the app's delegated data-act handlers. */
import { makePage } from './reactpage.js';

// Same page helper as every other React screen: it owns the root, the render pass and the cleanup, and it applies
// the markup-fidelity fixes (authored style strings, attribute order) that the inbox markup needs as much as the rest.
const inboxPg = makePage();
const inboxHtm = inboxPg.h;
// The destination is shown to the reader, so a long path is cut with an ellipsis and the full URL stays in title.
const inboxDest = u => { try { const x = new URL(u); return x.hostname.replace(/^www\./, '') + (x.pathname && x.pathname !== '/' ? x.pathname : '') + (x.search || ''); } catch (e) { return String(u || ''); } };
const inboxClamp = (t, n) => { const s = String(t == null ? '' : t); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };

function InboxScreen(props) {
  const items = props.items, dfmt = props.dfmt;
  const rows = items.slice().reverse().map(x => {
    const full = String(x.text == null ? '' : x.text);
    const shown = inboxClamp(full, 64);
    return inboxHtm`<div class="row"><div class="t"><b class="ell" title=${full}>${x.url ? inboxHtm`<a href=${x.url} title=${x.url} target="_blank" rel="noopener noreferrer">${shown}</a>` : shown}</b><span class="muted">${x.url ? inboxHtm`🔗 <span dir="ltr" title=${x.url}>${inboxClamp(inboxDest(x.url), 48)}</span> · ` : ''}${x.created ? dfmt(x.created) : ''}</span></div><button class="btn sm" data-act="inboxTask" data-id=${x.id} aria-label=${'تحويل لمهمة: ' + full}>تحويل لمهمة</button><button class="ib2" data-act="inboxDel" data-id=${x.id} aria-label=${'حذف من صندوق الوارد: ' + full}>🗑</button></div>`;
  });
  return [inboxHtm`<div class="pg-head"><div class="pg-title"><h1>صندوق الوارد</h1></div><span class="chip">${items.length}</span></div>`,
    inboxHtm`<p class="muted">اجمع أي فكرة أو مهمة بسرعة، ورتّبها لاحقًا.</p>`,
    inboxHtm`<div class="qa"><input id="inbox-input" maxLength="240" placeholder="اكتب أي حاجة عايز تفتكرها…" /><button class="btn pri" data-act="inboxAdd">＋ إضافة</button></div>`,
    inboxHtm`<div class="box list">${items.length ? rows : inboxHtm`<div class="empty">📭 صندوق الوارد فارغ حاليًا</div><p class="muted">الصق أي لينك أو اكتب فكرة في المربع اللي فوق، وهتلاقيها هنا. «تحويل لمهمة» تحولها لمهمة، و🗑 تمسحها.</p>`}</div>`];
}

export function mountInbox(view, data) { inboxPg.mount(view, n => inboxHtm`<${InboxScreen} key=${n} items=${data.items} dfmt=${data.dfmt} />`); }

export function unmountInbox() { inboxPg.unmount(); }
