// Lists what a page draws right now as rectangles, for ui-check.mjs. It only reads the page; with
// `stretch` it makes every text longer for one moment, measures, and puts the same text back.
//
// Start:  ui-measure.mjs does it for every screen size. By hand: paste this into the browser
//         console of the running game, then: copy(uiDump("shop open"))
//         Options:  { hud: true }      only the HUD is there, so its share of the screen counts
//                   { stretch: true }  every text longer and with accents, as in a translation
//                   { view: "tv" }     the game is played on a television
// Needs:  an interface made of HTML elements. For one drawn on a canvas, let the game write the
//         same list from its own buttons and labels.
//
// data-ui-skip="overlap" on an element leaves a rule out on purpose. data-ui-zone="thumbstick"
// marks an area for the thumbs; data-ui-zone-buttons on it means that only buttons must stay out.
// data-ui-job="buy" marks buttons that do the same and should look the same.

// Total length against the English one, by its characters: the lower ends of IBM's table at the
// W3C. The same numbers and letters as in UiCheck.luau; stretch-cases.json tests both.
function longerText(text) {
  const length = [...text].length;
  if (!/[a-z]/i.test(text)) return text;
  const growth = [[10, 200], [20, 180], [30, 160], [50, 140], [70, 131], [Infinity, 130]];
  const wanted = Math.ceil((length * growth.find(([upTo]) => length <= upTo)[1]) / 100);
  const filler = `${length > 20 ? " " : ""}\u00e4neur\u00fc`;
  const more = Array.from({ length: wanted - length }, (_, index) => filler[index % filler.length]);
  const plain = "aeiouAEIOU";
  const accented = "\u00e4\u00e9\u00ee\u00f6\u00fc\u00c4\u00c9\u00ce\u00d6\u00dc";
  return text.replace(/[aeiou]/gi, (letter) => accented[plain.indexOf(letter)]) + more.join("");
}

function uiDump(name, { stretch = false, ...options } = {}) {
  if (!stretch) return uiRead(name, options);
  const page = options.page ?? document;
  const nodes = [...page.body.querySelectorAll("*")]
    .filter((element) => !/^(?:script|style|textarea|noscript)$/i.test(element.tagName))
    .flatMap((element) => [...element.childNodes])
    .filter((node) => node.nodeType === 3 && node.data.trim() !== "");
  const before = nodes.map((node) => node.data);
  try {
    nodes.forEach((node) => {
      // The spaces around a text belong to the page's code, not to the words.
      node.data = node.data.replace(/\S[^]*\S|\S/, longerText);
    });
    return uiRead(`${name ?? page.title}, longer text`, options);
  } finally {
    nodes.forEach((node, index) => {
      node.data = before[index];
    });
  }
}

