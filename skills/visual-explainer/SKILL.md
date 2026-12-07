---
name: visual-explainer
description: >-
  Build a short interactive HTML page or Claude artifact that shows how a piece of code
  works: the flow and its branches, a calculation, state changes, rules, data mapping or
  calls between services, as a live diagram or chart with scenario presets, step-through
  and almost no prose. The page's logic mirrors the code and is checked against expected
  values. Use whenever the user wants to visualise, explain or demo functionality from
  code for developers, QA, PM or support, or compare behaviour before and after a fix:
  "explain how X works as a page", "make an explainer / artifact / html for this class or
  ticket", "show the flow of ...", "візуалізуй як працює", "зроби сторінку / артефакт, що
  пояснює", "інтерактивна схема". Not for product UI, landing pages or design systems
  (use ui-ux-pro-max) and not for text docs.
---

# Visual explainer pages

A page that lets someone *see* what the code does in under a minute: pick a scenario, watch the path or the numbers change, read the code reference. Short, interactive, clear.

The reference is `/Users/r.dovgan/Projects/utils/temp/withheld-quote.html`: a finding as the title, three TL;DR cards, presets and inputs, a live picture, ✓/✗ checks, "where in code" at the bottom. `assets/template.html` is a working skeleton in the same style (a flow diagram with step-through), and it builds on that page.

## Workflow

### 1. Scope

From the request, settle four things. Ask only if one is unclear and has no sensible default:

- **The question the page answers.** "Why does the quote include withheld tax?" is a page. "Document TaxesUnBundleService" is not: narrow it to the behaviour someone asked about.
- **Reader.** Developer (default): code names, file:line. QA: scenarios, expected values, where to look in the UI/DB. PM/support: outcomes and cases, code names only in the footer.
- **Code.** Entry point class/method, ticket key. Code often spans repos (`../mbp`, `../core-module`, ...); for a wide search spawn `java-developer:code-explorer`.
- **Where it goes.** See step 6.

### 2. Read the code and write the model

Read the real code path end to end before drawing anything. Write a short model in your notes (not on the page):

- inputs that change the behaviour (and their real ranges and values)
- decisions in order, each with its condition as written in code and `File.java:line`
- outputs and side effects
- constants, config and flags that matter
- **real cases with known results**: from unit tests, the ticket, QA comments or DB data. These become the presets and their `expect` values.

