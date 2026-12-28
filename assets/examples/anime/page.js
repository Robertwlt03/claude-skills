// Rank F: Echo: the film that follows the scroll, the play button, the one strike, the days left.
(() => {
  "use strict";
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const ease = t => t * t * (3 - 2 * t);

  // ---- the film: every shot has its place on one line, measured in screens of scrolling ----
  const film = $(".film"), art = $(".art"), words = $(".title-text"), shots = $$(".shot"), RATIO = 16 / 9, BLEND = .4;
  const STARTS = [0, 1, 2.25, 3.5, 4.75], LAST = 5.35; // the last shot holds from 4.75 to the end
  const pictures = shots.map((shot, i) => i && {
    el: shot.querySelector(".frame, :scope > img"), lines: [...shot.querySelectorAll(".subs:not(.still) p")], still: shot.querySelector(".still"),
    pan: shot.dataset.pan.split(" ").map(Number), zoom: shot.dataset.zoom.split(" ").map(Number),
  });
  let vw = 0, vh = 1, shown = 0, last = 0, running = 0, mouse = [0, 0], held = [0, 0];
  film.style.setProperty("--length", LAST + 1);
  // the menu links land on marks, because the shots themselves lie on top of each other
  const targets = [["opening", 1], ["strike", 4]].map(([id, i]) => {
    const mark = Object.assign(document.createElement("span"), { className: "mark" });
    mark.style.top = `calc(${STARTS[i] + .1} * 100svh + 5rem)`;
    return { id, shot: shots[i], mark };
  });
  function draw() {
    const at = shown / vh;
    for (const e of [art, words]) e.style.setProperty("--in", clamp(at, 0, 1).toFixed(4));
    art.style.setProperty("--mx", held[0].toFixed(3)); art.style.setProperty("--my", held[1].toFixed(3));
    shots.forEach((shot, i) => {
      const seen = i ? ease(clamp((at - STARTS[i] + BLEND) / BLEND, 0, 1)) : 1, covered = i < shots.length - 1 && at >= STARTS[i + 1];
      shot.classList.toggle("on", seen > 0 && !covered); shot.style.opacity = seen;
      shot.inert = i ? at < STARTS[i] - BLEND / 2 : at > .5;
      if (!i || !seen || covered) return;
      const { el, lines, still, pan, zoom } = pictures[i], end = STARTS[i + 1] ?? LAST;
      const t = clamp((at - STARTS[i] + BLEND) / (end - STARTS[i] + BLEND), 0, 1);
      const small = still && vw < vh * .8 ? .64 : 1; // on a phone the strike needs its width, so the picture is less tall
      const w = Math.max(vw, vh * RATIO * small) * lerp(zoom[0], zoom[1], t), h = w / RATIO, k = w / vw;
      const move = t * .12 + ease(clamp((t - .4) / .35, 0, 1)) * .88; // the camera travels between the two lines
      const x = clamp(vw / 2 - w * lerp(pan[0], pan[1], move), vw - w, 0);
      el.style.transform = `translate3d(${x}px, ${(vh - h) * (small < 1 ? .3 : .7)}px, 0) scale(${k})`;
      still?.classList.toggle("now", at > STARTS[i] - .06);
      lines.forEach((line, n) => line.classList.toggle("now", n ? t > .51 && t < .8 : t > .2 && t < .48));
    });
  }
  function step(time) {
    const dt = Math.min(time - last, 50), k = 1 - Math.exp(-dt / 110), wanted = Math.min(scrollY, LAST * vh); last = time;
    shown += (wanted - shown) * k; held = held.map((v, i) => v + (mouse[i] - v) * k * .6);
    const rest = Math.abs(wanted - shown) < .2 && held.every((v, i) => Math.abs(mouse[i] - v) < .004);
    if (rest) shown = wanted;
    running = rest ? 0 : requestAnimationFrame(step); draw();
  }
  const wake = () => { if (!running && film.classList.contains("film-on")) { last = performance.now(); running = requestAnimationFrame(step); } };
  function setUp() {
    const on = !calm.matches; film.classList.toggle("film-on", on);
    for (const { id, shot, mark } of targets) {
      (on ? shot : mark).removeAttribute("id"); (on ? mark : shot).id = id;
      if (on) film.append(mark); else mark.remove();
    }
    cancelAnimationFrame(running); running = 0;
    if (!on) { shots.forEach(s => { s.removeAttribute("style"); s.inert = false; }); pictures.forEach(p => p && p.el.removeAttribute("style")); return; }
    vw = film.clientWidth; vh = $(".stage").offsetHeight;
    for (const p of pictures) if (p) { p.el.style.width = `${vw}px`; p.el.style.height = `${vw / RATIO}px`; }
    shown = Math.min(scrollY, LAST * vh); draw();
  }
  setUp();
  addEventListener("resize", setUp); calm.addEventListener("change", setUp); addEventListener("scroll", wake, { passive: true });
  if (matchMedia("(hover: hover)").matches) addEventListener("pointermove", e => {
    if (scrollY > vh) return;
    mouse = [e.clientX / vw * 2 - 1, e.clientY / vh * 2 - 1]; wake();
  }, { passive: true });
  new IntersectionObserver(([e]) => $$(".mist").forEach(m => { m.style.animationPlayState = e.isIntersecting ? "" : "paused"; })).observe(film);

  // ---- play: the page scrolls itself, and any touch of the reader takes over ----
  const stop = $(".stop"); let playing = 0;
  function halt() { cancelAnimationFrame(playing); playing = 0; stop.hidden = true; }
  $("#play").addEventListener("click", e => {
    if (calm.matches) return;
    e.preventDefault(); if (playing) return;
    let before = performance.now(), y = scrollY; stop.hidden = false; stop.focus({ preventScroll: true });
    const roll = now => {
      const end = (STARTS[4] + .1) * vh, at = y / vh; // the first dissolve runs faster, the shots take their time
      y = Math.min(end, y + Math.min(now - before, 50) / 1000 * vh * (at < 1 ? .4 : .15)); before = now; scrollTo(0, y);
      if (y < end) playing = requestAnimationFrame(roll); else { halt(); $("#swing").focus({ preventScroll: true }); }
    };
    playing = requestAnimationFrame(roll);
  });
  stop.addEventListener("click", halt);
  for (const type of ["wheel", "touchstart", "keydown"]) addEventListener(type, () => { if (playing) halt(); }, { passive: true });

  // ---- the strike works once, like in the story ----
  const swing = $("#swing"), said = $("#said"); swing.hidden = false;
  swing.addEventListener("click", () => {
    $(".strike").classList.add("struck"); swing.hidden = true;
    said.textContent = "The strike is used up. And it woke the knight who once owned this sword.";
  });

  // ---- how long until the next episode, by the reader's own calendar ----
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const days = $$(".episodes time").map(t => { const [y, m, d] = t.dateTime.split("-"); return Math.round((new Date(y, m - 1, d) - today) / 864e5); });
  const n = days.findIndex(d => d >= 0), when = days[n] === 0 ? "today" : days[n] === 1 ? "tomorrow" : `in ${days[n]} days`;
  $("#next").textContent = n < 0 ? "All twelve episodes are out." : `Episode ${n + 1} comes ${when}.`;
})();
