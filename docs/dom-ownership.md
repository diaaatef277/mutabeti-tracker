# Who owns a DOM node once React renders it

React owns the DOM of a converted screen: it decides what the attributes and children are, and it will overwrite
anything it did not put there on its next commit. `app.js` still reaches into that DOM in a few places. This file
classifies every one of them, because only one class of reach-in should survive as a general mechanism.

The three classes:

- **A. Serialization compatibility.** The correction exists so the React markup serialises byte-for-byte like the old
  template. It runs once, right after the commit, and never fights React on a later render.
- **B. A dynamic update.** The correction changes a value that React also renders, so the two can disagree on the next
  commit.
- **C. A migration workaround.** It exists only because the old innerHTML path and the React path share a container.

## A. Serialization compatibility (keep)

| Where | What it does | Why it is safe |
| --- | --- | --- |
| `makePage().st(s, first)` | writes the authored inline `style` string verbatim | React serialises through the CSSOM and appends `;`; the template does not. Ref callback, runs after commit. |
| `makePage().ord(...names)` | reorders attributes into the template's order | React moves `value`/`defaultValue` to the end. Ref callback, runs after commit. |
| `makePage().mount()` trailing `;` strip | removes the `;` React added on elements without an `st` ref | Same pass as the commit; React only rewrites that attribute if it changes. |

These stay. They are the reason the React screens can replace the templates without touching the CSS, the tests or
anything that looks elements up by attribute.

## B. Dynamic updates (the mixing that should go away)

| Where | What it does | Risk |
| --- | --- | --- |
| `hydratePhotos()` in `app.js` | sets `img.src` on `<img data-ph>` after each render | React rendered the element without a `src`; a later commit of that subtree drops the object URL until the next hydration pass. |
| `updDraft()` in `app.js` | writes `innerHTML` into `#mx-dsum`, `#mx-dl-<i>` and `#mx-dwarn` on the money screen | Those nodes are React-rendered. A re-render of the draft area would erase the values until `updDraft()` runs again. |
| `ensureButtonLabels()` in `app.js` | sets `aria-label` on icon-only buttons after each render | Runs for both renderers. A React commit that changes a button's children can drop the label. |
| `#cfile` cover picker | **fixed in this change** | `app.js` used to assign `el.onchange = onCoverFile` to a node the detail screen renders. That is a property React does not know about, on a node it can replace. The handler is now delegated on `document` next to the other change handlers, so the screen owns the node completely. |

Moving the first three into React props is possible but not free: photo hydration needs the object-URL lifecycle to
live in the component (the URLs come from IndexedDB reads in `app.js`), the money draft would have to become React
state, and the aria labels would have to be rendered by every screen itself. Those are behaviour changes on live
screens, so they are listed here for a decision rather than done quietly.

## C. Migration workaround (one)

| Where | What it does | Why it stays for now |
| --- | --- | --- |
| `makePage().mount()` removes `:scope > .fab` | clears the floating add button the old innerHTML swap used to leave behind | It becomes unnecessary once every route is React and nothing swaps innerHTML. Harmless until then. |

## The rule going forward

A new screen may use the A helpers and nothing else. If a screen needs a value to change after the first render, that
value belongs in props or state, not in a post-render mutation from `app.js`. If a handler is needed on an element the
screen renders, delegate it on `document` by id or `data-act`, the way the cover picker now is.