If the code is ambiguous (behaviour depends on config you can't see, two paths conflict), don't guess silently: choose, and list it under "Assumptions" in the footer.

### 3. Pick the picture

Read `references/patterns.md` and match the code's shape (flow, calculation, before/after, state machine, rules, mapping, sequence, time, flag matrix, quantities). One hero picture that answers the question, at most two supporting ones.

For quantitative data, or when unsure of a chart form or an a11y detail, ask ui-ux-pro-max (needs Python ≥ 3.10; the system `python3` is 3.9):

```bash
python3.14 ~/.claude/skills/ui-ux-pro-max/scripts/search.py "<data shape, 2-5 words>" --domain chart -n 2
python3.14 ~/.claude/skills/ui-ux-pro-max/scripts/search.py "<one concern, e.g. keyboard focus stepper>" --domain ux -n 3
```

Keep the house look from the template. Use `--design-system` only when the user asks for a different look.

### 4. Build from the template

Copy `assets/template.html` and replace every part of the sample. Its structure:

- `<script id="model">` is the code's logic as a pure function, `MODEL = {INPUTS, OUTPUTS, PRESETS, NODES, EDGES, run}`, with no DOM access. `run(values)` returns `{trace, out, parts, verdict}`.
- the second `<script>` is the UI: it renders presets, inputs, result, diagram, trace and bar from `MODEL`. For the flow pattern you mostly change only the model; other patterns replace the diagram part (see patterns.md).

Rules for the model:

- **Mirror the code.** Use the code's names for variables and labels (`included="no"`, `maxAttempts`, `TaxesUnBundleService`) so a developer can grep them. Put the `// File.java:line` comment on each branch.
- **Every number on the page is computed by `run`** or quoted from code or the ticket. Never type a result by hand: it drifts from the inputs.
- **Presets are real cases.** The first is the one the reader came for (the ticket's reservation, the bug's input). Add the edge cases the code handles. 3-5 presets.
- **`expect` comes from outside the model:** tests, ticket, DB, or a manual trace of the Java code. A value copied from what `run` printed proves nothing.

### 5. Text budget

The picture explains; text only labels and points. Concretely:

- **Title = the finding**, a full sentence: "Withheld tax lands in the quote twice", not "Withheld tax overview". One `sub` line: ticket/class and what to do ("Pick a scenario, then step through").
- **TL;DR**: at most 3 cards, a bold label and up to 20 words each. Colour = verdict (good/warn/bad), not decoration.
- **No intro paragraphs.** Explanations sit next to what they explain: an input hint, a trace note, an edge label, a one-line computed sentence under a column.
- Each fact appears once. A block over 2 sentences is a sign that a picture or a table is missing.
- **Footer**: "Where in code" as `path:line` + method + 3-6 words each; then "Assumptions" and "Not covered" when they exist.
- Page text in English (team pages are English). Talk to the user in their language.

### 6. Check, then deliver

Run the checker. It parses every script, runs the model's presets in node, checks `expect` values and that each trace step follows an existing edge, then flags wordy blocks, leftover `SAMPLE`/`TODO`, missing dark theme and widths that break a phone screen:

```bash
python3 ~/.claude/skills/visual-explainer/scripts/check_page.py <page.html> [--artifact]
```

Fix every FAIL. Fix WARNs unless you have a reason. Then, when the Chrome tools are available, look at the page once: serve it with `python3 -m http.server` bound to 127.0.0.1 from its folder (the extension refuses `file://`), take a screenshot in light and dark (`document.documentElement.dataset.theme`), and step through one preset. Checking a 380px width inside an `<iframe>` wrapper works where resizing the window doesn't.

Delivery, picked from the user's words:

- **"artifact" / "share" / "link"**: publish it. Before the first publish of a session read `guide` topic `pages` from claude-artifacts. Run the checker with `--artifact`, then `publish_files` with `title` and `icon` (`diagram` or `chart`). Remove utils-only bits (back link, `../assets` favicon). It starts private; give the link.
- **"page" / "html" / "utils", or nothing said**: the utils repo (`/Users/r.dovgan/Projects/utils`, static files served from `/opt/utils`).
  - Ticket-scoped explainer: `temp/<kebab-name>.html` with the `TEMP` badge next to the title, as in `withheld-quote.html`.
  - Lasting tool: `<name>/index.html`.
  - Uncomment the `← MBP Utils` back link and favicon; add a card to the grid in `index.html` (path, h2, one sentence), matching the existing cards.
  - Don't commit unless asked. Offer to publish it as an artifact in one line.
- **A path the user names**: write it there.

Reply with: the link or path, one line on what the page shows, and any assumption the reader must know. Nothing else.

## Quality bar

Tidy beats clever. The template's layout is the house look: keep its components and only fill them.

- **Even controls.** Every button, select, input and switch is one height (`--h`) and one radius (`--r`). Scenario presets are equal-width tabs in one grid (`.tabs`), never a ragged wrap of buttons. Booleans are switch rows (`.tgl`), not loose checkboxes.
- **No hanging text.** Labels never wrap. Tab labels are 2-3 words; switch and field labels fit on one line; a hint sits to the right of its label, not under the control. Tile values are a word or a number; longer detail belongs in the status line or the trace note. Columns stay aligned: the trace is a three-column grid (number | node | note), and the code references are a table.
- **Say how to use it.** A three-item `.how` row above the tabs: pick a scenario, read the result, step through. Every input has a `help` line under it saying what it changes. Inputs that don't matter for the current values are dimmed with an `idle` line saying why (`when(v)`), so the reader sees why there are so many switches.
- **Split long forms into steps.** Past about six inputs, use INPUTS `group`s: each becomes a numbered form step with a one-line `intro` and Back/Next. The usual split is what the caller sends, then what the system finds (DB, services). All switches on in the second step should be the happy path.
- **Result first.** Status block (verdict colour + one detail line), then equal tiles, then flags as equal chips. On narrow screens the result and the diagram come before the form (`order: -1`), so a change is visible where it is made.
- Light and dark both read well; the artifact viewer sets `data-theme`, and the template handles it.
- Works at 360px: the diagram sits in `.scroll` and the columns stack. Visible focus ring, 16px inputs so phones don't zoom.
- The keyboard works: buttons, inputs, ←/→ to step.
- Colour never carries meaning alone: a label, ✓/✗ or the text says it too.
- Diagram: right-angled links (straight, or vertical first then across), labels as pills on the branch links only, 4-10 nodes, no link crossing a node or another link. No Mermaid, no libraries unless a chart truly needs one (then a UMD build pinned to an exact version from cdnjs).
- Look at the page in the browser before delivering. Check that nothing wraps, overlaps, clips or floats, at full width and at 380px.
- Values loaded or typed are escaped (`esc`) before they go into HTML.
- No emoji, no gradients, no decorative pictures, no "Overview" sections.
