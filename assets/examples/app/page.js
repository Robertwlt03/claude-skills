// The product page: puts the parts of the dashboard to work. Everything is already in the HTML, so
// the page is complete without this file.
(() => {
  const W = globalThis.Wattle, { ui } = W, school = W.building("lindenhof");
  const $ = (q, root = document) => root.querySelector(q);

  /* Runs once when the top of a part has passed the lower third of the window, and never under reduced motion */
  const whenSeen = (el, run) => {
    if (ui.calm()) return;
    const eye = new IntersectionObserver(([e]) => { if (e.isIntersecting) { eye.disconnect(); run(); } }, { rootMargin: "0px 0px -35% 0px" });
    eye.observe(el);
  };
  /* Prepared only while still below the window, so nothing disappears in front of the visitor */
  const below = (el) => !ui.calm() && el.getBoundingClientRect().top > innerHeight * 0.9;

  for (const b of document.querySelectorAll(".theme")) ui.themeSwitch(b);
  const menu = $(".menu");
  menu.addEventListener("click", (e) => { if (e.target.closest("a")) menu.open = false; });
  document.addEventListener("click", (e) => { if (!menu.contains(e.target)) menu.open = false; });
  menu.addEventListener("keydown", (e) => { if (e.key === "Escape") { menu.open = false; $("summary", menu).focus(); } });

  /* The menu marks the section in view */
  const links = [...document.querySelectorAll(".links a")];
  const spy = new IntersectionObserver((list) => {
    for (const e of list) for (const a of links) if (a.hash === `#${e.target.id}`) a.setAttribute("aria-current", e.isIntersecting);
  }, { rootMargin: "-45% 0px -54% 0px" });
  for (const a of links) spy.observe($(a.hash));

  /* First screen: key numbers and period drive the chart, as in the tool */
  const hero = $(".frame"), state = { period: "day", medium: "electricity" };
  const heroChart = new ui.Chart($("#hero-chart"));
  const show = () => {
    const { period, medium } = state;
    $(".kpis", hero).innerHTML = ui.kpis(school, period, medium);
    $("#hero-chart .chart-title").textContent = `${W.MEDIA[medium].name}, ${W.PERIODS[period].title.toLowerCase()}`;
    for (const b of hero.querySelectorAll("[data-period]")) b.setAttribute("aria-pressed", b.dataset.period === period);
    heroChart.set(W.series(W.metersOf(school, medium), medium, period), medium);
    $(".parts-title", hero).textContent = `Where the ${W.MEDIA[medium].name.toLowerCase()} goes`;
    $(".parts", hero).innerHTML = ui.ring(school, medium, period);
  };
  hero.addEventListener("click", (e) => {
    const b = e.target.closest("[data-period], [data-medium]"); if (!b) return;
    Object.assign(state, b.dataset.period ? { period: b.dataset.period } : { medium: b.dataset.medium }); show();
    if (b.dataset.medium) $(`[data-medium="${state.medium}"]`, hero).focus();
  });
  show();
  const heroAlerts = new ui.Alerts($("#hero-alerts"), { id: "lindenhof", onChange: () => { siteAlerts.render(); recount(); } });
  const recount = () => { // the menu of the first screen and the building list follow a solved alert
    const n = ui.openCount("lindenhof"), badge = $('.side-nav [data-go="alerts"] .count');
    badge.textContent = n; badge.hidden = !n; drawList();
  };

  /* The expensive night, and the quiet one before it */
  const night = $("#night-chart"), nights = $("#nights");
  const nightChart = new ui.Chart(night);
  const TEXT = ["", `The night before, the same fans were off. At 02:00 the school used half as much: cold rooms, servers, emergency lights.`];
  TEXT[0] = $("#night-text").textContent;
  const REMARK = $(".night-foot > p:last-child").textContent;
  const pad = () => ({ top: 60, bottom: 34, right: -14, left: Math.max(0, $("#night .wrap").getBoundingClientRect().left) + parseFloat(getComputedStyle($("#night .wrap")).paddingLeft) + 34 });
  const showNight = (n) => {
    const points = W.series(W.metersOf(school, "electricity"), "electricity", "day", n * W.DAY).slice(-60);
    nightChart.set(points, "electricity", { pad: pad(), mark: W.at(-n, 2) });
    for (const b of nights.children) b.setAttribute("aria-pressed", +b.dataset.night === n);
    $("#night-text").textContent = TEXT[n];
    $(".night-foot > p:last-child").textContent = n ? "The building was empty, and it showed." : REMARK;
  };
  let shown = 0;
  let wide = innerWidth;
  addEventListener("resize", () => { if (innerWidth === wide) return; wide = innerWidth; night.classList.remove("draw"); nightChart.extra.pad = pad(); nightChart.draw(); });
  nights.hidden = false;
  nights.addEventListener("click", (e) => { const b = e.target.closest("[data-night]"); if (b) { shown = +b.dataset.night; showNight(shown); draw(); } });
  const draw = () => { if (ui.calm()) return; night.classList.remove("ready", "draw"); void night.offsetWidth; night.classList.add("draw"); };
  if (below(night)) night.classList.add("ready");
  showNight(0);
  whenSeen(night, draw);

  /* The alert opens itself once, the way a caretaker would */
  const box = $("#site-alerts");
  const siteAlerts = new ui.Alerts(box, { id: "lindenhof", open: "gym-fans", onChange: () => { box.style.minHeight = ""; heroAlerts.render(); recount(); } });
  if (below(box)) {
    box.style.minHeight = `${box.offsetHeight}px`;
    siteAlerts.open = null; siteAlerts.render();
    whenSeen(box, () => setTimeout(() => { if (siteAlerts.open === null && siteAlerts.tab === "open") siteAlerts.toggle("gym-fans"); }, 350));
  }

  /* The list starts by name and sorts itself once */
  const table = $("#buildings table"), order = { sort: "cost", dir: -1 };
  const drawList = ui.sortable(table, order, () => ui.buildingBody(order.sort, order.dir));
  if (below(table)) {
    Object.assign(order, { sort: "name", dir: 1 }); drawList();
    whenSeen(table, () => setTimeout(() => { if (order.sort === "name") { Object.assign(order, { sort: "cost", dir: -1 }); drawList(true, 900); } }, 450));
  }

  /* The price */
  const count = $("#count");
  const price = () => {
    const n = +count.value;
    $("#count-out").textContent = n;
    $("#total").textContent = ui.euros((n - 1) * 19);
    count.style.setProperty("--part", `${((n - 1) / 39) * 100}%`);
  };
  count.addEventListener("input", price); price();
})();
