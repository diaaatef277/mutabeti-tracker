/* React: the Weekly review screen (📝) rendered with React 18 via js/reactpage.js (vendored UMD + htm, no build step). Markup, attributes and behavior match the previous string-template rendering exactly; saving still flows through the delegated data-act="reviewSave" handler. */
import { makePage } from './reactpage.js';

const reviewPg = makePage(), reviewH = reviewPg.h;

function ReviewScreen(props) {
  const r = props.review;
  return [reviewH`<div class="pg-head"><div class="pg-title"><h1>المراجعة الأسبوعية</h1></div></div>`,
    ...(r.weeks && r.weeks.length > 1 ? [reviewH`<div class="chips">${r.weeks.map(x => reviewH`<button class=${'btn sm' + (x.w === r.week ? ' pri' : '')} aria-pressed=${x.w === r.week ? 'true' : 'false'} data-act="rvweek" data-w=${x.w}>${x.label}</button>`)}</div>`] : []),
    reviewH`<p class="muted">${r.isCurrent ? 'الأسبوع الذي يبدأ ' + r.weekLabel : 'مراجعة قديمة · الأسبوع الذي يبدأ ' + r.weekLabel}</p>`,
    reviewH`<div class="box"><div class="fld"><label for="review-good">إيه اللي مشي كويس الأسبوع ده؟</label><textarea id="review-good" rows="3" data-mxi="rvg" defaultValue=${r.good}></textarea></div><div class="fld"><label for="review-hard">إيه اللي كان صعب أو محتاج تحسين؟</label><textarea id="review-hard" rows="3" data-mxi="rvh" defaultValue=${r.hard}></textarea></div><div class="fld"><label for="review-next">أهم حاجة هركز عليها الأسبوع الجاي؟</label><textarea id="review-next" rows="3" data-mxi="rvn" defaultValue=${r.next}></textarea></div><button class="btn pri" data-act="reviewSave">حفظ المراجعة</button></div>`];
}

export function mountReview(view, review) { reviewPg.mount(view, n => reviewH`<${ReviewScreen} key=${n} review=${review} />`); }

export function unmountReview() { reviewPg.unmount(); }
