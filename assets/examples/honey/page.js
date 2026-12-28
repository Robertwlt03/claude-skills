const GOODS = {
  orchard: { name: "Orchard", price: 9 },
  may: { name: "May Field", price: 9 },
  lime: { name: "Lime Avenue", price: 9 },
  heather: { name: "Heather", price: 11 },
  box: { name: "Box with all four", price: 34 },
};
const SINGLES = ["orchard", "may", "lime", "heather"];
const DELIVERY = 4.5, FREE_FROM = 40, MOST = 99, KEY = "four-fields-basket";

const one = (selector, from = document) => from.querySelector(selector);
const all = (selector, from = document) => [...from.querySelectorAll(selector)];
const make = (tag, props = {}, ...children) => {
  const element = Object.assign(document.createElement(tag), props);
  element.append(...children);
  return element;
};
const pounds = (sum) => "£" + (Number.isInteger(sum) ? sum : sum.toFixed(2));

const whole = (value) => Math.min(MOST, Math.max(0, Math.floor(Number(value)) || 0));
const basket = Object.fromEntries(Object.keys(GOODS).map((id) => [id, 0]));
try { // a reload keeps the basket; without storage it simply starts empty
  const saved = JSON.parse(sessionStorage.getItem(KEY)) ?? {};
  for (const id in basket) basket[id] = whole(saved[id]);
} catch { /* start empty */ }

function totals() {
  const lines = Object.keys(GOODS).filter((id) => basket[id])
    .map((id) => ({ id, name: GOODS[id].name, count: basket[id], cost: basket[id] * GOODS[id].price }));
  const goods = lines.reduce((sum, line) => sum + line.cost, 0);
  const delivery = goods >= FREE_FROM ? 0 : DELIVERY;
  return { lines, goods, delivery, total: goods + delivery, count: lines.reduce((sum, line) => sum + line.count, 0) };
}

function change(id, count) {
  basket[id] = whole(count);
  try { sessionStorage.setItem(KEY, JSON.stringify(basket)); } catch { /* not kept */ }
  update();
  const { count: sum, goods } = totals();
  one("[data-status]").textContent = sum ? `${GOODS[id].name}: ${basket[id]}. Basket: ${pounds(goods)}.` : "The basket is empty.";
}

/** Minus, number, plus for one honey. gone() runs when the last one was taken out. */
function stepper(id, gone) {
  const button = (sign, word, by) => {
    const element = make("button", { type: "button", textContent: sign, ariaLabel: `${word}: ${GOODS[id].name}` });
    element.addEventListener("click", () => {
      change(id, basket[id] + by);
      if (!basket[id]) gone();
    });
    return element;
  };
  return make("div", { className: "stepper" },
    button("−", "One less", -1), make("span", { className: "stepper__count" }), button("+", "One more", 1));
}

// the Add button and the stepper share one place, so nothing on the page moves
const adders = all("[data-add]").map((place) => {
  const id = place.dataset.add;
  const add = make("button", { type: "button", className: "button button--quiet", textContent: "Add", ariaLabel: `Add: ${GOODS[id].name}` });
  const steps = stepper(id, () => add.focus());
  add.addEventListener("click", () => {
    change(id, 1);
    steps.lastElementChild.focus({ preventScroll: true });
  });
  place.replaceChildren(add, steps);
  return { id, place, add, steps };
});

// the drawer shows what was chosen, the order shows every honey
const lists = all("[data-lines]").map((place) => {
  const every = place.dataset.lines === "all";
  const rows = Object.fromEntries(Object.keys(GOODS).map((id) => {
    const cost = make("span", { className: "line__cost" });
    const row = make("li", { className: "line" },
      make("img", { src: `img/${id}-small.webp`, alt: "", width: id === "box" ? 395 : 197, height: 200 }),
      make("span", { className: "line__name" }, GOODS[id].name, make("small", { textContent: `${pounds(GOODS[id].price)} ${id === "box" ? "a box" : "a jar"}` })),
      stepper(id, () => (every ? one("button:last-child", rows[id].row) : one("li:not([hidden]) button", place) ?? one("[data-close]")).focus()), cost);
    return [id, { row, cost }];
  }));
  const swap = make("button", { type: "button", className: "swap", textContent: "Take one of each as the box and save £4" });
  swap.addEventListener("click", () => {
    for (const id of SINGLES) basket[id] -= 1;
    change("box", basket.box + 1);
    one("button:last-child", rows.box.row).focus();
  });
  const sums = make("dl", { className: "sums" });
  const hint = make("p", { className: "hint" });
  place.append(make("ul", {}, ...Object.values(rows).map(({ row }) => row)), swap, sums, hint);
  return { every, place, rows, swap, sums, hint, empty: one("[data-empty]", place.parentElement) };
});

const sumRows = ({ goods, delivery, total }) => [["Honey", pounds(goods)], ["Delivery", delivery ? pounds(delivery) : "Free"], ["Total", pounds(total)]]
  .map(([name, value]) => make("div", {}, make("dt", { textContent: name }), make("dd", { textContent: value })));

const form = one("[data-form]"), submit = one("[data-submit]"), order = one("[data-order]"), done = one("[data-done]");
const drawer = one("[data-drawer]"), opener = one("[data-open]"), checkout = one("[data-checkout]");

