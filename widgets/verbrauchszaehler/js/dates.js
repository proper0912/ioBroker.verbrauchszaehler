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

	const monthLength = (year, month) => new Date(year, month, 0).getDate();

	// All monthValue and dayValue ids of yesterday's year and the year before.
	function monthIds(prefix, today) {
		const year = lastDays(today, 1)[0].date.getFullYear();
		const ids = [];
		for (const y of [year, year - 1]) {
			for (let m = 1; m <= 12; m++) {
				ids.push(`${prefix}.${y}.month.${m}.monthValue`);
				for (let day = 1; day <= monthLength(y, m); day++) {
					ids.push(`${prefix}.${y}.month.${m}.${day}.dayValue`);
				}
			}
		}
		return ids;
	}

	// Per month of yesterday's year: monthValues for the bars and the day-sum change vs. the previous year in percent.
	function compareMonths(prefix, today, val) {
		const yesterday = lastDays(today, 1)[0].date;
		const year = yesterday.getFullYear();
		const last = yesterday.getMonth() + 1;
		const num = id => {
			const v = val(id);
			return typeof v === "number" && v >= 0 ? v : null;
		};
		// Sum of days 1..end, or null if any day is unknown.
		const sum = (y, m, end) => {
			let total = 0;
			for (let day = 1; day <= Math.min(end, monthLength(y, m)); day++) {
				const v = num(`${prefix}.${y}.month.${m}.${day}.dayValue`);
				if (v === null) {
					return null;
				}
				total += v;
			}
			return total;
		};
		const months = [];
		for (let m = 1; m <= 12; m++) {
			const cur = m > last ? null : num(`${prefix}.${year}.month.${m}.monthValue`);
			const prev = num(`${prefix}.${year - 1}.month.${m}.monthValue`);
			let pct = null;
			if (m <= last) {
				// Completed months, including one that ended yesterday: every day of each year's own month (sum() caps at its length).
				const end = m === last && yesterday.getDate() < monthLength(year, m) ? yesterday.getDate() : 31;
				const curSum = sum(year, m, end);
				const prevSum = sum(year - 1, m, end);
				if (curSum !== null && prevSum !== null && prevSum > 0) {
					pct = Math.round(((curSum - prevSum) / prevSum) * 100);
				}
			}
			months.push({ cur, prev, pct });
		}
		return { year, months };
	}

	const api = { isoWeek, lastDays, dayId, monthIds, compareMonths };

	if (typeof module === "object" && module.exports) {
		module.exports = api;
	} else {
		root.verbrauchszaehlerDates = api;
	}
})(this);
