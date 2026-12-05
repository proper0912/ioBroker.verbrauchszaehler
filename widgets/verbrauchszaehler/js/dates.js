"use strict";

// Loaded as a global (window.verbrauchszaehlerDates) in the Vis widget and via require() in mocha.
(function (root) {
	// ISO 8601 week of a local date; day 1 = Monday ... 7 = Sunday.
	function isoWeek(date) {
		const day = date.getDay() || 7;
		// The Thursday of this week decides the ISO year and week number.
		// UTC arithmetic keeps DST offsets out of the day count.
		const thursday = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate() + 4 - day));
		const jan1 = Date.UTC(thursday.getUTCFullYear(), 0, 1);
		const week = Math.floor((thursday - jan1) / 864e5 / 7) + 1;
		return { year: thursday.getUTCFullYear(), week, day };
	}

	// The n days before today, oldest first; the last element is yesterday.
	function lastDays(today, n = 7) {
		const days = [];
		for (let i = n; i >= 1; i--) {
			const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
			days.push({ date, ...isoWeek(date) });
		}
		return days;
	}

	function dayId(prefix, d) {
		return `${prefix}.${d.year}.week.${d.week}.${d.day}.dayValue`;
	}

	const api = { isoWeek, lastDays, dayId };

	if (typeof module === "object" && module.exports) {
		module.exports = api;
	} else {
		root.verbrauchszaehlerDates = api;
	}
})(this);
