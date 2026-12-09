/* React: the Item detail screen (#/item/<id>) rendered with React 18 via js/reactpage.js (vendored UMD + htm, no build step). Markup, attributes and behavior match the old detail() string template exactly; all data and text are computed in app.js (detailData) and actions still flow through the delegated data-act/data-f handlers. */
import { makePage, imgOnerr, dmyOf } from './reactpage.js';

const detPg = makePage(), detH = detPg.h, detSt = detPg.st, detOrd = detPg.ord;
const detSel = el => { if (el) el.setAttribute('selected', ''); };

function DetBar(props) {
  const p = props.pct;
  return detH`<div class=${'bar ' + (p >= 100 ? 'ok' : '')}><i ref=${detSt('width:' + p + '%')}></i></div>`;
}

function DetCover(props) {
  const it = props.it;
  return detH`<div class="cov " ref=${detSt('--g:' + it.coverGrad)}><div class="ph"><b>${it.icon}</b>${it.title}</div>${it.coverSrc ? detH`<img src=${it.coverSrc} alt="" loading="lazy" ref=${imgOnerr} />` : ''}</div>`;
}

function DetField(props) {
  const f = props.f;
  if (f.kind === 'select') return detH`<select undefined="" data-f=${f.k}>${f.opts.map(([ov, ol, sel]) => detH`<option key=${ov} value=${ov} ref=${sel ? detSel : null}>${ol}</option>`)}</select>`;
  if (f.kind === 'cat') return [detH`<input key="i" undefined="" data-f=${f.k} list="cats" defaultValue=${f.v} placeholder="اختر أو اكتب" ref=${detOrd('undefined', 'data-f', 'list', 'value', 'placeholder')} />`, detH`<datalist key="dl" id="cats">${f.cats.map(c => detH`<option key=${c} value=${c}></option>`)}</datalist>`];
  if (f.kind === 'num') return detH`<input undefined="" data-f=${f.k} type="number" inputMode="numeric" min="0" defaultValue=${f.v} />`;
  if (f.kind === 'date') return detH`<input undefined="" data-f=${f.k} type="text" inputmode="numeric" placeholder="dd/mm/yyyy" maxlength="10" defaultValue=${dmyOf(f.v)} />`;
  if (f.kind === 'time') return detH`<input undefined="" data-f=${f.k} type="time" defaultValue=${f.v} />`;
  if (f.kind === 'url') return detH`<input undefined="" data-f=${f.k} type="url" dir="ltr" defaultValue=${f.v} placeholder="https://" ref=${detOrd('undefined', 'data-f', 'type', 'dir', 'value', 'placeholder')} />`;
  return detH`<input undefined="" data-f=${f.k} type="text" defaultValue=${f.v} />`;
}

function DetProg(props) {
  const p = props.p, id = props.id;
  if (p.kind === 'playlist') return detH`<div class="box" ref=${detSt('margin-top:12px')}><b>${p.b1}</b> <span class="muted">${p.muted}</span><${DetBar} pct=${p.pct} /><div class="big-btns"><button class="btn" data-act="bump" data-id=${id} data-d="1">+1 فيديو</button><button class="btn" data-act="bump" data-id=${id} data-d="5">+5</button><button class="btn" data-act="bump" data-id=${id} data-d="-1">−1</button></div>${p.fin ? detH`<div class="muted" ref=${detSt('margin-top:6px')}>${p.fin}</div>` : ''}</div>`;
  if (p.kind === 'book') return detH`<div class="box" ref=${detSt('margin-top:12px')}><b>${p.b1}</b> <span class="muted">${p.muted}</span><${DetBar} pct=${p.pct} /><div class="big-btns"><button class="btn" data-act="bump" data-id=${id} data-d="10">+10 ص</button><button class="btn" data-act="bump" data-id=${id} data-d="25">+25</button><button class="btn" data-act="bump" data-id=${id} data-d="-10">−10</button></div>${p.fin ? detH`<div class="muted" ref=${detSt('margin-top:6px')}>${p.fin}</div>` : ''}</div>`;
  if (p.kind === 'cert') return detH`<div class="box" ref=${detSt('margin-top:12px')}><b>${p.b1}</b> <span class="muted">${p.muted}</span><${DetBar} pct=${p.pct} />${p.tp ? detH`<div class="muted" ref=${detSt('margin-top:6px')}>${p.tp}</div>` : ''}<div class="big-btns"><button class="btn" data-act="pomo" data-id=${id}>⏱ مؤقت مذاكرة</button></div>${p.focus ? detH`<div class="muted" ref=${detSt('margin-top:4px')}>${p.focus}</div>` : ''}</div>`;
  if (p.kind === 'task') return detH`<div class="box" ref=${detSt('margin-top:12px;display:flex;align-items:center;gap:10px')}><button class=${'ck ' + (p.done ? 'on' : '')} data-act="tick" data-id=${id}>${p.done ? '✓' : ''}</button><span>${p.stateText}</span>${p.streak ? detH`<span class="chip warn">${p.streak}</span>` : ''}${p.focus ? detH`<span class="chip">${p.focus}</span>` : ''}<button class="btn sm" data-act="pomo" data-id=${id}>⏱ مؤقت</button></div>`;
  return detH`<div class="box" ref=${detSt('margin-top:12px')}><div ref=${detSt('display:flex;align-items:center;gap:10px;flex-wrap:wrap')}><button class=${'ck ' + (p.done ? 'on' : '')} data-act="tick" data-id=${id}>${p.done ? '✓' : ''}</button><span>${p.stateText}</span>${p.streak ? detH`<span class="chip warn">${p.streak}</span>` : ''}${p.focus ? detH`<span class="chip">${p.focus}</span>` : ''}<button class="btn sm" data-act="pomo" data-id=${id}>⏱ مؤقت</button></div>${p.last14 ? [detH`<div class="h7" ref=${detSt('margin-top:10px')} key="h7">${p.last14.map((on, i) => detH`<i key=${i} class=${on ? 'on' : ''}></i>`)}</div>`, detH`<div class="muted" ref=${detSt('margin-top:4px')} key="lb">آخر 14 يوم</div>`] : ''}</div>`;
}

