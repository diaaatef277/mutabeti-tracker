/* React: the More screen (☰) rendered with React 18 via js/reactpage.js (vendored UMD + htm, no build step, works on GitHub Pages and offline through the service worker). Markup, attributes and behavior match the previous string-template rendering exactly; navigation stays plain hash links. */
import { makePage } from './reactpage.js';

const morePg = makePage(), moreH = morePg.h;

// The links and their grouping come from moreGroups() in app.js, so the old template and this screen read one list.
function MoreScreen(props) {
  const groups = props.groups || [];
  return [moreH`<div class="pg-head"><div class="pg-title"><h1>المزيد</h1></div></div>`,
    ...groups.map(g => moreH`<div key=${g.title}>
      <h2>${g.title}</h2>
      <div class="box list">${g.links.map(x => moreH`<a class="row" href=${x[0]} key=${x[0]}><span style=${{ fontSize: '22px' }}>${x[1]}</span><b class="t">${x[2]}</b><span class="muted">‹</span></a>`)}</div>
    </div>`)];
}

export function mountMore(view, groups) { morePg.mount(view, n => moreH`<${MoreScreen} key=${n} groups=${groups} />`); }

export function unmountMore() { morePg.unmount(); }
