/* Shared helper for the React-rendered screens (same vendored UMD + htm setup as js/inbox-react.js, no build step). makePage() returns an htm tag plus mount/unmount for one screen. React serializes inline styles through the CSSOM (which appends a trailing ";"), while the old string templates keep their authored style text; mount() rewrites style attributes back to the authored form so the resulting markup is identical, and removes any leftover .fab the old innerHTML swap would have cleared. */
export function makePage() {
  const h = htm.bind(React.createElement);
  let root = null, nonce = 0;
  const styled = new WeakSet();
  return {
    h,
    // st writes the authored style string verbatim; pass first=true when the old template puts style after class but before other attributes (refs normally run last); class keeps its leading spot, only the other attrs move after style
    st: (s, first) => el => { if (!el) return; styled.add(el); if (first) { const attrs = el.getAttributeNames().filter(a => a !== 'style' && a !== 'class').map(a => [a, el.getAttribute(a)]); el.setAttribute('style', s); attrs.forEach(([a, v]) => { el.removeAttribute(a); el.setAttribute(a, v); }); } else el.setAttribute('style', s); },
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
