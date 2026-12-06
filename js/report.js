/* Monthly report (ES module). App state and shared helpers are injected via D. */
import { esc, now, mn, r2 } from './util.js';
import { fm, loanLeft } from './money.js';
import { T } from './data.js';

export function createReport(D) {
  const C = Core;
  const { S, ex, isFin, mxCalc, erq, X, isEn, mlabel, mkey, cur, catName, catIcon, money, txRow } = D;
  const rp = { m: null };
  const rpK = () => rp.m || (rp.m = mkey(now()));
  function reportData(k) {
    const state = S();
    const inM = d => d && String(d).slice(0, 7) === k; const e = state.exp ? ex() : null;
    const fin = state.items.filter(i => ['book', 'movie', 'cert', 'playlist'].includes(i.type) && isFin(i) && inM(i.doneDate));
    const started = state.items.filter(i => ['book', 'cert', 'playlist'].includes(i.type) && inM(i.sdate) && !isFin(i));
    const going = state.items.filter(i => ['book', 'cert', 'playlist'].includes(i.type) && !isFin(i) && C.progress(i) > 0 && C.progress(i) < 1);
    const lg = state.log.filter(l => inM(l.d)); const ticks = lg.filter(l => l.k !== 'p' && l.k !== 'b'); const focus = lg.filter(l => l.k === 'p' && l.kind !== 'break').reduce((s, l) => s + (+l.m || 0), 0);
    const days = new Set(lg.map(l => l.d)).size;
    const c = mxCalc(k); const tx = (e ? e.tx : []).filter(t => inM(t.d)).sort((a, b) => mn(b.amt) - mn(a.amt));
    const cats = Object.entries(c.byCat).sort((a, b) => b[1] - a[1]);
    return { k, fin, started, going, ticks: ticks.length, focus, days, c, cats, top: tx.slice(0, 3), ntx: tx.length, bd: (e && e.budgets) || {}, errBought: e ? erq().filter(x => x.done && inM(x.bd)).length : 0, errOpen: e ? erq().filter(x => !x.done).length : 0, loansLeft: e ? r2(e.loans.filter(l => l.dir === 'taken').reduce((s, l) => s + Math.max(0, loanLeft(l)), 0)) : 0 };
  }
  const tn = it => T[it.type].icon + ' ' + it.title;
  function reportText(k) {
    const r = reportData(k), L2 = [];
    L2.push(X('تقرير شهر ', 'Report for ') + mlabel(k)); L2.push('');
    L2.push(X('📚 التعلّم', '📚 Learning'));
    L2.push(X('خلصت: ', 'Finished: ') + (r.fin.length ? r.fin.map(tn).join('، ') : X('لا شيء', 'none')));
    if (r.started.length) L2.push(X('بدأت: ', 'Started: ') + r.started.map(tn).join('، '));
    L2.push(X(`قيد التقدم: ${r.going.length}`, `In progress: ${r.going.length}`));
    L2.push(X(`مهام وعادات اتعملت: ${r.ticks} · أيام نشاط: ${r.days}${r.focus ? ' · تركيز ' + r.focus + ' دقيقة' : ''}`, `Tasks and habits done: ${r.ticks} · active days: ${r.days}${r.focus ? ' · focus ' + r.focus + ' min' : ''}`)); L2.push('');
    L2.push(X('💰 المصاريف', '💰 Spending'));
    L2.push(X(`الدخل: ${fm(r.c.sal + r.c.oth)} · اتصرف: ${fm(r.c.spent)} · الباقي: ${fm(r.c.bal)} ${cur()}`, `Income: ${fm(r.c.sal + r.c.oth)} · Spent: ${fm(r.c.spent)} · Left: ${fm(r.c.bal)} ${cur()}`));
    r.cats.forEach(([ck, v]) => L2.push(`- ${catName(ck)}: ${fm(v)}${r.bd[ck] ? ' / ' + fm(r.bd[ck]) : ''}`));
    if (r.top.length) L2.push(X('أكبر مشتريات: ', 'Biggest purchases: ') + r.top.map(t => `${fm(t.amt)} (${t.note || catName(t.cat)})`).join('، '));
    L2.push(X(`طلبات الأسرة: اتشترى ${r.errBought} · لسه ${r.errOpen}`, `Family errands: bought ${r.errBought} · open ${r.errOpen}`));
    if (r.loansLeft) L2.push(X('سلف عليّا متبقية: ', 'Loans I still owe: ') + fm(r.loansLeft));
    return L2.join('\n');
  }
  function reportPage() {
    const k = rpK(), r = reportData(k); const inc = r.c.sal + r.c.oth;
    const li = a => a.length ? a.map(i => `<a class="row" href="#/item/${i.id}"><div class="t"><b>${esc(tn(i))}</b></div></a>`).join('') : `<p class="muted">${X('لا شيء', 'None')}</p>`;
    return `<div class="pg-head"><div class="pg-title"><h1>${X('التقرير الشهري', 'Monthly report')}</h1></div></div><div class="mxmon"><button class="ib2" data-mx="rmon" data-a="-1" aria-label="${X('الشهر اللي قبله', 'Previous month')}">${isEn() ? '◀' : '▶'}</button><b>${esc(mlabel(k))}</b><button class="ib2" data-mx="rmon" data-a="1" aria-label="${X('الشهر اللي بعده', 'Next month')}">${isEn() ? '▶' : '◀'}</button></div>
    <h2>📚 ${X('التعلّم والإنجاز', 'Learning and progress')}</h2><div class="box mxgrid"><div><span class="muted">${X('خلّصت', 'Finished')}</span><b>${r.fin.length}</b></div><div><span class="muted">${X('بدأت', 'Started')}</span><b>${r.started.length}</b></div><div><span class="muted">${X('مهام وعادات اتعملت', 'Tasks/habits done')}</span><b>${r.ticks}</b></div><div><span class="muted">${X('أيام نشاط', 'Active days')}</span><b>${r.days}</b></div>${r.focus ? `<div><span class="muted">${X('دقايق تركيز', 'Focus minutes')}</span><b>${r.focus}</b></div>` : ''}<div><span class="muted">${X('قيد التقدم الآن', 'In progress now')}</span><b>${r.going.length}</b></div></div>
    <h3>${X('اللي خلصته الشهر ده', 'Finished this month')}</h3><div class="box">${li(r.fin)}</div>${r.started.length ? `<h3>${X('اللي بدأته', 'Started')}</h3><div class="box">${li(r.started)}</div>` : ''}
    <h2>💰 ${X('المصاريف', 'Spending')}</h2><div class="box mxgrid"><div><span class="muted">${X('الدخل', 'Income')}</span><b>${money(inc)}</b></div><div><span class="muted">${X('اتصرف', 'Spent')}</span><b>${money(r.c.spent)}</b></div><div><span class="muted">${X('الباقي', 'Left')}</span><b>${money(r.c.bal)}</b></div><div><span class="muted">${X('سلف عليّا', 'Loans I owe')}</span><b>${money(r.loansLeft)}</b></div></div>
    ${r.cats.length ? `<div class="box" style="margin-top:8px">${r.cats.map(([ck, v]) => `<div class="mxcat"><span>${catIcon(ck)} ${esc(catName(ck))}</span><span><bdi>${fm(v)}</bdi>${r.bd[ck] ? ' / <bdi>' + fm(r.bd[ck]) + '</bdi>' : ''}</span><div class="bar"><i style="width:${Math.min(100, Math.round(v / (r.bd[ck] || r.cats[0][1]) * 100))}%"></i></div></div>`).join('')}</div>` : `<p class="muted">${X('مفيش مشتريات الشهر ده.', 'No purchases this month.')}</p>`}
    ${r.top.length ? `<h3>${X('أكبر المشتريات', 'Biggest purchases')}</h3><div class="box">${r.top.map(txRow).join('')}</div>` : ''}
    <p class="muted">${X(`طلبات الأسرة: اتشترى ${r.errBought} · لسه ${r.errOpen}`, `Family errands: bought ${r.errBought} · open ${r.errOpen}`)}</p>
    <div class="big-btns noprint"><button class="btn pri" data-mx="rcopy">📋 ${X('نسخ التقرير كنص', 'Copy report as text')}</button><button class="btn" data-mx="rprint">🖨 ${X('طباعة / PDF', 'Print / PDF')}</button></div>`;
  }
  function reportPageData() {
    const k = rpK(), r = reportData(k); const inc = r.c.sal + r.c.oth;
    const liVM = a => a.map(i => ({ id: i.id, title: tn(i) }));
    return {
      title: X('التقرير الشهري', 'Monthly report'),
      prevAria: X('الشهر اللي قبله', 'Previous month'), nextAria: X('الشهر اللي بعده', 'Next month'),
      prevArrow: isEn() ? '◀' : '▶', nextArrow: isEn() ? '▶' : '◀', month: mlabel(k),
      learnTitle: X('التعلّم والإنجاز', 'Learning and progress'),
      statCells: [[X('خلّصت', 'Finished'), r.fin.length], [X('بدأت', 'Started'), r.started.length], [X('مهام وعادات اتعملت', 'Tasks/habits done'), r.ticks], [X('أيام نشاط', 'Active days'), r.days]].concat(r.focus ? [[X('دقايق تركيز', 'Focus minutes'), r.focus]] : []).concat([[X('قيد التقدم الآن', 'In progress now'), r.going.length]]),
      finTitle: X('اللي خلصته الشهر ده', 'Finished this month'), fin: liVM(r.fin), noneText: X('لا شيء', 'None'),
      startedTitle: X('اللي بدأته', 'Started'), started: liVM(r.started),
      spendTitle: X('المصاريف', 'Spending'),
      moneyCells: [[X('الدخل', 'Income'), fm(inc), cur()], [X('اتصرف', 'Spent'), fm(r.c.spent), cur()], [X('الباقي', 'Left'), fm(r.c.bal), cur()], [X('سلف عليّا', 'Loans I owe'), fm(r.loansLeft), cur()]],
      cats: r.cats.map(([ck, v]) => ({ name: catIcon(ck) + ' ' + catName(ck), v: fm(v), bd: r.bd[ck] ? fm(r.bd[ck]) : null, pct: Math.min(100, Math.round(v / (r.bd[ck] || r.cats[0][1]) * 100)) })),
      noPurch: X('مفيش مشتريات الشهر ده.', 'No purchases this month.'),
      topTitle: X('أكبر المشتريات', 'Biggest purchases'), top: r.top.map(D.txVM),
      errands: X(`طلبات الأسرة: اتشترى ${r.errBought} · لسه ${r.errOpen}`, `Family errands: bought ${r.errBought} · open ${r.errOpen}`),
      copyText: X('نسخ التقرير كنص', 'Copy report as text'), printText: X('طباعة / PDF', 'Print / PDF'),
      labels: { fixed: X('ثابت', 'Fixed'), itemsSummary: X('الأصناف', 'Items'), edit: X('تعديل', 'Edit'), del: X('حذف', 'Delete') }
    };
  }
  return { rp, rpK, reportData, reportText, reportPage, reportPageData };
}
