// The tool: one state object, one function that draws it, and the address keeps what is shown.
(() => {
  const W = globalThis.Wattle, { ui, MEDIA, PERIODS } = W;
  const $ = (q, root = document) => root.querySelector(q), $$ = (q, root = document) => [...root.querySelectorAll(q)];
  const press = (buttons, key, value) => { for (const b of buttons) b.setAttribute("aria-pressed", b.dataset[key] === value); };

  const state = { building: W.building("lindenhof"), view: "overview", period: "day", medium: "electricity", meter: null, as: "chart" };
  const meters = { sort: "cost", dir: -1, query: "", kind: "", meter: null, rows: [] };
  const buildings = { sort: "cost", dir: -1, query: "" };

  const chart = new ui.Chart($("#main-chart"));
  const alerts = new ui.Alerts($("#alerts"), { id: "lindenhof", open: "gym-fans", onChange: () => counts(), onShow: (id) => { showAlert(id); draw(); $("#main-chart").scrollIntoView({ block: "center", behavior: ui.calm() ? "auto" : "smooth" }); } });
  const drawMeters = ui.sortable($("#meter-table"), meters, () => ui.meterBody(meters.rows, meters));
  const drawBuildings = ui.sortable($("#buildings table"), buildings, () => ui.buildingBody(buildings.sort, buildings.dir, buildings.query));
  for (const b of $$(".theme")) ui.themeSwitch(b);

  /* ---------- drawing ---------- */
  function counts() {
    const n = ui.openCount(state.building.id), el = $('[data-go="alerts"] .count');
    el.textContent = n; el.hidden = !n;
    drawBuildings();
  }

  function drawChart() {
    const { building, medium, meter, period, as } = state, one = meter && W.METERS.get(meter);
    const points = W.series(W.metersOf(building, medium, meter), medium, period);
    $("#chart-title").textContent = `${one ? ui.partOf(one) : MEDIA[medium].name}, ${PERIODS[period].title.toLowerCase()}`;
    $("#whole").hidden = !one;
    press($$("[data-as]"), "as", as);
    const plot = $("#main-chart .plot-area"), table = $("#main-chart .as-table");
    plot.hidden = as === "table"; table.hidden = as !== "table";
    if (as === "table") table.innerHTML = ui.chartTable(W.bars(points, medium), medium);
    chart.set(points, medium);
  }

  function drawParts() {
    const { building, medium, period, meter } = state;
    $("#parts-title").textContent = `Where the ${MEDIA[medium].name.toLowerCase()} goes`;
    $("#parts").innerHTML = ui.ring(building, medium, period, { act: true, meter });
  }

  function draw() {
    const { building, view, period, medium, meter } = state, list = view === "buildings", live = building.status === "live";
    document.title = `${list ? "Buildings" : building.name}, Wattle`;
    $("#building-name").textContent = building.name;
    $("#switcher").hidden = list; $("#plain-title").hidden = !list;
    $(".periods").hidden = list || !live; $("#export").hidden = list || !live;
    $("#overview").hidden = list || !live; $("#buildings").hidden = !list; $("#message").hidden = list || live; $("#waiting").hidden = true;
    for (const a of $$("[data-go]")) a.setAttribute("aria-current", a.dataset.go === (list ? "buildings" : "overview") ? "page" : "false");
    counts(); remember();
    if (list) return;
    if (!live) return message();
    press($$("[data-period]"), "period", period);
    $("#overview .kpis").innerHTML = ui.kpis(building, period, medium);
    drawChart(); drawParts();
    meters.meter = meter; meters.rows = ui.meterRows(building, period); drawMeters();
    if (alerts.drawn !== building.id) alerts.hideToast();
    if (alerts.id !== building.id) Object.assign(alerts, { id: building.id, tab: "open" });
    alerts.render(); alerts.drawn = building.id;
  }

  /* No data yet, or no connection: say what it is and what to do */
  function message() {
    const isNew = state.building.status === "new", [title, text, button] = isNew
      ? ["No readings yet", "Canal Street Workshop was connected today. Its first readings arrive at 07:15, and after four weeks Wattle knows what is usual here.", "Look again"]
      : ["No connection to Old Town Clinic", "The last reading came in at 03:15. The gateway in the cellar does not answer; most often it has lost its power. Older readings are safe.", "Try again"];
    $("#message h2").textContent = title; $("#message p").textContent = text; $("#retry").textContent = button;
    $("#message").classList.toggle("wrong", !isNew);
  }
  const wait = () => { $("#message").hidden = true; $("#overview").hidden = true; $("#waiting").hidden = false; $("#status").textContent = "Loading the readings."; };
  $("#retry").addEventListener("click", () => {
    const { building } = state; wait();
    setTimeout(() => {
      if (state.building !== building || state.view !== "overview") return;
      if (building.status === "offline") { building.status = "live"; ui.forget(); $("#status").textContent = "Connected again."; draw(); $("#switcher").focus(); return; }
      draw(); $("#status").textContent = "Still no readings. The first ones arrive at 07:15."; $("#message p").textContent = "Still nothing. The first readings arrive at 07:15; the demo clock stands at 07:00, so it will stay that way."; $("#retry").focus();
    }, 1200);
  });

  /* ---------- the address ---------- */
  function remember() {
    const { building, view, period, medium, meter } = state, q = new URLSearchParams({ b: building.id });
    if (view !== "overview") q.set("view", view);
    if (period !== "day") q.set("p", period);
    if (medium !== "electricity") q.set("m", medium);
    if (meter) q.set("meter", meter);
    try { history.replaceState(null, "", `#${q}`); } catch { /* some browsers refuse this for files on disk */ }
  }
  function recall() {
    const q = new URLSearchParams(location.hash.slice(1)), meter = W.METERS.get(q.get("meter"));
    state.building = W.building(q.get("b")); state.view = q.get("view") === "buildings" ? "buildings" : "overview";
    state.period = Object.hasOwn(PERIODS, q.get("p")) ? q.get("p") : "day"; state.medium = Object.hasOwn(MEDIA, q.get("m")) ? q.get("m") : "electricity";
    state.meter = meter?.building === state.building.id ? meter.id : null;
    if (state.meter) state.medium = meter.medium;
    if (W.ALERTS.some((a) => a.id === q.get("alert"))) showAlert(q.get("alert"));
    draw();
    if (q.get("state") === "loading") wait();
  }
  function showAlert(id) {
    const a = W.ALERTS.find((x) => x.id === id), m = W.METERS.get(a.meter);
    Object.assign(state, { building: W.building(m.building), view: "overview", medium: m.medium, meter: m.id, period: a.from < -W.DAY ? "week" : "day", as: "chart" });
    Object.assign(alerts, { id: m.building, open: id, tab: ui.states.get(id) === "solved" ? "solved" : "open" });
  }
  addEventListener("hashchange", () => { if (location.hash !== "#main") recall(); }); // "#main" is the skip link, not a state

  /* ---------- the building switcher ---------- */
  const switcher = $("#switcher"), menu = $("#switch-menu");
  const closeMenu = (focus) => { if (menu.hidden) return; menu.hidden = true; switcher.setAttribute("aria-expanded", "false"); if (focus) switcher.focus(); };
  switcher.addEventListener("click", () => {
    if (!menu.hidden) return closeMenu();
    menu.innerHTML = W.BUILDINGS.map((b) => {
      const n = b.status === "live" ? ui.openCount(b.id) : 0, on = b === state.building;
      return `<button type="button" role="menuitemradio" aria-checked="${on}" data-building="${b.id}">${on ? ui.icon("check") : "<i></i>"}<span>${b.name}</span><small>${b.status === "new" ? "new" : b.status === "offline" ? "offline" : n ? `${n} open` : ""}</small></button>`;
    }).join("");
    menu.hidden = false; switcher.setAttribute("aria-expanded", "true");
    $('[aria-checked="true"]', menu).focus();
  });
  menu.addEventListener("click", (e) => { const b = e.target.closest("[data-building]"); if (b) { Object.assign(state, { building: W.building(b.dataset.building), meter: null }); alerts.open = null; closeMenu(true); draw(); } });
  menu.addEventListener("keydown", (e) => {
    const all = $$("button", menu), i = all.indexOf(document.activeElement);
    const to = { ArrowDown: (i + 1) % all.length, ArrowUp: (i + all.length - 1) % all.length, Home: 0, End: all.length - 1 }[e.key];
    if (to !== undefined) { e.preventDefault(); all[to].focus(); }
    if (e.key === "Escape") closeMenu(true);
    if (e.key === "Tab") closeMenu();
  });
  document.addEventListener("pointerdown", (e) => { if (!menu.contains(e.target) && !switcher.contains(e.target)) closeMenu(); });

  /* ---------- input ---------- */
  $(".periods").addEventListener("click", (e) => { const b = e.target.closest("[data-period]"); if (b) { state.period = b.dataset.period; draw(); } });
  $("#overview .kpis").addEventListener("click", (e) => {
    const b = e.target.closest("[data-medium]"); if (!b) return;
    Object.assign(state, { medium: b.dataset.medium, meter: null }); draw(); $(`#overview [data-medium="${state.medium}"]`).focus();
  });
  $("#main-chart .chart-head").addEventListener("click", (e) => {
    const b = e.target.closest("[data-as]");
    if (b) { state.as = b.dataset.as; drawChart(); }
    if (e.target.closest("#whole")) { state.meter = null; draw(); $("#main-chart .plot-area").focus({ preventScroll: true }); }
  });

  $("#parts").addEventListener("click", (e) => { const b = e.target.closest("[data-part]"); if (b) { pick(b.dataset.part); $(`[data-part="${b.dataset.part}"]`).focus({ preventScroll: true }); } });
  /* One meter in the chart, or, picked again, the whole building */
  function pick(id) {
    const meter = state.meter === id ? null : id;
    Object.assign(state, { meter, medium: W.METERS.get(id).medium }); draw();
    $("#status").textContent = `The chart shows ${meter ? ui.partOf(W.METERS.get(id)) : "the whole building"}.`;
  }

  $("#meter-table tbody").addEventListener("click", (e) => {
    if (e.target.closest("[data-clear]")) { Object.assign(meters, { query: "", kind: "" }); $("#meter-search").value = ""; filterMeters(); $("#meter-search").focus(); return; }
    const id = e.target.closest("tr")?.dataset.key; if (!id) return;
    pick(id); $(`[data-meter="${id}"]`).focus({ preventScroll: true });
    if ($("#main-chart").getBoundingClientRect().bottom < 120) $("#main-chart").scrollIntoView({ block: "center", behavior: ui.calm() ? "auto" : "smooth" });
  });
  function filterMeters() {
    press($$("#kinds button"), "kind", meters.kind); drawMeters(true, 220);
    const n = $$("#meter-table tbody [data-meter]").length;
    $("#meter-count").textContent = `${n} ${n === 1 ? "meter" : "meters"}`;
  }
  $("#meter-search").addEventListener("input", (e) => { meters.query = e.target.value; filterMeters(); });
  $("#kinds").addEventListener("click", (e) => { const b = e.target.closest("[data-kind]"); if (b) { meters.kind = b.dataset.kind; filterMeters(); } });
  $("#building-search").addEventListener("input", (e) => { buildings.query = e.target.value; drawBuildings(true, 220); });
  $("#buildings tbody").addEventListener("click", (e) => { if (e.target.closest("[data-clear]")) { buildings.query = ""; $("#building-search").value = ""; drawBuildings(); $("#building-search").focus(); } });
  $("#to-buildings").addEventListener("click", () => { state.view = "buildings"; draw(); $("#building-search").focus(); });

  $(".side-nav").addEventListener("click", (e) => {
    const a = e.target.closest("[data-go]"); if (!a) return;
    e.preventDefault(); const go = a.dataset.go;
    state.view = go === "buildings" ? "buildings" : "overview"; draw();
    const part = { alerts: "#alerts", meters: "#meters" }[go];
    if (part && !$("#overview").hidden) {
      $(part).scrollIntoView({ behavior: ui.calm() ? "auto" : "smooth" });
      $(`${part} ${go === "alerts" ? ".alert-head" : "input"}`)?.focus({ preventScroll: true });
      for (const l of $$("[data-go]")) l.setAttribute("aria-current", l === a ? "page" : "false");
    } else scrollTo({ top: 0, behavior: ui.calm() ? "auto" : "smooth" });
  });

  /* ---------- the export: every reading of the period, 15 minutes per line ---------- */
  function csv() {
    const { building, period } = state, { from, size, count } = PERIODS[period], lines = ["start,meter,part,medium,value,unit,usual"];
    for (const m of building.meters) for (let s = from; s < from + size * count; s++) {
      lines.push([W.date(s).toISOString().slice(0, 16).replace("T", " "), m.number, m.part, m.medium, W.reading(m, s).toFixed(2), MEDIA[m.medium].flow, W.usual(m, s).toFixed(2)].join(","));
    }
    return lines;
  }
  $("#export").addEventListener("click", () => {
    const lines = csv(), url = URL.createObjectURL(new Blob([lines.join("\n") + "\n"], { type: "text/csv" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `wattle-${state.building.id}-${state.period}-2026-12-10.csv` });
    a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000);
    const label = $("#export span"); label.textContent = "Exported"; $("#status").textContent = `${(lines.length - 1).toLocaleString("en-US")} readings exported.`;
    setTimeout(() => { label.textContent = "Export CSV"; }, 2500);
  });

  recall();
})();
