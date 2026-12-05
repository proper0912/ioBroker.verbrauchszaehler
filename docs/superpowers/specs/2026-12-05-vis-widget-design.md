# Vis widget for consumption statistics — design

Date: 2026-12-05. Status: approved by proper0912 in conversation.

## Intent

The adapter stores oil and water consumption in many data points
(`<medium>.<year>.week.<kw>.<weekday>.dayValue`, `month.<m>.monthValue`, `statistic.*`).
Today the user has to build a Vis view by hand from standard widgets. The README roadmap
lists "add a widget for displaying statistics". Goal: one ready-made widget that shows
the key figures, the last seven days and a monthly year-over-year comparison.

## Goals

- One Vis 1 widget shipped inside this adapter, usable for oil and water instances.
- Key figures, a 7-day bar view and a monthly view with year-over-year change in %.
- Live update when the adapter writes new values.
- No new runtime dependency, no build step.

## Non-goals

- Vis-2 widget (separate later step, needs its own React build).
- Browsing earlier years; only current year against previous year.
- Correcting implausible stored values (e.g. oil July 2026 = 7997 L). Shown as stored.
- Fallback to `day.*` paths when week evaluation is off.
- Long-term history from history/sql/influxdb adapters (none installed).

## Anti-goals

- A percentage against 0 or unknown (`null`) previous-year values.
- Comparing a partial running month against a full previous-year month.
- Showing `null` as 0.

## Constraints and facts

- Live system: vis 1.5.6 enabled, vis-2 2.20.8 installed but instance disabled, web 9.7.0.
  No history adapter.
- Both instances have day/week/month/year evaluation on. `verbrauchszaehler.0` = oil (L),
  `verbrauchszaehler.1` = water (source m³, converted to L). The unit is in `common.unit`
  of each data point.
- Day values are assigned to the previous day: the run after midnight writes yesterday.
  "Today" never has a value yet.
- Week paths use ISO week and ISO week-year: `<medium>.<isoYear>.week.<isoWeek>.<1..7>.dayValue`
  (1 = Monday). Month paths: `<medium>.<year>.month.<m>.monthValue` and
  `<medium>.<year>.month.<m>.<d>.dayValue`.
- Oil data exists for 2022–2026; water only from 2026-11. Many old oil months are 0
  (pre-filled by old versions, not distinguishable from real zero).
- Adapter supports Node.js 20+; widget code runs in the browser (vis 1, jQuery available).

## Approaches considered

1. **Vis 1 widget in this adapter (`widgets/` folder) — chosen.** Plain HTML/JS template,
   no build, one version for adapter and widget, vis restarts on adapter update
   (`restartAdapters: ["vis"]`).
2. Separate adapter `vis-verbrauchszaehler`: second repo and release cycle for no gain.
3. Vis-2 React widget now: about three times the work, Vis-2 is not in use yet.
   Deferred.

Charts: own SVG bars (~30 lines) instead of Chart.js/ECharts/Flot — no dependency,
instant load.

## Design (decided with the user)

### Widget settings
- Instance (e.g. `verbrauchszaehler.1`) and medium (oil/water).
- Bar colour, default orange for oil, blue for water.

### Layout
- Transparent background, text colour inherited from Vis.
- Top: four key figures — reading/level (`<medium>.instanceValue`), yesterday
  (`statistic.AverageDay`), Ø 2 days (`statistic.AverageTwoDays`), Ø 7 days
  (`statistic.AverageSevenDays`). Unit from the data point. `null` shows "–".
- Below: toggle "7 Tage | Monate". Starts on "7 Tage".

### View "7 Tage"
- The last seven completed days, yesterday on the right.
- Values from `week.<kw>.<weekday>.dayValue` of the current and previous ISO week
  (ISO week-year aware, also across New Year).
- Missing/`null` value: gap, no bar.
- Week evaluation off (no `week.*` data points): bars hidden, hint
  "Wochenauswertung aktivieren"; key figures stay.

### View "Monate"
- January–December of the current year. Per month two bars side by side: previous year
  light, current year strong. Above: change in %.
- Formula `(current − previous) / previous`, whole percent with sign. `+` red, `−` green.
- Completed months: full month vs full month (`monthValue`).
- Running month: day 1 to yesterday vs the same days of the previous year
  (sum of `month.<m>.<d>.dayValue`).
- Previous year 0, `null` or missing: "–" instead of a percentage.
- Completeness (decided by the user after the builder check): a percentage is shown only
  when every compared day on both sides has a value (`month.<m>.<d>.dayValue` not `null`,
  not negative). Otherwise "–". This covers partly recorded months (water starts
  2026-11-20, so November 2027 shows "–"), days skipped on meter dips or downtime, and
  old oil months pre-filled with 0 whose days are `null`. The bars still show the stored
  `monthValue`. Reading about 730 day values happens in one `getStates` call.
- Future months of the current year: no bars.

### Calls made by Claude (accepted by the user)
- Month evaluation off: toggle "Monate" hidden.
- Labels German and English, following the Vis language.
- Live update via state subscriptions.

### Tests
- The date logic (which data point is "n days ago", ISO week and New Year boundaries,
  running-month day range) lives in its own JS file loaded by the widget and by mocha.
  One mocha test file covers it. No browser tests.

### Release flow
- Push a feature branch, Claude installs its GitHub tarball on the live ioBroker through the
  admin socket (`sendToHost cmdExec "url <tarball>"`, as done for 0.0.17/0.0.18; the
  install uploads the widget files, `restartAdapters: ["vis"]` restarts vis), user checks
  in Vis 1 and gives the OK, then merge to main and release 0.0.19
  (package.json, io-package news en/de, README changelog with `(proper0912)`,
  German GitHub release text).

## Left to the builder

- Exact Vis 1 widget file layout and attribute syntax (`widgets/verbrauchszaehler.html`,
  `widgets/verbrauchszaehler/js/…`), following current vis 1 conventions.
- How the widget subscribes to the computed data point IDs in vis 1.
- Default widget size and exact spacing.
- Adding `widgets/` to `package.json` `files`, and `restartAdapters` to `io-package.json`.
