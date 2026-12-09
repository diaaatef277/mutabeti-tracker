# How a screen talks to the app: four attributes, three listeners

Every screen is markup. Nothing in a screen runs code: no `onClick`, no `onChange`, no `addEventListener`. A screen
declares intent in a `data-` attribute and `app.js` does the work. Checked across all 19 React screen modules: zero
occurrences of `onClick`, `onChange`, `onInput`, `onSubmit` or `addEventListener`.

That is the whole contract, and it is worth stating because the temptation to add a fifth convention is real. A new
convention is a new listener, a new place that can change state, and a new thing every future screen has to remember.

## The four conventions

| Attribute | On | Listener in app.js | What it means |
| --- | --- | --- | --- |
| `data-act="name"` | buttons and links | `click` (delegated on `document`) | an app-wide action; `app.js` switches on the name |
| `data-mx="name"` | buttons inside the money screen | `click` (delegated on `document`) | a money action; separate vocabulary because the money screen has its own switch |
| `data-fsel="name"` | `<select>` | `change` (delegated on `document`) | a filter or a tab change; the chosen `value` is the argument |
| `data-mxi="key"` | `<input>`/`<textarea>` | `input` and `change` (delegated on `document`) | a field whose value the app keeps; `key` names the field |

The payload rides in sibling attributes, never inside the action name:

- `data-id` for a record id, `data-t` for a type, `data-i` for an index, `data-a` for a money argument (which may
  itself be a `|`-joined tuple for the money screen), `data-k` for the collection key a filter belongs to.

A money example, straight from the app:

    <button class="btn sm" data-mx="sgaddfund" data-a="${g.id}">＋</button>

## Adding an action

1. Put the attribute on the element in the screen (or in the old template, so both renderers agree).
2. Add the `case 'name':` in the matching switch in `app.js`: the `data-act` switch for `data-act`, `mxClick` for
   `data-mx`, the `change` listener for `data-fsel`, the `input`/`change` listeners for `data-mxi`.
3. Run the suite. `T58` compares the action surface of every route against the old template, so an action added on one
   side only shows up there.

## What not to do

- Do not attach a listener inside a screen module, not even for "just this one input". The cover picker used to do
  exactly that and it is now delegated (docs/dom-ownership.md).
- Do not pack a payload into the action name (`data-act="delete:42"`). It breaks the switch and the parity test.
- Do not invent a fifth attribute. If a new interaction genuinely cannot be expressed with these four, that is a
  decision to bring to the review, not something a single screen adds on its own.

## Checking a conversion

    grep -n "onClick\|onChange\|onInput\|onSubmit\|addEventListener" js/*-react.js

No output means the screen kept the boundary.
