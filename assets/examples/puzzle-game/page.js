// Tidewright: the playable map on the first screen.
(async () => {
  "use strict";
  const $ = s => document.querySelector(s), hero = $(".hero"), canvas = $(".hero canvas"), board = $(".board"), panel = $(".play");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");

  const now = new Date(), months = (2027 - now.getFullYear()) * 12 + 2 - now.getMonth(); // from the visitor's own date
  if (months >= 0 && months < 13) $("#until").textContent = [", this month", ", next month"][months] ?? `, ${months} months from now`;

  const map = new window.TIDE.TideMap();
  let model;
  try { model = await window.MODEL(canvas, map); } catch { return; } // without WebGL the still picture stays
  hero.classList.add("live"); panel.hidden = false;

  // ---- fitting the map and its markers into the screen ----
  const status = $(".status"), run = $("#run"), GOAL = status.textContent, STOCK = { wall: 2, sluice: 1 };
  let place = "";
  function fit() {
    const box = board.getBoundingClientRect(), stage = canvas.getBoundingClientRect(), tall = box.width < box.height * 1.05;
    const wide = tall ? .72 : .84, far = tall ? -4.75 : -5.15, reach = model.half * wide;
    if (place !== `${tall}`) { place = `${tall}`; model.title.scale.set(wide, 1, wide); model.title.position.z = far; model.shallows(); }
    model.size(stage);
    model.look({
      target: [0, 0, -1], rise: tall ? 56 : 50, stage,
      points: [[-reach, .4, far - 1.35], [reach, .4, far - 1.35], [-4.4, .2, .3], [4.65, .2, .3], [-3.5, 0, 3.2], [3.2, .2, 3.6], [-.3, 0, 4.1]],
      rect: { x: box.left - stage.left, y: box.top - stage.top, w: box.width, h: box.height }
    });
    for (const s of map.spots) { const [x, y] = model.onScreen(s.x, s.y, s.type === "wall" ? -.1 : .15); s.button.style.left = `${x * stage.width / 100}px`; s.button.style.top = `${y * stage.height / 100}px`; }
  }

  // ---- the tide ----
  let state = "out", move = null, seen = true; // out, running, in
  const level = v => { model.water.level.value = v; };
  function flood(to, ms, done) {
    if (calm.matches || !ms) { move = null; level(to); done?.(); return; }
    move = { from: model.water.level.value, to, ms, start: performance.now(), done };
  }
  function frame(time) {
    if (!seen) return;
    if (move) {
      const m = move, k = Math.min(1, (performance.now() - m.start) / m.ms);
      level(m.from + (m.to - m.from) * (m.to > m.from ? k : 1 - (1 - k) ** 3));
      if (k === 1) { move = null; m.done?.(); }
    }
    model.draw(calm.matches ? 3000 : time);
    if (!calm.matches || move || model.busy()) requestAnimationFrame(frame);
  }
  const wake = () => { if (calm.matches) requestAnimationFrame(frame); };

  // ---- the game ----
  const left = type => STOCK[type] - map.spots.filter(s => s.type === type && map.built.has(s.id)).length;
  const say = text => { status.textContent = text; };
  function refresh() {
    for (const type of ["wall", "sluice"]) { const n = left(type), word = type === "wall" ? "seawall" : "sluice"; $(`#n-${type}`).textContent = `${n} ${word}${n === 1 ? "" : "s"} left`; }
    map.spots.forEach(s => s.button.setAttribute("aria-pressed", String(map.built.has(s.id))));
    run.textContent = { out: "Let the tide run", running: "Skip to high tide", in: "Send the tide out" }[state];
    hero.classList.toggle("flood", state !== "out");
    wake();
  }
  function verdict() {
    const [bay, pond, garden] = map.things.map(t => map.wet(t));
    if (garden) {
      const first = map.spots.filter(s => ["g-south", "g-east"].includes(s.id) && !map.built.has(s.id)).sort((a, b) => map.arrives(a) - map.arrives(b))[0];
      return `The garden is under water. The tide came in through the ${first?.name ?? "sluice"}.`;
    }
    if (!bay) return "The garden is dry, but the boat in the bay is still on the sand.";
    if (!pond) return "The garden is dry, but the boat in the middle pond is still on the sand.";
    return "Both boats float and the garden stayed dry. You solved it.";
  }
  const high = () => { state = "in"; say(verdict()); refresh(); };
  const ebb = ms => { state = "out"; flood(0, ms); refresh(); };

  for (const s of map.spots) {
    const wall = s.type === "wall", button = s.button = document.createElement("button");
    button.type = "button"; button.className = "spot"; button.setAttribute("aria-label", `${wall ? "Seawall" : "Sluice"}, ${s.name}`);
    button.innerHTML = `<svg aria-hidden="true"><use href="#i-${s.type}"/></svg>`;
    button.addEventListener("click", () => {
      const has = map.built.has(s.id);
      if (!has && !left(s.type)) { say(wall ? "Both seawalls are in use. Tap one to take it back." : "Your sluice is in use. Tap it to take it back."); return; }
      if (has) map.built.delete(s.id); else map.built.add(s.id);
      const share = model.water.level.value / map.last;
      map.survey(); model.flow(); model.build(s.id, !has, calm.matches); level(share * map.last);
      ebb(share ? 500 : 0);
      say(has ? `${wall ? "Seawall" : "Sluice"} taken back.` : wall ? `Seawall built across the ${s.name}.` : `Sluice opened in the ${s.name}.`);
    });
    panel.before(button);
  }
  run.addEventListener("click", () => {
    if (state === "running") flood(map.last, 0, high);
    else if (state === "in") { say(GOAL); ebb(900); }
    else { state = "running"; say("The tide is coming in."); refresh(); flood(map.last, map.last * 1.5, high); }
    wake();
  });
  $("#clear").addEventListener("click", () => {
    for (const id of map.built) model.build(id, false, true);
    map.built.clear(); map.survey(); model.flow(); level(Math.min(model.water.level.value, map.last)); say(GOAL); ebb(500);
  });

  new ResizeObserver(() => { fit(); wake(); }).observe(hero);
  new IntersectionObserver(([e]) => { const was = seen; seen = e.isIntersecting; if (seen && !was) requestAnimationFrame(frame); }).observe(hero);
  fit(); refresh();
  if (!calm.matches && scrollY < 200) { level(map.last); flood(0, 2600); } // the page opens at high water
  requestAnimationFrame(frame);
})();
