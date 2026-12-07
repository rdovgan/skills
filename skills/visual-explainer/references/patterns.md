# Picking the picture

Find the code's shape first, then take the matching pattern. Each page gets one main interactive picture (the hero) and at most two supporting ones. If two shapes fit, the hero is the one the reader's question is about: "which branch runs?" → flow; "why is the number X?" → calculator.

| Code shape | Signs in the code | Hero picture | Interaction |
|---|---|---|---|
| 1. Branching flow | if/else chains, early returns, `switch`, retry loops, pipelines | Flow diagram with the live path lit (template default) | Presets + inputs → path; Prev/Next through the trace |
| 2. Calculation | sums, rates, taxes, fees, rounding, currency | Big live result + stacked bar of its parts + formula line with live numbers | Inputs and presets; each part labelled with its source |
| 3. Before/after, options | a fix, a proposal, config A vs B | Same scenario in 2-3 columns side by side, differences marked | One shared input set; ✓/✗ rule checks per column |
| 4. State machine | status enums, `setStatus`, transitions guarded by checks | State diagram; current state filled | Event buttons move the state; a disabled event says why |
| 5. Rules / classification | regexes, validators, matchers, `isX()` predicates | Rule table: each rule a row with its code expression | Type a value → every row lights pass/fail live |
| 6. Data mapping | DTO → entity, payload parsing, field copying | Two columns of fields joined by lines | Hover/click a field → its path and transform; sample in → out |
| 7. Sequence across services | REST calls, events, queues, jobs, repos calling each other | Sequence diagram: lifelines + labelled messages | Step through messages; failure toggles show what breaks |
| 8. Time and dates | nights, date ranges, schedules, timeouts, cron | Timeline with a bar per night/attempt/window | Drag or type dates; bars recolour per rule |
| 9. Config / flag matrix | feature flags, per-channel or per-partner settings | Grid: rows × columns, cell = behaviour | Toggle a flag → affected cells change |
| 10. Quantities | counts, distributions, metrics from DB or logs | A real chart (bar, line, histogram) | Filter, sort, hover values; ask ui-ux-pro-max for the form |

## 1. Branching flow

The template implements it: `NODES` on a grid (`c`, `r`), `EDGES` with short labels taken from the condition (`429/5xx`, `included="no"`), `run(v)` returning `trace` (`{n, note}` per visited node). Notes carry the live values (`got 503`, `3 = max`).

- Lay out the main path left to right on one row; branches go up or down from it into the row above or below. Links are straight when two nodes share a row or column, otherwise vertical first, then across. Place nodes so no link runs through a node or crosses another link: move a node a column rather than accept it. A loop closes as a rectangle (down, back, up).
- Label only the branch links, with the condition as a short pill (`429/5xx`, `unit busy`); the main path needs no labels.
- 4-10 nodes. More means two pages or a collapsed sub-flow (one node "Unbundle taxes" with its own section below).
- `good`/`bad` kinds only for terminal outcomes.

## 2. Calculation

Pattern of `utils/temp/withheld-quote.html`.

- `run` returns `out` (every figure on the page) and `parts` (the components of the main figure, each with a colour per meaning: nightly, fee, tax, excluded...).
- Show the formula once as text with live numbers: `quote = hotel total + excluded = 124 + 6 = 130`, with the excluded addend highlighted.
- Same meaning, same colour on every bar and in the legend. Use HTML bars with % widths, not SVG.
- Real numbers from the ticket or DB as the first preset, so QA can match the page to what they see.

## 3. Before/after, options

- Columns share the inputs; each column computes with its own variant of `run` (or `run(v, variant)`).
- Under each column, the invariant checks as ✓/✗ rows (`Withheld not in quote`, `components add up to quote`); the column's top border shows the verdict (good / warn / bad).
- One sentence per column under the checks, computed from the scenario, saying what goes wrong *for these inputs*.

## 4. State machine

- `NODES` = states, `EDGES` = transitions labelled with the event or method (`cancel()`, `onPaymentFailed`). Reuse the template's diagram; the "trace" is the history of states.
- Events as buttons; an event not valid from the current state is disabled with a `title` naming the guard (`only from CONFIRMED`).
- Show side effects of the last transition next to the diagram (email sent, row written, event published).

## 5. Rules / classification

- Table: rule name | code expression (`text ends with "(Withheld Tax)"`) | result for the current input.
- One input field (or a few) at the top; prefill with a real value; presets for the edge cases the code handles (case, spaces, other languages).
- If rules combine (first match wins, all must pass), say so in the table header and highlight the deciding row.

## 6. Data mapping

- Two columns of field names (source path, target column); SVG lines between them, drawn after layout by measuring row positions (`getBoundingClientRect` relative to the figure).
- Click a field → highlight its line and show the transform (`/ 100`, `trim()`, enum mapping) and a sample value before and after.
- Unmapped fields in muted text on each side; that is often the finding.

## 7. Sequence across services

- Lifelines as vertical lines (one per service/repo/queue), messages as horizontal arrows labelled with the endpoint or event (`POST /reservations`, `ReservationCreatedEvent`).
- Step through messages; the current one is highlighted and its payload or key fields shown beside.
- A toggle per external dependency ("channel returns 500") that reroutes the trace to the error path the code takes.

## 8. Time and dates

- Horizontal axis = days or ms; one row per entity (night, attempt, window). Labels for dates and times never wrap.
- Mark "today" or "now" if the code depends on it. Watch time zones: say which one the code uses.

## 9. Config / flag matrix

- Rows = entities (channels, partners), columns = flags or settings; cell = resulting behaviour in two or three words, colour by verdict.
- Toggle a column header to flip the flag for all rows; changed cells flash once (off under reduced motion).

## 10. Quantities

- Ask ui-ux-pro-max for the chart form, then draw it at real pixel size (SVG in `.fig`, redrawn by a `ResizeObserver`), with direct labels and a visible value on hover/focus.
- Under 4 values: stat cards, not a chart.

## Supporting pictures

Good supporting pictures: a breakdown bar of the main result; a small table of the trace's values; a mini before/after. A supporting picture answers the second question the reader will ask; anything that repeats the hero goes.
