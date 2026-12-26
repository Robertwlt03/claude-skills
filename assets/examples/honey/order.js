const HONEYS = { orchard: ["Orchard", 9], may: ["May Field", 9], lime: ["Lime Avenue", 9], heather: ["Heather", 11], box: ["Box with all four", 34] };
const SINGLES = ["orchard", "may", "lime", "heather"];
const DELIVERY = 4.5, FREE_FROM = 40, MOST = 12;

const one = (selector) => document.querySelector(selector);
const form = one("[data-form]"), submit = one("[data-submit]"), swap = one("[data-swap]"), done = one("[data-done]");
const pounds = (sum) => "£" + (Number.isInteger(sum) ? sum : sum.toFixed(2));
const jars = (count) => `${count} ${count === 1 ? "jar" : "jars"}`;
const quantity = (id) => Math.min(MOST, Math.max(0, Math.floor(Number(form.elements[id].value)) || 0));

function totals() {
  const lines = Object.keys(HONEYS).map((id) => ({ id, name: HONEYS[id][0], count: quantity(id), cost: quantity(id) * HONEYS[id][1] }));
  const goods = lines.reduce((sum, line) => sum + line.cost, 0);
  const count = lines.reduce((sum, line) => sum + line.count * (line.id === "box" ? 4 : 1), 0);
  const delivery = goods >= FREE_FROM ? 0 : DELIVERY;
  return { lines: lines.filter((line) => line.count), goods, count, delivery, total: goods + delivery };
}

function setQuantity(id, value) {
  form.elements[id].value = Math.min(MOST, Math.max(0, value));
  update();
}

function update() {
  const { goods, count, delivery, total } = totals();
  for (const id in HONEYS) {
    const [less, more] = form.elements[id].parentElement.querySelectorAll("button");
    less.disabled = quantity(id) === 0;
    more.disabled = quantity(id) === MOST;
  }
  one("[data-delivery]").textContent = !count ? "Delivery costs £4.50 and is free from £40."
    : delivery ? `${jars(count)} for ${pounds(goods)}, plus £4.50 delivery. ${pounds(FREE_FROM - goods)} more and delivery is free.`
    : `${jars(count)} for ${pounds(goods)}, delivery is free.`;
  swap.hidden = !SINGLES.every(quantity) || quantity("box") === MOST;
  submit.textContent = count ? `Place the order, ${pounds(total)}` : "Place the order";
  const badge = one("[data-count]");
  badge.hidden = !count;
  badge.textContent = count;
  one("[data-yours]").innerHTML = Array.from({ length: count }, (_, i) =>
    `<circle cx="${Math.floor(i / 10) + 0.5}" cy="${(i % 10) + 0.5}" r=".5"/>`).join("");
  one("[data-yours-text]").textContent = count ? `Your order would take ${count} of them.` : "";
  document.querySelectorAll(".label [data-add]").forEach((button) => {
    const id = button.dataset.add;
    button.textContent = quantity(id) ? `${jars(quantity(id))} in your order` : "Add a jar";
    button.setAttribute("aria-label", `${button.textContent}: ${HONEYS[id][0]}`);
  });
  if (count) showError("jars", "");
}

function showError(name, message) {
  const box = one(`[data-error="${name}"]`);
  box.textContent = message;
  box.hidden = !message;
  if (form.elements[name]) form.elements[name].setAttribute("aria-invalid", Boolean(message));
}

const CHECKS = {
  name: (value) => value ? "" : "Write the name for the parcel.",
  email: (value) => /^\S+@\S+\.\S+$/.test(value) ? "" : "Write an email address with an @, such as ann@example.org.",
  street: (value) => value ? "" : "Write the street and town for the parcel.",
  postcode: (value) => !value ? "Write your postcode."
    : /^[a-z]{1,2}\d[a-z\d]?\s*\d[a-z]{2}$/i.test(value) ? "" : "This is not a UK postcode. It looks like HR8 1AA.",
};
const check = (name) => {
  const message = CHECKS[name](form.elements[name].value.trim());
  showError(name, message);
  return !message;
};

for (const id in HONEYS) {
  const input = form.elements[id];
  const button = (sign, word, by) => {
    const element = Object.assign(document.createElement("button"), { type: "button", textContent: sign });
    element.setAttribute("aria-label", `${word}: ${HONEYS[id][0]}`);
    element.addEventListener("click", () => {
      setQuantity(id, quantity(id) + by);
      if (element.disabled) input.focus();
    });
    return element;
  };
  input.before(button("−", "One less", -1));
  input.after(button("+", "One more", 1));
  input.addEventListener("input", update);
  input.addEventListener("change", () => setQuantity(id, quantity(id)));
}

document.querySelectorAll("[data-add]").forEach((button) => button.addEventListener("click", () => {
  const id = button.dataset.add;
  if (id === "box") return setQuantity(id, Math.max(1, quantity(id)));
  setQuantity(id, quantity(id) + 1);
}));

swap.addEventListener("click", () => {
  SINGLES.forEach((id) => { form.elements[id].value = quantity(id) - 1; });
  setQuantity("box", quantity("box") + 1);
  form.elements.box.focus();
});

for (const name in CHECKS) form.elements[name].addEventListener("blur", ({ target }) => {
  if (target.value || target.getAttribute("aria-invalid") === "true") check(name);
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const order = totals();
  showError("jars", order.count ? "" : "Choose at least one jar.");
  const wrong = Object.keys(CHECKS).filter((name) => !check(name));
  if (!order.count) return form.elements.orchard.focus();
  if (wrong.length) return form.elements[wrong[0]].focus();
  submit.disabled = true;
  submit.textContent = "Placing the order…";
  setTimeout(() => { // stands in for the server: this example page sends nothing
    const rows = [...order.lines.map((line) => [`${line.count} × ${line.name}`, line.cost]),
      ["Delivery", order.delivery], ["Total", order.total]];
    one("[data-done-list]").replaceChildren(...rows.map(([name, cost]) => {
      const row = document.createElement("li");
      row.append(name, Object.assign(document.createElement("b"), { textContent: name === "Delivery" && !cost ? "free" : pounds(cost) }));
      return row;
    }));
    form.hidden = true;
    done.hidden = false;
    done.querySelector("h3").focus();
    window.ScrollTrigger?.refresh();
  }, 1100);
});

one("[data-again]").addEventListener("click", () => {
  done.hidden = true;
  form.hidden = false;
  submit.disabled = false;
  update();
  form.elements.orchard.focus();
  window.ScrollTrigger?.refresh();
});

// on phones the Order button in the corner would cover the form
new IntersectionObserver(([entry]) => one(".nav").classList.toggle("is-there", entry.isIntersecting), { rootMargin: "0px 0px -60% 0px" })
  .observe(one(".order"));

// the next Thursday, by the clock in the UK
const today = new Date(new Date().toLocaleDateString("en-CA", { timeZone: "Europe/London" }) + "T12:00:00Z");
today.setUTCDate(today.getUTCDate() + ((3 - today.getUTCDay() + 7) % 7) + 1);
one("[data-thursday]").textContent = `Orders leave on Thursdays. The next one is ${today.toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" })}.`;

submit.disabled = false;
update();
