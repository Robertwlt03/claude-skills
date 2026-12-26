// Opening hours by weekday (0 = Sunday), in hours. The list in index.html says the same.
const HOURS = { 0: [7.5, 11], 2: [6.5, 13], 3: [6.5, 13], 4: [6.5, 13], 5: [6.5, 13], 6: [6.5, 13] };
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const LAST_ORDER = 18;
const $ = (selector) => document.querySelector(selector);
const clock = (h) => `${Math.floor(h)}:${String((h % 1) * 60).padStart(2, "0")}`;
const plus = (date, days) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
const written = (date) => date.toLocaleDateString("en-GB", { day: "numeric", month: "long" });
// the time in Freiburg, wherever the visitor is
const now = new Date(new Date().toLocaleString("en-US", { timeZone: "Europe/Berlin" }));
const hour = now.getHours() + now.getMinutes() / 60, today = now.getDay();

/* ---- open or closed */
{
  const open = HOURS[today];
  let text;
  if (open && hour < open[0]) text = `We open today at ${clock(open[0])} and close at ${clock(open[1])}.`;
  else if (open && hour < open[1]) text = `Open now, today until ${clock(open[1])}.`;
  else {
    let n = 1;
    while (!HOURS[plus(now, n).getDay()]) n++;
    const next = plus(now, n).getDay();
    text = `Closed now. We open again ${n === 1 ? "tomorrow" : `on ${DAYS[next]}`}, ${clock(HOURS[next][0])} to ${clock(HOURS[next][1])}.`;
  }
  $("#now").textContent = text;
  $(`[data-day="${today}"]`).classList.add("today");
  let n = 0;
  while (plus(now, n).getDay() !== 6 || n === 0 || (n === 1 && hour >= LAST_ORDER)) n++;
  const saturday = plus(now, n);
  $("#saturday").textContent = `Next to order for ${written(saturday)}. Tell us by 18:00 on Friday, ${written(plus(saturday, -1))}.`;
}

