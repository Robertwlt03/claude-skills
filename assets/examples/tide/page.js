// Tidewright: one camera way through the page, and the playable level on it.
(async () => {
  "use strict";
  const $ = s => document.querySelector(s), root = document.documentElement, live = root.classList.contains("live");
  const canvas = $(".world"), play = $("#play"), hold = $(".hold"), layer = $(".spots"), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  // ---- the menu shows where you are ----
  const links = [...document.querySelectorAll(".top nav a")];
  const here = new IntersectionObserver(entries => entries.forEach(e => links.find(a => a.hash === `#${e.target.id}`).setAttribute("aria-current", e.isIntersecting)), { rootMargin: "-50% 0px -49% 0px" });
  links.forEach(a => here.observe($(a.hash)));

  // ---- in the living scene, words appear while their first line stands in the open part of the picture ----
  const words = [...document.querySelectorAll(".tide .words, .game .words, .makers .words, .end .words")];
  if (live) { const see = new IntersectionObserver(entries => entries.forEach(e => e.target.parentElement.classList.toggle("seen", e.isIntersecting)), { rootMargin: "-64px 0px -40% 0px", threshold: 1 }); words.forEach(w => { w.classList.add("shy"); see.observe(w.firstElementChild); }); $(".panel").classList.add("shy", "seen"); }

  // ---- the scene ----
  if (!live) { // still page: the scene is only the board of the level, loaded when it comes near
    await new Promise(near => new IntersectionObserver(([e], me) => { if (e.isIntersecting) { me.disconnect(); near(); } }, { rootMargin: "800px" }).observe(play));
    hold.classList.add("board"); hold.querySelector(".still").after(canvas);
  } else await new Promise(done => { requestAnimationFrame(() => setTimeout(done, 60)); }); // first picture first
  const map = new window.TIDE.TideMap(), small = Math.min(innerWidth, innerHeight) < 600;
  let world;
  const load = async () => { world = await window.WORLD(canvas, map, small ? { shadow: 2048, mirror: .4 } : {}); await world.ready(); };
  try { await Promise.race([load(), new Promise((_, stop) => { setTimeout(stop, 25000, new Error("the scene took too long to load")); })]); } catch (error) { root.classList.remove("live"); [...words, $(".panel")].forEach(w => w.classList.remove("shy")); canvas.remove(); console.info("Tidewright shows its still pictures:", error.message); return; }

  // ---- the way of the camera: stops along the page, joined by one smooth curve ----
  let stops = [], poses, W = 1, H = 1, cap = 2.6e6, from = 0, until = 0;
  function measure() {
    const box = live ? { width: root.clientWidth, height: canvas.clientHeight } : hold.getBoundingClientRect();
    W = box.width; H = box.height; world.size(W, H, devicePixelRatio, cap); poses = window.POSES(W / H, H); if (live) world.hang(poses.hero, ...(W / H < .9 ? [.88, .66] : H < 520 ? [.5, .55] : [.8, .6])); // width, height on the screen
    if (live) {
      const top = s => $(s).offsetTop, end = root.scrollHeight - innerHeight, tide = top("#tide"), at = top("#play"), way = at - tide; // the stops lie where the sections begin
      from = at; until = at + play.offsetHeight - hold.offsetHeight;
      const game = top("#game"), makers = top("#makers");
      stops = [[0, "hero"], [tide, "leave"], [tide + way * .3, "falling"], [tide + way * .52, "dive"], [tide + way * .7, "low"], [tide + way * .8, "low", { az: poses.low.az + 6 }], [tide + way * .91, "rise"], [from, "play"], [until, "play"], [game, "game"], [Math.max(game + 1, makers - H * .72), "game", { az: poses.game.az - 7, sunAz: poses.game.sunAz - 3 }], [makers, "makers"], [end, "end"]]
        .map(([y, name, more]) => ({ at: y, ...poses[name], ...more }));
      curve();
    }
    marks = "";
  }
  const KEYS = ["az", "el", "high", "wide", "x", "y", "z", "sx", "sy", "sunAz", "sunEl", "sea", "story", "night", "haze", "lens"], slope = {};
  function curve() { // monotone cubic: passes every stop, never overshoots, no kink in the speed
    for (const key of KEYS) {
      const d = stops.slice(1).map((s, i) => (s[key] - stops[i][key]) / (s.at - stops[i].at)), m = stops.map((_, i) => (i === 0 ? d[0] : i === d.length ? d[i - 1] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i])));
      slope[key] = m;
    }
  }
  function along(y) {
    y = clamp(y, 0, stops.at(-1).at); let i = 0; while (i < stops.length - 2 && y > stops[i + 1].at) i++;
    const a = stops[i], b = stops[i + 1], h = b.at - a.at, t = (y - a.at) / h, u = t * t, v = u * t, s = {};
    for (const key of KEYS) s[key] = (2 * v - 3 * u + 1) * a[key] + (v - 2 * u + t) * h * slope[key][i] + (3 * u - 2 * v) * b[key] + (v - u) * h * slope[key][i + 1];
    return s;
  }

  // ---- one loop: follow the scrolling, move the water, draw only when something changed ----
  let shown = scrollY, goal = scrollY, last = -1, clock = 4000, level = 0, move = null, still = false, dirty = true, marks = "", drawn = 0, slow = 0, running = false, awake = 0, pace = 1;
  let arrive = 0, glow = 0, solved = false, trail = 0; const hand = { x: 0, y: 0 }, lean = { x: 0, y: 0 };
  // the mist follows the words: two banks, so one can thin out while the next one gathers
  const texts = [$(".start .words"), ...words, $(".panel")], banks = [null, null].map(() => ({ of: null, thick: 0 }));
  function fog(dt) {
    const wide = W / H > .9, open = texts.map((el, i) => {
      if (i && !el.classList.contains("seen") && !el.contains(document.activeElement)) return null;
      const a = (i ? el.firstElementChild : $(".lead")).getBoundingClientRect(), b = [...el.children].findLast(c => c.offsetHeight).getBoundingClientRect(); if (b.bottom < 0 || a.top > H) return null;
      return { el, box: [wide ? -.4 : -.2, 1 - (b.bottom + 14) / H, wide ? (a.right + 12) / W : 1.2, 1 - (a.top - 14) / H] };
    }).filter(Boolean);
    for (const bank of banks) if (!open.some(o => o.el === bank.of) && bank.thick < .02) { bank.thick = 0; bank.of = open.find(o => banks.every(b => b.of !== o.el))?.el ?? null; }
    banks.forEach((bank, i) => {
      const now = open.find(o => o.el === bank.of); if (now) bank.box = now.box;
      bank.thick += ((now ? .9 : 0) - bank.thick) * (1 - Math.exp(-dt / 220)); if (bank.box) world.veil(i, bank.box, bank.thick);
    });
  }
  const REST = 12000; // after this long without a hand on the page the sea comes to rest and nothing is drawn
  function frame(now) {
    running = true;
    const dt = last < 0 ? 16 : Math.min(100, now - last); last = now;
    const wanted = live ? scrollY : 0, before = shown; goal += (wanted - goal) * (1 - Math.exp(-dt / 50)); shown += (goal - shown) * (1 - Math.exp(-dt / 70)); if (Math.abs(wanted - shown) < .1) shown = goal = wanted; // two steps, so it also starts softly
    arrive = clamp(arrive + dt / 2800);
    if (live && !still) { for (const k of ["x", "y"]) lean[k] += (hand[k] - lean[k]) * (1 - Math.exp(-dt / 260)); }
    const lamps = state === "in" && solved ? 1 : 0; glow = live && !still ? glow + (lamps - glow) * (1 - Math.exp(-dt / 700)) : lamps;
    const travels = shown !== before, leans = live && !still && Math.abs(hand.x - lean.x) + Math.abs(hand.y - lean.y) > .004, busy = travels || move || world.moving() || dirty || leans || (live && arrive < 1);
    if (move) { const k = clamp((now - move.start) / move.ms); level = move.from + (move.to - move.from) * (move.to > move.from ? k : 1 - (1 - k) ** 3); if (k === 1) { const { done } = move; move = null; done?.(); } }
    const calls = live && !still && now - awake < REST; pace = clamp(pace + (calls ? dt : -dt) / 2500); // the sea slows down and picks up softly
    if (live) clock += dt * Math.max(pace, move ? 1 : 0); else if (move) clock += dt;
    const breathes = live && pace > 0, since = Math.min(100, now - drawn);
    if (busy || (breathes && since > 45)) { // a calm sea is fine with 20 pictures a second
      drawn = now;
      const s = live ? along(shown) : { ...poses.play }; s.level = level; s.glow = glow;
      if (live) {
        const quiet = 1 - clamp(1 - Math.abs(shown - clamp(shown, from, until)) / (H * .5)); // over the level the picture keeps still, its marks are being aimed at
        s.az += lean.x * 5 * quiet; s.el += lean.y * -2.4 * quiet; s.name = 1 - clamp((shown - H * .12) / (H * .5));
        const rise = (1 - arrive) ** 3; s.az += rise * 16; s.high *= 1 - rise * .22; s.wide *= 1 - rise * .22; fog(since);
      }
      if (live) s.sea += Math.sin(clock / 1700) * .014 * s.story * clamp((s.sea + .5) * 4);
      world.draw(s, clock); dirty = false;
      if (live) {
        root.classList.toggle("past", shown > H * .5); root.classList.toggle("dark", s.night > .5); root.style.setProperty("--lit", clamp((s.night - .55) / .35).toFixed(3));
        const near = shown > from - H * .12 && shown < until + H * .12; layer.classList.toggle("on", near); root.classList.toggle("level", near); $(".panel").classList.toggle("seen", shown > from - H * .3 && shown < until + H * .06);
        if (near) mark(s);
      } else mark(s);
      if (busy && travels) { slow = dt > 24 ? slow + 1 : Math.max(0, slow - .5); if (slow > 24 && cap > 9e5) { cap *= .62; slow = 0; measure(); dirty = true; } } // a slower machine gets fewer pixels, not fewer pictures
    }
    if (calls || breathes || busy || move || dirty) requestAnimationFrame(frame); else running = false;
  }
  const wake = () => { dirty = true; awake = performance.now(); if (!running) { running = true; last = -1; requestAnimationFrame(frame); } };

  // ---- the level: markers on the map ----
  const STOCK = { wall: 2, sluice: 1 }, status = $(".status"), run = $("#run"), goals = map.things.map(t => $(`[data-goal="${t.id}"]`));
  function mark(s) {
    const key = `${s.az.toFixed(2)} ${s.el.toFixed(2)} ${s.high.toFixed(2)} ${s.sx.toFixed(3)} ${s.sy.toFixed(3)} ${W} ${H}`; if (key === marks) return; marks = key;
    for (const spot of map.spots) { const [x, y] = world.onScreen(s, spot.x, spot.y, spot.type === "wall" ? -.55 : .06); spot.button.style.transform = `translate(${(x / 100 * W).toFixed(1)}px, ${(y / 100 * H).toFixed(1)}px)`; }
  }
  const left = type => STOCK[type] - map.spots.filter(s => s.type === type && map.built.has(s.id)).length;
  const say = text => { status.textContent = text; }, FULL = 1500; // the last corner needs a moment to fill
  let state = "out", sound = null; // out, running, in
  function refresh() {
    const a = left("wall"), b = left("sluice"), rest = [a && `${a} seawall${a > 1 ? "s" : ""}`, b && `${b} sluice`].filter(Boolean);
    $("#stock").textContent = `Left to build: ${rest.join(", ") || "nothing"}`;
    map.spots.forEach(s => s.button.setAttribute("aria-pressed", String(map.built.has(s.id))));
    run.textContent = { out: "Let the tide run", running: "Skip to high tide", in: "Send the tide out" }[state];
    hold.classList.toggle("flood", state !== "out");
    if (state !== "in") goals.forEach(g => { g.querySelector("b").textContent = ""; });
    wake();
  }
  function flood(to, ms, done) {
    if (!live || !ms) { move = null; level = to; done?.(); wake(); return; }
    move = { from: level, to, ms, start: performance.now(), done }; wake();
  }
  function verdict() {
    const [bay, pond, garden] = map.things.map(t => map.wet(t));
    [bay, pond, !garden].forEach((ok, i) => { goals[i].querySelector("b").textContent = ok ? "Done" : "Not yet"; });
    if (garden) {
      const first = map.spots.filter(s => ["g-south", "g-east"].includes(s.id) && !map.built.has(s.id)).sort((a, b) => map.arrives(a) - map.arrives(b))[0];
      return `The garden is under water. The tide came in through the ${first?.name ?? "sluice"}.`;
    }
    if (!bay) return "The garden is dry. So is the boat in the bay, which is less good.";
    if (!pond) return "The garden is dry. So is the boat in the pond, which is less good.";
    return "Solved. Both boats float, the garden is dry, and the sea thinks it was its own idea.";
  }
  const high = () => { state = "in"; const text = verdict(); solved = text.startsWith("Solved"); refresh(); say(text); if (solved && live && !still) world.cheer(); if (solved) sound?.chime(); };
  const ebb = done => { state = "out"; flood(0, level ? 1100 : 0, done); refresh(); };
  function rebuild() { world.flow(); map.spots.forEach(s => { const up = map.built.has(s.id); if (up !== !!s.up) { s.up = up; world.build(s.id, up, !live); if (up && live && !still) world.splash(s); if (up) sound?.thud(); } }); wake(); }

  for (const s of map.spots) {
    const wall = s.type === "wall", button = s.button = document.createElement("button"), kind = wall ? "Seawall" : "Sluice";
    button.type = "button"; button.className = "spot"; button.dataset.type = s.type; button.setAttribute("aria-label", `${kind}, ${s.name}`);
    button.innerHTML = `<i></i><span aria-hidden="true">${kind}, ${s.name}</span>`;
    button.addEventListener("click", () => {
      const has = map.built.has(s.id);
      if (!has && !left(s.type)) { say(wall ? "Both seawalls are in use. Tap one to take it back." : "Your sluice is in use. Tap it to take it back."); return; }
      if (has) map.built.delete(s.id); else map.built.add(s.id);
      map.survey(); ebb(rebuild);
      say(has ? `${kind} taken back.` : wall ? `Seawall built across the ${s.name}.` : `Sluice opened in the ${s.name}.`);
    });
    layer.append(button);
  }
  run.addEventListener("click", () => {
    if (state === "running") flood(map.last + FULL, 0, high);
    else if (state === "in") { say(""); ebb(); }
    else { if (move) { move = null; level = 0; rebuild(); } state = "running"; say("The tide is coming in."); refresh(); flood(map.last + FULL, clamp((map.last + FULL) * 1.25, 3500, 8000), high); }
  });
  $("#clear").addEventListener("click", () => { map.built.clear(); map.survey(); say(""); ebb(rebuild); });
  layer.addEventListener("focusin", () => { if (live && !layer.classList.contains("on")) play.scrollIntoView(); });

  // ---- hold the water, show the scene ----
  const noise = $("#sound"), hush = $("#hush");
  if (live) {
    noise.hidden = false; noise.addEventListener("click", () => { sound ??= window.SOUND(); const on = sound.toggle(); noise.setAttribute("aria-pressed", String(on)); wake(); });
    if (matchMedia("(hover: hover)").matches) addEventListener("pointermove", e => {
      hand.x = e.clientX / W * 2 - 1; hand.y = e.clientY / H * 2 - 1; const now = performance.now();
      if (still || now - trail < 260 || e.target.closest("a, button, .panel")) return;
      const p = world.seaPoint(e.clientX / W, e.clientY / H); if (p) { trail = now; world.ring(...p, .55); }
    }, { passive: true });
    addEventListener("pointerdown", e => { if (still || e.target.closest("a, button")) return; const p = world.seaPoint(e.clientX / W, e.clientY / H); if (p) world.ring(...p, 1.3); }, { passive: true });
  }
  if (live) { hush.hidden = false; hush.addEventListener("click", () => { still = !still; hush.setAttribute("aria-pressed", String(still)); wake(); }); }
  layer.hidden = false; $(".controls").hidden = false; root.classList.add("playable");
  if (live) { try { await document.fonts.load('100px "Tenor Sans"'); } catch { /* the fallback face draws the name */ } world.title("Tidewright", '"Tenor Sans", "Gill Sans", Optima, sans-serif'); }
  measure(); if (!live) layer.classList.add("on"); refresh();
  shown = goal = live ? scrollY : 0;
  for (const sign of ["scroll", "pointermove", "pointerdown", "keydown"]) addEventListener(sign, () => { if (running) awake = performance.now(); else wake(); }, { passive: true });
  new ResizeObserver(() => { const w = live ? root.clientWidth : hold.clientWidth, h = live ? canvas.clientHeight : hold.clientHeight; if (w !== W || Math.abs(h - H) > .5) { measure(); wake(); } }).observe(live ? canvas : hold);
  document.fonts?.ready.then(() => { measure(); wake(); });
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add("ready")));
})();
