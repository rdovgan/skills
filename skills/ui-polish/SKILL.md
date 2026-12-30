---
name: ui-polish
description: Use when building or changing any web interface, before calling a page done, or when asked to polish, check or review UI, style, layout or responsiveness of a site ("відточи UI", "перевір стиль сайту", "перевір вигляд", "прожени по UI").
---

# UI polish

Bring a web interface up to the rules below and prove it with screenshots.

## Steps

### 1. Find the design system

Look for `DESIGN.md`, a tokens stylesheet, style rules in `CLAUDE.md` / `docs/`, a component library. It outranks every rule below; where it is silent, the rule applies. If following it costs contrast or legibility, follow it and say so in the report. Before judging any screenshot, write down where the two disagree (pill buttons by design, a house motif, extra spacing steps), so intentional choices are not "fixed". Take from the project its own extra widths, themes, build and serve commands.

Done: you can name the token source and the overridden rules, or state that there is no design system.

### 2. Shoot

List every page in scope first. Widths are 375, 768 and 1440 px, plus the project's own widths and themes.

```sh
node <this skill's folder>/scripts/shoot.mjs --out <scratch>/before [--widths 375,768,1440] [--themes light,dark] URL...
```

Run it from a project that has Playwright (or set `PLAYWRIGHT_FROM`). `--state auth.json` (Playwright storage state) shoots signed-in pages; `--init file.js` runs before each page's own scripts, for seeding storage or mocks. Use a new `--out` per pass, or it overwrites. It saves full-page shots, one `--sheet.png` per page with the first screen at every width side by side, and measured findings. Without Playwright use any browser tool that can set the viewport width. Without any browser, say so plainly and leave the visual check unclaimed.

Done: every page in scope has been looked at, at every width: the sheet for each, the full-page shot wherever the page continues below the fold. Menus, dialogs, tabs and filled or empty states that the first load hides are opened and shot too.

### 3. Judge

Give a verdict per page on each of the nine: **corner radius, spacing, alignment, focal points, decoration, information density, color, responsiveness, product identity**.

The script's findings are candidates: confirm each in the screenshot or the CSS before counting it. Judge sideways overflow from the sheet and the `overflow` line; a full-page shot widens to fit and hides it, and `overflow-x: clip` cuts content off with 0 px of scroll. Tap targets under 32 px on phones count under responsiveness. The script cannot measure contrast over images or gradients, and it says nothing about focal points, density or identity; those come from your eyes.

Done: each of the nine is "ok" or a concrete finding (which element, what is wrong, at which width).

### 4. Fix

Fix at the source: a shared token or component before a per-page override. Keep to the findings; content and data stay as they are. When a rule needs a fact that neither the page nor the code holds (what a coloured dot means), leave the element and ask.

Done: each finding is fixed, or listed with the reason it stays.

### 5. Re-shoot

Same pages, widths and themes, into `<scratch>/after`. Look at them again; a shared fix can break a page that was fine. Repeat 3–5 until a pass adds no findings.

### 6. Report

Ready or not ready, with the questions that block it. Then pages, widths and themes checked; what was fixed; what stays and why; what was not checked.

## Rules

### Shape and spacing
- Scale corner radius to component size; components of the same type share the same radius.
- Inner radius = outer radius minus the gap between them (never below 0).
- Don't make every button and tag a pill.
- Use a 4, 8, 12, 16, 24, 32, 48 px spacing scale.
- Keep spacing within a group smaller than spacing between groups.
- Never let text crowd the edges, and avoid large empty areas with no purpose.

### Layout and hierarchy
- Align headings, body text, icons and buttons to a shared grid.
- Keep icon style, stroke weight and icon-to-text gap consistent.
- Show menu levels through indentation.
- Don't give every card the same size and visual weight.
- Give each section one clear focal point; don't bold everything.
- Mute secondary text but keep it readable (contrast of at least 4.5:1).
- Emphasize key numbers and align them consistently.

### Color and decoration
- No blue-purple gradients or glow effects by default.
- No colored background behind every icon.
- Avoid cards nested in cards and redundant borders.
- Keep shadows soft and subtle.
- Never signal state with color alone: add text or an icon.

### Product identity
- Choose a style based on what the product is for, not a generic template.
- Don't invent data or features.
- Keep branding, typography and interaction patterns consistent.