function setSteps(steps, id) {
  one(".stepper__count", steps).textContent = basket[id];
  steps.firstElementChild.disabled = !basket[id];
  steps.lastElementChild.disabled = basket[id] === MOST;
}

function update() {
  const sum = totals();
  for (const { id, place, add, steps } of adders) {
    const filled = basket[id] > 0;
    place.classList.toggle("is-filled", filled);
    add.inert = filled;
    steps.inert = !filled;
    if (filled) setSteps(steps, id); // keeps the old number while the stepper fades out
  }
  for (const { every, place, rows, swap, sums, hint, empty } of lists) {
    if (!every) {
      place.hidden = !sum.count;
      empty.hidden = sum.count > 0;
    }
    sums.hidden = hint.hidden = !sum.count;
    for (const id in rows) {
      rows[id].row.hidden = !every && !basket[id];
      rows[id].cost.textContent = pounds(basket[id] * GOODS[id].price);
      rows[id].cost.classList.toggle("is-zero", !basket[id]);
      setSteps(one(".stepper", rows[id].row), id);
    }
    swap.hidden = !SINGLES.every((id) => basket[id]) || basket.box === MOST;
    sums.replaceChildren(...sumRows(sum));
    hint.textContent = sum.delivery ? `${pounds(FREE_FROM - sum.goods)} more and delivery is free.` : "";
  }
  const badge = one("[data-count]");
  badge.hidden = !sum.count;
  badge.textContent = sum.count;
  checkout.hidden = !sum.count;
  submit.textContent = sum.count ? `Place the order, ${pounds(sum.total)}` : "Place the order";
  if (sum.count) showError("jars", "");
}

function showError(name, message) {
  const text = one(`[data-error="${name}"]`);
  text.textContent = message;
  text.hidden = !message;
  form.elements[name]?.setAttribute("aria-invalid", String(Boolean(message)));
}

const CHECKS = {
  name: (value) => value ? "" : "Write the name for the parcel.",
  email: (value) => /^\S+@\S+\.\S+$/.test(value) ? "" : "Write a full email address, such as ann@example.org.",
  street: (value) => value ? "" : "Write the street and the town.",
  postcode: (value) => !value ? "Write the postcode."
    : /^[a-z]{1,2}\d[a-z\d]?\s*\d[a-z]{2}$/i.test(value) ? "" : "This is not a UK postcode. It looks like HR8 1AA.",
};
const check = (name) => {
  const message = CHECKS[name](form.elements[name].value.trim());
  showError(name, message);
  return !message;
};
for (const name in CHECKS) {
  const input = form.elements[name], isWrong = () => input.getAttribute("aria-invalid") === "true";
  input.addEventListener("blur", () => { if (input.value || isWrong()) check(name); });
  input.addEventListener("input", () => { if (isWrong()) check(name); });
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (submit.ariaDisabled === "true") return;
  const wrong = Object.keys(CHECKS).filter((name) => !check(name));
  if (!totals().count) {
    showError("jars", "Add at least one jar first.");
    one(".line button:last-child", order).focus();
    return;
  }
  if (wrong.length) {
    form.elements[wrong[0]].focus();
    return;
  }
  submit.ariaDisabled = "true";
  submit.textContent = "Placing the order…";
  const sum = totals();
  setTimeout(() => { // stands in for the server: this example page sends nothing
    submit.ariaDisabled = null;
    update();
    one("[data-receipt]").replaceChildren(
      make("ul", {}, ...sum.lines.map((line) => make("li", {}, `${line.count} × ${line.name}`, make("span", { textContent: pounds(line.cost) })))),
      make("dl", { className: "sums" }, ...sumRows(sum)));
    order.hidden = true;
    done.hidden = false;
    one("h3", done).focus({ preventScroll: true });
    one("#order").scrollIntoView();
  }, 900);
});

function backToOrder() {
  done.hidden = true;
  order.hidden = false;
}
one("[data-again]").addEventListener("click", () => {
  backToOrder();
  form.elements.name.focus();
});

opener.addEventListener("click", (event) => {
  event.preventDefault();
  drawer.showModal();
});
opener.role = "button";
opener.addEventListener("keydown", (event) => {
  if (event.key !== " ") return;
  event.preventDefault();
  opener.click();
});
one("[data-close]").addEventListener("click", () => drawer.close());
drawer.addEventListener("click", (event) => { if (event.target === drawer) drawer.close(); });
checkout.addEventListener("click", () => {
  backToOrder();
  drawer.close();
});

const menu = one("#menu");
menu.addEventListener("click", () => { if (menu.matches(":popover-open")) menu.hidePopover(); });

// the menu marks the section that crosses the middle of the window
const links = all("a", menu);
const watcher = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    const link = links.find((item) => item.hash === `#${target.id}`);
    if (isIntersecting) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
  }
}, { rootMargin: "-45% 0px -54% 0px" });
links.forEach((link) => watcher.observe(one(link.hash)));

// the next Thursday by the clock in the UK; an order made on a Thursday leaves a week later
const day = new Date(new Date().toLocaleDateString("en-CA", { timeZone: "Europe/London" }) + "T12:00:00Z");
day.setUTCDate(day.getUTCDate() + ((3 - day.getUTCDay() + 7) % 7) + 1);
one("[data-thursday]").textContent = `Orders leave on Thursdays. The next one is ${day.toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" })}.`;

submit.disabled = false;
update();
