# Stored data format (سبيلي)

What the app keeps on the device, what each field means, and what happens when a field is missing or wrong.
This is a description of the format as the code behaves today, not a proposal. If you change a field, change
this file in the same commit. The key names, the `v` value and the meaning of existing fields are a
compatibility promise: real households have live data on several devices, and an older build must keep
working with data written by a newer one.

## 1. Keys in `localStorage`

| Key | Contents |
|---|---|
| `mutabeti_v2` | The whole app state, one JSON document. Everything in section 2 lives here. |
| `mutabeti_v2_snaps` | Automatic snapshots: a JSON array of `{ t, j }` where `t` is a millisecond timestamp and `j` is a stringified state document. Newest first. |
| `mutabeti_v2_sb` | The Supabase session (access/refresh token) when the device is signed in to a cloud account. Never part of the data document. |
| `mutabeti_v2_sbmeta` | Sync bookkeeping for the cloud copy: the last synced revision and the per-device merge state. |
| `mutabeti_v2_noacct` | A flag meaning "this device deliberately runs without a cloud account", so the app stops asking. |

The data key is the only one the user's data lives in. Anything else is either derived (snapshots) or
about the connection (session, sync meta).

### Snapshots are not a backup

`mutabeti_v2_snaps` holds at most 6 snapshots, taken at most one per 15 minutes, and the total is capped
against the size of the data it protects: never more than one and a half times the size of the current
state, with a 200 KB floor and a 1.6 MB ceiling. When the device is full, a save frees the snapshots and
retries once, because the data matters more than the history. Snapshots live in the same storage as the
data, so they disappear with it. The real backup is the exported file (section 9).

## 2. Top level

```js
{
  v: 2,                       // format version, always 2
  items: [],                  // every tracked thing: tasks, habits, books, movies, playlists, certs, plans
  log: [],                    // dated activity entries: task completions, focus sessions, reading
  settings: { name: '', views: {} },
  exp: { ... }                // optional; money module. Absent until the money screen is used
}
```

`v` is written on every save and is not used to choose a migration yet; it exists so a future format
change can be detected. `items` and `log` are always arrays. `settings` is always an object.
`exp` is optional: when it is missing the money screens start from defaults, and it appears on the first
money write. Deleting `exp` is the same as never having used the money module.

Nothing is ever removed from the top level by the validator except `exp` (see above) and invalid entries
inside the arrays.

## 3. `items[]`

Every record needs `id` (a string of 1-80 characters from `A-Za-z0-9_-`), `type` and a non-empty `title`.
A record failing that is dropped on load. `title` is trimmed and cut at 500 characters.

`type` is one of `task`, `habit`, `book`, `movie`, `playlist`, `cert`, `plan`.

### Required on every record

| Field | Type | Meaning |
|---|---|---|
| `id` | string | Stable identifier. Referenced by `log[].id`, tombstones and money links. |
| `type` | string | One of the seven types above. |
| `title` | string | What the user sees. 1-500 characters. |
| `created` | `YYYY-MM-DD` | When the record was added. Set on creation. |
| `updated` | number | Per-record edit time in milliseconds, written on every change to that record. Used to decide which side wins when two devices merge. Records written before this field existed get a sensible default on migration rather than being treated as newer or older than they are. |

### Optional fields, with defaults and deletion rules

A field is deleted (not reset) when its value is unusable. Deleted means the key is absent, and absent
always means "use the type default" for reading.

| Field | Default when absent | Valid | What happens when invalid |
|---|---|---|---|
| `freq` | `daily` | `daily`, `weekly`, `monthly`, `yearly`, `once` (habits cannot be `once`) | reset to `daily` |
| `done` | `{}` | object keyed by date | reset to `{}` if not an object (tasks and habits only) |
| `todos` | `[]` | `[{ t: string, d: boolean }]` | invalid entries dropped; `d` coerced to boolean |
| `notes` | absent | string | coerced to string |
| `quotes` | `[]` | `[{ t: string }]` | invalid entries dropped |
| `subtasks` | absent | `[{ id, t, done, updated }]` | invalid entries dropped; field deleted on non-task types |
| `linkedNotes` | absent | `[{ id, text, created, updated }]` | invalid entries dropped; field deleted on types other than `book`, `playlist`, `cert` |
| `startTime` | absent | `HH:MM` 24-hour | deleted |
| `durationMin` | absent | number, 1-1440 | deleted |
| `weeklyEstimateMin` | absent | number, 1-1,000,000 | deleted |
| `created`, `due`, `date`, `sdate`, `edate`, `expiry`, `doneDate` | absent | `YYYY-MM-DD` (`''`, `null` and `0000-00-00` are also tolerated) | deleted |
| `pages`, `read`, `pace`, `total`, `watched`, `rating`, `price` | absent | number, 0 to 1,000,000,000 | deleted |
| `year` | absent | free text up to 30 characters (movies: `2019-2023`, Arabic digits) | cut at 30 characters |
| `url`, `link`, `cover` | absent | `http(s)://` up to 2048 characters, or a `data:image/...` base64 string up to 8 MB | deleted |

### Per-type defaults

Set when a record of that type is created; not re-applied on load.

| Type | Defaults |
|---|---|
| `task` | `freq: 'daily'`, `cat: ''`, `prio: 'm'` |
| `habit` | `freq: 'daily'`, `cat: ''` |
| `book` | `status: 'want'`, `rating: 0` |
| `movie` | `status: 'want'`, `rating: 0` |
| `playlist` | `total: 0`, `watched: 0`, `cs: 'new'` |
| `cert` | `status: 'planned'` |
| `plan` | `kind: 'outing'`, `status: 'upcoming'` |

Unknown extra fields on a record are kept as they are. That is deliberate: a newer build can add a field
and an older build will still write it back instead of silently dropping the user's data.

