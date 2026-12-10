/* React: the Tasks screen (✅) rendered with React 18 via js/reactpage.js (vendored UMD + htm, no build step). Markup, attributes and behavior match the old tasks() string template exactly; data is computed in app.js (tasksData/taskVM) and actions still flow through the delegated data-act/data-fsel handlers. */
import { makePage, pageHead } from './reactpage.js';

const tasksPg = makePage(), tasksH = tasksPg.h, tasksSt = tasksPg.st;
const tasksSel = el => { if (el) el.setAttribute('selected', ''); };

function TaskRow(props) {
  const t = props.t;
  return tasksH`<div class=${'row' + (t.done ? ' done' : '')}><button class=${'ck' + (t.done ? ' on' : '')} data-act="tick" data-id=${t.id} aria-label="تم">${t.done ? '✓' : ''}</button>${t.today ? tasksH`<span class="ckday" title="العلامة بتحسب النهارده">${t.today}</span>` : null}<div class="t"><a href=${'#/item/' + t.id}><i class=${'pd p-' + t.prio} title=${t.prio}></i>${t.title}</a><span class="muted">${t.muted}</span></div>${t.sub ? tasksH`<span class="sp" title=${t.sub.p + '%'}><span class=${'chip ' + (t.sub.p >= 100 ? 'ok' : 'ac')}>${t.sub.text}</span><span class=${'bar' + (t.sub.p >= 100 ? ' ok' : '')}><i ref=${tasksSt('width:' + t.sub.p + '%')}></i></span></span>` : ''}${t.subt ? tasksH`<span class=${'chip ' + (t.subt.p === 100 ? 'ok' : 'ac')} title="المهام الفرعية المستقلة">${t.subt.text}</span>` : ''}${t.streak ? tasksH`<span class="chip warn">${t.streak}</span>` : ''}<span class="ra"><button class="ib2" data-act="redit" data-id=${t.id} aria-label="تعديل">✏️</button><button class="ib2" data-act="rdel" data-id=${t.id} aria-label="حذف">🗑</button></span></div>`;
}

function TasksScreen(props) {
  const d = props.data;
  return [pageHead(tasksH, d.head),
    tasksH`<div class="qa"><input id="qat" placeholder="＋ اكتب مهمة جديدة واضغط Enter" maxLength="200" /><select id="qaf" aria-label="التكرار">${d.freqOpts.map(([f, l]) => tasksH`<option key=${f} value=${f} ref=${f === d.qaFreq ? tasksSel : null}>${l}</option>`)}</select><button class="btn pri" data-act="qadd">إضافة</button></div>`,
    tasksH`<div class="tool"><input type="search" id="tq" placeholder="ابحث في المهام" defaultValue=${d.q} /></div>`,
    tasksH`<div class="fsel"><select data-fsel="tsort" aria-label="ترتيب"><option value="def" ref=${d.sort === 'def' ? tasksSel : null}>ترتيب: الافتراضي</option><option value="prio" ref=${d.sort === 'prio' ? tasksSel : null}>ترتيب: الأولوية</option></select><select data-fsel="tfreq" aria-label="التكرار"><option value="all" ref=${d.freq === 'all' ? tasksSel : null}>كل التكرارات</option><option value="today" ref=${d.freq === 'today' ? tasksSel : null}>النهارده</option><option value="overdue" ref=${d.freq === 'overdue' ? tasksSel : null}>المتأخرة</option>${d.freqOpts.map(([f, l]) => tasksH`<option key=${f} value=${f} ref=${d.freq === f ? tasksSel : null}>${l}</option>`)}</select>${d.cats.length ? tasksH`<select data-fsel="tcat" aria-label="التصنيف"><option value="all">كل التصنيفات</option>${d.cats.map(c => tasksH`<option key=${c} value=${c} ref=${d.cat === c ? tasksSel : null}>${c}</option>`)}</select>` : ''}</div>`,
    tasksH`<div class="chips">${d.dayOpts.map(([v, l]) => tasksH`<button key=${v} class=${d.day === v ? 'on' : ''} data-act="tday" data-v=${v}>${l}</button>`)}</div>`,
    d.day === 'custom' ? tasksH`<div class="tool"><input type="date" id="tdaydate" defaultValue=${d.dayDate || ''} aria-label="تاريخ" /></div>` : null,
    tasksH`<div id="task-results">${d.groups.length ? d.groups.map(g => [tasksH`<h2 key=${g.f}>${g.title}<small class="muted">${g.counts}</small></h2>`, tasksH`<div class="box list" key=${g.f + 'b'}>${g.tasks.map(t => tasksH`<${TaskRow} key=${t.id} t=${t} />`)}</div>`]).concat(d.pager ? [tasksH`<div class="chips" key="pg" ref=${tasksSt('align-items:center;justify-content:space-between')}><button class="btn sm" data-act="tpage" data-v="prev" disabled=${d.pager.page <= 1 ? true : undefined}>${d.pager.prev}</button><span class="muted">${d.pager.text}</span><button class="btn sm" data-act="tpage" data-v="next" disabled=${d.pager.page >= d.pager.pages ? true : undefined}>${d.pager.next}</button></div>`, d.pager.pages > 1 ? tasksH`<div class="chips" key="pn">${Array.from({ length: d.pager.pages }, (_, i) => i + 1).map(n => tasksH`<button key=${n} class=${n === d.pager.page ? 'on' : ''} data-act="tpage" data-v=${n}>${n}</button>`)}</div>` : null] : []) : tasksH`<div class="empty"><b>📝</b>مفيش مهام هنا. اكتب مهمة في المربع اللي فوق واضغط «إضافة»</div>`}</div>`];
}

export function mountTasks(view, data) { tasksPg.mount(view, n => tasksH`<${TasksScreen} key=${n} data=${data} />`); }

export function unmountTasks() { tasksPg.unmount(); }
