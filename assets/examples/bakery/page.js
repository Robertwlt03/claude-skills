// Opening hours by weekday (0 = Sunday), in hours. The table in index.html says the same.
const HOURS = { 0: [7.5, 11], 2: [6.5, 13], 3: [6.5, 13], 4: [6.5, 13], 5: [6.5, 13], 6: [6.5, 13] };
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const LAST_ORDER = 18, MOST = 20;
const $ = (selector) => document.querySelector(selector);
const clock = (h) => `${Math.floor(h)}:${String((h % 1) * 60).padStart(2, "0")}`;
const plus = (date, days) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
const written = (date) => date.toLocaleDateString("en-US", { day: "numeric", month: "long" });
const euros = (value) => `€${value.toFixed(2)}`;
/** The time in Freiburg, wherever the visitor is. */
const berlin = () => new Date(new Date().toLocaleString("en-US", { timeZone: "Europe/Berlin" }));
const hourOf = (date) => date.getHours() + date.getMinutes() / 60;
/** Orders for a day close at 18:00 the day before. */
const stillOpenFor = (date, now) => now < new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1, LAST_ORDER);
function pickupDays(now, count) {
  const days = [];
  for (let n = 1; days.length < count; n++) {
    const date = plus(now, n);
    if (HOURS[date.getDay()] && stillOpenFor(date, now)) days.push(date);
  }
  return days;
}

/* ---- light: starts when all layers are there, so nothing pops in while it moves */
{
  const rise = () => document.documentElement.classList.add("sunrise");
  Promise.all([...document.querySelectorAll(".stage img")].map((image) => image.decode().catch(() => {}))).then(rise);
  setTimeout(rise, 4000);
}

/* ---- menu */
{
  const top = $(".top"), links = [...document.querySelectorAll(".top nav a")];
  // clear over the wall, on plaster as soon as the page moves; the name joins it when the large one is gone
  const settle = () => top.classList.toggle("solid", scrollY > 8);
  addEventListener("scroll", settle, { passive: true });
  settle();
  new IntersectionObserver(([name]) => top.classList.toggle("named", !name.isIntersecting), { rootMargin: "-72px 0px 0px" }).observe($("#title"));
  const here = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      const link = links.find(({ hash }) => hash === `#${target.id}`);
      if (isIntersecting) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    }
  }, { rootMargin: "-40% 0px -59%" });
  for (const { hash } of links) here.observe($(hash));
}

/* ---- today */
function tellToday() {
  const now = berlin(), hour = hourOf(now), today = now.getDay(), open = HOURS[today];
  let text;
  if (open && hour < open[0]) text = `Opens today at ${clock(open[0])}, until ${clock(open[1])}.`;
  else if (open && hour < open[1]) text = `Open until ${clock(open[1])} today.`;
  else {
    let n = 1;
    while (!HOURS[plus(now, n).getDay()]) n++;
    const next = plus(now, n).getDay();
    text = `Closed now. Open ${n === 1 ? "tomorrow" : `on ${DAYS[next]}`} ${HOURS[next].map(clock).join("\u00a0to\u00a0")}.`;
  }
  if ($("#now").textContent !== text) $("#now").textContent = text;
  for (const row of document.querySelectorAll("[data-weekday]")) row.classList.toggle("today", +row.dataset.weekday === today);

  const [pickup] = pickupDays(now, 1), tomorrow = plus(now, 1).getTime() === pickup.getTime();
  $("#go").textContent = `Order for ${tomorrow ? "tomorrow" : DAYS[pickup.getDay()]}`;
  const started = DAYS[plus(pickup, -2).getDay()];
  $("#started").textContent = `The loaf you pick up on ${DAYS[pickup.getDay()]} ${plus(pickup, -2) > now ? "is" : "was"} started on ${started}.`;
  document.querySelectorAll(".dough [data-day]").forEach((name, i) => { name.textContent = DAYS[plus(pickup, i - 2).getDay()]; });
}
tellToday();
setInterval(tellToday, 30000);

