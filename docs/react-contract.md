# The contract between app.js and a screen

The app renders every screen twice over: the original string templates in `js/app.js`, and the React screens in
`js/*-react.js` that are being converted one at a time. Both have to produce the same markup, because everything
downstream (the delegated click handlers, the CSS, the tests, his muscle memory) was written against the templates.
That makes the agreement between a screen and `app.js` a real contract, not a style preference. This file writes it
down, and one test (`T58` in `tests/index.html`) checks the part that can be checked mechanically.

## Who owns what

`app.js` owns state, storage, saving, routing and every action. A screen module owns markup and nothing else.

| Thing | Owner |
| --- | --- |
| `state`, saving, sync, tombstones | `app.js` |
| Routing and which screen is mounted | `app.js` (`SCREENS` table) |
| Reading and writing any stored value | `app.js` |
| Markup, attributes, classes, ids | the screen module |
| What a button does | `app.js`, through delegated handlers |
| Text in both languages | `app.js` (the data object carries the strings) |
| Mount and unmount | the screen module, through `makePage()` |

A screen never touches `localStorage`, `state`, or `save()`. It receives one plain data object and renders it.

## The data object

`app.js` builds the data with a `*Data()` function (`dashboardData()`, `moneyData()`, `settingsData()`, ...) and the
screen receives it as props. Rules:

- Every value is already computed, formatted and escaped where needed. A screen does no arithmetic on money, no date
  maths and no sorting; if it needs a new value, the value is added to the `*Data()` function instead.
- Every user-visible string is already localised by `app.js` through `X(ar, en)` before it reaches the screen. A screen
  must not carry its own Arabic or English literal: `T22` switches the language and checks that every label follows
  it, so a hardcoded string shows up there.
- A screen never mutates the object it is given.

## Markup parity

The React screen must serialise to the same markup as the template it replaces: same element, same classes, same ids,
same attributes, same order where the old markup had an order. This is not vanity: `ensureButtonLabels()`,
`hydratePhotos()`, the money draft restore and several tests all look up elements by id or class.

Two helpers in `js/reactpage.js` exist only for this:

- `st(s, first)` writes an authored inline `style` string verbatim. React goes through the CSSOM and appends a
  trailing `;`; the templates do not. Pass `first=true` when the old markup put `style` before the other attributes.
- `ord(...names)` puts attributes back in the old template's order (React moves `value`/`defaultValue` to the end).

An id may be introduced by a screen only if `app.js` does not already use that id for something else; the ids
`app.js` looks up are part of the contract, not the screen's to reuse.

## Actions

A button carries its action in an attribute, never a listener of its own:

- `data-act="name"` for app-wide actions, `data-mx="name"` for the money screen, both handled by one delegated
  listener on `document` in `app.js`.
- The payload rides in sibling data attributes: `data-id` for a record id, `data-t` for a type, `data-i` for an index,
  `data-a` for a money argument. A screen never packs a payload into the action name.
- A new action means a new `case 'name':` in `app.js`. A screen that renders a `data-act` value `app.js` does not
  handle is a dead button, and `T58` below is what catches that drift.
- Every icon-only button ends up with an `aria-label`: `ensureButtonLabels()` in `app.js` labels `data-act`/`data-mx`
  buttons and the `ib`/`ib2`/`ck`/`fab` classes after each render. A screen should still write the label itself when
  the icon's meaning is not obvious from the action name.

## Lifecycle

- A screen module exports `mountX(view, data)` and `unmountX()` and gets both from `makePage()`.
- `makePage().mount()` removes any leftover `.fab` the old innerHTML swap would have left, creates the React root once,
  renders inside `flushSync`, then strips the trailing `;` from style attributes React rewrote.
- `unmount()` unmounts the root and drops the reference.
- `app.js` unmounts every screen on every render, and the `SCREENS` table is the only place a screen is registered
  (route, mount, old template, unmount). Adding a screen means one entry there, an import, and nothing else.
- If a mount throws, the router sets `forceOld` and re-renders that pass with the old template, so a broken React
  screen degrades to the template instead of a blank page. A screen must not catch that itself.

## Adding a screen

1. Write `js/<name>-react.js` using `makePage()`; keep the markup identical to the template it replaces.
2. Add a `*Data()` function in `app.js` if the template's values are not already computed there.
3. Add one entry to `SCREENS` in `app.js` with the route, the mount, the old template and the unmount.
4. Add the module to `PREFETCH` in `js/pwa.js` and bump the service-worker cache version, or the screen is missing
   on the first offline load.
5. Run the suite; `T58` compares the action surface of the new screen with the old template route by route.

## Known differences

These are deliberate, and `T58` asserts them so they cannot drift silently:

- `#/settings` renders one `snaprest` button (restore an automatic snapshot) that the old template does not render.