/* ---- the order */
{
  const form = $("#form"), done = $("#done"), submit = form.querySelector("[type=submit]");
  const breads = [...form.querySelectorAll(".bread")].map((row) => ({ row, input: row.querySelector("input"), price: +row.dataset.price }));
  let day;
  const amount = ({ input }) => (input.disabled ? 0 : Math.min(20, Math.max(0, Math.floor(+input.value) || 0)));
  const euros = (value) => `${value.toFixed(2)} euros`;
  const total = () => breads.reduce((sum, bread) => sum + amount(bread) * bread.price, 0);
  const complain = (id, field, text) => {
    const line = $(`#e-${id}`);
    line.hidden = !text;
    line.textContent = text;
    field?.setAttribute("aria-invalid", String(!!text));
    return text ? field ?? breads[0].input : null;
  };
  const refresh = () => {
    $("#total").textContent = euros(total());
    for (const bread of breads) {
      const [less, more] = bread.row.querySelectorAll("button");
      less.disabled = bread.input.disabled || !amount(bread);
      more.disabled = amount(bread) >= 20;
    }
    if (total()) complain("breads", null, "");
  };
  for (const bread of breads) {
    for (const [sign, step, where] of [["−", -1, "prepend"], ["+", 1, "append"]]) {
      const button = Object.assign(document.createElement("button"), { type: "button", textContent: sign });
      button.setAttribute("aria-label", `${step > 0 ? "One more" : "One less"}: ${bread.input.name}`);
      button.addEventListener("click", () => {
        if (bread.input.disabled) pickSaturday();
        bread.input.value = amount(bread) + step;
        refresh();
        if (button.disabled) bread.input.focus();
      });
      bread.input.parentElement[where](button);
    }
    bread.input.addEventListener("input", refresh);
    bread.input.addEventListener("change", () => { bread.input.value = amount(bread); });
  }
  let pickSaturday;
  const choose = (date) => {
    day = date;
    const before = plus(date, -1), soon = before.toDateString() === now.toDateString();
    $("#deadline").textContent = `Order by ${soon ? "today" : `${DAYS[before.getDay()]}, ${written(before)}`}, 18:00. Pick up between ${HOURS[date.getDay()].map(clock).join(" and ")}.`;
    const braid = breads.find(({ row }) => "saturday" in row.dataset), off = date.getDay() !== 6;
    if (off && amount(braid)) $("#deadline").textContent += " The nut braid is off your list: we bake it on Saturday only.";
    if (off) braid.input.value = 0;
    braid.input.disabled = off;
    refresh();
  };
  for (let n = hour < LAST_ORDER ? 1 : 2, shown = 0; shown < 6; n++) {
    const date = plus(now, n);
    if (!HOURS[date.getDay()]) continue;
    const label = Object.assign(document.createElement("label"), { className: "day" });
    const input = Object.assign(document.createElement("input"), { type: "radio", name: "day", defaultChecked: !shown });
    const small = Object.assign(document.createElement("small"), { textContent: date.toLocaleDateString("en-GB", { day: "numeric", month: "short" }) });
    input.addEventListener("change", () => choose(date));
    if (date.getDay() === 6) pickSaturday = () => {
      input.checked = true;
      choose(date);
      $("#deadline").textContent = `Pickup is now on Saturday, for the nut braid. ${$("#deadline").textContent}`;
    };
    label.append(input, DAYS[date.getDay()], small);
    $(".days__row").append(label);
    if (!shown++) choose(date);
  }
  $("#days").hidden = false;
  submit.disabled = false;

  const check = {
    name: (field) => complain("name", field, field.value.trim() ? "" : "Please write your name."),
    phone: (field) => complain("phone", field, field.value.replace(/\D/g, "").length >= 6 ? "" : "Please write a phone number with at least 6 digits."),
  };
  for (const id of ["name", "phone"]) $(`#${id}`).addEventListener("input", ({ target }) => target.ariaInvalid === "true" && check[id](target));
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const wrong = [complain("breads", null, total() ? "" : "Please choose at least one bread."), check.name($("#name")), check.phone($("#phone"))].filter(Boolean);
    if (wrong.length) return wrong[0].focus();
    submit.disabled = true;
    submit.textContent = "Sending the order …";
    $("#mail").textContent = [`Pickup on ${DAYS[day.getDay()]}, ${written(day)}`, "",
      ...breads.filter(amount).map((bread) => `${amount(bread)} × ${bread.input.name}, ${euros(amount(bread) * bread.price)}`),
      `Total: ${euros(total())}`, "", $("#name").value.trim(), $("#phone").value.trim()].join("\n");
    setTimeout(() => { // an example page: this wait stands in for the server
      $("#bag").replaceChildren(...breads.filter(amount).map((bread) => {
        const item = document.createElement("li"), picture = bread.row.querySelector("img").cloneNode();
        picture.loading = "eager";
        item.append(picture, `${amount(bread)} × ${bread.input.name}`);
        return item;
      }));
      form.hidden = $(".order__head").hidden = true;
      done.hidden = false;
      done.focus({ preventScroll: true });
      done.scrollIntoView({ block: "center" });
      window.ScrollTrigger?.refresh();
    }, 900);
  });
  $("#again").addEventListener("click", () => {
    form.reset();
    form.querySelector("[name=day]").dispatchEvent(new Event("change"));
    submit.disabled = false;
    submit.textContent = "Send the order";
    done.hidden = true;
    form.hidden = $(".order__head").hidden = false;
    breads[0].input.focus();
    window.ScrollTrigger?.refresh();
  });
}

/* ---- the paving */
if (window.gsap && window.ScrollTrigger && window.createMosaic) {
  gsap.registerPlugin(ScrollTrigger);
  gsap.matchMedia().add({
    wide: "(prefers-reduced-motion: no-preference) and (min-aspect-ratio: 1/1)",
    tall: "(prefers-reduced-motion: no-preference) and (max-aspect-ratio: 1/1)",
  }, ({ conditions: { tall } }) => lay(tall ? "tall" : "wide"));
}

