// Twenty Kilo: open or closed, the picture that hands over, the timetable filter, the bar, the form.
(() => {
  "use strict";
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // ---- open or closed, on the gym's own clock ----
  const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const berlin = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Berlin", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const hours = day => day === 0 || day === 6 ? [8, 20] : [6, 23];
  function clock() {
    const part = Object.fromEntries(berlin.formatToParts(new Date()).map(p => [p.type, p.value]));
    const day = DAYS.indexOf(part.weekday), hour = Number(part.hour), [from, to] = hours(day);
    $(".now").textContent = hour < from ? `Closed now, opens at ${from}:00` : hour < to ? `Open now until ${to}:00` : `Closed now, opens tomorrow at ${hours((day + 1) % 7)[0]}:00`;
    $$(".hours [data-days]").forEach(row => row.classList.toggle("today", row.dataset.days.includes(day)));
    $$(".cal [data-day]").forEach(box => {
      const today = Number(box.dataset.day) === day, title = box.querySelector("h3");
      box.classList.toggle("today", today); title.querySelector("span")?.remove();
      if (today) title.insertAdjacentHTML("beforeend", " <span>Today</span>");
    });
  }
  // the red line of a calendar, in the rows of the timetable: a quarter of an hour each, the quiet middle folded
  function needle() {
    const now = Object.fromEntries(berlin.formatToParts(new Date()).map(p => [p.type, p.value]));
    const quarter = Math.floor(now.hour * 4 + now.minute / 15), line = $(".needle");
    const [from, to] = hours(DAYS.indexOf(now.weekday)).map(hour => hour * 4);
    line.hidden = !(quarter >= from && quarter < 36 || quarter >= 68 && quarter < to);
    line.style.gridArea = `${quarter < 36 ? quarter - 22 : quarter - 53} / ${(DAYS.indexOf(now.weekday) + 6) % 7 + 2}`;
  }
  const tick = () => { clock(); needle(); };
  tick(); setInterval(tick, 30000);

  // ---- header and menu ----
  const menu = $("#menu"), top = $(".top"), links = $$(".links a");
  menu.addEventListener("click", e => { if (e.target.closest("a")) menu.hidePopover(); });
  const parts = links.map(a => $(a.hash));
  function place() {
    top.classList.toggle("solid", scrollY > innerHeight * .55);
    const here = parts.findLastIndex(part => part.getBoundingClientRect().top < innerHeight * .4);
    links.forEach((a, i) => i === here ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"));
  }
  addEventListener("scroll", place, { passive: true }); place();

  // ---- the opening picture becomes the first training picture ----
  // Both are the same photograph, so one scale and one window lead from the full screen to the frame.
  const track = $(".track"), stage = $(".stage"), pic = $(".pic"), shade = $(".pic-shade"), frame = $(".frame"), title = $(".training h2"), beside = $(".lead .offer"), opening = $(".hero-text"), training = $("#training");
  const RATIO = 16 / 9;
  let from, to, way, shown = scrollY, last = 0, running = 0;
  function cover(box, focus) {
    const w = Math.max(box.w, box.h * RATIO), h = w / RATIO;
    return { ...box, iw: w, ix: box.x - (w - box.w) * focus, iy: box.y - (h - box.h) / 2 };
  }
  function measure() {
    const f = frame.getBoundingClientRect(), y = f.top + scrollY, vh = stage.offsetHeight, vw = stage.offsetWidth;
    const rest = y - (title.getBoundingClientRect().top + scrollY) + 104; // the heading rests where the menu link lands
    way = y - rest; track.style.height = `${way + vh}px`;
    from = cover({ x: 0, y: 0, w: vw, h: vh }, parseFloat(getComputedStyle(pic).getPropertyValue("--focus")) / 100);
    to = cover({ x: f.left, y: rest, w: f.width, h: f.height }, .5);
    pic.style.width = `${from.iw}px`; pic.style.height = `${from.iw / RATIO}px`;
  }
  function draw() {
    const p = clamp(shown / way, 0, 1), now = {};
    for (const key in from) now[key] = lerp(from[key], to[key], p);
    const k = now.iw / from.iw, h = from.iw / RATIO;
    const cut = [now.y - now.iy, now.ix + now.iw - now.x - now.w, now.iy + h * k - now.y - now.h, now.x - now.ix];
    pic.style.transform = `translate(${now.ix}px, ${now.iy}px) scale(${k})`;
    pic.style.clipPath = `inset(${cut.map(v => `${Math.max(0, v / k)}px`).join(" ")})`;
    shade.style.opacity = 1 - p;
    opening.style.opacity = 1 - clamp((p - .08) / .32, 0, 1); // gone before the name reaches the bright windows
    if (p === 1) return training.classList.remove("held", "held-offer");
    const h2 = title.getBoundingClientRect(), text = beside.getBoundingClientRect(); // the words wait until the picture has left their place
    training.classList.toggle("held", now.y - h2.bottom <= 12);
    training.classList.toggle("held-offer", text.left - now.x - now.w <= 12 && text.top - now.y - now.h <= 8);
  }
  function step(time) {
    const dt = Math.min(time - last, 50), wanted = Math.min(scrollY, way + 1); last = time;
    shown += (wanted - shown) * (1 - Math.exp(-dt / 90));
    if (Math.abs(wanted - shown) < .2) { shown = wanted; running = 0; } else running = requestAnimationFrame(step);
    draw();
  }
  const wake = () => { if (!running && document.body.classList.contains("moving") && Math.min(scrollY, way + 1) !== shown) { last = performance.now(); running = requestAnimationFrame(step); } };
  function setUp() {
    document.body.classList.toggle("moving", !calm.matches);
    cancelAnimationFrame(running); running = 0;
    if (calm.matches) { for (const e of [track, pic, shade, opening]) e.removeAttribute("style"); training.classList.remove("held", "held-offer"); return; }
    measure(); shown = Math.min(scrollY, way + 1); draw();
  }
  setUp(); document.fonts.ready.then(setUp); addEventListener("resize", setUp); addEventListener("load", setUp); calm.addEventListener("change", setUp);
  addEventListener("scroll", wake, { passive: true });

  // ---- timetable ----
  const filter = $(".filter"), levels = $$(".filter button"), classes = $$(".cal li"); filter.hidden = false;
  levels.forEach(button => button.addEventListener("click", () => {
    levels.forEach(b => b.setAttribute("aria-pressed", String(b === button)));
    classes.forEach(li => li.classList.toggle("off", !li.dataset.for.includes(button.dataset.level)));
    $("#filter-said").textContent = `${$$(".cal li:not(.off)").length} classes a week`;
  }));

  // ---- the bar: weights in kilograms, places in millimeters ----
  const PLATES = [[25, 58], [20, 50], [15, 39], [10, 35], [5, 26.5], [2.5, 19], [1.25, 13]]; // kg, width
  const SHOULDER = 686, AWAY = 1320, TIME = 350, GAP = .2; // GAP: how far a plate is ahead of the next one
  const sides = $$(".side"), slider = $("#weight"), less = $("#less"), more = $("#more"), jumps = $$(".jumps button");
  const rack = new Map(); // "25@686" -> one plate on each side, t from 0 (out of the picture) to 1 (home)
  let wantedKeys = [], sliding = 0, before = 0;
  function side(kg) { // the fewest plates, heaviest first
    let rest = (kg - 20) / 2, x = SHOULDER; const list = [];
    for (const [weight, width] of PLATES) while (rest >= weight) { list.push({ weight, x, key: `${weight}@${x}` }); rest -= weight; x += width; }
    return list;
  }
  function add({ weight, x, key }, t) {
    const shapes = sides.map(box => {
      const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
      use.setAttribute("href", `#p${weight}`); box.append(use); return use;
    });
    rack.set(key, { x, t, shapes });
  }
  const paint = plate => { // out is the way in, backwards: one curve, read in both directions
    const x = AWAY + (plate.x - AWAY) * (1 - (1 - plate.t) ** 3);
    for (const shape of plate.shapes) shape.style.transform = `translateX(${x}px)`;
  };
  function move(time) {
    const dt = Math.min(time - before, 50) / TIME; before = time;
    const all = [...rack].map(([key, plate]) => ({ key, plate, stays: wantedKeys.includes(key) })).sort((a, b) => a.plate.x - b.plate.x);
    const going = all.filter(p => !p.stays), coming = all.filter(p => p.stays);
    let busy = false;
    going.reverse().forEach(({ key, plate }, i) => { // the outer plate leaves first
      const outer = going[i - 1]?.plate; busy = true;
      if (outer && outer.t > 1 - GAP && plate.t === 1) return;
      plate.t -= dt; paint(plate);
      if (plate.t <= 0) { plate.shapes.forEach(s => s.remove()); rack.delete(key); }
    });
    coming.forEach(({ plate }, i) => { // the inner plate goes on first, once the sleeve is free
      if (plate.t === 1) return; busy = true;
      const inner = coming[i - 1]?.plate;
      if (plate.t === 0 && (rack.size > coming.length || inner && inner.t < GAP)) return;
      plate.t = Math.min(1, plate.t + dt); paint(plate);
    });
    sliding = busy ? requestAnimationFrame(move) : 0;
  }
  function load(kg, still = calm.matches) {
    const list = side(kg); wantedKeys = list.map(p => p.key);
    if (still) { for (const box of sides) box.textContent = ""; rack.clear(); }
    for (const plate of list) if (!rack.has(plate.key)) { add(plate, still ? 1 : 0); paint(rack.get(plate.key)); }
    if (!still && !sliding) { before = performance.now(); sliding = requestAnimationFrame(move); }
    $("#kg").textContent = `${kg} kg`; slider.value = kg; slider.setAttribute("aria-valuetext", `${kg} kilograms`); slider.style.setProperty("--at", `${(kg - 20) / 2.3}%`);
    less.disabled = kg <= 20; more.disabled = kg >= 250;
    jumps.forEach(b => b.setAttribute("aria-pressed", String(Number(b.dataset.kg) === kg)));
    const rows = PLATES.map(([w]) => [w, list.filter(p => p.weight === w).length]).filter(([, n]) => n);
    $("#plates").innerHTML = rows.length ? rows.map(([w, n]) => `<li><i class="k${String(w).replace(".", "-")}"></i>${n} × ${w} kg</li>`).join("") : "<li>None, just the bar</li>";
  }
  slider.addEventListener("input", () => load(Number(slider.value)));
  less.addEventListener("click", () => load(Math.max(20, Number(slider.value) - 2.5)));
  more.addEventListener("click", () => load(Math.min(250, Number(slider.value) + 2.5)));
  jumps.forEach(b => b.addEventListener("click", () => load(Number(b.dataset.kg))));
  $(".dial").hidden = false; load(100, true);

  // ---- the form: an example, so it says that nothing was sent ----
  const form = $("form"), done = $(".done"), fields = [["person", "Please enter your name."], ["mail", "Please enter an address like name@example.com."]];
  function check([id, text]) {
    const input = $(`#${id}`), ok = Boolean(input.value.trim()) && input.validity.valid;
    $(`#${id}-error`).textContent = ok ? "" : text; input.setAttribute("aria-invalid", String(!ok)); return ok;
  }
  fields.forEach(field => $(`#${field[0]}`).addEventListener("input", e => { if (e.target.getAttribute("aria-invalid") === "true") check(field); }));
  form.addEventListener("submit", e => {
    e.preventDefault();
    const wrong = fields.filter(field => !check(field));
    done.textContent = wrong.length ? "" : "This is an example page, so nothing was sent and no session is booked.";
    if (wrong.length) $(`#${wrong[0][0]}`).focus();
  });
})();
