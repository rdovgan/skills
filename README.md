# skills

Claude Code skills I use across projects. Each skill is a directory under `skills/` with a `SKILL.md` file.

## Skills

### deslop

Cuts AI tells and verbosity from code, docs, and chat responses. It scans for a fixed list of patterns (puffery, em dashes, inline-header lists, "great question", metaphor soup, and more), rewrites them in plain language, then does a self-audit pass. The skill is marked "must always apply", so it runs on every session once installed.

See [skills/deslop/SKILL.md](skills/deslop/SKILL.md) for the full pattern list.

### consolidate

Run before ending a session. It sweeps the conversation for schemas, decisions, scope changes, and findings, then files each one in its canonical home: `plans/<topic>.md`, local `memory/kb/`, or a new ADR. Also checks that the deslop skill is loaded so what gets written stays clean.

See [skills/consolidate/SKILL.md](skills/consolidate/SKILL.md).

### prd

Writes PRDs in Operator's house style: milestone-based structure with a "Definition of done" acceptance line and post-milestone "Update" log per milestone, a "Pre-PRD action items" gate, linked ADRs, a runtime-vs-operator responsibilities split, and lean PRDs that split into siblings before they sprawl. Ships `scripts/new-prd.js` and `scripts/bootstrap-prd.js` plus templates and reference conventions.

See [skills/prd/SKILL.md](skills/prd/SKILL.md).

### drawio-skill

