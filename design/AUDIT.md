# Sabeeli — UI/UX audit and design system (Phase 1)

Branch `design-system-phase1`, off `main` at `3cc6e8d`. Nothing here is loaded by
`index.html`, so the running app, its stored data and the Supabase protocol are
untouched. No merge, no deploy.

What this document is: what the app looks like today, ranked by how much it
hurts, then the token set and the component layer that replaces it, then the
proof of concept on Tasks.

---

## 1. What is actually there today

| | |
|---|---|
| Routes | 18 screens + one detail route (`#/item/:id`) |
| Router | one `if/else` chain in `renderInner()` (`js/app.js`), 19 branches, plus a `REACT_MOUNT` table of 18 entries and a `forceOld` fallback |
| Screen implementations | **two per screen** — a legacy string template in `js/app.js` and a React component in `js/*-react.js` |
| `js/app.js` | 3,011 lines, 229 functions (it still holds every legacy template) |
| `styles.css` | 431 rules, 2 stacked `:root` layers, 96 distinct hex colours, 5 accent palettes |
| Tests | 196 assertions, all green on `main` (`tests/index.html`) |

Navigation lives in three places that do not agree: the sidebar in `index.html`
(17 links), the bottom bar in `index.html` (6 links), and the `NAV` array in
`app.js` (18 entries, used only for the mobile top-bar title).

---

## 2. Findings, ranked by how much they hurt

### 1. Every screen exists twice, and both must keep working

`renderInner()` has one branch per route and each branch reads
`html = reactOK() ? null : <legacyTemplate>()`. If a React mount throws, the
router sets `forceOld` and re-renders the legacy template for the same route. So
`tasks()` and `TasksScreen`, `collection()` and `CollScreen`, `money_()` and
`MoneyScreen` (and 13 more pairs) are both live code paths.

Cost: every visual change has to be written twice, in two different languages
(html strings and htm templates), and checked twice. This is why the app's
patterns drifted apart in the first place: the React screens were ported one at
a time, each with its own CSS. A design system applied to only one copy would
re-introduce the split the moment the fallback renders.

Phase 2 has to pick one path per screen and delete the other, or the system can
never be enforced.

### 2. The palette has no single home

`styles.css` opens with a `:root` block, and later a second block headed
`/* Sabeely modern visual layer */` re-declares `--bg`, `--bg2`, `--bg3`, `--tx`,
`--tx2`, `--bd`, `--ac`, `--acbg`, `--ok`, `--warn`, `--bad`, `--sh`, `--r`. The
first layer is dead weight: every value it sets is overwritten. On top of that,
5 accent palettes (`blue`, `purple`, `orange`, `rose`, `teal`) each re-declare
not only the accent but the whole surface palette, in both light and dark, in 15
blocks keyed on `data-accent`.

96 distinct hex values in one file. There is no single place to change the app's
colour, and no way to answer "what is the surface colour" without reading the
cascade.

### 3. There are no scales — every value is a one-off

| Property | Distinct values in `styles.css` |
|---|---|
| `font-size` | 19 (10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 22, 24, 26, 28, 30, 34, 40, 46 px) |
| `font-weight` | 8 (400, 550, 600, 650, 700, 750, 800, 850) |
| `border-radius` | 19 (4, 5, 6, 8, 9, 10, 11, 12, 14, 15, 16, 18, 19, 22, 99 px, 50%, …) |
| `box-shadow` | 19 declarations, 6 of them one-offs |
| `transition` | 8 different shorthands, no shared duration or easing |

Adjacent sizes are indistinguishable (9 vs 10, 14 vs 15, 17 vs 18), so the
hierarchy is carried by weight instead — and there are 8 weights. Inconsistency
here is structural, not cosmetic; it is why screens built at different times
look like different apps.

### 4. Page header and primary action move around

Three header shapes:

