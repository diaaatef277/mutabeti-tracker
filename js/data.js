/* Static definitions: field lists, categories, statuses, item types (ES module). No state in here. */
import { now } from './util.js';

export const FREQ = [['daily', 'يومي'], ['weekly', 'أسبوعي'], ['monthly', 'شهري'], ['yearly', 'سنوي'], ['once', 'مرة واحدة']];
export const CATS = ['مذاكرة', 'قراءة', 'Infrastructure', 'SysAdmin', 'AI', 'شهادة', 'صحة', 'أسرة', 'شخصي'];
export const HFREQ = [['daily', 'يومي'], ['weekly', 'أسبوعي'], ['monthly', 'شهري']];
export const WD = [['', 'أي يوم'], [6, 'السبت'], [0, 'الأحد'], [1, 'الاثنين'], [2, 'الثلاثاء'], [3, 'الأربعاء'], [4, 'الخميس'], [5, 'الجمعة']];
export const BOOK_GENRES = ['رواية', 'خيال علمي', 'فانتازيا', 'برمجة', 'DevOps', 'تطوير ذات', 'دين', 'تاريخ', 'سيرة ذاتية', 'إدارة', 'علم نفس', 'أطفال', 'أخرى'].map(g => [g, g]);
export const MOVIE_GENRES = ['أكشن', 'كوميدي', 'دراما', 'خيال علمي', 'رعب', 'رومانسي', 'وثائقي', 'أنمي', 'عائلي', 'مصري', 'أخرى'].map(g => [g, g]);
export const PRIO = [['h', '🔴 عالية'], ['m', '🟠 متوسطة'], ['l', '🟢 منخفضة']];
export const PRANK = { h: 0, m: 1, l: 2 };
export const prioOf = t => t.prio === 'h' ? 'h' : t.prio === 'l' ? 'l' : 'm';
export const COURSE_CATS = [];
export const PLATFORMS = [];
export const CAT_DEFAULTS = { book: BOOK_GENRES.map(x => x[0]), movie: MOVIE_GENRES.map(x => x[0]), course: ['برمجة', 'شبكات', 'فايروول', 'Backup', 'Virtualization', 'Cloud'], platform: ['YouTube', 'Coursera', 'Udemy', 'أخرى'] };
export const CAT_LABEL = { book: '📚 أنواع الكتب', movie: '🎬 أنواع الأفلام', course: '🎓 تصنيفات الكورسات والشهادات', platform: '🌐 منصات الكورسات' };
export const catGroup = t => (t === 'cert' || t === 'playlist') ? 'course' : t;
export const catArr = { book: BOOK_GENRES, movie: MOVIE_GENRES, course: COURSE_CATS, platform: PLATFORMS };
export const STAT = {
  book: [['want', 'عايز أقراه'], ['reading', 'بقرأه'], ['paused', 'متوقف مؤقتاً'], ['done', 'خلصته']],
  movie: [['want', 'عايز أشوفه'], ['watched', 'اتفرجت عليه']],
  playlist: [['new', 'لسه مبدأتش'], ['going', 'بدأت'], ['paused', 'متوقف'], ['done', 'خلصت']],
  cert: [['planned', 'لسه مبدأتش'], ['studying', 'بدأت'], ['paused', 'متوقف'], ['passed', 'خلصت (نجحت)']],
  plan: [['upcoming', 'جاي'], ['done', 'تم']]
};
export const RATING = [[0, 'بدون تقييم'], [1, '★'], [2, '★★'], [3, '★★★'], [4, '★★★★'], [5, '★★★★★']];
export const YEARS = [['', '—']].concat([-1, 0, 1, 2, 3].map(n => { const y = String(now().getFullYear() + n); return [y, y]; }));
export const CF = [['instr', 'المحاضر', 'text'], ['sdate', 'تاريخ البدء', 'date'], ['edate', 'تاريخ الانتهاء', 'date'], ['py', 'ضمن خطة سنة', 'select', YEARS]];
export const T = {
  task: { label: 'مهمة', icon: '✅', plural: 'المهام', fields: [
    ['freq', 'التكرار', 'select', FREQ], ['cat', 'التصنيف', 'cat'], ['due', 'الموعد', 'date'], ['prio', 'الأهمية', 'select', PRIO], ['wd', 'في يوم', 'select', WD], ['startTime', 'وقت البداية (اختياري)', 'time'], ['durationMin', 'المدة بالدقائق (اختياري)', 'num']] },
  habit: { label: 'عادة', icon: '🔁', plural: 'العادات', fields: [
    ['freq', 'التكرار', 'select', HFREQ], ['cat', 'التصنيف', 'cat']] },
  book: { label: 'كتاب', icon: '📚', plural: 'الكتب', fields: [
    ['author', 'المؤلف', 'text'], ['status', 'الحالة', 'select', STAT.book], ['pages', 'عدد الصفحات', 'num'], ['read', 'قرأت (صفحة)', 'num'], ['pace', 'صفحات/يوم', 'num'], ['rating', 'التقييم', 'select', RATING], ['genre', 'النوع', 'select', BOOK_GENRES], ['isbn', 'ISBN (لغلاف تلقائي)', 'text'], ['py', 'ضمن خطة سنة', 'select', YEARS], ['weeklyEstimateMin', 'وقت متوقع أسبوعيًا بالدقائق (اختياري)', 'num']] },
  movie: { label: 'فيلم', icon: '🎬', plural: 'الأفلام', fields: [
    ['year', 'السنة', 'text'], ['status', 'الحالة', 'select', STAT.movie], ['who', 'مع مين', 'select', [['', '—'], ['alone', 'لوحدي'], ['family', 'مع الأسرة'], ['friends', 'مع أصحاب']]], ['rating', 'التقييم', 'select', RATING], ['genre', 'النوع', 'select', MOVIE_GENRES], ['date', 'تاريخ المشاهدة', 'date']] },
  playlist: { label: 'بلاي ليست', icon: '▶️', plural: 'بلاي ليست', fields: [
    ['channel', 'القناة', 'text'], ['genre', 'التصنيف', 'select', COURSE_CATS], ['platform', 'المنصة', 'select', PLATFORMS], ['cs', 'حالة الكورس', 'select', STAT.playlist], ['total', 'عدد الفيديوهات', 'num'], ['watched', 'اتفرجت على', 'num'], ['pace', 'فيديو/يوم', 'num'], ['url', 'الرابط', 'url'], ...CF, ['weeklyEstimateMin', 'وقت متوقع أسبوعيًا بالدقائق (اختياري)', 'num']] },
  cert: { label: 'شهادة', icon: '🎓', plural: 'الشهادات', fields: [
    ['code', 'الكود (مثلاً AZ-104)', 'text'], ['provider', 'الجهة', 'text'], ['genre', 'التصنيف', 'select', COURSE_CATS], ['platform', 'المنصة', 'select', PLATFORMS], ['status', 'حالة الكورس', 'select', STAT.cert], ['date', 'تاريخ الامتحان', 'date'], ['price', 'سعر الامتحان', 'num'], ['center', 'مركز / مكان الامتحان', 'text'], ['expiry', 'تاريخ انتهاء الشهادة (تجديد)', 'date'], ...CF, ['weeklyEstimateMin', 'وقت متوقع أسبوعيًا بالدقائق (اختياري)', 'num']] },
  plan: { label: 'خطة / حدث', icon: '🗺️', plural: 'الخطط', fields: [
    ['kind', 'النوع', 'select', [['event', 'حدث في المجال'], ['outing', 'خروجة'], ['trip', 'سفر / إجازة'], ['movie', 'فيلم مع الأسرة'], ['other', 'تاني']]], ['date', 'التاريخ', 'date'], ['status', 'الحالة', 'select', STAT.plan], ['place', 'المكان', 'text'], ['link', 'رابط', 'url']] }
};
export const DEFAULTS = {
  task: { freq: 'daily', cat: '', prio: 'm' }, habit: { freq: 'daily', cat: '' }, book: { status: 'want', rating: 0 }, movie: { status: 'want', rating: 0 },
  playlist: { total: 0, watched: 0, cs: 'new' }, cert: { status: 'planned' }, plan: { kind: 'outing', status: 'upcoming' }
};
