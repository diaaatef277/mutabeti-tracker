# How money is rounded (سبيلي)

One rule, applied in three places. This file says where, so new screens do not invent a fourth.

## The rule

All money rounding goes through one function, `r2` in `js/util.js`:

```js
export const r2 = n => Math.round(n * 100) / 100;
```

Two decimal places. Every amount the app stores or shows has already been through `r2` or through `fm`
(which calls it). Nothing else rounds: there is no `toFixed` in the codebase, and no screen does its own
arithmetic on money.

### Ties

`Math.round` rounds a tie up for positive numbers, but a value like `66.665` is not exactly `66.665` in
binary floating point: it is a hair below it, so it rounds to `66.66`, not `66.67`. That is the documented
behaviour, not a bug to chase: the app never depends on a tie landing one way. What it guarantees is that a
given input always produces the same output, on every device and every screen.

## Where it is applied

**1. Per line, when a purchase has items.**
`lineTot(i) = r2(qty × unit price)` in `js/money.js`. A line is rounded once, when it is computed.

**2. Per total, after summing rounded lines.**
`itemsSum(items) = r2(sum of lineTot)` in `js/money.js`. A purchase's stored `amt` is `itemsSum(items)`, so
what is saved is what was shown. Every other money total does the same thing around its sum:

| Where | What is summed |
|---|---|
| monthly income, monthly spending | `r2(sum of amt)` |
| remaining balance | `r2` around the running total |
| loan left | `loanLeft(l) = r2(amount − sum of payments)` |
| totals per person ("bought for") | `r2(sum of lineTot)` |
| savings goals | `g.saved = r2(saved + contribution)` on every add |
| fixed expenses, errands, list purchases | same shape: `r2` on the aggregate |
| month-over-month change | `r2(difference)` |

**3. At display.**
`fm(n) = r2(n).toLocaleString('en-US', { maximumFractionDigits: 2 })`. Display never rounds a different way;
it formats a number that is already rounded, and adds thousands separators.

## What is deliberately not rounded

- **Unit prices and quantities keep what was typed.** `mn()` parses Arabic digits, the Arabic decimal
  separator `٫` and thousands separators, and stores the number as typed. If a unit price has three
  decimals, the unit price keeps three decimals; only the line total and the totals are rounded.
- **Percentages** are integers: `Math.round(x * 100)`, used for progress bars, budget shares and
  month-over-month change. They are never shown with decimals and are never stored.
- **Averages** (spending per day, per month) are not stored at all; they are computed for the screen and
  formatted with `fm`.

## Consequences worth knowing

- Rounding per line and then summing can differ from summing and then rounding by one piastre. The app
  always does the first, so a purchase total matches the sum of the lines.
- Because totals are rounded when stored, re-reading the data never changes a total.
- Negative numbers appear only in derived values (a difference, a delta); stored amounts are validated to be
  zero or more, so the rounding of negatives never reaches a balance.

## Rules for new code

1. Use `fm` to display, `lineTot` / `itemsSum` to compute a purchase, `r2` around any other sum or difference.
2. Never call `toFixed`. Never round twice with a different rule.
3. Do not compute money in a React screen: pass it the numbers, or the formatted strings, from `js/app.js`.
   The React money screen (`js/money-react.js`) does exactly that today: it formats nothing itself.
4. If a new money concept appears, add it to the table above in the same commit.