function lay(kind) {
  const OVER = 120;               // spare picture above and below the window, for fast scrolling
  const sections = [...document.querySelectorAll(".scene")], root = document.documentElement;
  const paving = Object.assign(document.createElement("div"), { className: "paving" });
  const canvas = document.createElement("canvas");
  const done = sections.map((_, i) => ({ value: i ? 0 : 1 }));
  const pointer = { x: -999, y: -999, press: 0 };
  let mosaic, detail, last = "", slow = 0, before = 0, beat = 17, alive = true;
  canvas.ariaHidden = "true"; // the finished pictures keep their descriptions
  paving.append(canvas);

  const size = () => {
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    const scale = Math.min(detail, Math.sqrt(2.8e6 / (w * h)));
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    last = "";
  };
  const frame = () => {
    const at = performance.now(), delta = at - before;
    before = at;
    const ratio = canvas.width / canvas.clientWidth, y = Math.round(scrollY * ratio) / ratio;
    const state = [y, ...done.map((d) => d.value.toFixed(4)), pointer.x.toFixed(1), pointer.y.toFixed(1), pointer.press.toFixed(3)].join();
    if (state === last) { // at rest: learn how often this screen shows a picture at all
      if (delta < 60) beat += (delta - beat) * .1;
      return;
    }
    last = state;
    canvas.style.transform = `translateY(${y - OVER}px)`;
    const unit = sections[0].offsetHeight * ratio / STONES[kind].h;
    mosaic.draw({ unit, left: (canvas.width - STONES[kind].w * unit) / 2, tops: sections.map((s) => (s.offsetTop - y + OVER) * ratio),
      done: done.map((d) => d.value), viewTop: OVER * ratio, screen: [canvas.width, innerHeight * ratio],
      pointer: [pointer.x * ratio, (pointer.y + OVER) * ratio], press: pointer.press });
    // a machine that cannot keep up gets fewer pixels, never fewer stones
    slow = delta > beat * 1.6 && delta < 200 ? slow + 1 : Math.max(0, slow - .5);
    if (slow > 12 && detail > .8) { detail *= .8; slow = 0; size(); }
  };
  const move = ({ clientX, clientY, pointerType }) => {
    if (pointerType !== "mouse") return;
    if (!pointer.press) gsap.set(pointer, { x: clientX, y: clientY });
    gsap.to(pointer, { x: clientX, y: clientY, press: 1, duration: .45, ease: "power3.out", overwrite: true });
  };
  const leave = () => gsap.to(pointer, { press: 0, duration: .6, overwrite: true });
  const stop = () => {
    alive = false;
    root.classList.remove("live");
    gsap.ticker.remove(frame);
    removeEventListener("resize", size);
    removeEventListener("pointermove", move);
    root.removeEventListener("pointerleave", leave);
    paving.remove();
  };

  const start = () => {
    if (!alive) return;
    document.body.prepend(paving);
    detail = Math.min(devicePixelRatio, 2);
    size();
    mosaic = createMosaic(canvas, STONES[kind]);
    if (!mosaic) return paving.remove();
    // the row of today is laid in yellow
    const row = (today + 6) % 7, gold = [[.96, .7, .17], [1, .81, .33], [.88, .58, .1]];
    const [first, step] = kind === "wide" ? [262, 88] : [330, 54];
    mosaic.recolor("hours", (s) => Math.round((s.y - first) / step) === row && gold[Math.round(s.x) % 3]);
    sections.forEach((section, i) => i && gsap.to(done[i], { value: 1, ease: "none",
      scrollTrigger: { trigger: section, start: kind === "tall" ? "top 84%" : "top 60%", end: "top 10%", scrub: .5 } }));
    canvas.addEventListener("webglcontextlost", stop);
    addEventListener("resize", size);
    addEventListener("pointermove", move, { passive: true });
    root.addEventListener("pointerleave", leave);
    gsap.ticker.add(frame);
    frame();
    root.classList.add("live");
  };
  if (window.STONES?.[kind]) start();
  else document.head.append(Object.assign(document.createElement("script"), { src: `stones-${kind}.js`, onload: start }));
  return stop;
}
