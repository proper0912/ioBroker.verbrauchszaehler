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
});