- **banner** — Home only: gradient panel, `h1` + date + 5 action buttons + search + quick capture.
- **hrow** — Tasks, Habits, Books, Movies, Plans, Learning, Calendar, Goals, Year plan, Day: `h1` with the primary button pushed to the inline end.
- **bare `h1`** — Money, More, Review, Settings, Inbox: no header container, and in Money the `h1` sits directly above a select that acts as the tab bar.

Four placements for the primary action: inside `hrow`, inside the banner's
`acts2`, as a FAB only (Money buy tab, collections), or nowhere (More, Review,
Settings). The same intent ("add something") is a top-end button on one screen,
a round FAB on another, and an inline input row on a third.

### 5. Navigation disagrees with itself

- Sidebar: 17 links. Bottom bar: 6. `#/day` has **no** nav entry anywhere — it is reachable only from a link inside Calendar — yet it has a `NAV` title.
- The bottom bar lights "More" for any route outside its 6 (`!['#/', '#/tasks', '#/habits', '#/books', '#/money'].includes(cur)`), so 12 screens all claim to be More.
- The sidebar and bottom bar use different active styling (`.nav a.on` = surface fill + inset bar; `.tabs a.on` = accent soft fill).
- The mobile top bar carries a `＋` button whose behaviour depends on the route, and a `⌘` button that opens the command palette on some screens only.

### 6. FAB: four different answers to the same question

| Screen | Add affordance |
|---|---|
| Home, Habits, Books, Movies, Plans, Learning, Calendar, Detail | `.fab` injected by the router |
| Books, Movies, Plans, Learning | also hand-written inside `CollScreen` |
| Money (buy tab) | its own `.fab` inside `MoneyScreen` |
| Tasks, Habits | no FAB — a quick-add input row instead |
| Settings, Review, More | none |

Three bottom offsets (`24px` on desktop, `80px` base, `88px` on mobile) and two
shapes (`border-radius:50%` in the first layer, `19px` in the second).

### 7. Statistics blocks: five treatments

Home (`grid g4` + `box stat`), Week (`grid g4`), Money (`mxgrid` two-column
labels), Habits (`h7` week squares), Calendar (`stat2` legend). The big number is
`24px`, then `26px` from the second layer, then `22px` under 480px — three sizes
for the same element, and no shared markup.

### 8. Search, filters and sorting: four patterns each

Search: `.tool input[type=search]` (Tasks, collections, Money), `.gs #gq`
(global, Home), `.qa` quick-add inputs, `#inbox-input`. Three heights (34, 40,
46 px) and three radii (8, 11, 14 px) for the same control.

Filters: `.fsel` selects, `.chips` pill buttons, `.seg` segmented control,
`.rngbar` range switcher — with no rule about which one a given kind of choice
should use. Sorting is a select on Tasks and Money, a `seg` on collections, and
absent elsewhere.

### 9. Containers and rows

Six containers (`box`, `card`, `row` inside `box list`, `tbl`, `board`,
`gallery`/`shelf`) with padding 12/15/16 px, radius 12/16/17 px, and either no
shadow or `--sh`. Row padding is `10px 4px` in the first layer and `12px 5px` in
the second, so list rhythm differs between screens that were touched and screens
that were not.

### 10. Arabic typography is being damaged

`h1` sets `letter-spacing:-.8px`, `.stat .n` `-.6px`, `.brand` `-.4px`, `h2`
`-.2px`. Arabic is a joined script: negative tracking pulls letters into each
other and, at these values, visibly breaks the joins on headings.

Weights 550/650/750/800/850 are used for hierarchy, but Android's Arabic system
fonts ship 400/700 only, so most of that hierarchy is synthesised (faux bold) or
snapped — on the device this app is actually used on, several levels collapse
into one.

### 11. Touch targets and accessibility

- Row actions `.ib2` are a 14 px glyph in 4 px padding: roughly a 26 px target, under the 44 px minimum.
- Delete buttons are styled by their accessible name: `.ib2[aria-label="حذف"], .ib2[aria-label="Delete"], …`. A new label silently loses its size.
- Two competing `:focus-visible` definitions (`outline:3px solid color-mix(…)` then `outline:3px solid var(--ac)` at a different offset), and `.chips button` has none at all.
- `.ck` (the completion box) is 24 px with no expanded hit area.

