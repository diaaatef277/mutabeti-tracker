/* React: the More screen (☰) rendered with React 18 via js/reactpage.js (vendored UMD + htm, no build step, works on GitHub Pages and offline through the service worker). Markup, attributes and behavior match the previous string-template rendering exactly; navigation stays plain hash links. */
import { makePage } from './reactpage.js';

const morePg = makePage(), moreH = morePg.h;

const MORE_LINKS = [['#/movies', '🎬', 'الأفلام والمسلسلات'], ['#/learning', '🎓', 'التعلّم'], ['#/plans', '🗺️', 'الخطط'], ['#/calendar', '📅', 'التقويم'], ['#/day', '🕒', 'جدول اليوم'], ['#/week', '📊', 'إحصائيات الأسبوع'], ['#/review', '📝', 'المراجعة الأسبوعية'], ['#/inbox', '📥', 'صندوق الوارد'], ['#/goals', '🎯', 'أهداف السنة'], ['#/report', '📈', 'التقرير الشهري'], ['#/yearplan', '🧭', 'الخطة السنوية'], ['#/settings', '⚙️', 'الإعدادات']];

function MoreScreen() {
  const rows = MORE_LINKS.map(x => moreH`<a class="row" href=${x[0]} key=${x[0]}><span style=${{ fontSize: '22px' }}>${x[1]}</span><b class="t">${x[2]}</b><span class="muted">‹</span></a>`);
  return [moreH`<div class="pg-head"><div class="pg-title"><h1>المزيد</h1></div></div>`,
    moreH`<div class="box list">${rows}</div>`];
}

export function mountMore(view) { morePg.mount(view, n => moreH`<${MoreScreen} key=${n} />`); }

export function unmountMore() { morePg.unmount(); }
