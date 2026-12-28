"use strict";
const $ = (s) => document.querySelector(s);
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

/** Runs `draw` with a value that follows `wanted()` softly, and sleeps once it has arrived. */
function follow(wanted, draw, lag = 90, near = 0.0004) {
  let shown = null, last = 0, busy = false;
  const step = (now) => {
    const goal = wanted();
    const dt = Math.min(now - last, 64);
    last = now;
    shown = shown === null || calm.matches ? goal : shown + (goal - shown) * (1 - Math.exp(-dt / lag));
    if (Math.abs(goal - shown) < near) shown = goal;
    draw(shown);
    busy = shown !== goal;
    if (busy) requestAnimationFrame(step);
  };
  return () => {
    if (busy) return;
    busy = true;
    last = performance.now();
    requestAnimationFrame(step);
  };
}

/* The lamp is switched on once, after the first picture is there. */
{
  const lit = $(".lamp .lit");
  const on = () => setTimeout(() => $(".lamp").classList.add("on"), calm.matches ? 0 : 500);
  lit.decode().then(on, on);
}

/* The film: currentTime follows the scroll. 1400px of scroll for 150 frames. */
{
  const film = $(".film"), video = $(".stage video"), said = $(".said");
  const LEAD = 400, LENGTH = 1400;
  let wake = () => {};
  const start = () => {
    film.classList.add("runs");
    const wanted = () => clamp((LEAD - film.getBoundingClientRect().top) / LENGTH);
    let at = 0;
    const seek = () => {
      const time = at * (video.duration - 0.034);
      if (video.readyState > 0 && !video.seeking && Math.abs(video.currentTime - time) > 0.008) video.currentTime = time;
    };
    wake = follow(wanted, (p) => {
      at = p;
      if (video.duration) seek();
      said.classList.toggle("in", p > 0.56 && film.classList.contains("ready"));
    });
    video.addEventListener("seeked", () => { film.classList.add("ready"); wake(); if (Math.abs(video.currentTime - at * (video.duration - 0.034)) > 0.02) seek(); });
    video.addEventListener("loadeddata", async () => {
      // iOS paints no frame before the first play
      try { await video.play(); } catch { /* the start picture stays until a frame is there */ }
      video.pause();
      video.currentTime = Math.max(0.001, at * (video.duration - 0.034));
    }, { once: true });
    new IntersectionObserver((seen, watch) => {
      if (!seen.some((e) => e.isIntersecting)) return;
      watch.disconnect();
      video.src = matchMedia("(max-aspect-ratio: 1/1)").matches ? video.dataset.tall : video.dataset.wide;
      video.preload = "auto";
      video.load();
    }, { rootMargin: "120% 0px" }).observe(film);
    // no film: back to the finished still picture
    video.addEventListener("error", () => film.classList.remove("runs", "ready"));
    addEventListener("scroll", () => wake(), { passive: true });
    addEventListener("resize", () => wake());
    wake();
  };
  if (!calm.matches && !navigator.connection?.saveData) start();
}

/* The ring: one value, 0 to 1, evenly spaced to the eye (logarithm of the lumens). */
{
  const LEVELS = [2, 8, 30, 100, 220, 400];
  const input = $("#ring"), view = $(".view"), ring = $(".ring"), knurl = $(".knurl"), mark = $(".mark");
  const place = (lm) => Math.log(lm / 2) / Math.log(200);
  const lumens = (v) => 2 * 200 ** v;
  const hours = (lm) => (120 * 32.27) / (30.27 + lm);
  const said = [[12, "Enough to find the door."], [45, "Dinner."], [160, "A book in bed."], [401, "The small print."]];
  const wanted = () => input.value / 100;
  let layers = [];
  const paint = (v) => {
    const width = ring.clientWidth;
    knurl.style.transform = `translateX(${v * width}px)`;
    mark.style.transform = `translateX(${8 + v * (width - 16)}px)`;
    // each brighter picture lies on the darker one and fades in over it
    layers.forEach((img, i) => { img.style.opacity = i ? clamp((v - place(LEVELS[i - 1])) / (place(LEVELS[i]) - place(LEVELS[i - 1]))) : 1; });
  };
  const wake = follow(wanted, paint, 80);
  const read = () => {
    const v = wanted(), lm = lumens(v), whole = lm > 40 ? Math.round(lm / 5) * 5 : Math.round(lm);
    $("#lm").textContent = whole;
    $("#kelvin").textContent = (Math.round((1800 + 1200 * v) / 10) * 10).toLocaleString("en-US");
    $("#hours").textContent = Math.round(hours(lm));
    $("#use").textContent = said.find(([to]) => lm < to)[1];
    input.setAttribute("aria-valuetext", `${whole} lumens, ${Math.round(hours(lm))} hours`);
    wake();
  };
  input.addEventListener("input", read);
  addEventListener("resize", () => wake());
  read();
  new IntersectionObserver(async (seen, watch) => {
    if (!seen.some((e) => e.isIntersecting)) return;
    watch.disconnect();
    const made = LEVELS.map((lm) => Object.assign(new Image(), { src: `img/level-${lm}.webp`, alt: "" }));
    try { await Promise.all(made.map((img) => img.decode())); } catch { return; } // the still picture stays
    view.append(...made);
    layers = made;
    paint(wanted());
  }, { rootMargin: "100% 0px" }).observe(view);
}

/* The bar marks the section in view. */
{
  const links = [...document.querySelectorAll(".bar nav a")];
  const watch = new IntersectionObserver((seen) => seen.forEach((e) => {
    const link = links.find((a) => a.hash === `#${e.target.id}`);
    if (e.isIntersecting) link.setAttribute("aria-current", "true"); else link.removeAttribute("aria-current");
  }), { rootMargin: "-50% 0px" });
  links.forEach((a) => watch.observe($(a.hash)));
}

/* Buying: an example page, so the answer says that nothing was sent. */
{
  const form = $(".buy form"), done = $(".done");
  form.addEventListener("change", () => { $("#which").textContent = form.finish.value; done.textContent = ""; });
  form.addEventListener("submit", (e) => { e.preventDefault(); done.textContent = "This is an example page. Nothing was ordered or sent."; });
}