### 12. Dead and duplicated CSS

The first `:root` layer, a duplicate `.fab` definition, `.poster .cov` overriding
its parent, print rules naming classes that no longer exist, and 5 accent blocks
that each carry a full palette instead of one accent.

---

## 3. Per-module matrix

`H` = header, `A` = primary action, `S` = stats, `Q` = search, `F` = filters/sort, `C` = container, `N` = nav/add affordance.

| Screen | H | A | S | Q | F | C | N |
|---|---|---|---|---|---|---|---|
| Home | banner | banner `acts2` (5 buttons) | `g4` stat boxes | `.gs` global | range `seg` | `box` + `list` | FAB |
| Tasks | hrow | hrow button | none | `.tool` | 3 selects | `box list` | quick-add row |
| Habits | hrow | hrow button | `h7` squares | none | none | `box list` | quick-add row |
| Books / Movies / Plans | hrow | hrow button | none | `.tool` | selects + view `seg` | gallery / board / list / table | FAB ×2 |
| Learning | hrow | hrow button | none | `.tool` | selects + view `seg` | `en-plan` + gallery | FAB ×2 |
| Money | bare h1 | select tab bar | `mxgrid` | `.tool` | selects + `chips` | `box` + `mx*` | own FAB |
| Calendar | hrow | 3 buttons in hrow | `stat2` legend | none | none | `.cal` grid | router FAB |
| Day | hrow | hrow button | none | none | none | `box list` | router FAB |
| Week | hrow | none | `g4` | none | `seg` | `wt-day` / tables | router FAB |
| Goals / Year plan | hrow | hrow button | none | none | none | `box` | router FAB |
| Inbox | hrow + chip | quick-add | none | none | none | `box list` | none |
| Review | bare h1 | none | inline | none | none | `box` | none |
| Report | bare h1 | none | `mxgrid`-like | none | selects | tables | router FAB |
| Settings | bare h1 | none | none | none | `seg` | `box` | none |
| More | bare h1 | none | none | none | none | `box` | none |
| Detail | hero + `dhead` | hero `acts` | inline | none | none | props grid | router FAB |

---

## 4. The design system

### 4.1 Token layer — `design/tokens.css`

One file, one attribute. `<html data-ds="blue-dark">` applies the proposed
direction; removing the attribute changes nothing at all. The block also re-maps
the legacy variable names (`--bg`, `--bg2`, `--tx`, `--ac`, `--bd`, `--sh`, `--r`),
which is what makes the palette swappable later without touching a component.

`light` is kept in the same file, mapped onto the same tokens, to prove the swap
is one attribute — per the user's answer, the app's current light theme and its
theme options stay exactly as they are for now.

