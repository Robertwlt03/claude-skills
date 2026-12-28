// The interface of Wattle, used by both pages. The first half turns data into HTML strings, so the
// finished markup can also stand in the page without a script; the second half makes it work.
(() => {
  const W = globalThis.Wattle;
  const { DAY, MEDIA, PERIODS, BUILDINGS, ALERTS, METERS } = W;

  /* ---------- words and numbers ---------- */
  const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const two = (n) => String(n).padStart(2, "0");
  const clock = (s) => { const d = W.date(s); return `${two(d.getUTCHours())}:${two(d.getUTCMinutes())}`; };
  const weekday = (s) => DAYS[W.date(s).getUTCDay()];
  const day = (s) => { const d = W.date(s); return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`; };
  const number = (v, digits = v >= 100 ? 0 : 1) => v.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const flow = (v, medium) => `${number(v, medium === "water" ? 0 : v >= 100 ? 0 : 1)} ${MEDIA[medium].flow}`;
  const euros = (v) => `€${number(v, 0)}`;
  const change = (c) => { const p = Math.round(Math.abs(c) * 100); return p ? `${p}% ${c > 0 ? "more" : "less"} than usual` : "about as usual"; };
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const unit = (medium, size) => (medium === "water" && size !== DAY ? "L" : MEDIA[medium].sum);
  const pointTime = (p) => p.size === DAY ? `${weekday(p.s)}, ${day(p.s)}` : `${weekday(p.s)} ${clock(p.s)} to ${clock(p.s + p.size)}`;
  const pointValue = (v, p, medium) => p.size === DAY ? `${number(v, medium === "water" ? 1 : 0)} ${MEDIA[medium].sum}` : `${number(v, medium === "water" || v >= 100 ? 0 : 1)} ${unit(medium, p.size)}`;

  /* ---------- icons, all 16 by 16 with one stroke ---------- */
  const PATHS = {
    electricity: '<path d="M9 1.8 3.6 9H8l-1 5.2L12.4 7H8z"/>',
    heat: '<path d="M4 3v10M8 3v10M12 3v10M2 5h12M2 11h12"/>',
    water: '<path d="M8 1.9c2.7 3.2 4.1 5.4 4.1 7.4a4.1 4.1 0 0 1-8.2 0c0-2 1.4-4.2 4.1-7.4z"/>',
    overview: '<path d="M2 13.5h12M2.5 10.5l3.3-4 2.7 2.2 5-5.7"/>',
    alerts: '<path d="M4 6.7a4 4 0 0 1 8 0c0 3.3 1.3 4.3 1.3 4.3H2.7S4 10 4 6.7zM6.6 13.3a1.5 1.5 0 0 0 2.8 0"/>',
    meters: '<path d="M2.3 11.5a6 6 0 1 1 11.4 0M8 9.5l2.6-3.2"/>',
    buildings: '<path d="M2.5 13.5V5L8 2.3V13.5M8 6.5h5.5v7M1.5 13.5h13M5.2 6.8v.1M5.2 9.8v.1M10.8 9.5v.1"/>',
    search: '<circle cx="7" cy="7" r="4.3"/><path d="m10.3 10.3 3.4 3.4"/>',
    download: '<path d="M8 2.3v7.7M4.8 7 8 10.2 11.2 7M2.8 13.5h10.4"/>',
    chevron: '<path d="m4.5 6.3 3.5 3.5 3.5-3.5"/>',
    check: '<path d="m3.5 8.5 3 3 6-7"/>',
    close: '<path d="m4 4 8 8M12 4l-8 8"/>',
    more: '<path d="M8 12.5v-9M4.3 7 8 3.3 11.7 7"/>',
    sun: '<circle cx="8" cy="8" r="2.9"/><path d="M8 1.3v1.5M8 13.2v1.5M1.3 8h1.5M13.2 8h1.5M3.3 3.3l1 1M11.7 11.7l1 1M12.7 3.3l-1 1M4.3 11.7l-1 1"/>',
    moon: '<path d="M13.3 9.7A5.8 5.8 0 0 1 6.3 2.7a5.8 5.8 0 1 0 7 7z"/>',
    menu: '<path d="M2.5 5.5h11M2.5 10.5h11"/>',
  };
  const icon = (name, cls = "") => `<svg class="icon ${cls}" viewBox="0 0 16 16" aria-hidden="true">${PATHS[name]}</svg>`;
  /* A state is a shape and a word, never only a color: full, hollow, ticked */
  const STATES = { new: "New", seen: "Seen", solved: "Solved" };
  const stateMark = (state) => `<svg class="state" data-state="${state}" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="5"/>${state === "solved" ? '<path d="m5.7 8.2 1.7 1.7 3-3.6"/>' : ""}</svg>`;

  /* ---------- the chart ---------- */
  const PAD = { top: 34, right: 14, bottom: 30, left: 46 };
  /* Round steps: three to five of them, with as little empty room on top as possible */
  const nice = (max) => {
    const power = 10 ** Math.floor(Math.log10(max));
    return [0.1, 0.2, 0.25, 0.5, 1, 2].map((n) => ({ by: n * power, count: Math.ceil(max / (n * power)) }))
      .filter((n) => n.count >= 3 && n.count <= 5).map((n) => ({ by: n.by, top: n.by * n.count }))
      .sort((m, n) => m.top - n.top || n.by - m.by)[0];
  };
  function geometry(points, w, h, pad = PAD) {
    const { by, top } = nice(Math.max(...points.map((p) => p.v), 0.1) * 1.04);
    const slot = (w - pad.left - pad.right) / points.length;
    return { w, h, pad, by, top, slot, x: (i) => pad.left + (i + 0.5) * slot, y: (v) => h - pad.bottom - (v / top) * (h - pad.top - pad.bottom) };
  }

  const runs = (points) => {
    const list = [];
    points.forEach((p, i) => { if (p.hot) { if (points[i - 1]?.hot) list.at(-1)[1] = i; else list.push([i, i]); } });
    return list;
  };

  /* Hours stand under the start of their bar, days under its middle */
  function timeTicks(points, g) {
    const narrow = g.w < 560;
    return points.map((p, i) => {
      const h = W.hourOf(p.s), last = points.length - 1 - i;
      if (p.size !== DAY) return h % (narrow ? 6 : 3) ? null : [g.x(i) - g.slot / 2, clock(p.s)];
      return points.length < 8 ? [g.x(i), narrow ? weekday(p.s) : `${weekday(p.s)}, ${day(p.s)}`] : last % (narrow ? 7 : 4) ? null : [g.x(i), day(p.s)];
    }).filter((t) => t && t[0] > g.pad.left + 6 && t[0] < g.w - 20)
      .map(([x, t]) => `<text x="${x.toFixed(1)}" y="${g.h - 9}" text-anchor="middle">${t}</text>`).join("");
  }

  /* From 22:00 to 06:00 a building should sleep: the ground is darker and says so */
  function nights(points, g) {
    if (points[0].size === DAY) return "";
    const dark = (p) => W.hourOf(p.s) >= 22 || W.hourOf(p.s) < 6, list = [];
    points.forEach((p, i) => { if (dark(p)) { if (i && dark(points[i - 1])) list.at(-1)[1] = i; else list.push([i, i]); } });
    return list.map(([a, b]) => {
      const x = g.x(a) - g.slot / 2, top = g.pad.top - 22;
      return `<g class="dark"><rect x="${x.toFixed(1)}" y="${top}" width="${((b - a + 1) * g.slot).toFixed(1)}" height="${g.h - g.pad.bottom - top}"/><svg x="${(x + 8).toFixed(1)}" y="${top + 5}" width="14" height="14" viewBox="0 0 16 16">${PATHS.moon}</svg><text x="${(x + 27).toFixed(1)}" y="${top + 16}">Night</text></g>`;
    }).join("");
  }

  /* One bar: what is usual stands on the ground, what is too much sits on top of it in yellow */
  function columns(points, g) {
    const w = Math.max(2, Math.min(g.slot * 0.72, 64)), base = g.y(0), r = Math.min(4, w / 4);
    const block = (x, from, to, round, cls) => {
      const t = round ? Math.min(r, Math.max(0, from - to)) : 0;
      return `<path class="${cls}" d="M${(x - w / 2).toFixed(1)} ${from.toFixed(1)}V${(to + t).toFixed(1)}q0-${t} ${t}-${t}h${(w - 2 * t).toFixed(1)}q${t} 0 ${t} ${t}V${from.toFixed(1)}Z"/>`;
    };
    return points.map((p, i) => {
      const split = g.y(p.v - Math.max(0, p.extra)), top = g.y(p.v), more = split - top > 1;
      return `<g class="bar" style="--i:${i}">${block(g.x(i), base, split, !more, "used")}${more ? block(g.x(i), split - 1.5, top, true, "excess") : ""}</g>`;
    }).join("");
  }

  /* What the largest yellow part comes to, when there is room to say it */
  function runNote(points, medium, g) {
    const [a, b] = runs(points).sort((p, q) => q[1] - q[0] - p[1] + p[0])[0] ?? [];
    if (a === undefined || points[0].size === DAY || (b - a) * g.slot < 150) return "";
    const part = points.slice(a, b + 1), { extra, cost } = W.totals(part, medium);
    const y = g.y(Math.max(...part.map((p) => p.v))) - 12;
    return `<text class="note" x="${(g.x(b) + g.slot * 0.36).toFixed(1)}" y="${y.toFixed(1)}" text-anchor="end">${number(extra, medium === "water" ? 1 : 0)} ${MEDIA[medium].sum} too much, ${euros(cost)}</text>`;
  }

  /* One hour, named in the chart: what was used and what is usual */
  function moment(points, medium, g, s) {
    const i = points.findIndex((p) => p.s === s);
    if (i < 0) return "";
    const p = points[i], x = g.x(i), narrow = g.w < 560, top = narrow ? g.pad.top + 6 : g.y(p.v) - 84;
    const side = narrow ? -10 : 14, anchor = narrow ? "end" : "start";
    return `<g class="moment"><path d="M${x} ${g.y(p.v) - 6}V${top}"/>
      <text class="big" x="${x + side}" y="${top + 15}" text-anchor="${anchor}">${pointValue(p.v, p, medium)} at ${clock(s)}</text><text x="${x + side}" y="${top + 38}" text-anchor="${anchor}">${p.hot ? `Usual is ${pointValue(p.u, p, medium)}` : "As usual"}</text></g>`;
  }

  function describe(points, medium) {
    const max = points.reduce((a, b) => (b.v > a.v ? b : a)), hot = runs(points), t = W.totals(points, medium);
    return `${MEDIA[medium].name}: ${number(t.v)} ${MEDIA[medium].sum} in total, ${change(t.change)}. Highest ${pointValue(max.v, max, medium)}, ${pointTime(max)}. ` +
      (hot.length ? `Too much ${hot.at(-1)[1] === points.length - 1 ? "since" : "from"} ${pointTime(points[hot.at(-1)[0]]).split(" to ")[0]}${hot.at(-1)[1] === points.length - 1 ? "" : ` until ${pointTime(points[hot.at(-1)[1]])}`}.` : "Nothing above usual.");
  }

  function chart(points, medium, { w = 800, h = 300, pad = PAD, mark, note = true } = {}) {
    const g = geometry(points, w, h, pad);
    let grid = "";
    for (let v = 0; v <= g.top + 1e-9; v += g.by) {
      const y = g.y(v).toFixed(1), last = v + g.by > g.top + 1e-9;
      grid += `<path class="${v ? "grid" : "base"}" d="M${pad.left} ${y}H${w - pad.right}"/><text x="${pad.left - 8}" y="${+y + 4}" text-anchor="end">${v.toLocaleString("en-US")}</text>`;
      if (last) grid += `<text x="${pad.left - 8}" y="${+y - 14}" text-anchor="end">${unit(medium, points[0].size)}</text>`;
    }
    return `<svg class="chart" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">${nights(points, g)}${grid}${timeTicks(points, g)}` +
      `<g class="plot">${columns(points, g)}</g>${note ? `<g class="late">${mark === undefined ? runNote(points, medium, g) : moment(points, medium, g, mark)}</g>` : ""}</svg>`;
  }

  /* The same numbers as a table */
  const chartTable = (points, medium) => `<table class="values"><thead><tr><th scope="col">Time</th><th scope="col">Used</th><th scope="col">Usual</th><th scope="col">Too much</th></tr></thead><tbody>` +
    points.toReversed().map((p) => `<tr${p.hot ? ' class="hot"' : ""}><th scope="row">${pointTime(p)}</th><td>${pointValue(p.v, p, medium)}</td><td>${pointValue(p.u, p, medium)}</td><td>${p.hot ? pointValue(Math.max(0, p.extra), p, medium) : "No"}</td></tr>`).join("") + "</tbody></table>";

  /* The last 24 hours in a table row: the same bars, small */
  function spark(meters, medium, w = 144, h = 26) {
    const points = W.bars(W.series(meters, medium, "day"), medium);
    return `<svg class="spark" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">${columns(points, geometry(points, w, h, { top: 1, right: 0, bottom: 0, left: 0 }))}</svg>`;
  }

  /* Which part of the building used how much: a ring and its list. With act, a row picks its meter. */
  function ring(building, medium, period, { act = false, meter = null } = {}) {
    const rows = W.metersOf(building, medium).map((m) => ({ m, ...W.totals(W.series([m], medium, period), medium) })).sort((a, b) => b.v - a.v);
    const all = rows.reduce((n, r) => n + r.v, 0), digits = medium === "water" ? 1 : 0;
    let from = 0;
    const arcs = rows.map((r, i) => {
      const part = (r.v / all) * 100, gap = rows.length > 1 ? 1 : 0, arc = `<circle class="s${i}${meter && r.m.id !== meter ? " off" : ""}" cx="60" cy="60" r="46" pathLength="100" stroke-dasharray="${Math.max(0.5, part - gap).toFixed(2)} 100" stroke-dashoffset="${(-from).toFixed(2)}"/>`;
      from += part; return arc;
    }).join("");
    const list = rows.map((r, i) => {
      const text = `<i class="s${i}"></i><span>${r.m.part}</span><b>${Math.round((r.v / all) * 100)}%</b><small>${number(r.v, digits)} ${MEDIA[medium].sum}</small>${r.cost > 0 ? `<em>${number(r.extra, digits)} too much</em>` : ""}`;
      return `<li>${act ? `<button type="button" data-part="${r.m.id}" aria-pressed="${r.m.id === meter}">${text}</button>` : `<div>${text}</div>`}</li>`;
    }).join("");
    return `<div class="ring"><svg viewBox="0 0 120 120" aria-hidden="true">${arcs}</svg><p><b>${number(all, digits)}</b>${MEDIA[medium].sum}</p></div><ul class="shares">${list}</ul>`;
  }

  /* ---------- key numbers ---------- */
  function kpis(building, period, medium) {
    let cost = 0;
    const tiles = Object.keys(MEDIA).map((m) => {
      const points = W.series(W.metersOf(building, m), m, period), t = W.totals(points, m);
      cost += t.cost;
      return `<button type="button" class="kpi" data-medium="${m}" aria-pressed="${m === medium}"><span class="kpi-name">${icon(m)}${MEDIA[m].name}</span><span class="kpi-value">${number(t.v)} <small>${MEDIA[m].sum}</small></span><span class="kpi-change${t.cost > 0 ? " hot" : ""}">${change(t.change)}</span></button>`;
    });
    return `${tiles.join("")}<div class="kpi still"><span class="kpi-name">Wasted</span><span class="kpi-value">${euros(cost)}</span><span class="kpi-change">${cost > 0.5 ? "the yellow part" : "nothing too much"}</span></div>`;
  }

  /* ---------- alerts ---------- */
  const states = new Map(ALERTS.map((a) => [a.id, a.state]));
  const buildingAlerts = (id) => ALERTS.filter((a) => METERS.get(a.meter).building === id);
  const openCount = (id) => buildingAlerts(id).filter((a) => states.get(a.id) !== "solved").length;
  const partOf = (m) => `${m.part} ${MEDIA[m.medium].name.toLowerCase()}`;

  /* What still runs is compared at night, when it shows; the cost is the marked part of the chart */
  function alertFacts(a) {
    const m = METERS.get(a.meter), night = a.to === null, from = night ? W.at(0, 0) : a.from, end = night ? W.at(0, 4) : a.to;
    let v = 0, u = 0;
    for (let s = from; s < end; s++) { v += W.reading(m, s); u += W.usual(m, s); }
    const { cost } = W.totals(W.series([m], m.medium, a.from < -DAY ? "recent" : "day"), m.medium);
    return { m, night, v: v / (end - from), u: u / (end - from), cost };
  }

  function alertItem(a, open) {
    const { m, night, v, u, cost } = alertFacts(a), state = states.get(a.id), since = `${weekday(a.from)} ${clock(a.from)}`;
    const when = a.to === null ? `since ${since}` : `${since} to ${weekday(a.to)} ${clock(a.to)}`;
    const button = (to, text, cls = "") => `<button type="button" class="button small ${cls}" data-to="${to}">${text}</button>`;
    return `<li class="alert" data-id="${a.id}"><button type="button" class="alert-head" aria-expanded="${open}">${stateMark(state)}<span class="alert-title">${esc(a.title)}</span><span class="alert-when">${STATES[state]}, ${when}</span>${icon("chevron", "turn")}</button>
      <div class="alert-body"${open ? "" : " hidden"}><p><b>Likely cause</b> ${esc(a.cause)}</p><p><b>What to do</b> ${esc(a.todo)}</p>
      <dl><div><dt>Meter</dt><dd>${m.number}, ${partOf(m)}</dd></div>${a.add ? `<div><dt>${night ? "At night" : "Reading"}</dt><dd>${flow(v, m.medium)}, usual is ${flow(u, m.medium)}</dd></div><div><dt>Cost so far</dt><dd>${cost < 1 ? "under €1" : euros(cost)}</dd></div>` : ""}</dl>
      <div class="actions">${state === "solved" ? button("seen", "Reopen") : (state === "new" ? button("seen", "Mark as seen") : "") + button("solved", "Mark as solved")}<a class="text-link" data-show="${a.id}" href="dashboard.html#b=${m.building}&alert=${a.id}">Show in chart</a></div></div></li>`;
  }

  function alertList(id, { tab = "open", open = null } = {}) {
    const list = buildingAlerts(id).filter((a) => (states.get(a.id) === "solved") === (tab === "solved"));
    const [title, text] = tab === "solved" ? ["Nothing solved yet", "Alerts you mark as solved move here."]
      : buildingAlerts(id).length ? ["Nothing left open", "Every alert is marked as solved. The next readings arrive at 07:15."]
        : ["Nothing is wrong tonight", "The next readings arrive at 07:15. Until then the building is asleep."];
    if (!list.length) return `<li class="empty">${stateMark("solved")}<p><b>${title}</b>${text}</p></li>`;
    return list.map((a) => alertItem(a, a.id === open)).join("");
  }
  const alertTabs = (id, tab) => [["open", "Open", openCount(id)], ["solved", "Solved", buildingAlerts(id).length - openCount(id)]]
    .map(([key, name, n]) => `<button type="button" data-tab="${key}" aria-pressed="${key === tab}">${name} <span class="count">${n}</span></button>`).join("");

  /* ---------- the list of buildings ---------- */
  const buildingRow = (b) => {
    if (b.status !== "live") return { b, use: {}, cost: b.status === "offline" ? -1 : -2, open: 0 };
    const row = { b, use: {}, cost: 0, open: openCount(b.id), worst: "electricity" };
    let top = 0;
    for (const m of Object.keys(MEDIA)) {
      const t = W.totals(W.series(W.metersOf(b, m), m, "day"), m);
      row.use[m] = t.v; row.cost += t.cost;
      if (t.cost > top) { top = t.cost; row.worst = m; }
    }
    return row;
  };
  let rowCache;
  const buildingRows = () => (rowCache ??= BUILDINGS.map(buildingRow)).map((r) => ({ ...r, open: r.b.status === "live" ? openCount(r.b.id) : 0 }));
  const BUILDING_SORT = { name: (r) => r.b.name, electricity: (r) => r.use.electricity ?? -1, heat: (r) => r.use.heat ?? -1, water: (r) => r.use.water ?? -1, open: (r) => r.open, cost: (r) => r.cost };
  const sorted = (rows, value, dir) => rows.toSorted((a, b) => { const x = value(a), y = value(b); return (typeof x === "string" ? x.localeCompare(y) : x - y) * dir; });

  function buildingBody(sort = "cost", dir = -1, query = "") {
    const rows = sorted(buildingRows(), BUILDING_SORT[sort], dir).filter((r) => `${r.b.name} ${r.b.kind}`.toLowerCase().includes(query.trim().toLowerCase()));
    if (!rows.length) return `<tr><td colspan="7" class="none">No building with that name. <button type="button" class="text-link" data-clear>Clear the search</button></td></tr>`;
    return rows.map(({ b, use, cost, open, worst }) => {
      const name = `<th scope="row"><a href="dashboard.html#b=${b.id}">${b.name}</a><small>${b.kind}</small></th>`;
      if (b.status !== "live") return `<tr data-key="${b.id}">${name}<td class="wide-only muted" colspan="6">${b.status === "new" ? "First readings at 07:15." : "No connection since 03:15."}</td></tr>`;
      return `<tr data-key="${b.id}">${name}<td class="trend">${spark(W.metersOf(b, worst), worst)}<span>${MEDIA[worst].name}</span></td><td class="num mid">${number(use.electricity, 0)} <small>kWh</small></td><td class="num mid">${number(use.heat, 0)} <small>kWh</small></td><td class="num mid">${number(use.water, 1)} <small>m³</small></td><td class="num">${open ? `<span class="open">${stateMark("new")}${open}</span>` : '<span class="muted">0</span>'}</td><td class="num">${cost > 0.5 ? euros(cost) : '<span class="muted">€0</span>'}</td></tr>`;
    }).join("");
  }

  const buildingTable = () => {
    const col = (key, name, cls = "", first = "") => `<th scope="col" class="${cls}" data-sort="${key}"${first && ` data-first="${first}"`}${key === "cost" ? ' aria-sort="descending"' : ""}><button type="button">${name}</button></th>`;
    return `<table><thead><tr>${col("name", "Building", "", "up")}<th scope="col" class="trend">Last 24 hours</th>${col("electricity", "Electricity", "num mid")}${col("heat", "Heat", "num mid")}${col("water", "Water", "num mid")}${col("open", "Alerts", "num")}${col("cost", "Above usual", "num")}</tr></thead><tbody>${buildingBody()}</tbody></table>`;
  };

  /* ---------- the meters of one building ---------- */
  function meterRows(building, period) {
    return building.meters.map((m) => {
      const t = W.totals(W.series([m], m.medium, period), m.medium);
      return { m, name: partOf(m), used: t.v, change: t.change, cost: t.cost, night: W.night(m, period) };
    });
  }
  /* Kilowatt hours and cubic meters do not compare, so "used" and "night" sort by what they cost */
  const METER_SORT = {
    name: (r) => r.name, change: (r) => r.change, cost: (r) => r.cost,
    used: (r) => r.used * MEDIA[r.m.medium].rate, night: (r) => (r.night / MEDIA[r.m.medium].per) * MEDIA[r.m.medium].rate,
  };
  function meterBody(rows, { sort = "cost", dir = -1, query = "", kind = "", meter = null } = {}) {
    const found = sorted(rows, METER_SORT[sort], dir).filter((r) => (!kind || r.m.medium === kind) && `${r.name} ${r.m.number}`.toLowerCase().includes(query.trim().toLowerCase()));
    if (!found.length) return `<tr><td colspan="6" class="none">No meter matches. <button type="button" class="text-link" data-clear>Clear search and filter</button></td></tr>`;
    return found.map(({ m, name, used, change: c, cost, night }) => {
      const pct = Math.round(c * 100);
      return `<tr data-key="${m.id}"${m.id === meter ? ' class="chosen"' : ""}><th scope="row"><button type="button" data-meter="${m.id}" aria-pressed="${m.id === meter}">${icon(m.medium)}<span>${name}</span></button><small>${m.number}</small></th><td class="trend">${spark([m], m.medium)}</td><td class="num">${number(used)} <small>${MEDIA[m.medium].sum}</small></td><td class="num">${pct > 0 ? "+" : pct < 0 ? "\u2212" : ""}${Math.abs(pct)}%</td><td class="num mid">${flow(night, m.medium)}</td><td class="num mid">${cost > 0.5 ? `<span class="open">${stateMark("new")}${euros(cost)}</span>` : '<span class="muted">€0</span>'}</td></tr>`;
    }).join("");
  }

  const legend = () => `<p class="legend"><span><i class="k-used"></i>As usual</span><span><i class="k-hot"></i>Too much</span></p>`;
  const nav = (links) => `<nav class="side-nav" aria-label="Wattle">${links.map(([key, name, href, count]) => `<a href="${href}" data-go="${key}"${key === "overview" ? ' aria-current="page"' : ""}>${icon(key)}<span>${name}</span>${count ? `<span class="count">${count}</span>` : ""}</a>`).join("")}</nav>`;

  /* ---------- the parts at work ---------- */
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

  /* Change the markup, then let everything glide from where it was. Only transform and opacity. */
  function glide(items, change, ms = 280) {
    const before = new Map([...items()].map((el) => [el.dataset.key ?? el.dataset.id, el.getBoundingClientRect().top]));
    change();
    if (calm()) return;
    for (const el of items()) {
      const was = before.get(el.dataset.key ?? el.dataset.id), now = el.getBoundingClientRect().top;
      if (was === undefined) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms, easing: EASE });
      else if (Math.abs(was - now) > 1) el.animate([{ transform: `translateY(${was - now}px)` }, { transform: "none" }], { duration: ms, easing: EASE });
    }
  }

  class Chart {
    constructor(root, options = {}) {
      Object.assign(this, { root, options, plot: root.querySelector(".plot-area"), tip: root.querySelector(".tip"), live: root.querySelector(".live"), index: null });
      const area = this.plot;
      area.addEventListener("pointermove", (e) => this.point(this.nearest(e.clientX)));
      area.addEventListener("pointerdown", (e) => this.point(this.nearest(e.clientX)));
      area.addEventListener("pointerleave", () => { if (document.activeElement !== area) this.point(null); });
      area.addEventListener("focus", () => { if (area.matches(":focus-visible") && this.index === null) this.point(this.points.length - 1, true); });
      area.addEventListener("blur", () => this.point(null));
      area.addEventListener("keydown", (e) => {
        const last = this.points.length - 1, i = this.index ?? last, far = e.shiftKey ? 4 : 1;
        const to = { ArrowLeft: Math.max(0, i - far), ArrowRight: Math.min(last, i + far), Home: 0, End: last, Escape: null }[e.key];
        if (to === undefined) return;
        e.preventDefault(); this.point(to, true);
      });
      new ResizeObserver(() => { if (this.points && area.clientWidth && area.clientWidth !== this.w) this.draw(); }).observe(area);
    }
    set(points, medium, extra = {}) { Object.assign(this, { points: W.bars(points, medium), medium, extra }); this.draw(); }
    draw() {
      this.w = this.plot.clientWidth; this.index = null; this.plot.classList.remove("reading");
      if (!this.w) return;
      const size = { ...this.options, ...this.extra, w: this.w, h: this.plot.clientHeight };
      this.g = geometry(this.points, size.w, size.h, size.pad ?? PAD);
      this.plot.querySelector("svg")?.remove();
      this.plot.insertAdjacentHTML("afterbegin", chart(this.points, this.medium, size));
      this.plot.setAttribute("aria-label", `${describe(this.points, this.medium)} Use the arrow keys to read single values.`);
      this.bars = this.plot.querySelectorAll(".bar"); this.tip.hidden = true;
    }
    nearest(clientX) {
      const x = clientX - this.plot.getBoundingClientRect().left;
      return Math.min(this.points.length - 1, Math.max(0, Math.floor((x - this.g.pad.left) / this.g.slot)));
    }
    point(i, speak = false) {
      if (!this.bars || i === this.index) return;
      this.bars[this.index]?.classList.remove("on"); this.bars[i]?.classList.add("on"); this.index = i;
      this.plot.classList.toggle("reading", i !== null);
      this.tip.hidden = i === null;
      if (i === null) return;
      const p = this.points[i], x = this.g.x(i);
      const value = (v) => pointValue(v, p, this.medium), [time, used, usual] = this.tip.children;
      time.textContent = pointTime(p); used.textContent = value(p.v);
      usual.textContent = `Usual is ${value(p.u)}` + (p.hot ? `, ${value(Math.max(0, p.extra))} too much` : "");
      const width = this.tip.offsetWidth, left = x + 16 + width > this.w ? x - 16 - width : x + 16;
      this.tip.style.transform = `translate(${Math.max(4, left)}px, ${this.g.pad.top - 6}px)`;
      if (speak) this.live.textContent = `${time.textContent}: ${used.textContent}. ${usual.textContent}`;
    }
  }

  class Alerts {
    constructor(root, { id, open = null, onChange, onShow } = {}) {
      Object.assign(this, { root, id, open, tab: "open", onChange, onShow, list: root.querySelector(".alert-list"), tabs: root.querySelector(".alert-tabs"), toast: root.querySelector(".toast") });
      this.list.addEventListener("click", (e) => {
        const item = e.target.closest(".alert"); if (!item) return;
        const to = e.target.closest("[data-to]")?.dataset.to, show = e.target.closest("[data-show]");
        if (to) this.move(item.dataset.id, to);
        else if (show && this.onShow) { e.preventDefault(); this.onShow(show.dataset.show); }
        else if (e.target.closest(".alert-head")) this.toggle(item.dataset.id);
      });
      this.tabs?.addEventListener("click", (e) => { const t = e.target.closest("[data-tab]"); if (t) { this.tab = t.dataset.tab; this.open = null; this.render(); this.tabs.querySelector(`[data-tab="${this.tab}"]`).focus(); } });
      this.toast?.querySelector("button").addEventListener("click", () => { this.undo?.(); this.hideToast(); this.list.querySelector("button")?.focus(); });
    }
    items = () => this.list.querySelectorAll("li, .after-list");
    toggle(id) {
      this.open = this.open === id ? null : id;
      glide(this.items, () => {
        for (const el of this.list.querySelectorAll(".alert")) {
          const open = el.dataset.id === this.open, body = el.querySelector(".alert-body");
          el.querySelector(".alert-head").setAttribute("aria-expanded", open);
          if (open && body.hidden && !calm()) body.animate([{ opacity: 0, transform: "translateY(-6px)" }, { opacity: 1, transform: "none" }], { duration: 320, easing: EASE });
          body.hidden = !open;
        }
      });
    }
    move(id, to) {
      const from = states.get(id), rest = this.open;
      const set = (state, open) => { states.set(id, state); this.open = open; this.render(true); this.onChange?.(); };
      set(to, to === "solved" || from === "solved" ? null : rest);
      if (this.toast) {
        this.undo = () => set(from, rest);
        this.toast.querySelector("span").textContent = { seen: from === "solved" ? "Alert reopened." : "Marked as seen.", solved: "Marked as solved." }[to];
        this.toast.hidden = false; clearTimeout(this.timer); this.timer = setTimeout(() => this.hideToast(), 8000);
      }
      (this.list.querySelector(`[data-id="${id}"] .alert-head`) ?? this.tabs?.querySelector('[aria-pressed="true"]') ?? this.list.querySelector("button"))?.focus({ preventScroll: true });
    }
    hideToast() { if (this.toast) this.toast.hidden = true; }
    render(move = false) {
      const change = () => {
        this.list.innerHTML = alertList(this.id, this);
        if (this.tabs) this.tabs.innerHTML = alertTabs(this.id, this.tab);
      };
      if (move) glide(this.items, change); else change();
    }
  }

  /* A table whose head sorts it; rows glide to their new place */
  function sortable(table, state, body, focusBack = true) {
    const rows = () => table.tBodies[0].rows;
    const draw = (move, ms) => {
      for (const th of table.tHead.querySelectorAll("[data-sort]")) th.setAttribute("aria-sort", th.dataset.sort === state.sort ? (state.dir > 0 ? "ascending" : "descending") : "none");
      const change = () => { table.tBodies[0].innerHTML = body(); };
      if (move) glide(rows, change, ms); else change();
    };
    table.tHead.addEventListener("click", (e) => {
      const th = e.target.closest("[data-sort]"); if (!th || !e.target.closest("button")) return;
      state.dir = state.sort === th.dataset.sort ? -state.dir : th.dataset.first === "up" ? 1 : -1;
      state.sort = th.dataset.sort; draw(true, 420);
    });
    return draw;
  }

  /* Light, dark, or what the system says until someone chooses */
  function themeSwitch(button) {
    const root = document.documentElement, system = matchMedia("(prefers-color-scheme: dark)");
    const now = () => root.dataset.theme ?? (system.matches ? "dark" : "light");
    const label = () => { button.innerHTML = icon(now() === "dark" ? "sun" : "moon"); button.setAttribute("aria-label", `Switch to the ${now() === "dark" ? "light" : "dark"} theme`); button.title = button.getAttribute("aria-label"); };
    button.addEventListener("click", () => {
      root.dataset.theme = now() === "dark" ? "light" : "dark";
      try { localStorage.setItem("wattle-theme", root.dataset.theme); } catch { /* private window: the choice lasts for this page */ }
      label();
    });
    system.addEventListener("change", label); label(); button.hidden = false;
  }

  W.ui = {
    icon, stateMark, number, flow, euros, change, esc, clock, weekday, day, chart, chartTable, spark, kpis, describe, partOf,
    alertList, alertTabs, alertFacts, buildingAlerts, openCount, states, buildingBody, buildingTable, meterRows, meterBody, ring, legend, nav, pointTime,
    forget: () => { rowCache = undefined; },
    calm, glide, EASE, Chart, Alerts, sortable, themeSwitch,
  };
})();
