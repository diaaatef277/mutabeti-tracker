/* Shared helper for the React-rendered screens (same vendored UMD + htm setup as js/inbox-react.js, no build step). makePage() returns an htm tag plus mount/unmount for one screen. React serializes inline styles through the CSSOM (which appends a trailing ";"), while the old string templates keep their authored style text; mount() rewrites style attributes back to the authored form so the resulting markup is identical, and removes any leftover .fab the old innerHTML swap would have cleared. */
export function makePage() {
  // Bind only when the vendored React and htm globals actually loaded. If one of them is missing (a corrupt
  // cache, an offline first run) this used to throw while the module was being evaluated, before the router
  // could fall back to the old templates, and the whole app failed to start. mount() is only reached when the
  // router has already confirmed React is available, so a null h is never used.
  const h = (typeof htm === 'function' && typeof React === 'object' && React && typeof React.createElement === 'function') ? htm.bind(React.createElement) : null;
  let root = null, nonce = 0;
  const styled = new WeakSet();
  return {
    h,
    // st writes the authored style string verbatim; pass first=true when the old template puts style after class but before other attributes (refs normally run last); class keeps its leading spot, only the other attrs move after style
    st: (s, first) => el => { if (!el) return; styled.add(el); if (first) { const attrs = el.getAttributeNames().filter(a => a !== 'style' && a !== 'class').map(a => [a, el.getAttribute(a)]); el.setAttribute('style', s); attrs.forEach(([a, v]) => { el.removeAttribute(a); el.setAttribute(a, v); }); } else el.setAttribute('style', s); },
    // ord reorders an element's attributes into the old template's order (React moves value/defaultValue to the end; the old markup often has value mid-list). Unlisted attributes keep their relative order after the listed ones.
    ord: (...order) => el => { if (!el) return; const attrs = {}; el.getAttributeNames().forEach(a => { attrs[a] = el.getAttribute(a); }); const seq = order.filter(a => a in attrs).concat(Object.keys(attrs).filter(a => !order.includes(a))); seq.forEach(a => el.removeAttribute(a)); seq.forEach(a => el.setAttribute(a, attrs[a])); },
    mount(view, element) {
      view.querySelectorAll(':scope > .fab').forEach(x => x.remove());
      if (!root) root = ReactDOM.createRoot(view);
      const n = ++nonce;
      ReactDOM.flushSync(() => { root.render(element(n)); });
      view.querySelectorAll('[style]').forEach(el => { if (styled.has(el)) return; const s = el.getAttribute('style'); if (/;$/.test(s)) el.setAttribute('style', s.replace(/;+$/, '')); });
    },
    unmount() { if (root) { root.unmount(); root = null; } }
  };
}

/* A cover or avatar image removes itself when the file behind it is gone. The old templates wrote the inline
   onerror attribute; React sets it through a ref, and five screens were each carrying the same one-liner. */
export const imgOnerr = el => { if (el) el.setAttribute('onerror', 'this.remove()'); };
// Dates are typed and shown as dd/mm/yyyy everywhere; storage stays ISO (yyyy-mm-dd).
export const dmyOf = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso == null ? '' : iso)); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; };
/* The dd/mm/yyyy text box with the calendar button beside it, for the React screens. attrs are the date input's own
   attributes; the box and the input are kept in step by the delegated listeners in js/app.js. */
export const dmyField = (h, attrs, iso, req) => h`<span class=${'dtwrap' + (iso ? ' hasval' : '')}><input class=${'dttext' + (iso ? '' : ' ph')} type="text" inputMode="numeric" autoComplete="off" spellCheck=${false} placeholder="dd/mm/yyyy" defaultValue=${dmyOf(iso)} />${req ? '' : h`<button type="button" class="dtclear" aria-label=${(document.documentElement.lang === 'en' ? 'Clear date' : 'مسح التاريخ')} tabIndex=${-1}>×</button>`}<span class="dtcalico" aria-hidden="true">${h`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M8 3v4M16 3v4M3 11h18" /></svg>`}</span><input ...${attrs} type="date" class="dtnative" aria-label="dd/mm/yyyy" defaultValue=${iso || ''} /></span>`;

/* Shared page header (title, subtitle, primary action, optional stat cards). Same markup as phHtml() in app.js. */
export function pageHead(h, d) {
  return [h`<div class="pg-head" key="ph"><div class="pg-title"><h1>${d.title}</h1><p class="pg-sub">${d.sub}</p></div>${d.btn ? h`<button class="btn pri" data-act="add" data-t=${d.btn.t}>${d.btn.label}</button>` : ''}</div>`,
    d.stats ? h`<div class="pg-stats" key="ps">${d.stats.map((x, i) => h`<div class="box pg-stat" key=${i}><span class="pg-stat-l">${x.l}</span><b class="pg-stat-n">${x.n}</b></div>`)}</div>` : ''];
}