function DetTodo(props) {
  const x = props.x;
  return detH`<div class=${'tl ' + (x.d ? 'd' : '')}><button class=${'ck ' + (x.d ? 'on' : '')} data-act="todo" data-id=${x.itemId} data-i=${x.i}>${x.d ? '✓' : ''}</button><input class="tinp" data-te=${x.i} data-id=${x.itemId} defaultValue=${x.t} aria-label="تعديل" ref=${detOrd('data-te', 'data-id', 'value', 'aria-label')} /><button class="x" data-act="deltodo" data-id=${x.itemId} data-i=${x.i} aria-label="حذف">×</button></div>`;
}

function DetSubtask(props) {
  const x = props.x;
  return detH`<div class=${'tl ' + (x.done ? 'd' : '')}><button class=${'ck ' + (x.done ? 'on' : '')} data-act="subtaskTick" data-id=${x.itemId} data-subid=${x.id} aria-label=${x.done ? 'إلغاء إنجاز' : 'إنجاز المهمة الفرعية'}>${x.done ? '✓' : ''}</button><input class="tinp" data-subtask-edit=${x.id} data-id=${x.itemId} defaultValue=${x.t} aria-label="تعديل المهمة الفرعية" ref=${detOrd('data-subtask-edit', 'data-id', 'value', 'aria-label')} /><button class="x" data-act="subtaskDel" data-id=${x.itemId} data-subid=${x.id} aria-label="حذف المهمة الفرعية">×</button></div>`;
}

function DetLinkedNote(props) {
  const x = props.x;
  return detH`<div class="box" ref=${detSt('margin:8px 0')}><div class="muted" ref=${detSt('font-size:12px;margin-bottom:5px')}>${x.head}</div><textarea class="notes" data-linked-note-edit=${x.id} data-id=${x.itemId} rows="3" aria-label="تعديل الملاحظة المرتبطة">${x.text}</textarea><div class="big-btns"><button class="btn sm pri" data-act="linkedNoteSave" data-id=${x.itemId} data-noteid=${x.id}>حفظ التعديل</button><button class="btn sm bad" data-act="linkedNoteDel" data-id=${x.itemId} data-noteid=${x.id}>حذف</button></div></div>`;
}