Creates and edits draw.io / diagrams.net diagrams as editable `.drawio` files: architecture, UML/ERD/sequence, BPMN, network and swimlane views, from a description or converted from code, Terraform, K8s, SQL and API schemas. Also syncs, queries, reviews and exports existing diagrams. Needs Python 3; the draw.io desktop app (`brew install drawio`) for PNG/SVG/PDF export and Graphviz for auto-layout are optional. Has `disable-model-invocation: true`, so call it explicitly with `/drawio-skill`. Vendored from [Agents365-ai/drawio-skill](https://github.com/Agents365-ai/drawio-skill) (MIT, v3.5.0, commit `454053e`).

See [skills/drawio-skill/SKILL.md](skills/drawio-skill/SKILL.md).

### migration-safety-brakes

Hard guardrails for Liquibase migrations under `db/changelog/`. It refuses unsafe changeset work rather than helping perform it: no reading `src/main/resources/**` config or secrets, no operating outside the repo, no shelling out to apply migrations against a live DB, no editing changesets that already ran in production, no unguarded column/table drops or in-place type changes, no fake rollback blocks. Additive changesets (new tables, nullable columns, indexes) are still allowed.

See [skills/migration-safety-brakes/SKILL.md](skills/migration-safety-brakes/SKILL.md).

### refactor

Behavior-preserving refactor plus a code-style pass on the current change target: uncommitted changes, or the last commit if the working tree is clean. Scope is the delta only. Detects the mybookingpal project (mbp, core-module, dataaccesslayer, admin-portal, revpal, supplier-api), uses IntelliJ MCP for inspections and formatting, then compiles and runs the affected tests to confirm nothing changed.

See [skills/refactor/SKILL.md](skills/refactor/SKILL.md).

### junit

Writes JUnit tests for the same uncommitted / last-commit delta. Reuses the `generate-unit-tests` project profiles (test roots, frameworks, mock libraries, single-test commands) and swaps only the change-set rule.

See [skills/junit/SKILL.md](skills/junit/SKILL.md).

### commit

Stages the current changes and commits with a handbook message: `<TICKET> <imperative summary>`, ticket taken from the branch name, optional why-body. No Claude attribution. Refuses to commit on `master`, `main`, `demo-dev`, or `demo-stable`. Does not push.

See [skills/commit/SKILL.md](skills/commit/SKILL.md).

### pr

End-to-end pre-PR pass for a working branch: run `refactor`, run `junit`, get the module build green (`mvn -o test`), save a session summary, commit with a clean message, push, then print a filled PR description and the Bitbucket create-PR link. Does not open the PR. Stops before push on a protected branch or an unexplained red build.

See [skills/pr/SKILL.md](skills/pr/SKILL.md).

### session-summary

Saves the session to an Obsidian vault as two linked notes: a dry technical extract and a rich summary with a mermaid diagram. Tags and key phrases feed a searchable `Keywords.md` index, a daily log row is written, and the session gets a `/rename` slug. Re-running in the same session updates the notes in place. Ships `scripts/save_session.sh`, which the skill expects at `~/.claude/scripts/`; the vault path is set at the top of the script and can be overridden with `VAULT`.

See [skills/session-summary/SKILL.md](skills/session-summary/SKILL.md).

### unslop-anything

Finds and fixes AI-generated, vibe-coded, or template-looking UI and UX in mobile apps (SwiftUI, UIKit, Compose, React Native, Flutter, Ionic) and web apps (React, Next.js, Vue, Svelte, Astro, Angular, plain HTML/CSS, Tailwind). Checks UX failures first (slow lists, layout shift, interrupting popups, "Oops" errors), then generic looks. Commands: `review`, `treat`, `style <name>`, `scan`, `chart`, `follow-up`; styles: material-you, ios-native, monochrome, editorial. Ships a code-based detector (`scripts/detect.js`, needs Node, no dependencies). Vendored from [erkamyaman/unslop-anything](https://github.com/erkamyaman/unslop-anything) (MIT, v3.4.1, commit `3f34aa6`).

See [skills/unslop-anything/SKILL.md](skills/unslop-anything/SKILL.md).

### apple-design

Reviews and improves iOS, macOS, and cross-platform UI/UX against Apple's Human Interface Guidelines: accessibility, typography, color, layout, navigation, components, dark mode, Liquid Glass. Works from screenshots, Figma, wireframes, or source code. Ships the HIG pages as Markdown under `references/hig/` (iOS, iPadOS, macOS only) with a lookup table; `scripts/pull-hig.mjs` re-pulls them from developer.apple.com (Node 18+). Vendored from [dickwu/apple-design-skill](https://github.com/dickwu/apple-design-skill) (MIT, commit `ab027f0`).

See [skills/apple-design/SKILL.md](skills/apple-design/SKILL.md).

### visual-explainer

Builds a short interactive HTML page or Claude artifact that shows how a piece of code works: a flow with its branches, a calculation, a state machine, rules, data mapping, calls between services, or a before/after of a fix. Each page has a finding as its title, up to three TL;DR cards, scenario presets, a live diagram or chart you can step through, and "where in code" references, with almost no prose. The page's logic lives in a pure `<script id="model">` that mirrors the code. `scripts/check_page.py` (Python 3.9+, node optional) runs the model's presets in node and compares them with expected values from tests or the ticket. It also flags trace steps that have no edge in the diagram, wordy blocks, a missing dark theme and widths that break a 360px screen. Ships `assets/template.html` (a flow explainer with step-through) and `references/patterns.md` (which picture fits which code shape). For chart choice and UX checks it can use [ui-ux-pro-max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) if that skill is installed (it needs Python 3.10+).

See [skills/visual-explainer/SKILL.md](skills/visual-explainer/SKILL.md).

### ui-polish

Polishes and checks a web interface. It reads the project's design system first, which outranks the built-in rules, then screenshots every page at 375, 768 and 1440 px and gives a verdict on corner radius, spacing, alignment, focal points, decoration, information density, color, responsiveness and product identity. It fixes findings at the source and shoots again. Ships `scripts/shoot.mjs` (Node, run from a project that has Playwright), which saves the shots with a side-by-side sheet per page and reports overflow, low contrast, text near the edge, nested radius mismatches, off-scale spacing and small tap targets.

See [skills/ui-polish/SKILL.md](skills/ui-polish/SKILL.md).

### hallmark

Design skill that keeps generated UIs from looking generated: a hard floor against common model defaults, a dealt theme so consecutive builds do not converge, and two verbs for existing code, `audit <target>` (report only) and `redesign <target>`. Ships `scripts/sloplint.mjs`, a gate checker (Node 18+; its `--render` tier also needs `puppeteer-core` and Chrome), and theme and capture scripts. `scripts/imagegen.mjs` calls Together AI only when `TOGETHER_API_KEY` is set. Vendored from [Nutlope/hallmark](https://github.com/Nutlope/hallmark) (MIT, v2.0.0, commit `04977e1`).

See [skills/hallmark/SKILL.md](skills/hallmark/SKILL.md).

## Install

Point Claude Code at this directory as a skills source, or copy a skill folder into `~/.claude/skills/`:

```
git clone git@github.com:rdovgan/skills.git
cp -r skills/deslop ~/.claude/skills/
```

Claude Code loads any `~/.claude/skills/<name>/SKILL.md` on startup.

## Adding a skill

1. Create `skills/<name>/SKILL.md`.
2. Add YAML frontmatter with `name` and `description`. The description is what Claude uses to decide when the skill applies, so make it specific.
3. Write the instructions as steps or a checklist.
4. Add an entry to this README.