| Group | Token | Value |
|---|---|---|
| Surfaces | `--ds-bg` | `#0b0f14` |
| | `--ds-surface-1` | `#111823` (cards, raised) |
| | `--ds-surface-2` | `#18202b` (sunken, inputs' wells) |
| | `--ds-surface-3` | `#202a37` (hover) |
| Lines | `--ds-line` / `--ds-line-strong` | `#26313f` / `#35424f` |
| Text | `--ds-text-1` | `#e9eef5` |
| | `--ds-text-2` | `#9dabb9` |
| | `--ds-text-3` | `#6d7b8a` |
| Accent | `--ds-accent` | `#6b9ef8` (subtle blue) |
| | `--ds-accent-press` | `#5486e0` |
| | `--ds-accent-soft` | `rgba(107,158,248,.14)` |
| | `--ds-accent-line` | `rgba(107,158,248,.36)` |
| | `--ds-on-accent` | `#07111f` |
| Status | `--ds-ok` / `--ds-warn` / `--ds-bad` | `#3ecf8e` / `#e9b268` / `#f2737d` (+ `*-soft` at .14) |
| Type | `--ds-font` | system stack, `Noto Sans Arabic`, no web font |
| | `--ds-fs-*` | 12 / 13 / 15 / 16 / 18 / 22 / 26 / 28 |
| | `--ds-fw-*` | 400 / 550 / 650 / 750 |
| | `--ds-lh-tight` / `--ds-lh-body` | 1.25 / 1.6 |
| | `--ds-ls` | **0** (no negative tracking: Arabic joins) |
| Spacing | `--ds-s-1…8` | 4, 8, 12, 16, 20, 24, 32, 40 |
| Radius | `--ds-r-xs…full` | 8, 10, 12, 16, 20, 999 |
| Border | `--ds-bw` | 1px |
| Elevation | `--ds-shadow-1/2/3` | `0 1px 2px .28` / `0 4px 16px .32` / `0 16px 48px .48` |
| Controls | `--ds-h-btn` / `-sm` | 38 / 30 px |
| | `--ds-h-input` | 42 px |
| | `--ds-h-touch` | 44 px (minimum target) |
| Icons | `--ds-ico-sm/md/lg` | 16 / 20 / 24 px |
| Layout | `--ds-page-w` / `--ds-side-w` / `--ds-tabbar-h` | 1120 / 248 / 60 px |
| Motion | `--ds-t-fast` / `--ds-t-base` | 120 / 180 ms |
| | `--ds-ease` | `cubic-bezier(.2,.7,.3,1)` |
| Layers | `--ds-z-fab…toast` | 24 / 25 / 28 / 30 / 50 / 60 |

### 4.2 Component layer — `design/ds.css`

`ds-` prefixed, tokens only, logical properties only (so RTL needs no
`[dir=ltr]` override, unlike `.side{transform:translateX(100%)}` today).

Shell (`ds-shell`, `ds-sidebar`, `ds-appbar`, `ds-tabbar`) · page (`ds-page`,
`ds-pagehead` with title/subtitle/actions, `ds-section`) · `ds-stats`/`ds-stat` ·
`ds-card` · `ds-list`/`ds-row`/`ds-check`/`ds-dot` · `ds-chip`/`ds-badge` ·
`ds-bar`/`ds-progress` · `ds-toolbar`/`ds-search`/`ds-filters`/`ds-chipbtn` ·
`ds-btn` (pri/ghost/danger/sm/block) / `ds-iconbtn` · `ds-input`/`ds-select`/
`ds-textarea`/`ds-field`/`ds-quickadd` · `ds-seg` · `ds-fab` · `ds-empty` ·
`ds-toast` · `ds-sheet`.

Rules the components enforce, which today's CSS does not:

- One primary action per screen, same place (page head, inline end).
- One search control, one filter row, one sort control.
- One stat treatment, one card padding, one row rhythm.
- Icon buttons are 44×44 minimum; the focus ring is defined once.
- Letter-spacing stays 0; hierarchy comes from four weights and eight sizes.

### 4.3 Files

| File | What it is |
|---|---|
| `design/tokens.css` | the palette + scales, swappable by one attribute |
| `design/ds.css` | the components |
| `design/styleguide.html` | every token and component rendered, dark + blue |
| `design/tasks-poc.html` | Tasks rebuilt in the system |
| `design/compare-tasks.html` | Tasks today (live app, iframe) beside Tasks in the system |
| `design/AUDIT.md` | this document |

---

## 5. Constraints Phase 2 must respect

- `mutabeti_v2`, `mutabeti_v2_sbmeta`, `mutabeti_v2_sb` and the stored shape stay as they are; real household accounts are live.
- No schema change, no Supabase protocol change.
- English mode is a DOM dictionary over rendered Arabic (`X(ar, en)` + `USET`); any new label must go through it or `T22` fails.
- Any new file must be added to `PREFETCH` in `js/pwa.js` and the cache name in `SWSRC` bumped, or offline breaks.
- The suite (196 assertions) stays green, localhost only, network mocked.
- RTL first: logical properties only.

## 6. Out of scope for this phase

No change to any module, no route change, no deletion of the legacy templates,
no theme removal. The app on `main` keeps rendering exactly as it does today.