function DetailScreen(props) {
  const d = props.data;
  if (!d.found) return detH`<div class="empty"><b>🤷</b>العنصر مش موجود<br /><a class="btn" href="#/">الرئيسية</a></div>`;
  const it = d;
  return [
    d.hasCover ? detH`<div class="hero" ref=${detSt('--g:' + d.grad)} key="hero">${d.coverSrc ? detH`<img src=${d.coverSrc} alt="" ref=${imgOnerr} />` : ''}<div class="acts"><label class="btn sm" ref=${detSt('cursor:pointer')}>📷 صورة من الجهاز<input type="file" accept="image/*" id="cfile" hidden=${true} /></label><button class="btn sm" data-act="coverurl" data-id=${d.id}>🔗 رابط</button>${d.canAutoCover ? detH`<button class="btn sm" data-act="autocover" data-id=${d.id}>🔎 تلقائي</button>` : ''}${d.hasCoverImg ? detH`<button class="btn sm" data-act="coverrm" data-id=${d.id}>إزالة</button>` : ''}</div></div>` : detH`<div key="hero" ref=${detSt('height:6px')}></div>`,
    detH`<div class="dhead" ref=${d.hasCover ? null : detSt('margin-top:8px')} key="dhead">${d.hasCover ? detH`<div class="poster"><${DetCover} it=${d.coverIt} /></div>` : ''}<div class="ttl pg-title"><textarea class="big" rows="2" data-f="title" aria-label="العنوان">${d.title}</textarea><p class="pg-sub"><span class="chip">${d.typeChip}</span></p></div><span class="pg-acts"><button class="favb" data-act="fav" data-id=${d.id} aria-label="مفضلة">${d.fav ? '⭐' : '☆'}</button><button class="btn sm" data-act="back">→ رجوع</button></span></div>`,
    d.hasCover ? detH`<div class="muted" ref=${detSt('margin-top:8px', true)} id="coverhint" key="hint">${d.coverHint ? ['مفيش صورة؟ ', detH`<a key="a" ref=${detSt('color:var(--ac)', true)} target="_blank" rel="noopener noreferrer" href=${d.coverHintUrl}>${d.coverHintLink}</a>`, ' وانزّل الصورة وارفعها من الجهاز.'] : ''}</div>` : '',
    detH`<${DetProg} key="prog" p=${d.prog} id=${d.id} />`,
    d.alerts.length ? detH`<div class="box warn-b" id="detalert" ref=${detSt('margin-top:12px', true)} key="alerts">${d.alerts.map((x, i) => detH`<div key=${i}>${x}</div>`)}</div>` : '',
    detH`<div class="props" key="props"><div class="prop"><label>الأيقونة</label><input data-f="icon" defaultValue=${d.icon} placeholder=${d.typeIcon} maxLength="4" ref=${detOrd('data-f', 'value', 'placeholder', 'maxlength')} /></div>${d.fields.map(f => detH`<div class="prop" key=${f.k}><label>${f.label}</label><${DetField} f=${f} /></div>`)}</div>`,
    detH`<h2 key="th">☑️ ${d.todosLabel}${d.subPctText ? [' ', detH`<small key="s" class="muted">${d.subPctText}</small>`] : ''}</h2>`,
    d.subPct != null ? detH`<${DetBar} key="tb" pct=${d.subPct} />` : '',
    detH`<div id="todos" key="todos">${d.todos.map(x => detH`<${DetTodo} key=${x.i} x=${x} />`)}</div>`,
    detH`<div class="tl" key="addtodo"><input type="text" id="newtodo" placeholder=${d.newTodoPh} /><button class="btn" data-act="addtodo" data-id=${d.id}>إضافة</button></div>`,
    d.subtasks ? [detH`<h2 key="sh">🧩 المهام الفرعية المستقلة <small class="muted">${d.subtasks.counts}</small></h2>`, detH`<p class="muted" key="sp">إنجاز كل مهمة فرعية مستقل ولا يغيّر حالة المهمة الرئيسية.</p>`, detH`<div id="subtasks-list" key="sl">${d.subtasks.rows.length ? d.subtasks.rows.map(x => detH`<${DetSubtask} key=${x.id} x=${x} />`) : detH`<div class="empty">مفيش مهام فرعية لسه</div>`}</div>`, detH`<div class="tl" key="sa"><input id="new-subtask" maxLength="500" placeholder="أضف مهمة فرعية مستقلة…" /><button class="btn" data-act="subtaskAdd" data-id=${d.id}>إضافة</button></div>`] : '',
    d.quotes ? [detH`<h2 key="qh">💬 اقتباسات</h2>`, detH`<div id="quotes" key="q">${d.quotes.map(x => detH`<div class="tl" key=${x.i}><span>${x.text}</span><button class="x" data-act="delquote" data-id=${d.id} data-i=${x.i} aria-label="حذف">×</button></div>`)}</div>`, detH`<div class="tl" key="qa"><input type="text" id="newquote" placeholder="أضف اقتباس واضغط Enter" /><button class="btn" data-act="addquote" data-id=${d.id}>إضافة</button></div>`] : '',
    detH`<h2 key="nh">📝 ملاحظات</h2>`,
    detH`<textarea class="notes" id="notes" data-id=${d.id} placeholder="اكتب ملاحظاتك، ملخص الكتاب، رأيك في الفيلم..." key="notes">${d.notes}</textarea>`,
    d.linkedNotes ? [detH`<h2 key="lnh">🔗 ملاحظات مرتبطة بالعنصر</h2>`, detH`<p class="muted" key="lnp">ملاحظات مستقلة مرتبطة بهذا الكتاب أو الكورس، مع الاحتفاظ بالملاحظات الأساسية كما هي.</p>`, detH`<div id="linked-notes" key="ln">${d.linkedNotes.length ? d.linkedNotes.map(x => detH`<${DetLinkedNote} key=${x.id} x=${x} />`) : detH`<div class="empty">مفيش ملاحظات مرتبطة لسه</div>`}</div>`, detH`<div class="tl" key="lna"><textarea id="new-linked-note" rows="3" maxLength="10000" placeholder="اكتب ملاحظة أو ملخصًا أو فكرة…"></textarea><button class="btn" data-act="linkedNoteAdd" data-id=${d.id}>إضافة ملاحظة</button></div>`] : '',
    detH`<div key="del" ref=${detSt('margin-top:20px')}><button class="btn bad" data-act="del" data-id=${d.id}>🗑 حذف</button></div>`];
}

export function mountDetail(view, data) { detPg.mount(view, n => detH`<${DetailScreen} key=${n} data=${data} />`); }

export function unmountDetail() { detPg.unmount(); }
