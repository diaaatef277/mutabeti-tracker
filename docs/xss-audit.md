# User text in HTML: what keeps it text

Every screen shows words the user typed: titles, notes, names, categories, item names, loan names, list
titles, imported URLs. None of it may become markup. This file records how that is enforced, what was
checked, and the rule for new code.

## Two rendering paths, two rules

**React screens (`js/*-react.js`).** They build markup with `htm`, which hands React a tree, and React
escapes every string it renders. Nothing extra is needed there, and nothing in these files uses
`dangerouslySetInnerHTML`.

**String templates (`js/app.js`, `js/lockui.js`, `js/report.js`).** These produce HTML as a string and assign
it with `innerHTML`, so every interpolation of user text must go through `esc()`:

```js
export const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;',
  '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
```

It escapes the five characters that matter for both text and attribute contexts.

## What was checked

1. **A scan for unescaped interpolations.** Every `${...}` in `js/` was collected and filtered to the ones
   whose expression touches a text field (title, notes, note, cat, name, author, url, link, text, who, n)
   without an `esc(` around it. That leaves 178 hits before review; nearly all are ids, class names, numbers
   and labels defined in the code. Each remaining hit was read:
   - the alert texts that quote a fixed expense or a loan person are escaped where they are rendered
     (`esc(x.t)` in `alertHtml`);
   - `alertsList` escapes item titles;
   - the CSV export and the report text are plain text, never HTML;
   - the template picker and the dialog titles interpolate strings defined in the code, not user text.
   No unescaped user text reaches `innerHTML` in the paths reviewed.
2. **Injection tests, end to end.** Two test groups seed hostile values and then drive the real screens:
   - T52: a payload in the household name, an inbox note, an item title, notes, checklist text, a subtask, a
     category, a book author, a linked note, an income note, an expense note, an expense item name, a loan
     person, a list title and a list item name. It visits seventeen routes and asserts that nothing executed,
     that no injected element exists in the page, and that the payload is visible as literal text.
   - T53: the same hostile values through the dialogs that quote his words - the delete confirmation, the
     savings-goal dialog and the import preview - asserting nothing executed in any of them.

Both pass on the current code. The value of the tests is that they fail the moment a new template forgets
`esc()`.

## What is deliberately not done

- Import validation is not treated as the defence. A hostile value can be typed directly into the app, so
  escaping has to hold at render time regardless of where the text came from. (Import still validates shape
  and drops bad records, but that is data hygiene, not XSS protection.)
- URLs are checked separately: `safeUrl` in the validator only allows `http(s)` and small image data URLs, so
  a `javascript:` link cannot be stored, let alone rendered.

## Rules for new code

1. In a string template, wrap every user value in `esc()`, including inside attributes.
2. Prefer `textContent` when the element holds only text and no markup is needed.
3. Never build HTML from a value you did not create yourself.
4. When you add a new user-facing text field, add it to the T52 seed in the same commit, so the new field is
   covered by the injection test.
