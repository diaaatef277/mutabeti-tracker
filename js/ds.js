/* Design system switch. Sets <html data-ds="blue-dark"> when the effective theme is dark
   and the accent is the default one; light theme and the other accents keep their own palettes.
   Reads the existing keys only (mutabeti_v2_theme, mutabeti_v2_accent); writes nothing. */
(function () {
  var d = document.documentElement, K = 'mutabeti_v2';
  function g(k) { try { return localStorage.getItem(K + k); } catch (e) { return null; } }
  var saved = g('_theme');
  if (saved === null && !d.getAttribute('data-theme')) d.setAttribute('data-theme', 'dark');
  function apply() {
    var t = d.getAttribute('data-theme');
    var a = d.hasAttribute('data-accent') ? d.getAttribute('data-accent') : (g('_accent') || 'green');
    var mq = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches;
    var dark = t === 'dark' || (t !== 'light' && mq);
    if (dark && a === 'green') d.setAttribute('data-ds', 'blue-dark'); else d.removeAttribute('data-ds');
  }
  window.dsApply = apply;
  apply();
  try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', apply); } catch (e) { }
})();
