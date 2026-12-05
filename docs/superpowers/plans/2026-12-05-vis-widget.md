# Vis Widget Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship one Vis 1 widget in this adapter that shows key figures, the last seven days and a monthly year-over-year comparison for an oil or water instance.

**Architecture:** Pure date and comparison logic lives in `widgets/verbrauchszaehler/js/dates.js` (UMD: browser global and CommonJS), tested by mocha. The widget template (`widgets/verbrauchszaehler.html`) calls `vis.binds.verbrauchszaehler.stats(...)` in `widgets/verbrauchszaehler/js/verbrauchszaehler.js`, which reads states through `vis.conn`, draws SVG bars and re-renders on state changes.

**Tech Stack:** Vis 1 (1.5.6) widget set, jQuery (provided by vis), plain ES2018 browser JS, mocha 12, ESLint 10 flat config.

**Spec:** `docs/superpowers/specs/2026-12-05-vis-widget-design.md`

## Global Constraints

- Vis 1 only. No Vis-2 code, no build step, no new runtime or dev dependency.
- Data point paths: `<prefix>.<isoYear>.week.<isoWeek>.<1..7>.dayValue` (1 = Monday), `<prefix>.<year>.month.<m>.monthValue`, `<prefix>.<year>.month.<m>.<d>.dayValue`, `<prefix>.instanceValue`, `<prefix>.statistic.AverageDay|AverageTwoDays|AverageSevenDays`; `<prefix>` = `<instance>.<medium>`, e.g. `verbrauchszaehler.1.water`.
- Day values belong to the previous day; "yesterday" is the newest possible value.
- `null`, missing or negative (legacy `-1`) values are unknown: shown as "–", never as 0.
- Percentage: `Math.round((cur - prev) / prev * 100)`, only if every compared day on both sides is known and `prev > 0`; else "–". `+` red, `−` green.
- Defaults: bar colour `#EF9F27` (oil), `#378ADD` (water). Background transparent, text colour inherited.
- Labels German and English (vis language). Start view "7 Tage".
- Changelog and release lines start with `(proper0912)` (AGENTS.md).
- Before every commit: `npm test`, `npm run lint`, ponytail review, `codex review --uncommitted`, full diff read.

## Review Focus

- New Year: on 1 January "yesterday" is 31 December, so the month view must show the previous calendar year against the one before (test in Task 2).
- 53-week years: 2026 has ISO week 53; 2026-12-31 is W53 day 4 and 2027-01-01 is 2026 W53 day 5 (test in Task 1).
- DST change (2026-10-25): the 7-day list must contain each date exactly once (test in Task 1).
- Leap day: February 2028 has 29 days, February 2027 has 28; each side is checked over its own days (test in Task 2).
- Legacy `-1` day values must count as unknown, not as consumption (test in Task 2).

---

### Task 1: Day list and ISO week helpers

**Files:**
- Create: `widgets/verbrauchszaehler/js/dates.js`
- Create: `widget.test.js`
- Modify: `package.json` (`"test:js": "mocha main.test.js widget.test.js"`)
- Modify: `eslint.config.js` (block for `widgets/**/*.js`: `sourceType: "script"`, `globals.browser` plus readonly `vis`, `$`, `systemDictionary`, `systemLang`, `_`, `module`; base rules apply)

**Interfaces:**
- Produces (on `module.exports` and `window.verbrauchszaehlerDates`):
  - `isoWeek(date: Date) -> { year: number, week: number, day: number }` (day 1 = Monday … 7 = Sunday, local time)
  - `lastDays(today: Date, n = 7) -> Array<{ date: Date, year, week, day }>` oldest first, last element = yesterday
  - `dayId(prefix: string, d: {year, week, day}) -> string` → `${prefix}.${year}.week.${week}.${day}.dayValue`

- [ ] **Step 1: Write the failing tests in `widget.test.js`** (`const assert = require("assert"); const d = require("./widgets/verbrauchszaehler/js/dates.js");`)
  - `isoWeek(new Date(2026, 11, 31))` deepEquals `{year: 2026, week: 53, day: 4}`; `new Date(2027, 0, 1)` → `{2026, 53, 5}`; `new Date(2027, 0, 4)` → `{2027, 1, 1}`; `new Date(2026, 11, 5)` → `{2026, 49, 6}`.
  - `lastDays(new Date(2026, 11, 5, 14, 10)).map(x => d.dayId("p", x))` equals `["p.2026.week.48.6.dayValue", "p.2026.week.48.7.dayValue", "p.2026.week.49.1.dayValue", "p.2026.week.49.2.dayValue", "p.2026.week.49.3.dayValue", "p.2026.week.49.4.dayValue", "p.2026.week.49.5.dayValue"]` (28.11 Saturday … 4.12 Friday).
  - DST: `lastDays(new Date(2026, 9, 27)).map(x => x.date.getDate())` equals `[20, 21, 22, 23, 24, 25, 26]`.

