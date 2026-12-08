# What belongs in the view-model layer

Every screen gets one plain object built by a `*Data()` function in `js/app.js` (`dashboardData()`, `moneyData()`,
`reportPageData()`, ...). The screen renders that object and does nothing else. This file writes the rule down, because
the next React conversion is easier to review against a stated boundary than against an example.

## The five rules

1. **A screen receives presentation-ready data.** If a value needs to be computed, formatted, translated, sorted or
   filtered, that happens in the `*Data()` function, before the screen sees it.
2. **A screen does not calculate money.** No totals, no subtotals, no percentages, no rounding. `fm`, `r2`, `mn`,
   `lineTot`, `itemsSum` and `loanLeft` live in `js/money.js` and are called from `app.js`; a screen renders their
   output.
3. **A screen does not format dates or numbers on its own.** One formatter produces the string; a screen that formats
   independently is how two screens end up disagreeing about the same date.
4. **A screen does not touch shared state.** No `localStorage`, no `state`, no `save()`, no sync, no `fetch`.
5. **A screen does not handle its own actions.** Buttons carry `data-act`/`data-mx` and `app.js` decides what happens;
   see docs/react-contract.md for the action convention.

## Why these rules and not "move the code somewhere else"

Rules 2 to 5 are the ones that matter, because each violation is a second place that can change a number or a stored
value. Where the code physically lives is a much smaller concern, and item 27 in the review (splitting app.js into
modules) is a separate, larger piece of work. These rules can hold, and can be checked, with app.js exactly as it is.

## How it stands today

Checked across all 19 React screen modules on main:

- zero occurrences of `toFixed`, `toLocaleDateString`, `new Date(`, `.reduce(` or `Math.round` — no screen computes
  money or formats a date;
- zero occurrences of `localStorage`, `save()`, `state.`, `fetch(` or any sync call — no screen touches shared state;
- every import is from `./reactpage.js`, plus two screens that reuse another screen's component
  (`RpTxRow` from report-react, `CollScreen` from collection-react).

So the boundary the review asks for already holds in practice. The rule above is what keeps it holding as screens are
converted: a new screen that needs a number computes it in its `*Data()` function, and the grep in this file is how a
reviewer checks a conversion in ten seconds.

## Checking a conversion

    grep -n "toFixed\|toLocaleDateString\|new Date(\|\.reduce(\|Math.round\|localStorage\|save()\|state\.\|fetch(" js/*-react.js

No output means the conversion kept the boundary.