/* ---- the order */
{
  const form = $("#form"), done = $("#done"), submit = form.querySelector("[type=submit]"), deadline = $("#deadline");
  const breads = [...form.querySelectorAll(".row")].map((row) => ({ row, input: row.querySelector("input"), price: +row.dataset.price }));
  const braid = breads.find(({ row }) => "saturday" in row.dataset);
  let day;
  const amount = ({ input }) => (input.disabled ? 0 : Math.min(MOST, Math.max(0, Math.floor(+input.value) || 0)));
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
    let pieces = 0;
    for (const bread of breads) {
      const [less, more] = bread.row.querySelectorAll("button"), n = amount(bread);
      pieces += n;
      less.disabled = !n;
      more.disabled = n >= MOST;
      const add = $(`[data-add="${bread.input.id}"]`);
      add.textContent = n ? `${n} in your order${bread === braid ? ", for Saturday" : ""}` : "Add to order";
      add.classList.toggle("is-added", !!n);
      add.setAttribute("aria-label", n ? `${n} in your order${bread === braid ? ", for Saturday" : ""}: ${bread.input.name}. Add one more` : `Add to order: ${bread.input.name}`);
    }
    if (pieces) complain("breads", null, "");
    const count = $("[data-count]");
    count.hidden = !pieces;
    count.textContent = pieces;
  };
  const choose = (date, note = "") => {
    const before = plus(date, -1), soon = before.toDateString() === berlin().toDateString(), off = date.getDay() !== 6;
    const dropped = off && amount(braid) ? " The nut braid is off your list: we bake it on Saturday only." : "";
    day = date;
    deadline.textContent = `${note}Order by ${soon ? "today" : `${DAYS[before.getDay()]}, ${written(before)}`}, 18:00. Pick up between ${HOURS[date.getDay()].map(clock).join("\u00a0and\u00a0")}.${dropped}`;
    if (off) braid.input.value = 0;
    braid.input.disabled = off;
    refresh();
  };
  const offerDays = () => {
    $(".days__row").replaceChildren(...pickupDays(berlin(), 6).map((date, i) => {
      const label = Object.assign(document.createElement("label"), { className: "day" });
      const input = Object.assign(document.createElement("input"), { type: "radio", name: "day", defaultChecked: !i });
      const small = Object.assign(document.createElement("small"), { textContent: date.toLocaleDateString("en-US", { day: "numeric", month: "short" }) });
      input.pickup = date;
      input.addEventListener("change", () => choose(date));
      label.append(input, DAYS[date.getDay()], small);
      return label;
    }));
    choose(form.querySelector("[name=day]:checked").pickup);
  };
  const pickSaturday = () => {
    const input = [...form.querySelectorAll("[name=day]")].find(({ pickup }) => pickup.getDay() === 6);
    input.checked = true;
    choose(input.pickup, "Pickup is now on Saturday, for the nut braid. ");
  };
  const change = (bread, step) => {
    if (bread.input.disabled) pickSaturday();
    bread.input.value = Math.min(MOST, amount(bread) + step);
    refresh();
  };
  for (const bread of breads) {
    for (const [sign, step, where] of [["−", -1, "prepend"], ["+", 1, "append"]]) {
      const button = Object.assign(document.createElement("button"), { type: "button", textContent: sign });
      button.setAttribute("aria-label", `${step > 0 ? "One more" : "One less"}: ${bread.input.name}`);
      button.addEventListener("click", () => {
        change(bread, step);
        if (button.disabled) bread.input.focus();
      });
      bread.input.parentElement[where](button);
    }
    bread.input.addEventListener("input", refresh);
    bread.input.addEventListener("change", () => { bread.input.value = amount(bread); });
    $(`[data-add="${bread.input.id}"]`).addEventListener("click", () => change(bread, 1));
  }
  offerDays();
  $("#days").hidden = false;
  submit.disabled = false;

  const check = {
    name: (field) => complain("name", field, field.value.trim() ? "" : "Please write your name."),
    phone: (field) => complain("phone", field, field.value.replace(/\D/g, "").length >= 6 ? "" : "Please write a phone number with at least 6 digits."),
  };
  for (const id of ["name", "phone"]) $(`#${id}`).addEventListener("input", ({ target }) => target.getAttribute("aria-invalid") === "true" && check[id](target));
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!stillOpenFor(day, berlin())) { // the page was open past 18:00
      const missed = DAYS[day.getDay()];
      offerDays();
      deadline.textContent = `Orders for ${missed} closed at 18:00. ${deadline.textContent}`;
      return form.querySelector("[name=day]:checked").focus();
    }
    const wrong = [complain("breads", null, total() ? "" : "Please choose at least one bread."), check.name($("#name")), check.phone($("#phone"))].filter(Boolean);
    if (wrong.length) return wrong[0].focus();
    submit.disabled = true;
    submit.textContent = "Sending the order …";
    $("#mail").textContent = [`Pickup on ${DAYS[day.getDay()]}, ${written(day)}`,
      ...breads.filter(amount).map((bread) => `${amount(bread)} × ${bread.input.name}, ${euros(amount(bread) * bread.price)}`),
      `Total ${euros(total())}`, `${$("#name").value.trim()}, ${$("#phone").value.trim()}`].join("\n");
    setTimeout(() => { // an example page: this wait stands in for the server
      form.hidden = true;
      done.hidden = false;
      done.focus({ preventScroll: true });
      done.scrollIntoView({ block: "center" });
    }, 700);
  });
  $("#again").addEventListener("click", () => {
    form.reset();
    offerDays();
    submit.disabled = false;
    submit.textContent = "Send the order";
    done.hidden = true;
    form.hidden = false;
    breads[0].input.focus();
  });
}