- [ ] **Step 2: Run `npx mocha widget.test.js`** — Expected: FAIL, cannot find module `dates.js`.

- [ ] **Step 3: Implement `dates.js`** as UMD (`(function (root) { … if (typeof module === "object" && module.exports) module.exports = api; else root.verbrauchszaehlerDates = api; })(this);`). Step days with `new Date(y, m, d - i)`, never with millisecond arithmetic (DST).

- [ ] **Step 4: Run `npm test` and `npm run lint`** — Expected: all pass, lint clean.

- [ ] **Step 5: Commit** — after the pre-commit checks: `git add widgets/verbrauchszaehler/js/dates.js widget.test.js package.json eslint.config.js && git commit -m "Add date helpers for the Vis widget"`

### Task 2: Month comparison

**Files:**
- Modify: `widgets/verbrauchszaehler/js/dates.js`
- Modify: `widget.test.js`

**Interfaces:**
- Consumes: `lastDays` from Task 1 (for "yesterday").
- Produces:
  - `monthIds(prefix: string, today: Date) -> string[]` — every `monthValue` and `dayValue` ID of the comparison year and the year before (~750 IDs, one `getStates` call).
  - `compareMonths(prefix: string, today: Date, val: (id) => number|null|undefined) -> { year: number, months: Array<{ cur: number|null, prev: number|null, pct: number|null }> }` with 12 entries.
    - `year` = year of yesterday.
    - `cur`/`prev` = stored `monthValue` (for the bars), `null` if missing or negative; months after yesterday's month have `cur = null`.
    - `pct`: months up to yesterday's month only. Day range = 1 … last day of month, or 1 … yesterday's day for yesterday's month; each side capped at its own month length. `null` unless every day in range on both sides is a number ≥ 0 and the previous-year day sum is > 0; then `Math.round((curSum − prevSum) / prevSum * 100)`. Completed months compare full day sums, which equal the full months the spec asks for.

- [ ] **Step 1: Write the failing tests** with a map-based `val` (`id => map[id]`):
  - Complete month: all days of 2026-03 = 10 and of 2025-03 = 5 → `months[2].pct === 100`.
  - Partial previous year: 2025-11 day 20 `null` → `months[10].pct === null`.
  - Running month: today = 2026-12-05, days 1–4 of 2026-12 = 2 each, 2025-12 days 1–4 = 4 each, 2025-12-05 = 1000 (must be ignored) → `months[11].pct === -50`.
  - Previous year sum 0 → `pct === null`.
  - Legacy `-1` on one current-year day → `pct === null`.
  - New Year: today = 2027-01-01 → `year === 2026`, December compares the full month.
  - Leap year: today = 2028-03-01, 2028-02 days 1–29 = 1, 2027-02 days 1–28 = 1 → `months[1].pct === 4` (29 vs 28).
  - `monthIds("p", new Date(2026, 11, 5))` contains `"p.2025.month.2.28.dayValue"` and `"p.2026.month.12.monthValue"` and not `"p.2025.month.2.29.dayValue"`.

- [ ] **Step 2: Run `npx mocha widget.test.js`** — Expected: FAIL, `compareMonths is not a function`.

- [ ] **Step 3: Implement `monthIds` and `compareMonths` in `dates.js`.** Month length via `new Date(y, m, 0).getDate()` (m 1-based).

- [ ] **Step 4: Run `npm test` and `npm run lint`** — Expected: pass.

- [ ] **Step 5: Commit** — after the pre-commit checks: `git commit -am "Add monthly year-over-year comparison for the Vis widget"`

### Task 3: Widget set

**Files:**
- Create: `widgets/verbrauchszaehler.html`
- Create: `widgets/verbrauchszaehler/js/verbrauchszaehler.js`
- Create: `widgets/verbrauchszaehler/css/style.css`
- Modify: `io-package.json` (`common.restartAdapters: ["vis"]`)
- Modify: `package.json` (`files`: add `"widgets/"`)
- Modify: `README.md` (short German section "Vis-Widget": where to find it, settings, what "–" means, week/month evaluation needed)

