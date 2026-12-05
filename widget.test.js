"use strict";

process.env.TZ = "Europe/Berlin";

const assert = require("assert");
const d = require("./widgets/verbrauchszaehler/js/dates.js");

describe("dates", () => {
	it("isoWeek handles year boundaries", () => {
		assert.deepStrictEqual(d.isoWeek(new Date(2026, 11, 31)), { year: 2026, week: 53, day: 4 });
		assert.deepStrictEqual(d.isoWeek(new Date(2027, 0, 1)), { year: 2026, week: 53, day: 5 });
		assert.deepStrictEqual(d.isoWeek(new Date(2027, 0, 4)), { year: 2027, week: 1, day: 1 });
		assert.deepStrictEqual(d.isoWeek(new Date(2026, 11, 5)), { year: 2026, week: 49, day: 6 });
		assert.deepStrictEqual(d.isoWeek(new Date(2026, 3, 2)), { year: 2026, week: 14, day: 4 });
	});

	it("lastDays returns the 7 days before today as state ids", () => {
		assert.deepStrictEqual(d.lastDays(new Date(2026, 11, 5, 14, 10)).map(x => d.dayId("p", x)), [
			"p.2026.week.48.6.dayValue",
			"p.2026.week.48.7.dayValue",
			"p.2026.week.49.1.dayValue",
			"p.2026.week.49.2.dayValue",
			"p.2026.week.49.3.dayValue",
			"p.2026.week.49.4.dayValue",
			"p.2026.week.49.5.dayValue",
		]);
	});

	it("lastDays steps calendar days across DST changes", () => {
		assert.deepStrictEqual(d.lastDays(new Date(2026, 9, 27)).map(x => x.date.getDate()), [20, 21, 22, 23, 24, 25, 26]);
	});

	describe("monthly comparison", () => {
		const dayKey = (y, m, day) => `p.${y}.month.${m}.${day}.dayValue`;
		const fill = (map, y, m, from, to, v) => {
			for (let day = from; day <= to; day++) {
				map[dayKey(y, m, day)] = v;
			}
		};
		const run = (today, map) => d.compareMonths("p", today, id => map[id]);

		it("compares complete months by day sums", () => {
			const map = {};
			fill(map, 2026, 3, 1, 31, 10);
			fill(map, 2025, 3, 1, 31, 5);
			assert.strictEqual(run(new Date(2026, 11, 5), map).months[2].pct, 100);
		});

		it("returns null when the previous year is incomplete", () => {
			const map = {};
			fill(map, 2026, 11, 1, 30, 10);
			fill(map, 2025, 11, 1, 30, 5);
			map[dayKey(2025, 11, 20)] = null;
			assert.strictEqual(run(new Date(2026, 11, 5), map).months[10].pct, null);
		});

		it("compares the running month only up to yesterday", () => {
			const map = {};
			fill(map, 2026, 12, 1, 4, 2);
			fill(map, 2025, 12, 1, 4, 4);
			map[dayKey(2025, 12, 5)] = 1000;
			const r = run(new Date(2026, 11, 5), map);
			assert.strictEqual(r.months[11].pct, -50);
			assert.strictEqual(r.year, 2026);
		});

		it("returns null when the previous year sums to 0", () => {
			const map = {};
			fill(map, 2026, 3, 1, 31, 10);
			fill(map, 2025, 3, 1, 31, 0);
			assert.strictEqual(run(new Date(2026, 11, 5), map).months[2].pct, null);
		});

		it("treats legacy -1 as unknown", () => {
			const map = {};
			fill(map, 2026, 3, 1, 31, 10);
			fill(map, 2025, 3, 1, 31, 5);
			map[dayKey(2026, 3, 7)] = -1;
			assert.strictEqual(run(new Date(2026, 11, 5), map).months[2].pct, null);
		});

		it("uses the previous year around New Year", () => {
			const map = {};
			fill(map, 2026, 12, 1, 31, 3);
			fill(map, 2025, 12, 1, 31, 2);
			const r = run(new Date(2027, 0, 1), map);
			assert.strictEqual(r.year, 2026);
			assert.strictEqual(r.months[11].pct, 50);
		});

		it("caps each side at its own month length in leap years", () => {
			const map = {};
			fill(map, 2028, 2, 1, 29, 1);
			fill(map, 2027, 2, 1, 28, 1);
			assert.strictEqual(run(new Date(2028, 2, 1), map).months[1].pct, 4);
		});

		it("compares a completed February against a previous leap year", () => {
			const map = {};
			fill(map, 2029, 2, 1, 28, 1);
			fill(map, 2028, 2, 1, 29, 1);
			assert.strictEqual(run(new Date(2029, 3, 5), map).months[1].pct, -3);
		});

		it("treats February as complete on March 1 after a leap year", () => {
			const map = {};
			fill(map, 2029, 2, 1, 28, 1);
			fill(map, 2028, 2, 1, 29, 1);
			assert.strictEqual(run(new Date(2029, 2, 1), map).months[1].pct, -3);
			map[dayKey(2028, 2, 29)] = null;
			assert.strictEqual(run(new Date(2029, 2, 1), map).months[1].pct, null);
		});

		it("exposes monthValue for bars and null for future months", () => {
			const map = { "p.2026.month.3.monthValue": 7, "p.2025.month.3.monthValue": -1, "p.2025.month.12.monthValue": 9 };
			const r = run(new Date(2026, 5, 5), map);
			assert.strictEqual(r.months.length, 12);
			assert.deepStrictEqual([r.months[2].cur, r.months[2].prev], [7, null]);
			assert.deepStrictEqual([r.months[11].cur, r.months[11].prev, r.months[11].pct], [null, 9, null]);
		});

		it("monthIds lists month and day ids of both years", () => {
			const ids = d.monthIds("p", new Date(2026, 11, 5));
			assert.ok(ids.includes("p.2025.month.2.28.dayValue"));
			assert.ok(ids.includes("p.2026.month.12.monthValue"));
			assert.ok(!ids.includes("p.2025.month.2.29.dayValue"));
		});
	});
});
