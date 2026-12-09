# Shared screen primitives

The React screens are converted one at a time, so each one starts by copying the shape of the template it replaces.
That is deliberate: it keeps every conversion reviewable against the old markup. The cost is that the same few
elements get written out again and again. This file says what is already shared, and when a duplicate should be
promoted instead of copied a sixth time.

## What lives in js/reactpage.js today

| Primitive | What it gives a screen |
| --- | --- |
| `makePage()` | the htm tag `h`, `st()` for authored style strings, `ord()` for attribute order, and `mount`/`unmount` |
| `pageHead(h, d)` | the page header: title, subtitle, optional primary button and stat cards, same markup as `phHtml()` |
| `imgOnerr` | the ref that sets `onerror="this.remove()"` on a cover or avatar image, so a missing file does not leave a broken icon |

`imgOnerr` was the first one promoted: five screens (calendar, collection, dashboard, detail, yearplan) carried the
identical one-line helper. The promotion is markup-neutral by construction, and it was checked by capturing the
rendered `#view` HTML of all 18 routes before and after and diffing them: byte-identical.

## When to promote a duplicate

Promote when all of these hold:

1. The markup the helper produces is identical at every call site, attribute order included.
2. The helper needs nothing from the screen except the values it is given (no per-screen style helper, no screen state).
3. At least three screens carry the copy.

Otherwise leave it. A per-screen row component that differs by a class or a wrapper is not a duplicate, and forcing it
into a shared component is how a shared component acquires six boolean flags.

## What is deliberately not shared yet

- **Rows.** `collection-react.js` and `dashboard-react.js` both render an item row with a cover and a subtitle, but
  each has its own cover and subtitle components and they differ in the wrapper styles the old templates used. A shared
  row needs those two screens converted to one data shape first.
- **Progress bars.** Three screens render `class="bar"` with their own style helper; the markup is one line and the
  style helpers differ per screen, so a shared component would save nothing.
- **Chips, empty states.** The markup is a single element with a class. Wrapping it adds indirection without removing a
  line.

The rule of thumb from the review applies: a small set of shared primitives, not a component framework.
