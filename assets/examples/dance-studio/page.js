// Studio Offbeat: the powder of the jump, the counts you can hear, the spotlight, the leap, the form.
(() => {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const calm = matchMedia("(prefers-reduced-motion: reduce)");

  // ---- powder: every grain starts where the photograph has powder, scrolling lets it fly ----
  const stage = $(".hero__stage"), canvas = $(".dust"), pen = canvas.getContext("2d"), photo = $(".powder");
  const RATIO = 1842 / 1700, HEART = [.5, .5]; // the middle of the jump, in parts of the picture
  let grains = [], flown = 0;
  function sow() { // same sequence every time, so scrolling back looks the same
    let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    grains = Array.from({ length: 2600 }, () => {
      const angle = Math.PI * (.02 + rnd() * .96), far = .2 + rnd() * .17; // the lower half of a ring, as in the picture
      const x = HEART[0] + Math.cos(angle) * far * 1.02, y = HEART[1] + Math.sin(angle) * far * .52;
      const push = .25 + rnd() * rnd() * 1.6;
      return { x, y, vx: (x - HEART[0]) * push * 2.1, vy: (y - HEART[1]) * push * 1.4 - rnd() * .28, r: .5 + rnd() * rnd() * 2.1, a: .25 + rnd() * .75 };
    });
  }
  function dust() {
    const { clientWidth: w, clientHeight: h } = stage, dpr = Math.min(devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    pen.setTransform(dpr, 0, 0, dpr, 0, 0); pen.clearRect(0, 0, w, h);
    if (!flown) return;
    const size = photo.offsetWidth, left = photo.offsetLeft, top = photo.offsetTop, t = flown, show = Math.min(1, t * 6);
    pen.fillStyle = "#F4F1EC";
    for (const g of grains) {
      const x = left + (g.x + g.vx * t * 1.5) * size, y = top + (g.y + g.vy * t * 1.5 + t * t * .34) * size * RATIO;
      if (x < -4 || x > w + 4 || y > h + 4) continue;
      pen.globalAlpha = g.a * show;
      pen.beginPath(); pen.arc(x, y, g.r * size / 1100, 0, 7); pen.fill();
    }
  }
  sow();
  new ResizeObserver(dust).observe(stage);

  // ---- counts: [number, strength], 0 is a rest ----
  const COUNTS = {
    contemporary: { bpm: 76, beats: [[1, 1], 0, 0, 0, [5, 1], 0, 0, 0], sound: "bow" },
    hiphop: { bpm: 96, beats: [[1, 0], [2, 1], [3, 0], [4, 1], [5, 0], [6, 1], [7, 0], [8, 1]], sound: "drum" },
    salsa: { bpm: 184, beats: [[1, 1], [2, 0], [3, 0], 0, [5, 1], [6, 0], [7, 0], 0], sound: "wood" },
    ballet: { bpm: 132, beats: [[1, 1], [2, 0], [3, 0], [1, 1], [2, 0], [3, 0]], sound: "string" },
    kids: { bpm: 200, beats: [[1, 1], 0, [2, 1], 0, [3, 0], [4, 0], [5, 1], 0], sound: "clap" }
  };
  let audio, playing;
  function tone(at, { type = "sine", from, to = from, long, loud, attack = .004 }) {
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(to, at + long);
    g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(loud, at + attack); g.gain.exponentialRampToValueAtTime(.0001, at + long);
    o.connect(g).connect(audio.destination); o.start(at); o.stop(at + long + .02);
  }
  function noise(at, pitch, long, loud) {
    const length = Math.ceil(audio.sampleRate * long), buffer = audio.createBuffer(1, length, audio.sampleRate), data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
    const source = audio.createBufferSource(), filter = audio.createBiquadFilter(), g = audio.createGain();
    source.buffer = buffer; filter.type = "bandpass"; filter.frequency.value = pitch; g.gain.value = loud;
    source.connect(filter).connect(g).connect(audio.destination); source.start(at);
  }
  const SOUNDS = {
    bow: (at, s, n) => [1, 1.5, 2.01].forEach(k => tone(at, { type: "triangle", from: (n === 1 ? 147 : 131) * k, long: 2.6, loud: .12, attack: .5 })),
    drum: (at, s) => s ? noise(at, 1900, .2, 1.1) : tone(at, { from: 150, to: 42, long: .32, loud: .8 }),
    wood: (at, s) => tone(at, { type: "triangle", from: s ? 1250 : 930, to: s ? 1180 : 880, long: .09, loud: .45 }),
    string: (at, s, n) => (s ? [196] : n === 2 ? [294, 392] : [294, 370]).forEach(f => tone(at, { type: "triangle", from: f, long: s ? .7 : .28, loud: s ? .3 : .13 })),
    clap: (at, s) => [0, .012, .024].forEach(d => noise(at + d, s ? 1300 : 2300, .11, s ? .9 : .45))
  };
  function stop() {
    if (!playing) return;
    clearTimeout(playing.timer); playing.button.setAttribute("aria-pressed", "false");
    playing.beats.forEach(b => b.classList.remove("now")); playing.letters.forEach(l => { l.style.fontStretch = ""; });
    playing = null;
  }
  function beat(run) {
    if (playing !== run) return;
    const { beats, sound, bpm } = run.count, i = run.step++ % beats.length, hit = beats[i];
    run.beats.forEach((b, n) => b.classList.toggle("now", n === i && Boolean(hit)));
    if (hit) {
      SOUNDS[sound](audio.currentTime + .02, hit[1], hit[0]);
      if (!calm.matches && window.gsap) { // the letter on the beat opens wide, the rest of the word gives way
        const n = run.hits++ % run.letters.length;
        run.letters.forEach((l, k) => gsap.to(l, { fontStretch: k === n ? "128%" : "62%", duration: k === n ? .09 : .16, ease: "power2.out", overwrite: true }));
      }
    }
    run.timer = setTimeout(beat, 60000 / bpm, run);
  }
  $$(".class").forEach(row => {
    const count = COUNTS[row.id], button = $(".hear", row), name = $(".class__name", row);
    const beats = count.beats.map(b => { const s = document.createElement("span"); s.textContent = b ? b[0] : ""; s.className = !b ? "rest" : b[1] ? "strong" : ""; return s; });
    $(".count", row).append(...beats);
    button.hidden = !window.AudioContext;
    button.addEventListener("click", () => {
      const again = playing?.button !== button;
      stop(); if (!again) return;
      audio ||= new AudioContext(); audio.resume();
      if (!name.children.length) { // letters for the eye, the whole word for a screen reader
        const word = name.textContent; name.textContent = "";
        const whole = Object.assign(document.createElement("span"), { className: "unseen", textContent: word });
        const split = document.createElement("span"); split.setAttribute("aria-hidden", "true");
        split.append(...[...word].map(l => Object.assign(document.createElement("span"), { textContent: l }))); name.append(whole, split);
      }
      button.setAttribute("aria-pressed", "true");
      playing = { button, count, beats, letters: $$("[aria-hidden] span", name), step: 0, hits: 0 };
      beat(playing);
    });
  });
  document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); });

  // ---- the spotlight follows the pointer ----
  const june = $(".june__stage"), light = $(".light");
  const shine = (x, y) => { june.style.setProperty("--x", x); june.style.setProperty("--y", y); };
  june.addEventListener("pointermove", e => { if (e.pointerType !== "mouse") return; const box = light.getBoundingClientRect(); shine(`${e.clientX - box.left}px`, `${e.clientY - box.top}px`); });

  // ---- scrolling ----
  if (window.gsap && window.ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);
    gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
      const state = { t: 0 };
      gsap.timeline({ defaults: { ease: "none", duration: 1 }, scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom bottom", scrub: .4 } })
        .to(state, { t: 1, onUpdate: () => { flown = state.t; dust(); } }, 0)
        .to(".powder", { scale: 1.5, opacity: 0, transformOrigin: "50% 50%", duration: .75 }, 0)
        .to(".dancer", { yPercent: -7, scale: 1.05, transformOrigin: "50% 40%" }, 0)
        .to(".word span:first-child", { xPercent: -5 }, 0)
        .to(".word span:last-child", { xPercent: 4 }, 0);
      gsap.fromTo(".hall__stage img", { scale: 1.16, transformOrigin: "50% 60%" }, { scale: 1, ease: "none", scrollTrigger: { trigger: ".hall__stage", start: "top bottom", end: "bottom top", scrub: true } });
      gsap.fromTo(june, { "--x": "8%", "--y": "20%" }, { "--x": "84%", "--y": "78%", ease: "none", scrollTrigger: { trigger: june, start: "top 60%", end: "bottom 60%", scrub: .6 } });

      const leap = $(".leap"), last = $("img", leap), echoes = [1, 2, 3].map(() => { const copy = last.cloneNode(); leap.prepend(copy); return copy; });
      const jump = gsap.timeline({ defaults: { duration: 1 }, scrollTrigger: { trigger: leap, start: "top 85%", end: "bottom 78%", scrub: .5 } });
      [last, ...echoes].forEach((picture, i) => { // one jump, seen four times, as on an old motion photograph
        const back = i * 17;
        jump.fromTo(picture, { x: "-95vw", opacity: i ? .3 - i * .06 : 1 }, { x: `${-back}vw`, ease: "power1.out" }, 0)
          .fromTo(picture, { y: "16vw", rotation: -9 }, { y: "-2vw", rotation: -2 - i, ease: "sine.out", duration: .62 }, 0)
          .to(picture, { y: `${i * 2.5}vw`, rotation: -i * 3, ease: "sine.in", duration: .38 }, .62);
        if (i) jump.to(picture, { opacity: 0, duration: .3 }, .7);
      });
      return () => { echoes.forEach(e => e.remove()); flown = 0; dust(); };
    });
  }

  // ---- the form ----
  const form = $("#signup"), done = $(".done"), pick = $("#f-class"), age = $("#field-age");
  const RULES = {
    name: v => v ? "" : "Please enter your name.",
    age: v => age.hidden || (/^\d+$/.test(v) && +v >= 5 && +v < 18) ? "" : /^\d+$/.test(v) && +v < 5 ? "The kids class starts at 5." : "Please enter the age as a number.",
    email: v => /^\S+@\S+\.\S+$/.test(v) ? "" : "Please enter your email, our answer goes there."
  };
  const fields = Object.keys(RULES).map(n => form.elements[n]);
  function check(field) {
    const text = RULES[field.name](field.value.trim()), note = $(`#${field.id}-wrong`);
    field.setAttribute("aria-invalid", Boolean(text)); note.textContent = text; note.hidden = !text;
    return !text;
  }
  function choose() { age.hidden = !pick.value.startsWith("kids"); form.elements.age.required = !age.hidden; }
  function reopen() { form.hidden = false; done.hidden = true; }
  fields.forEach(f => f.addEventListener("input", () => { if (f.getAttribute("aria-invalid") === "true") check(f); }));
  pick.addEventListener("change", choose);
  $$("[data-slot]").forEach(a => a.addEventListener("click", () => { reopen(); pick.value = a.dataset.slot; choose(); }));
  form.addEventListener("submit", e => {
    e.preventDefault();
    const wrong = fields.filter(f => !check(f)); if (wrong.length) { wrong[0].focus(); return; }
    $(".done__what").textContent = `${pick.selectedOptions[0].textContent}, for ${form.elements.name.value.trim()}. The studio would answer to ${form.elements.email.value.trim()} within a day.`;
    form.hidden = true; done.hidden = false; done.focus({ preventScroll: true });
  });
  $("button", done).addEventListener("click", () => { const slot = pick.value; form.reset(); pick.value = slot; reopen(); pick.focus(); });
  choose();
})();