**Interfaces:**
- Consumes: `window.verbrauchszaehlerDates` (`lastDays`, `dayId`, `monthIds`, `compareMonths`).
- Produces: widget `tplVerbrauchszaehlerStats` in set `verbrauchszaehler`, attributes `instance` (`instance` type, adapter `verbrauchszaehler`), `medium` (`select`: `oil,water`), `barColor` (`color`); `vis.binds.verbrauchszaehler.stats(wid: string, view: string, data: object, style: object)`.

- [ ] **Step 1: Template.** `widgets/verbrauchszaehler.html` loads `dates.js`, `verbrauchszaehler.js` and `style.css`, defines `<script id="tplVerbrauchszaehlerStats" type="text/ejs" class="vis-tpl" data-vis-set="verbrauchszaehler" data-vis-name="Verbrauch" data-vis-attrs="instance/instance,verbrauchszaehler;medium/select,oil,water;barColor/color;" …>` with default size 320×240 and the usual `vis-widget` / `vis-widget-body` wrapper calling `vis.binds.verbrauchszaehler.stats(...)`. If the attribute syntax differs, follow an existing set in the live install (`/vis/widgets/*.html`).

- [ ] **Step 2: Bind.** `stats()` builds header (medium name, toggle "7 Tage | Monate" / "7 days | Months"), four key figures (Zählerstand, or Füllstand for oil; Gestern; Ø 2 Tage; Ø 7 Tage) and the SVG area, as in the approved preview. Load: `vis.conn.getStates(ids, cb)` for statistics, the 7 day IDs and `monthIds`; unit from `vis.conn.getObject(prefix + ".statistic.AverageDay")` → `common.unit`. Week hint "Wochenauswertung aktivieren" when all 7 day states are `undefined`; hide the toggle when all 24 `monthValue` states are `undefined`. Subscribe to `instanceValue`, the statistics and yesterday's day ID via `vis.conn.subscribe` + `vis.states.bind(id + ".val", …)`; any change reloads everything (recomputes "yesterday", so midnight works). Unbind on widget destroy per vis convention. Translations via `systemDictionary` + `_()`.

- [ ] **Step 3: Lint and package check.** Run `npm run lint` and `npm pack --dry-run`. Expected: lint clean; pack list contains `widgets/verbrauchszaehler.html`, `widgets/verbrauchszaehler/js/dates.js`, `widgets/verbrauchszaehler/js/verbrauchszaehler.js`, `widgets/verbrauchszaehler/css/style.css`.

- [ ] **Step 4: Commit** — after the pre-commit checks: `git add widgets io-package.json package.json README.md && git commit -m "Add Vis widget for consumption statistics"`

### Task 4: Live check

- [ ] **Step 1:** Push branch `vis-widget`; install `https://github.com/proper0912/ioBroker.verbrauchszaehler/tarball/<sha>` through the admin socket (`sendToHost("system.host.SMARTHOME", "cmdExec", {data: "url <tarball>"})`), as for 0.0.18. Expected: both instances from the new sha, enabled, scheduled; vis restarted; log without errors.
- [ ] **Step 2:** Verify `/vis/widgets/verbrauchszaehler.html` is served. If vis did not pick the set up, run `iobroker upload verbrauchszaehler` via `cmdExec` and restart `vis.0`.
- [ ] **Step 3:** User places the widget twice in Vis 1 (oil `verbrauchszaehler.0`, water `verbrauchszaehler.1`) and gives the OK. Fixes go back to Task 3 as new commits.

### Task 5: Release 0.0.19 (only after the user's OK)

- [ ] **Step 1:** `npm version 0.0.19 --no-git-tag-version`; `io-package.json` version and `news` 0.0.19 (en/de, `(proper0912)`); README changelog `### 0.0.19 (<date>)` with a `(proper0912)` line; remove "add a widget for displaying statistics" from "Work in Progress".
- [ ] **Step 2:** Pre-commit checks, commit, fast-forward `main`, push, tag `v0.0.19`, wait for deploy (`+ iobroker.verbrauchszaehler@0.0.19` in the log), set the German release text with `(proper0912)` lines.
- [ ] **Step 3:** Install 0.0.19 on the live ioBroker and confirm both instances run.