## 4. `log[]`

One entry per dated activity.

```js
{ sid: 'id', d: 'YYYY-MM-DD', id: 'item-id', k: 'p', m: 25, kind: 'focus' }
```

| Field | Required | Meaning |
|---|---|---|
| `d` | yes | The day the activity happened. |
| `id` | yes | The record it belongs to. |
| `sid` | optional | Session identifier, so a session is counted once even after a sync. |
| `k` | optional | Kind: `p` is a timed (focus/pomodoro) session, `b` is reading progress. Any other value counts as "this record was done on that day" in the activity and streak maths. |
| `m` | optional | Minutes, 0-1440, for timed sessions. |
| `kind` | optional | `focus` or `break` for timed sessions. |

Entries that fail the checks are dropped on load. Deleting a record removes its log entries; undoing the
delete puts them back.

## 5. `settings`

| Field | Default | Meaning and deletion |
|---|---|---|
| `name` | `''` | The household/user name shown in the header. |
| `views` | `{}` | Last chosen view per screen (for example list vs grid). Missing means the screen's own default. |
| `lang` | absent = Arabic | `ar` or `en`. |
| `cats` | absent | User-defined categories per type. Absent means the built-in lists from `js/data.js`. |
| `goals` | absent | Daily/weekly goals for the goals screen. Absent means the goals screen shows its setup. |
| `goalsInit` | absent | Whether the goals setup has been completed once. |
| `weeklyReviews` | absent | Map of week key to `{ good, hard, next }` from the weekly review. |
| `inbox` | `[]` | Quick-capture notes: `{ id, text, url?, kind, created }`. Converted items leave the inbox and a tombstone is written. |
| `enPlan` | absent | The English-learning plan, section 8. |
| `roff`, `rng` | absent | Reminder offset and range preferences. Absent means the built-in defaults. |
| `photoCloud` | absent | Whether receipt photos are also kept in the cloud. |
| `lastBackup` | absent | Timestamp of the last export, used to nudge for a backup. |
| `bkSnooze` | absent | Until when the backup nudge is snoozed. |
| `_tombstones` | absent = no deletions | Deletion records, section 6. |

`settings` never loses unknown keys: a field written by a newer build survives a save by an older one.

## 6. Tombstones

```js
settings._tombstones = [ { kind: 'item', id: 'abc', at: 1700000000000 } ]
```

A tombstone says "this was deleted here". Without it, the next sync would bring the record back from
another device. `kind` is at most 32 characters, `id` is a record id, `at` is a millisecond timestamp
(optional for old entries).

Kinds in use: `item`, `subtask`, `inbox`, `lists`, `listitems`, `tx`, `inc`, `loans`, `pays`, `fixed`,
`errands`.

Rules: a tombstone beats a live record in a merge; undoing a delete removes its tombstone; tombstones are
trimmed over time so the document does not grow forever. A tombstone with an unknown `kind` is kept and
ignored, which is what lets a newer build delete a new kind of thing without an older build resurrecting it.

## 7. `exp` (money)

Optional. All arrays hold records with an `id`.

| Field | Meaning |
|---|---|
| `open` | Opening balance. Absent means 0. |
| `openFrom` | The month the opening balance applies from, `YYYY-MM`. Absent means "since the beginning". |
| `inc[]` | Income: `{ id, d, amt, src?, note? }`. Missing `d` becomes today, a missing or invalid `amt` becomes 0. |
| `tx[]` | Expenses: `{ id, d, amt, cat?, note?, items[] }` where each item is `{ n, q, p }` (name, quantity, unit price). Items with an empty name or a non-positive quantity are dropped. |
| `loans[]` | Loans: `{ id, amt, ... , pays: [{ id, d, amt }] }`. A payment with a negative amount is dropped. |
| `lists[]` | Shopping lists: `{ id, title, items: [{ id, n, q, p }] }`. |
| `fixed[]` | Fixed monthly commitments. |
| `errands[]` | Errands. |
| `errTpl` | Errand templates. |

Money amounts are numbers, 0 to 1,000,000,000,000. There is no currency field: the app shows one currency.

## 8. English plan (`settings.enPlan`)

```js
{ start: 'YYYY-MM-DD', days: { 'YYYY-MM-DD': { w,l,s,r, _uw,_ul,_us,_ur,_u } },
  weeks: { 1: { done, _u } }, tests: { 1: { score, _u } } }
```

`w`, `l`, `s`, `r` are the four daily steps, stored as `0`/`1`. `_uw` etc. are per-step edit times and
`_u` is the record edit time, used by the merge. `weeks` and `tests` are keyed 1-12. A test `score` is
`null` (not taken) or an integer 0-15. Days that fail the date check are dropped. Deleting `enPlan` turns
the learning screen back to its setup state.

## 9. Files that are not in the document

- **Receipt photos** live in IndexedDB, database `sabeeli_photos`, store `photos`, keyed by `id`
  (`ph_` + timestamp + random). They are shrunk on the device before being stored, so they work offline
  and never sit inside the saved state. A record points at a photo by its `ph_...` id; if the photo is
  missing, the record still opens and shows a placeholder.
- **Exports** are a JSON file written by the backup action: the same document as `mutabeti_v2`, which is
  why an export can be restored on any device with the import action.
- **Theme** is chosen at startup and stored separately from the data document.

## 10. Rules for changing the format

1. Adding a field is safe: absent means the default, and older builds keep the field when they save.
2. Never rename or repurpose a field. Add a new one and migrate.
3. Never change a key name or the `v` value without a migration that reads the old shape first.
4. Deleting something means writing a tombstone, not just removing the record.
5. Anything that changes the stored shape needs a test in `tests/index.html` that loads old-shaped data and
   asserts it still opens.
