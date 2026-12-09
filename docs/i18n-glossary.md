# English mode glossary

The app ships in Arabic, and the user uses English mode too (Dec 3 requirement relayed Dec 8): Arabic mode fully Arabic, English mode fully English, dashboard and menus included. This file is the single source for recurring terms so the two modes do not drift.

## Rules

1. Every visible string goes through `X(ar, en)`. No bare Arabic inside a rendered template, attribute, placeholder, `aria-label` or toast.
2. English mode shows no Arabic characters at all. `T22` fails the suite when it does.
3. User data is never translated: item titles, notes, category names, the display name, file names.
4. Numbers, dates, durations and currency go through the existing formatters (`dfmt`, `C.num`, `fmtMoney`). Do not hand-roll them per language.
5. American spelling. Sentence case for buttons, labels and headings. No trailing period on a label, a period on a full sentence.
6. Keys, storage names and Supabase fields are never translated (`mutabeti_v2`, `mutabeti_v2_sbmeta`, `mutabeti_v2_sb`).

## Screens and navigation

These are the real menu labels from `NAV` in js/app.js, so the sweep translates from what is actually on screen.

| Arabic | English |
| --- | --- |
| الرئيسية | Home |
| المهام | Tasks |
| جدول اليوم | Day schedule |
| المزيد | More |
| صندوق الوارد | Inbox |
| المراجعة الأسبوعية | Weekly review |
| العادات | Habits |
| الكتب | Books |
| الأفلام | Movies |
| التعلّم | Learning |
| الخطط | Plans |
| المصاريف | Money |
| التقويم | Calendar |
| التقرير الشهري | Monthly report |
| الأسبوع | Week |
| أهداف السنة | Year goals |
| الخطة السنوية | Year plan |
| الإعدادات | Settings |
| الكل | All |
| التفاصيل | Details |

## Items and types

| Arabic | English |
| --- | --- |
| عنصر | Item |
| مهمة | Task |
| عادة | Habit |
| كتاب | Book |
| فيلم | Movie |
| كورس | Course |
| شهادة | Certificate |
| هدف | Goal |

Rows below the first three are the working names; the sweep confirms each against the type labels in `T` before it is applied, and corrects this file if the code says otherwise.
| التصنيف | Category |
| بدون تصنيف | Uncategorized |

## Tasks and habits

| Arabic | English |
| --- | --- |
| مهام النهارده | Today's tasks |
| مهام متأخرة | Overdue tasks |
| مهام النهارده (إحصائية) | Tasks today |
| إنجازات آخر 7 أيام | Completions in the last 7 days |
| أطول سلسلة التزام | Longest streak |
| السلاسل الحالية | Current streaks |
| عادات يومية اتعملت | Daily habits completed |
| قائمة تحقق | Checklist |
| مهام فرعية | Subtasks |
| التكرار | Repeats |
| مرة واحدة | Once |
| يومي | Daily |
| أسبوعي | Weekly |
| تم | Done |
| لسه | Not yet |

## Time, weeks and review

| Arabic | English |
| --- | --- |
| ملخص الفترة | Period summary |
| مهام الفترة | Tasks in this period |
| امتحانات الفترة | Exams in this period |
| اللي خلصته في الفترة | Finished in this period |
| الأسبوع الحالي | This week |
| الأسبوع السابق | Previous week |
| الأسبوع التالي | Next week |
| الأسبوع بيبدأ السبت | The week starts on Saturday |
| المراجعة الأسبوعية | Weekly reflection |
| نشاط كل يوم | Daily activity |
| نشاطك آخر 14 يوم | Your activity, last 14 days |
| أكتر يوم نشاط | Most active day |
| إنجاز الأسبوع | Mark week complete |
| ابدأ مراجعة الأسبوع | Start weekly review |
| دقيقة | min |
| أيام | days |
| مدة غير محددة | Duration not set |
| متوقع | Estimated |
| فعلي | Actual |
| الفرق | Difference |

## Learning

| Arabic | English |
| --- | --- |
| خطة تعلّم الإنجليزية | English learning plan |
| اختبار الجمعة | Friday mini-test |
| درجة اختبار الأسبوع | Weekly test score |
| خطة الـ 12 أسبوع | 12-week checklist |
| قراءة | Reading |
| القواعد | Grammar |
| الموضوع | Topic |
| حسب الموضوع / التصنيف | By subject / category |
| حسب المهمة | By task |
| ابدأ الخطة | Start plan |
| متوقع أسبوعيًا | Weekly estimate |
| جلسة تركيز | Focus sessions |
| وقت تركيز بومودورو | Pomodoro focus time |
| إجمالي الوقت المتوقع | Total estimated time |
| إجمالي وقت بومودورو الفعلي | Total actual Pomodoro time |

## Money

| Arabic | English |
| --- | --- |
| سجل مالي | Finance records |
| دخل | Income |
| مصروف | Expense |
| قرض | Loan |
| قسط | Installment |
| رصيد | Balance |
| الشهر | Month |

## Buttons, dialogs and states

| Arabic | English |
| --- | --- |
| إضافة | Add |
| حفظ | Save |
| إلغاء | Cancel |
| حذف | Delete |
| تعديل | Edit |
| تم الحفظ | Saved |
| اتحفظت المراجعة الأسبوعية | Weekly review saved |
| تصدير نسخة احتياطية | Export a backup |
| تنزيل النسخة المحفوظة | Download the saved copy |
| معاينة النسخة الاحتياطية | Backup preview |
| تأكيد الاستعادة | Confirm restore |
| تعذّر الحفظ | Could not save |
| مفيش بيانات | No data |
| لا توجد عناصر | No items |
| مفيش مهام النهارده | No tasks today |
| ابدأ فاضي أو جرّب بيانات تجريبية | Start empty or try sample data |

## Settled duplicates

The shipped strings already contain two inconsistencies. The sweep resolves them this way, and the older variant is replaced wherever it appears:

- "Task" is `المهمة` in lists and headings, `مهمة` only inside a sentence. Both are in the code today; the list form wins.
- "This week" and "Current week" both render `الأسبوع الحالي`. One English string, `This week`, is used from now on.

## Terms that need the user's word

None yet. If the sweep hits a term where two English words are genuinely different products of the same Arabic (for example whether `مصاريف` reads as "Money" or "Expenses" in the menu), it is flagged to him on its own rather than decided here.