function uiRead(name, { page = document, view: seenAs, hud } = {}) {
  const view = page.defaultView;
  const screen = { w: view.innerWidth, h: view.innerHeight };
  const box = (r) => ({ x: r.left, y: r.top, w: r.width, h: r.height });
  const buttons =
    "button, a[href], input, select, textarea, summary, [role=button], [tabindex='0']";

  const paint = (css) => {
    const parts = css.match(/^rgba?\(([^)]+)\)$/);
    if (!parts) return { picture: true }; // a newer color format: look yourself
    const [r, g, b, a = 1] = parts[1].split(/[\s,/]+/).map(Number);
    return [r, g, b, a].some(Number.isNaN) ? { picture: true } : { r, g, b, a };
  };
  const parents = (element) => {
    const list = [];
    for (let at = element; at; at = at.parentElement) list.push(at);
    return list;
  };
  const backs = (element) =>
    parents(element).flatMap((at) => {
      const style = view.getComputedStyle(at);
      if (style.backgroundImage !== "none") return [{ picture: true }];
      const color = paint(style.backgroundColor);
      return color.a === 0 ? [] : [color];
    });

  const ownText = (element) =>
    [...element.childNodes].filter((n) => n.nodeType === 3 && n.data.trim() !== "");
  const letters = (element) => {
    const range = page.createRange();
    range.selectNodeContents(element);
    return range.getBoundingClientRect();
  };
  // From the lowest to the highest edge of the letters, which is less than the font size.
  const pen = page.createElement("canvas").getContext?.("2d");
  const letterHeight = (style) => {
    if (!pen) return undefined;
    pen.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    const { actualBoundingBoxAscent: up, actualBoundingBoxDescent: down } =
      pen.measureText("bdfghjklpqy");
    return up + down > 0 ? up + down : undefined;
  };
  const inside = (r, o) =>
    r.left >= o.left - 1 &&
    r.top >= o.top - 1 &&
    r.right <= o.right + 1 &&
    r.bottom <= o.bottom + 1;

  // "scrolled" when a scrolling list hides it, "cut" when a box without a scroll bar cuts it.
  const clipping = (element, rect) => {
    for (const at of parents(element.parentElement)) {
      const { overflowX, overflowY } = view.getComputedStyle(at);
      const flow = overflowX + overflowY;
      if (at !== page.body && at !== page.documentElement && /auto|scroll|hidden|clip/.test(flow)) {
        const fits = inside(rect, at.getBoundingClientRect());
        if (!fits) return /auto|scroll/.test(flow) ? "scrolled" : "cut";
      }
    }
    return "";
  };

  const describe = (element, isButton, text) => {
    const style = view.getComputedStyle(element);
    const area = (element.closest("label") ?? element).getBoundingClientRect();
    const drawn = element.getBoundingClientRect().width;
    const zoom = element.offsetWidth ? drawn / element.offsetWidth : 1;
    const picture = element.tagName === "IMG" ? element : element.querySelector("img[alt]");
    const label =
      element.getAttribute("aria-label") || element.getAttribute("title") || element.labels?.length;
    const item = {
      ...box(isButton ? area : letters(element)),
      button: isButton,
      disabled: isButton && element.matches(":disabled, [aria-disabled=true]"),
      named: !isButton || Boolean(element.textContent.trim() || label || picture?.alt),
      focusable: element.tabIndex >= 0,
      backs: backs(element),
      job: element.dataset.uiJob || undefined,
      skip: element.dataset.uiSkip?.split(/[\s,]+/),
    };
    if (!text) return item;
    const hides = /hidden|clip/.test(style.overflowX + style.overflowY);
    const spills =
      element.scrollWidth > element.clientWidth + 1 ||
      element.scrollHeight > element.clientHeight + 1;
    // A word that cannot wrap sticks out of its button without being cut by anything.
    const host = isButton ? element : element.closest(buttons);
    const widest = Math.max(0, ...ownText(element).map((node) => letters(node).width));
    const sticksOut = host && widest > host.getBoundingClientRect().width + 1;
    const stroke = parseFloat(style.webkitTextStrokeWidth) >= 1;
    return {
      ...item,
      text,
      textSize: parseFloat(style.fontSize) * zoom,
      textHeight: letterHeight(style) * zoom || undefined,
      bold: Number(style.fontWeight) >= 700,
      cut: Boolean((hides && spills) || sticksOut),
      color: paint(style.color),
      outline: stroke ? paint(style.webkitTextStrokeColor) : undefined,
    };
  };

  const places = new Map([...page.querySelectorAll("*")].map((element, index) => [element, index]));
  // Later in this order means drawn on top: first by the z-index of the layers an element lies in,
  // then placed elements over plain ones, then as they stand in the page.
  const layers = (element) => {
    const line = parents(element).reverse().map((at) => [at, view.getComputedStyle(at)]);
    const placed = line.filter(([, style]) => style.position && style.position !== "static");
    const levels = placed.filter(([, style]) => Number.isFinite(parseInt(style.zIndex, 10)));
    const keys = levels.flatMap(([at, style]) => [parseInt(style.zIndex, 10), places.get(at)]);
    return [...keys, placed.length > levels.length ? 0 : -0.5, places.get(element)];
  };
  const layersOf = new Map([...places.keys()].map((element) => [element, layers(element)]));
  const byDrawing = (a, b) => {
    const [first, second] = [layersOf.get(a), layersOf.get(b)];
    const at = first.findIndex((value, index) => value !== second[index]);
    return at < 0 ? 0 : first[at] - (second[at] ?? -1);
  };

  const labelsOf = (element, text) => ({
    id: places.get(element) + 1,
    name: element.id
      ? `#${element.id}`
      : `${element.tagName.toLowerCase()} "${text.slice(0, 24)}"`,
  });
  const visiblePart = (element) => {
    let { left, top, right, bottom } = element.getBoundingClientRect();
    for (const at of parents(element.parentElement)) {
      const { overflowX, overflowY } = view.getComputedStyle(at);
      if (at === page.body || overflowX + overflowY === "visiblevisible") continue;
      const edge = at.getBoundingClientRect();
      [left, top] = [Math.max(left, edge.left), Math.max(top, edge.top)];
      [right, bottom] = [Math.min(right, edge.right), Math.min(bottom, edge.bottom)];
    }
    return { x: left, y: top, w: right - left, h: bottom - top };
  };
  // A plate or a picture that can hide what was drawn before it.
  const panelOf = (element) => {
    const { backgroundColor, backgroundImage } = view.getComputedStyle(element);
    const color = paint(backgroundColor);
    const solid = !color.picture && color.a >= 0.5;
    const drawsItself = /^(img|svg|canvas|video|iframe)$/i.test(element.tagName);
    if (!solid && !color.picture && backgroundImage === "none" && !drawsItself) return null;
    const skip = element.dataset?.uiSkip?.split(/[\s,]+/);
    const area = visiblePart(element);
    if (area.w <= 0 || area.h <= 0) return null;
    return { ...labelsOf(element, ""), ...area, panel: true, picture: !solid, skip };
  };

  // While a modal dialog is open, the page behind it cannot be used, so it is not judged.
  const dialogs = [...page.querySelectorAll("dialog")].filter((d) => d.matches(":modal"));
  const dialog = dialogs.at(-1);
  const root = dialog ?? page.body;
  const items = [];
  let hidden = 0;
  const candidates = [...(dialog ? [dialog] : []), ...root.querySelectorAll("*")];
  for (const element of candidates.sort(byDrawing)) {
    const area = element.getBoundingClientRect();
    const text = ownText(element).map((n) => n.data.trim()).join(" ");
    const isButton = element.matches(buttons);
    const seen = element.checkVisibility({ visibilityProperty: true, opacityProperty: true });
    if (!seen || area.width === 0 || area.height === 0) continue;
    if (!(isButton || text)) {
      const panel = panelOf(element);
      if (panel) items.push(panel);
      continue;
    }
    const clip = clipping(element, area);
    if (clip === "scrolled") {
      hidden += 1;
      continue;
    }
    const item = describe(element, isButton, text);
    items.push({
      ...labelsOf(element, text),
      ...item,
      cut: Boolean(item.cut || clip === "cut"),
    });
  }

  // Known only now: with a negative z-index, a child is drawn before its parent.
  const ids = new Set(items.map(({ id }) => id));
  const elements = [...places.keys()];
  for (const item of items) {
    const above = parents(elements[item.id - 1].parentElement).map((at) => places.get(at) + 1);
    item.parent = above.find((id) => ids.has(id));
  }

  // env(safe-area-inset-*) can only be read through an element that uses it.
  const probe = page.createElement("div");
  probe.style.cssText = `position:fixed;visibility:hidden;
    top:env(safe-area-inset-top,0px);right:env(safe-area-inset-right,0px);
    bottom:env(safe-area-inset-bottom,0px);left:env(safe-area-inset-left,0px)`;
  page.body.append(probe);
  const safe = box(probe.getBoundingClientRect());
  probe.remove();
  const zones = [...page.querySelectorAll("[data-ui-zone]")].map((element) => ({
    name: element.dataset.uiZone,
    buttonsOnly: element.dataset.uiZoneButtons !== undefined,
    ...box(element.getBoundingClientRect()),
  }));

  const touch = view.matchMedia("(pointer: coarse)").matches;
  const label = `${name ?? page.title} ${screen.w}x${screen.h}`;
  return {
    screen: {
      name: label,
      ...screen,
      touch,
      view: seenAs,
      hud,
      safe,
      zones: dialogs.length ? [] : zones,
      hidden,
    },
    items,
  };
}
