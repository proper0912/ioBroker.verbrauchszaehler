![Logo](admin/verbrauchszaehler.png)
# ioBroker.verbrauchszaehler

[![NPM version](https://img.shields.io/npm/v/iobroker.verbrauchszaehler.svg)](https://www.npmjs.com/package/iobroker.verbrauchszaehler)
[![Downloads](https://img.shields.io/npm/dm/iobroker.verbrauchszaehler.svg)](https://www.npmjs.com/package/iobroker.verbrauchszaehler)
![Number of Installations](https://iobroker.live/badges/verbrauchszaehler-installed.svg)
![Current version in stable repository](https://iobroker.live/badges/verbrauchszaehler-stable.svg)

[![NPM](https://nodei.co/npm/iobroker.verbrauchszaehler.png?downloads=true)](https://nodei.co/npm/iobroker.verbrauchszaehler/)

**Tests:** ![Test and Release](https://github.com/Proper0912/ioBroker.verbrauchszaehler/workflows/Test%20and%20Release/badge.svg)

## verbrauchszaehler adapter for ioBroker

Consumption meters for oil and water

Here you can see your current daily consumption.
Your total consumption from the start of the adapter.

### Berechnung und gespeicherte Werte

Der Adapter unterstützt Öl und Wasser in getrennten Instanzen. Die Quelle muss
einen endlichen numerischen Tankfüllstand für Öl beziehungsweise einen
fortlaufenden Gesamtzählerstand oder einen Tankfüllstand für Wasser liefern. Tages-, Wochen-, Monats- und Jahresauswertung können
unabhängig aktiviert werden. Ohne Monatsauswertung liegen Tageswerte unter
`oil.<Jahr>.day.<TagDesJahres>.dayValue`, mit Monatsauswertung unter
`oil.<Jahr>.month.<Monat>.<Tag>.dayValue`. Wochen verwenden ISO-Kalenderwoche und
ISO-Wochenjahr; Monats- und Jahreswerte gehören zum ausgewerteten Kalendertag.

Beim ersten Start wird der aktuelle Füllstand als Berechnungsbasis gespeichert.
Der Adapter läuft weiterhin stündlich und ordnet die erste Berechnung für einen
neuen Tag dem Vortag zu. Weitere Läufe am selben Tag addieren nichts erneut.
Bei einem Quellfehler bleibt die Berechnungsbasis erhalten. Ausfallzeiten können
ohne historische Quellmesswerte nicht auf einzelne Tage aufgeteilt werden;
die nächste Differenz wird weiterhin dem zuletzt ausgewerteten Vortag zugeordnet.

Die zusätzlichen internen Zustände `oil.calc.lastProcessedDate` und
`oil.calc.pendingCalculation` verhindern doppelte Verarbeitung und erlauben das
Fortsetzen unterbrochener Schreibvorgänge. Diese Zustände nicht manuell ändern.
Vorhandene Datenpunkt-IDs und Historien werden nicht gelöscht oder automatisch
neu berechnet. Bereits falsche Summen bleiben bis zu einer gezielten Korrektur
erhalten. Bei älteren Versionen können vorbelegte Nullwerte nicht nachträglich
von tatsächlich berechneten Nullverbräuchen unterschieden werden.

Statistiken benötigen eine vollständige Folge von einem, zwei beziehungsweise
sieben Tagen. Fehlende Werte ergeben `null`; ein bekannter Verbrauch von null
Litern zählt mit.

Steigt der Öltankfüllstand, gilt das als Nachfüllung: Der neue Stand wird zur
Basis, der betroffene Tag bleibt unbekannt (`null`) und die vorhandenen Summen
bleiben erhalten. Die Nachfüllmenge ist unbekannt, daher wird für dieses
Intervall kein Verbrauch erfunden. Füllstandssensoren wie OilFox melden durch
Temperatur oder Messrauschen gelegentlich einen leicht höheren Stand. Mit
**Toleranz für Messsprünge** in Litern werden solche Anstiege bis zu diesem Wert
ignoriert: Der Tag zählt 0 L und die bisherige Basis bleibt erhalten.

### Wasserzähler einrichten

Für Wasser eine zusätzliche Instanz anlegen, beispielsweise `verbrauchszaehler.1`,
und die vorhandene Öl-Instanz weiterverwenden. In der neuen Instanz:

1. Als Medium **Wasser** wählen.
2. Die **Messart** wählen: **Wasserverbrauch: steigender Gesamtzähler** oder
   **Wasserfüllstand: sinkender Tankinhalt**. Den passenden Quelldatenpunkt auswählen.
   Bestehende Instanzen verwenden weiterhin den steigenden Gesamtzähler.
3. **L** oder **m³** passend zur Quelle wählen. Diese Einstellung beschreibt
   weiterhin die Einheit des gelieferten Zählerstands.
4. Gewünschte Tages-, Wochen-, Monats- und Jahresauswertungen aktivieren.
5. Optional **Umrechnen** aktivieren und die Zieleinheit wählen. Ab Version 0.0.14
   gilt diese für alle bisherigen Messwert-Datenpunkte: Zählerstand, Tages-,
   Wochen-, Monats-, Jahreswerte, Statistiken und Berechnungsgrundlagen unter `calc`.
   Für den Vortagesverbrauch weiterhin
   `verbrauchszaehler.1.water.statistic.AverageDay` verwenden.
   Bei **m³ → L** steht dort der Verbrauch in Litern; **1 m³ = 1000 L**.
   Auch die Öl-Instanz verwendet die gewählte Zieleinheit; die Nachfüllerkennung
   rechnet intern in der Quelleinheit.

Beim Aktivieren, Abschalten oder Wechseln der Zieleinheit werden die bereits
gespeicherten Adapterwerte aller Jahre und deren Einheiten passend umgerechnet.
`null` bleibt unbekannt; alte Tageswerte mit dem Initialisierungswert `-1` bleiben
unverändert. Ein unterbrochener Vorgang wird anhand gespeicherter absoluter Werte
fortgesetzt. Die internen Zustände `calc.outputUnit` und
`calc.pendingUnitConversion` deshalb nicht manuell ändern. Die Umrechnung erhält
bis zu neun Nachkommastellen. Datumsangaben, Verarbeitungsmarker und das Jahr
werden nicht mit einem Mengenfaktor multipliziert.

Die externen Messreihen von History-, SQL- oder InfluxDB-Adaptern werden nicht
nachträglich umgerechnet. Dort können alte Werte weiterhin in der vorherigen
Einheit vorliegen. Die ab Version 0.0.13 angelegten `converted`-Datenpunkte bleiben
erhalten, werden ab 0.0.14 aber nicht mehr aktualisiert; vorhandene Verweise
auf die bisherigen Messwert-Datenpunkte zurückstellen.

Die Wasserwerte liegen unter `verbrauchszaehler.<Instanz>.water`, mit derselben
Struktur wie bei Öl. Beispielsweise enthält `water.statistic.AverageDay` den
Verbrauch des Vortags. Beim Gesamtzähler wird die Zunahme berechnet,
beim Füllstand die Abnahme: **1000 L → 900 L = 100 L Verbrauch**.
Differenzen, Summen und Durchschnitte erhalten bis zu sechs Nachkommastellen.

Beim ersten Start wird der aktuelle Zählerstand als Ausgangswert übernommen.
Bis zum ersten Lauf am nächsten Kalendertag bleiben die Verbrauchswerte `null`.
Ein neuer Messwert am selben Tag aktualisiert den angezeigten Zählerstand,
noch nicht den abgeschlossenen Tagesverbrauch. Die Einträge unter `calc` sind
interne Berechnungsgrundlagen; für Meldungen die Werte unter `statistic` verwenden.
Im Gesamtzähler-Modus wird ein sinkender Stand als Reset oder Zählerwechsel behandelt.
Im Füllstand-Modus gilt ein steigender Stand als Nachfüllung:
Der neue Stand wird zur Basis, der betroffene Tag bleibt unbekannt (`null`) und
die vorhandenen Summen bleiben erhalten. Verbrauch während dieses Intervalls
lässt sich ohne weitere Messwerte nicht rekonstruieren. Negative Zählerstände,
Tagesverbrauchswerte und einzelne Impulse eignen sich nicht als Quelle.
Auch beim Wechsel der Messart wird zunächst eine neue Basis gesetzt;
für das überbrückte Intervall wird kein Verbrauch erfunden. Gespeicherte
Verbrauchswerte bleiben erhalten. `water.calc.mode` nicht manuell ändern.

Optische Zählerleser wie AI-on-the-edge liefern gelegentlich kurz einen zu niedrigen
Gesamtzählerstand (beziehungsweise einen zu hohen Füllstand). Mit **Toleranz für
Messsprünge** in Litern werden solche Rücksprünge bis zu diesem Wert ignoriert:
Der Tag zählt 0 L, die bisherige Basis bleibt erhalten, und der Verbrauch wird beim
nächsten höheren Messwert nachgeholt. Größere Rücksprünge gelten weiterhin als
Zählerwechsel beziehungsweise Nachfüllung. Standard ist 0 (keine Toleranz).
Am Messgerät selbst zusätzlich negative Raten verbieten (AI-on-the-edge:
`AllowNegativeRates` aus) und eine maximale Rate setzen.

### Vis-Widget

Für Vis 1 bringt der Adapter das Widget **Verbrauch** im Widget-Set
`verbrauchszaehler` mit. Nach der Installation oder einem Update startet Vis neu
und zeigt das Set in der Widget-Palette. Einstellungen:

- **Instanz**: zum Beispiel `verbrauchszaehler.0`.
- **Medium**: Öl oder Wasser, passend zur Instanz.
- **Balkenfarbe**: leer lassen für Orange (Öl) beziehungsweise Blau (Wasser).

Oben stehen Zähler- beziehungsweise Füllstand, Vortagesverbrauch sowie die
Durchschnitte über zwei und sieben Tage. Die Ansicht **7 Tage** zeigt die letzten
sieben abgeschlossenen Tage mit Wochentag und Datum, rechts steht gestern. Sie benötigt die Wochenauswertung; ohne sie erscheint
der Hinweis „Wochenauswertung aktivieren“. Die Ansicht **Monate** vergleicht jeden
Monat des laufenden Jahres mit dem Vorjahr (hell = Vorjahr, kräftig = laufendes Jahr);
unter dem Monat steht der Verbrauch des laufenden Jahres. Sie benötigt die Monatsauswertung; ohne sie fehlt der Umschalter. Der laufende Monat
wird mit denselben Tagen des Vorjahres verglichen. Die Prozentangaben benötigen
zusätzlich die Tagesauswertung, denn nur dann schreibt der Adapter die Tageswerte
`month.<Monat>.<Tag>.dayValue`; ohne sie bleibt jede Prozentangabe „–“.
„–“ bedeutet unbekannt: Der Wert fehlt (`null`), oder für eine Prozentangabe fehlt
mindestens ein Tageswert beider Jahre beziehungsweise der Vorjahreswert ist 0.

### Development checks

Install the locked dependencies with `npm ci`, then run `npm test`.
Run `npm run lint` to check both the adapter and admin sources.
The tests simulate ioBroker, source failures, interrupted writes, evaluation
options and calendar boundaries, including daylight saving time in Europe/Berlin.
`npm pack --dry-run` checks the published file list. A real ioBroker installation
and the physical tank sensor still need a manual check before deployment.


### **Work in Progress**
* (proper0912) Adjust readme text with instructions in German and English

## Changelog

<!--
  Placeholder for the next version (at the beginning of the line):
  ### **WORK IN PROGRESS**
-->
### **WORK IN PROGRESS**
* (proper0912) Oil: treat every rise of the tank level as a refill with unknown consumption, as the water level mode already does. Before, any rise was rounded up to a 500-litre refill, so a sensor rise of 59 L was counted as 441 L consumed and summer months reached several thousand litres. On such a day `calc.dayDiffValue` becomes `null` instead of keeping the previous day, for oil and water. The reading jump tolerance now also applies to oil. Existing wrong day, month and year values are not recalculated.

### 0.0.20 (2026-12-05)
* (proper0912) Vis widget: on the first day after a month ends, the monthly view compares the full month with the previous year. Before, on March 1 after a leap year February was compared only up to the 28th, so the previous year's February 29 was left out.

### 0.0.19 (2026-12-05)
* (proper0912) Add the Vis 1 widget "Verbrauch" for oil and water instances: tank level or meter reading, yesterday, 2- and 7-day averages, bars for the last seven days with their dates, and a monthly view with the stored month values and the change against the previous year in percent. A percentage is only shown when every compared day of both years has a value. The widget updates live.

### 0.0.18 (2026-12-05)
* (proper0912) Require Node.js 20 or newer. Update the development tools (mocha 12, ESLint 10 with flat config, adapter-dev 1.5) and pin patched glob, minimatch and rimraf versions, fixing all Dependabot alerts; CI now tests Node.js 20, 22 and 24. The adapter runtime dependency is unchanged.
* (proper0912) Remove unused code and dependencies: the unbuilt React admin, commented-out admin tabs, finished planning notes, Travis CI and TypeScript configuration, and unused runtime and test packages; simplify the oil refill calculation without changing its results.

### 0.0.17 (2026-12-04)
* (proper0912) Add a water tolerance in litres for small reading jumps from optical meter readers: keep the baseline and count zero instead of resetting and losing the day.

### 0.0.16 (2026-11-05)
* (proper0912) Add a water measurement setting for increasing cumulative consumption meters or decreasing tank levels; preserve the counter default for existing instances.
* (proper0912) Treat level increases as refills with unknown interval consumption, rebase safely on mode changes and add tests for both units, conversion, refills and existing settings.

### 0.0.15 (2026-11-04)
* (proper0912) Remove legacy volume units from the year data point on every successful run for oil and water, independently of output conversion; preserve measurement units and the automatic year change.

### 0.0.14 (2026-11-04)
* (proper0912) Apply the selected output unit directly to all existing measurement data points, including readings, daily and period totals, statistics and calculation baselines; preserve oil refill calibration.
* (proper0912) Migrate stored adapter values and unit metadata across all years with durable replay after interrupted writes; retain unknown values and legacy initialization markers, and stop updating the additional converted data points.
* (proper0912) Add regression tests for output changes, migration recovery, pending consumption writes, New Year and meter resets; document that external database history is not rewritten.

### 0.0.13 (2026-11-04)
* (proper0912) Implement the existing conversion option for litres and cubic metres in additional converted.L/converted.m3 data points, preserving original readings, history and oil refill calibration.
* (proper0912) Explain unknown daily consumption during initialization and add regression tests for the reported water readings, conversion, target changes and interrupted conversion writes.
* (proper0912) Enable token-free npm trusted publishing and allow a verified existing release tag to be published manually without changing the tag or GitHub release notes.

### 0.0.12 (2026-11-01)
* (proper0912) Add cumulative water meter support in separate instances, using litres or cubic metres without automatic unit conversion.
* (proper0912) Preserve fractional water consumption, period totals and daily averages; handle meter resets without inventing consumption.
* (proper0912) Add regression coverage for water evaluation options, year changes, write recovery and independent oil/water instances.
* (proper0912) Repair GitHub Actions with Node.js 22/24 platform tests, Linux compatibility tests for Node.js 14/16, and the existing adapter and package test commands; remove the duplicate legacy workflow.

### 0.0.11 (2026-11-01)
* (proper0912) Fix daily consumption being assigned one day too early and the resulting zero in yesterday's statistics.
* (proper0912) Fix independent evaluation options, month/year rollover, ISO week years and daylight saving time handling.
* (proper0912) Await and validate source readings; recover interrupted writes without counting consumption twice.
* (proper0912) Add regression tests and repair project-wide linting.

###  0.0.10  (2022-12-29)
* (proper0912) Added oil refill automatic / Statistic for 1,2 and 7 Days / Improved structure

###  0.0.9  (2022-12-29)
* (proper0912) Added oil refill automatic / Statistic for 1,2 and 7 Days / Improved structure

###  0.0.8  (2022-12-29)
* (proper0912) Added oil refill / Prepare for water / Switched to timer / Improved structure

###  0.0.7  (2022-11-09)
* (proper0912) shedule aktivated
* (proper0912) Bugfix

###  0.0.6  (2022-11-09)
* (proper0912) Bugfix

###  0.0.5  (2022-11-09)
* (proper0912) add refill calculator for oil tank für test

###  0.0.4  (2022-03-20)
* (proper0912) Added statistics

###  0.0.3  (2022-03-20)
* (proper0912) Add annual consumption

###  0.0.2  (2022-03-17)
* (proper0912) Framework for data collection
* (proper0912) index.html Structure for a data point
* (proper0912) Define the structure of the data points
* (proper0912) image updated

###  0.0.1  (2022-03-09)
* (proper0912) Initial Projekt

## License
MIT License

Copyright (c) 2022 Florian Peter <peter_florian@gmx.de>

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
