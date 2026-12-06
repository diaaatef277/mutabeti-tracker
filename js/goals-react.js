/* React: the Year goals screen (🎯) rendered with React 18 via js/reactpage.js (vendored UMD + htm, no build step). Markup, attributes and behavior match the previous string-template rendering exactly; actions still flow through the delegated data-act handlers. */
import { makePage } from './reactpage.js';

const goalsPg = makePage(), goalsH = goalsPg.h, goalsSt = goalsPg.st;

function GoalBox(g) {
  const pc = g.pc;
  return goalsH`<div class="box" ref=${goalsSt('margin-bottom:8px')}><div ref=${goalsSt('display:flex;gap:8px;align-items:center')}><b ref=${goalsSt('flex:1')}>🎯 ${g.title} <small class="muted">${g.year}</small></b><span class=${'chip ' + (pc >= 100 ? 'ok' : 'ac')}>${g.txt ? g.txt + ' · ' : ''}${pc}%</span><span class="ra"><button class="ib2" data-act="gedit" data-id=${g.id} aria-label="تعديل">✏️</button><button class="ib2" data-act="gdel" data-id=${g.id} aria-label="حذف">🗑</button></span></div><div class=${'bar' + (pc >= 100 ? ' ok' : '')}><i ref=${goalsSt('width:' + pc + '%')}></i></div></div>`;
}

function GoalsScreen(props) {
  const rows = props.rows;
  return [goalsH`<div class="pg-head"><div class="pg-title"><h1>أهداف السنة</h1></div><button class="btn pri" data-act="gedit" data-id="">＋ هدف جديد</button></div>`,
    goalsH`<p class="muted">التقدم بيتحسب تلقائي من الكتب والكورسات والمهام المرتبطة. لأهداف العدد، بيتحسب اللي تخلصه بعد إنشاء الهدف مع رقم تبدأ بيه.</p>`,
    rows.length ? rows.map(g => goalsH`<${GoalBox} key=${g.id} ...${g} />`) : goalsH`<div class="empty"><b>🎯</b>مفيش أهداف لسه. اضغط هدف جديد</div>`];
}

export function mountGoals(view, rows) { goalsPg.mount(view, n => goalsH`<${GoalsScreen} key=${n} rows=${rows} />`); }

export function unmountGoals() { goalsPg.unmount(); }
