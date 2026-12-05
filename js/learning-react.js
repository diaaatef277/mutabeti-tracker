/* React: the Learning screen (🎓) = English-plan card + collection, rendered with React 18 via js/reactpage.js (vendored UMD + htm, no build step). Markup, attributes and behavior match the old englishPlanCard() + collection() string templates exactly; the collection part reuses CollScreen from js/collection-react.js and all data is computed in app.js. */
import { makePage } from './reactpage.js';
import { CollScreen } from './collection-react.js';

const learnPg = makePage(), learnH = learnPg.h, learnSt = learnPg.st;
// the old template writes the score input as type, min, max, step, inputmode, data-en-test, value, placeholder, aria-label; React would put defaultValue last, so set value and re-add the trailing attributes in the authored order
const learnScoreRef = score => el => { if (!el) return; const ph = el.getAttribute('placeholder'), al = el.getAttribute('aria-label'); el.removeAttribute('placeholder'); el.removeAttribute('aria-label'); el.setAttribute('value', score === '' ? '' : String(score)); el.setAttribute('placeholder', ph); el.setAttribute('aria-label', al); };

function EnWeek(props) {
  const w = props.w, L = props.labels;
  return learnH`<div class="en-plan-week">
    <div class="en-plan-week-head">
      <button class=${'ck' + (w.done ? ' on' : '')} data-act="enWeekTick" data-w=${w.w} aria-label=${w.ariaTick}>${w.done ? '✓' : ''}</button>
      <div class="en-plan-week-name"><b>${w.name}</b>${w.isCurrent ? learnH`<span class="chip ac">${L.current}</span>` : ''}${w.done ? learnH`<span class="chip ok">${L.done}</span>` : ''}</div>
      <details class="en-plan-details"><summary>${L.details}</summary>
        <div class="muted"><b>${L.topic}:</b> ${w.topic}</div>
        <div class="muted"><b>${L.grammar}:</b> ${w.grammar}</div>
        <div class="muted"><b>${L.goal}:</b> ${w.goal}</div>
        ${w.level ? learnH`<div class="en-level-note">${L.levelNote}</div>` : ''}
      </details>
    </div>
    <label class="en-plan-test"><span>${L.friTest + ' / 15'}</span><input type="number" min="0" max="15" step="1" inputMode="numeric" data-en-test=${w.w} placeholder="—" aria-label=${w.ariaScore} ref=${learnScoreRef(w.score)} /></label>
  </div>`;
}

function EnPlanCard(props) {
  const d = props.d, L = d.labels;
  return learnH`<section class="en-plan box" aria-labelledby="en-plan-title">
    <div class="en-plan-top"><div><h2 id="en-plan-title" ref=${learnSt('margin:0 0 3px')}>🇬🇧 ${d.title}</h2><div class="muted">${d.subtitle}</div></div><div class="en-plan-stats"><span class="chip ac">${d.streakText}</span><span class="chip">${d.doneText}</span></div></div>
    <div class="en-plan-today">
      <div class="en-plan-subhead"><b>${d.todayTitle}</b><span class="muted">${d.todaySub}</span></div>
      <div class="en-plan-checks">${d.checks.map(c => learnH`<label key=${c.k} class=${'en-plan-check' + (c.on ? ' done' : '')}><input type="checkbox" data-en-day=${c.k} defaultChecked=${c.on} /><span>${c.label}</span></label>`)}</div>
    </div>
    <div class="en-plan-start"><span class="muted">${d.startLine}</span>${!d.started ? learnH`<button class="btn pri sm" data-act="enStartPlan">${d.startBtn}</button>` : ''}</div>
    <h3 class="en-plan-weeks-title">${d.weeksTitle}</h3>
    <div class="en-plan-weeks">${d.weeks.map(w => learnH`<${EnWeek} key=${w.w} w=${w} labels=${L} />`)}</div>
  </section>`;
}

export function mountLearning(view, plan, collData) { learnPg.mount(view, n => [learnH`<${EnPlanCard} key=${'e' + n} d=${plan} />`, learnH`<${CollScreen} key=${'c' + n} data=${collData} />`]); }

export function unmountLearning() { learnPg.unmount(); }
