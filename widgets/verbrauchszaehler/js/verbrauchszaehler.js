"use strict";

// Vis 1 widget "Verbrauch": key figures, the last seven days and the monthly comparison with the previous year.
(function () {
	const D = window.verbrauchszaehlerDates;

	$.extend(true, systemDictionary, {
		instance: { en: "Instance", de: "Instanz" },
		medium: { en: "Medium", de: "Medium" },
		barColor: { en: "Bar colour", de: "Balkenfarbe" },
		oil: { en: "Oil", de: "Öl" },
		water: { en: "Water", de: "Wasser" },
		vbzDays: { en: "7 days", de: "7 Tage" },
		vbzMonths: { en: "Months", de: "Monate" },
		vbzReading: { en: "Meter reading", de: "Zählerstand" },
		vbzLevel: { en: "Tank level", de: "Füllstand" },
		vbzYesterday: { en: "Yesterday", de: "Gestern" },
		vbzAvg2: { en: "Ø 2 days", de: "Ø 2 Tage" },
		vbzAvg7: { en: "Ø 7 days", de: "Ø 7 Tage" },
		vbzWeekHint: { en: "Enable week evaluation", de: "Wochenauswertung aktivieren" },
		vbzNoData: { en: "Data unavailable", de: "Daten nicht verfügbar" },
		vbzLegend: { en: "light = %s · strong = %s · % = change vs. previous year", de: "hell = %s · kräftig = %s · % = Veränderung zum Vorjahr" },
	});

	const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
	const fmt = v => (typeof v === "number" ? v.toLocaleString(systemLang, { maximumFractionDigits: 1 }) : "–");
	const amount = v => (typeof v === "number" && v >= 0 ? v : null);

	function pct(p) {
		if (p === null) {
			return { top: "–", cls: "vbz-muted" };
		}
		return p > 0 ? { top: `+${p}%`, cls: "vbz-up" } : p < 0 ? { top: `−${-p}%`, cls: "vbz-down" } : { top: "0%" };
	}

	// Groups of bars, a label above the tallest bar and one or two below the group; a null bar leaves a gap.
	function chart(w, h, groups, color) {
		const base = h - (groups.some(g => g.sub) ? 26 : 14);
		const plot = Math.max(0, base - 14);
		const max = Math.max(...groups.map(g => Math.max(0, ...g.bars.map(b => b.v || 0)))) || 1;
		const gw = w / groups.length;
		const bw = (gw * 0.7) / groups[0].bars.length;
		let svg = "";
		groups.forEach((g, i) => {
			const x = i * gw + gw * 0.15;
			let top = base;
			g.bars.forEach((b, j) => {
				if (b.v !== null) {
					const bh = (b.v / max) * plot;
					top = Math.min(top, base - bh);
					svg += `<rect x="${x + j * bw}" y="${base - bh}" width="${Math.max(1, bw - 1)}" height="${bh}" fill-opacity="${b.o}"/>`;
				}
			});
			const cx = i * gw + gw / 2;
			svg += `<text x="${cx}" y="${top - 3}" class="${g.cls || ""}">${g.top}</text>`;
			svg += `<text x="${cx}" y="${base + 11}" class="vbz-muted">${esc(g.label)}</text>`;
			if (g.sub) {
				svg += `<text x="${cx}" y="${h - 3}" class="vbz-muted">${esc(g.sub)}</text>`;
			}
		});
		return `<svg width="${w}" height="${h}" fill="${esc(color)}">${svg}</svg>`;
	}

	vis.binds.verbrauchszaehler = {
		stats(wid, view, data, style) {
			const $div = $(`#${wid}`);
			if (!$div.length) {
				return setTimeout(() => vis.binds.verbrauchszaehler.stats(wid, view, data, style), 100);
			}
			const $body = $div.find(".vis-widget-body");
			const medium = data.attr("medium") || "oil";
			const instance = data.attr("instance") || "";
			const prefix = `${instance}.${medium}`;
			const color = data.attr("barColor") || (medium === "oil" ? "#EF9F27" : "#378ADD");
			let unit = "";
			let shown = "days";
			let model = null;
			let timer;
			let midnight;

			function render() {
				const m = model;
				if (m.noMonths) {
					shown = "days";
				}
				const figures = [[medium === "oil" ? "vbzLevel" : "vbzReading", m.figures[0]], ["vbzYesterday", m.figures[1]], ["vbzAvg2", m.figures[2]], ["vbzAvg7", m.figures[3]]];
				const toggle = m.noMonths ? "" : `<span class="vbz-toggle">${["days", "months"].map(v =>
					`<button type="button" data-view="${v}" class="${v === shown ? "vbz-on" : ""}">${_(v === "days" ? "vbzDays" : "vbzMonths")}</button>`).join("")}</span>`;
				$body.html(`<div class="vbz">
					<div class="vbz-head"><span class="vbz-title">${esc(_(medium))} <small>${esc(instance)}${unit ? ` · ${esc(unit)}` : ""}</small></span>${toggle}</div>
					<div class="vbz-figures">${figures.map(([k, v]) => `<div><small>${_(k)}</small><b>${fmt(v)}</b></div>`).join("")}</div>
					<div class="vbz-chart"></div>
					${shown === "months" ? `<div class="vbz-legend">${esc(_("vbzLegend", m.cmp.year - 1, m.cmp.year))}</div>` : ""}
				</div>`);
				const $chart = $body.find(".vbz-chart");
				const w = $chart.width() || 300;
				const h = $chart.height() || 120;
				if (shown === "months") {
					const lastMonth = m.days[6].date.getMonth();
					$chart.html(chart(w, h, m.cmp.months.map((c, i) => Object.assign({
						bars: i > lastMonth ? [] : [{ v: c.prev, o: 0.35 }, { v: c.cur, o: 1 }],
						label: new Date(2000, i, 1).toLocaleDateString(systemLang, { month: "narrow" }),
						sub: i > lastMonth ? "" : fmt(c.cur),
					}, i > lastMonth ? { top: "" } : pct(c.pct))), color));
				} else if (m.noWeek) {
					$chart.html(`<div class="vbz-hint">${_("vbzWeekHint")}</div>`);
				} else {
					$chart.html(chart(w, h, m.days.map(d => ({
						bars: [{ v: d.v, o: 1 }],
						top: fmt(d.v),
						label: d.date.toLocaleDateString(systemLang, { weekday: "short" }),
						sub: d.date.toLocaleDateString(systemLang, { day: "2-digit", month: "2-digit" }),
					})), color));
				}
			}

			function onChange() {
				clearTimeout(timer);
				timer = setTimeout(load, 1000);
			}

			// Bound like other vis widgets, so vis unbinds them when the widget is destroyed.
			function watch(ids) {
				const bound = ids.map(id => `${id}.val`);
				($div.data("bound") || []).forEach(b => vis.states.unbind(b, onChange));
				bound.forEach(b => vis.states.bind(b, onChange));
				$div.data({ bound, bindHandler: onChange });
				// Registered like vis' own runtime subscriptions, so vis subscribes them again after a reconnect.
				const fresh = ids.filter(id => !vis.subscribing.active.includes(id));
				if (fresh.length) {
					vis.subscribing.active.push(...fresh);
					vis.conn.subscribe(fresh);
				}
			}

			// Everything is reloaded on any change, so "yesterday" is always recomputed.
			function load() {
				if (!document.body.contains($div[0])) {
					return;
				}
				const today = new Date();
				const days = D.lastDays(today);
				const dayIds = days.map(d => D.dayId(prefix, d));
				const liveIds = [`${prefix}.instanceValue`, `${prefix}.statistic.AverageDay`, `${prefix}.statistic.AverageTwoDays`, `${prefix}.statistic.AverageSevenDays`, dayIds[6]];
				const monthIds = D.monthIds(prefix, today);
				vis.conn.getStates(liveIds.concat(dayIds.slice(0, 6), monthIds), (err, states) => {
					if (!document.body.contains($div[0])) {
						return;
					}
					if (err) {
						$body.html(`<div class="vbz vbz-hint">${_("vbzNoData")}</div>`);
						clearTimeout(timer);
						timer = setTimeout(load, 60000);
						return;
					}
					const val = id => (states[id] ? states[id].val : undefined);
					model = {
						figures: liveIds.slice(0, 4).map(val),
						days: days.map((d, i) => ({ date: d.date, v: amount(val(dayIds[i])) })),
						noWeek: dayIds.every(id => !states[id]),
						noMonths: monthIds.filter(id => id.endsWith(".monthValue")).every(id => !states[id]),
						cmp: D.compareMonths(prefix, today, val),
					};
					render();
					// Reload at midnight even if no value changes; that also rebinds the new yesterday.
					clearTimeout(midnight);
					midnight = setTimeout(load, new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1) - Date.now());
					if (!vis.editMode) {
						watch(liveIds);
					}
				});
			}

			$body.on("click", "button[data-view]", function () {
				shown = $(this).data("view");
				render();
			});
			vis.conn.getObject(`${prefix}.statistic.AverageDay`, (err, obj) => {
				unit = (obj && obj.common && obj.common.unit) || "";
				load();
			});
		},
	};
})();
