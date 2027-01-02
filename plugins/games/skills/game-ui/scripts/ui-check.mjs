#!/usr/bin/env node
// Judges an interface from a list of rectangles: overlaps, cut or tiny text, small targets,
// elements off the safe area or under the thumbs, weak contrast, buttons no key can reach. The
// rules and limits are the same as in UiCheck.luau. Two exist here alone: "no-way" (a button the
// arrow keys never come to) and the finding for a screen on which nothing has the focus.
//
// Warnings never change the verdict: a HUD that covers much of the game, and a visual order that
// looks like an accident. What is meant gets a skip mark.
//
// Start:  node ui-check.mjs dump.json [more.json ...] [--devices phone,pc,tv] [--out <folder>]
//                           [--limit hudShare=0.25] [--limit hudMiddle=0.1]
//         --devices names what the game is made for: a size that is missing is then "not run".
//         Possible: phone, upright, tablet, pc, deck, tv.
// Needs:  Node 22 or later. A dump comes from ui-dump.js, or from the game itself: one object
//         { screen, items } or a list of them, one per screen size and state.
//         Items stand in the order they are drawn: a later one lies on top.
// Writes: check-result.json and ui-check.log beside the first dump, or into --out.
// Exit:   0 nothing found, 1 findings, 2 wrong call, sizes or a television's arrow keys missing,
//         or a file it cannot judge.

import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, resolve } from "node:path";
import { RESULT, clear, exitOf, isStarted, report } from "./result.mjs";

export const LIMITS = {
  text: 12,
  target: 44,
  pointerTarget: 24,
  contrast: 4.5,
  largeContrast: 3,
  slack: 1,
  // Only for warnings, from judgment. Shares of the screen, and of the middle of it.
  hudShare: 0.2,
  hudMiddle: 0.05,
  middle: 0.4, // the middle is this part of the width and of the height
  backdrop: 0.9, // what fills more of the screen than this is the game itself
  nearly: 1.25, // two sizes closer than this look as if they should be equal
  gap: 2,
  apart: 2, // a gap this many times as wide is a group, no accident
  loud: 3, // contrast of a button's plate against the window it lies on
};
const OPEN_LIMITS = ["hudShare", "hudMiddle"];

// Where the screen stands decides how large a text must be: points on a short side of 1080, which
// grow and shrink with the screen and never fall below LIMITS. From Xbox guidelines 101 and 102.
const VIEWS = {
  pc: { text: 18, large: 36 },
  tv: { text: 26, large: 52 },
};

// The sizes a set of dumps should cover, per device, with what they were judged as: a phone's size
// measured with a mouse gets the mild limits of a monitor. A notch needs a real phone.
export const SIZES = {
  upright: ["375x667"],
  phone: ["667x375", "844x390", "932x430"],
  tablet: ["1024x600"],
  pc: ["1366x768 pc", "1920x1080 pc"],
  deck: ["1280x800 pc"],
  tv: ["1920x1080 tv"],
};

const viewOf = ({ view, touch }) => view ?? (touch === false ? "pc" : "phone");

// The smallest text, and from where on a text counts as large.
function textLimits(screen) {
  const view = VIEWS[viewOf(screen)];
  if (!view) return { least: LIMITS.text, large: 24 };
  const share = (screen.short ?? Math.min(screen.w, screen.h)) / 1080;
  const [least, large] = [view.text * share, view.large * share];
  return { least: Math.max(LIMITS.text, least), large: Math.max(24, large) };
}

// On a monitor or a television the guideline counts from the lowest to the highest letter edge.
const sizeOf = (item, screen) =>
  viewOf(screen) === "phone" ? item.textSize : (item.textHeight ?? item.textSize);

function luminance({ r = 0, g = 0, b = 0 }) {
  const [red, green, blue] = [r, g, b].map((channel) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

export function contrast(a, b) {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

// The color behind a text when the world shows `world` (0 black, 255 white) through the plates.
// Null when a picture or a gradient lies there: that needs an eye.
function ground(backs, world) {
  const solid = backs.findIndex((back) => back.picture || (back.a ?? 1) >= 1);
  const seen = solid < 0 ? backs : backs.slice(0, solid + 1);
  if (seen.at(-1)?.picture) return null;
  const mix = (key) =>
    seen.reduceRight((under, back) => under + ((back[key] ?? 0) - under) * (back.a ?? 1), world);
  return { r: mix("r"), g: mix("g"), b: mix("b") };
}

function textContrast({ color, outline, backs = [] }) {
  if (color.picture) return null;
  const solid = outline && !outline.picture && (outline.a ?? 1) >= 0.5;
  if (solid && contrast(color, outline) >= LIMITS.contrast) return LIMITS.contrast;
  // A text one can look through takes on the color behind it.
  const against = (under) => {
    const mix = (key) => under[key] + (color[key] - under[key]) * (color.a ?? 1);
    return contrast({ r: mix("r"), g: mix("g"), b: mix("b") }, under);
  };
  const dark = ground(backs, 0);
  const bright = ground(backs, 255);
  return dark && bright ? Math.min(against(dark), against(bright)) : null;
}

function hit(a, b) {
  const wide = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const high = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return wide > LIMITS.slack && high > LIMITS.slack;
}

const judges = {
  "cut-off": (item) => item.cut && "does not fit its box",
  "text-small": (item, screen) => {
    const size = sizeOf(item, screen);
    const { least } = textLimits(screen);
    const shown = least.toFixed(1).replace(/\.0$/, "");
    return (
      size < least - 0.05 && `text is drawn at ${size.toFixed(1)} points, ${shown} is the least`
    );
  },
  "target-small": (item, screen) => {
    const least = screen.touch === false ? LIMITS.pointerTarget : LIMITS.target;
    const small = item.button && Math.min(item.w, item.h) < least - 0.5;
    const size = `${item.w.toFixed(0)} x ${item.h.toFixed(0)}`;
    return small && `${size} points, ${least} x ${least} is the least`;
  },
  "outside-safe": (item, screen) => {
    const safe = item.safe ?? screen.safe ?? { x: 0, y: 0, w: screen.w, h: screen.h };
    const over = Math.max(
      safe.x - item.x,
      safe.y - item.y,
      item.x + item.w - safe.x - safe.w,
      item.y + item.h - safe.y - safe.h,
    );
    return over > LIMITS.slack && `${over.toFixed(0)} points outside the safe area`;
  },
  "under-controls": (item, screen) => {
    const under = (zone) => hit(item, zone) && (item.button || !zone.buttonsOnly);
    const zone = (screen.zones ?? []).find(under);
    return zone && `lies under: ${zone.name}`;
  },
  contrast: (item, screen) => {
    const ratio = item.color && !item.disabled ? textContrast(item) : null;
    const size = sizeOf(item, screen);
    const bold = viewOf(screen) === "phone" && item.bold && size >= 19;
    const large = size >= textLimits(screen).large || bold;
    const least = large ? LIMITS.largeContrast : LIMITS.contrast;
    const weak = ratio !== null && ratio < least;
    const worst = weak && `${ratio.toFixed(1)} : 1 at worst over a dark or bright world`;
    return weak && `${worst}, ${least.toFixed(1)} is the least`;
  },
  "no-focus": (item) =>
    item.button &&
    !item.disabled &&
    item.focusable === false &&
    "gamepad and keyboard cannot reach it",
  "scaled-text": (item) =>
    item.unlimited && `text scales with its box and nothing keeps it at ${LIMITS.text} or more`,
  "no-name": (item) =>
    item.button && item.named === false && "only a picture: blank when it does not load",
};

// Returns how many elements lie under a picture.
function overlaps(items, add) {
  const byId = new Map(items.filter(({ id }) => id !== undefined).map((item) => [item.id, item]));
  const isInside = (item, outer) => {
    let at = item;
    // The limit ends the walk when a hand-written list names an element as its own ancestor.
    for (let left = items.length; at && at !== outer && left > 0; left -= 1) {
      at = byId.get(at.parent);
    }
    return at === outer;
  };
  const clashes = (a, b) => hit(a, b) && !isInside(a, b) && !isInside(b, a);
  let veiled = 0;
  items.forEach((a, index) => {
    if (a.panel) return;
    const over = items.slice(index + 1).filter((b) => clashes(a, b));
    let cover;
    for (const b of over.filter(({ picture }) => !picture)) {
      // Of a panel and the panels inside it, only the outer one is named.
      if (b.panel && cover && isInside(b, cover)) continue;
      if (b.panel) cover = b;
      const text = `${b.panel ? "covered by" : "overlaps"} ${b.name}`;
      add("overlap", b.skip?.includes("overlap") ? b : a, text);
    }
    if (over.some(({ picture }) => picture)) veiled += 1;
  });
  return veiled;
}

// The first focus of a window goes to the lowest order. Two with the same one are a draw. HTML
// has a fixed order, so only engines that send `group` and `order` are judged.
function firstFocus(items, add) {
  const groups = new Map();
  for (const item of items.filter(takesFocus)) {
    groups.set(item.group, [...(groups.get(item.group) ?? []), item]);
  }
  for (const [group, members] of groups) {
    const lowest = Math.min(...members.map((item) => item.order));
    const first = members.filter((item) => item.order === lowest);
    const text = `first focus in ${group} is a draw: give one button the lowest order`;
    if (first.length > 1) add("no-focus", first[0], text);
  }
}

const takesFocus = (item) =>
  item.button && item.focusable !== false && item.group !== undefined && item.order !== undefined;

// Walks from the first focus along the neighbors the engine itself gives: every button must be
// found, and from every button the way must lead back. A dump without `next` is not judged.
function focusWalk(items, screen, add) {
  const ends = new Map(items.map((item) => [item.id, item.next ?? []]));
  const reach = (start, ways) => {
    const seen = new Set([start]);
    for (const id of seen) for (const to of ways.get(id) ?? []) seen.add(to);
    return seen;
  };
  const back = new Map();
  for (const [id, list] of ends) {
    for (const to of list) back.set(to, [...(back.get(to) ?? []), id]);
  }
  const found = reach(screen.focus, ends);
  const returns = reach(screen.focus, back);
  for (const item of items.filter((i) => i.button && !i.disabled && i.focusable !== false)) {
    const stuck = !returns.has(item.id) && "the arrow keys do not lead back from here";
    const text = found.has(item.id) ? stuck : "the arrow keys never come here";
    if (text) add("no-way", item, text);
  }
}

// The engine says that nothing has the focus (focus: null): with buttons there, that is a fault.
function stranded(items, add) {
  const first = items.find((item) => item.button && !item.disabled);
  if (first) add("no-focus", first, "nothing on this screen has the focus: a gamepad is stranded");
}

// Warnings ----------------------------------------------------------------------------------------

const sum = (numbers) => numbers.reduce((all, one) => all + one, 0);
const percent = (share) => `${(share * 100).toFixed(1)} %`;

function shared(a, b) {
  const [x, y] = [Math.max(a.x, b.x), Math.max(a.y, b.y)];
  const w = Math.min(a.x + a.w, b.x + b.w) - x;
  const h = Math.min(a.y + a.h, b.y + b.h) - y;
  return w > 0 && h > 0 ? { x, y, w, h } : null;
}

// How much boxes cover together: what lies under two of them counts once.
function union(boxes) {
  const edges = [...new Set(boxes.flatMap(({ x, w }) => [x, x + w]))].sort((a, b) => a - b);
  const heightAt = (left, right) => {
    const strip = boxes.filter(({ x, w }) => x <= left && x + w >= right);
    let end = -Infinity;
    return sum(strip.sort((a, b) => a.y - b.y).map(({ y, h }) => {
      const more = Math.max(0, y + h - Math.max(y, end));
      end = Math.max(end, y + h);
      return more;
    }));
  };
  return sum(edges.slice(1).map((right, i) => (right - edges[i]) * heightAt(edges[i], right)));
}

// Returns how many plates and pictures were taken for the game itself.
function hudBudget(screen, items, warn) {
  const whole = { x: 0, y: 0, w: screen.w, h: screen.h };
  const part = LIMITS.middle;
  const middle = {
    x: (screen.w * (1 - part)) / 2,
    y: (screen.h * (1 - part)) / 2,
    w: screen.w * part,
    h: screen.h * part,
  };
  const size = ({ w, h }) => w * h;
  const within = (item, area) => shared(item, area) ?? { x: 0, y: 0, w: 0, h: 0 };
  const isGame = (item) =>
    item.panel && size(within(item, whole)) >= LIMITS.backdrop * size(whole);
  const hud = items.filter((item) => !isGame(item));
  const judge = (rule, area, limit, text) => {
    const counted = hud.filter((item) => shared(item, area) && !item.skip?.includes(rule));
    for (const item of hud) if (item.skip?.includes(rule)) warn(rule, item, "");
    const share = union(counted.map((item) => shared(item, area))) / size(area);
    if (share <= limit) return;
    const own = counted.map((item) => size(within(item, area)));
    const largest = counted[own.indexOf(Math.max(...own))];
    const most = `${percent(limit)} is the limit`;
    warn(rule, largest, `${text(percent(share))}, ${most}; this is its largest part`);
  };
  judge("hud-share", whole, LIMITS.hudShare, (share) => `the HUD covers ${share} of the screen`);
  judge("hud-middle", middle, LIMITS.hudMiddle, (share) =>
    `the HUD covers ${share} of the middle, where the player looks`);
  return items.length - hud.length;
}

const ROW = { at: "x", long: "w", side: "y", across: "h", name: "row", size: "high" };
const COLUMN = { at: "y", long: "h", side: "x", across: "w", name: "column", size: "wide" };

// Buttons of one window that stand in one row or one column, as neighbors: a wide gap ends a run.
function runs(buttons, { at, long, side, across }) {
  const lines = [];
  for (const item of [...buttons].sort((a, b) => a[side] - b[side] || a[at] - b[at])) {
    const fits = ([first]) => {
      const both =
        Math.min(first[side] + first[across], item[side] + item[across]) -
        Math.max(first[side], item[side]);
      return both > Math.min(first[across], item[across]) / 2;
    };
    const line = lines.find(fits);
    if (line) line.push(item);
    else lines.push([item]);
  }
  return lines.flatMap((line) => {
    const found = [];
    line.sort((a, b) => a[at] - b[at]).forEach((item, index) => {
      const last = line[index - 1];
      const gap = last ? item[at] - last[at] - last[long] : Infinity;
      const near = gap >= -LIMITS.slack && gap <= Math.min(last?.w, last?.h, item.w, item.h);
      if (near) found.at(-1).push(item);
      else found.push([item]);
    });
    return found;
  });
}

const jobOf = ({ job, text }) => job ?? (text || undefined);
const sameJob = (a, b) => jobOf(a) !== undefined && jobOf(a) === jobOf(b);
const isNear = (a, b) => Math.max(a, b) < Math.min(a, b) * LIMITS.nearly;
const differs = (a, b) => Math.abs(a - b) > LIMITS.slack;
const points = (number) => number.toFixed(0);

function unevenRun(run, { at, long, across, name, size }, warn) {
  const odd = run.slice(1).findIndex((item, i) => {
    const [a, b] = [item[across], run[i][across]];
    return differs(a, b) && isNear(a, b) && !sameJob(item, run[i]);
  });
  if (odd >= 0) {
    const [a, b] = run.slice(odd, odd + 2).sort((one, two) => one[across] - two[across]);
    const sizes = `${points(a[across])} points ${size}, ${b.name} beside it ${points(b[across])}`;
    warn("uneven-size", a, `${sizes}: make them equal, or clearly different`, b);
  }
  const gaps = run.slice(1).map((item, i) => item[at] - run[i][at] - run[i][long]);
  const [least, most] = [Math.min(...gaps), Math.max(...gaps)];
  if (most - least <= LIMITS.gap || most >= least * LIMITS.apart) return;
  const text = `gaps of ${points(least)} and ${points(most)} points in one ${name}`;
  warn("uneven-gap", run[gaps.indexOf(most) + 1], `${text}: make them equal, or clearly different`);
}

// Buttons that do the same, by their mark or by the same words, look the same everywhere.
function unevenJobs(buttons, warn) {
  buttons.forEach((item, index) => {
    const first = buttons.slice(0, index).find((other) => sameJob(other, item));
    if (!first || !(differs(first.w, item.w) || differs(first.h, item.h))) return;
    const size = ({ w, h }) => `${points(w)} x ${points(h)}`;
    warn("uneven-size", item, `${size(item)} points, ${first.name} does the same at ${size(first)}`,
      first);
  });
}

function twoMains(buttons, warn) {
  const isPlain = (back) => back && !back.picture && (back.a ?? 1) >= 0.5;
  const loud = buttons.filter(({ disabled, backs: [own, under] = [] }) =>
    !disabled && isPlain(own) && isPlain(under) && contrast(own, under) >= LIMITS.loud);
  const rivals = (a) => (b) => !sameJob(a, b) && isNear(a.w * a.h, b.w * b.h);
  for (const [index, item] of loud.entries()) {
    const rival = loud.slice(index + 1).find(rivals(item));
    if (!rival) continue;
    warn("two-mains", item, `as loud as ${rival.name}: which one is the main action?`, rival);
    return;
  }
}

function visualOrder(items, warn) {
  const buttons = items.filter(({ button }) => button);
  const windows = Map.groupBy(buttons, ({ parent }) => parent);
  for (const [parent, members] of windows) {
    for (const way of [ROW, COLUMN]) {
      for (const run of runs(members, way)) unevenRun(run, way, warn);
    }
    if (items.some(({ id, panel }) => panel && id === parent)) twoMains(members, warn);
  }
  unevenJobs(buttons, warn);
}

// The verdict on one screen -----------------------------------------------------------------------

export function check({ screen, items }) {
  const findings = [];
  const warnings = [];
  let skipped = 0;
  const into = (list) => (rule, item, text, other) => {
    if (item.skip?.includes(rule) || other?.skip?.includes(rule)) skipped += 1;
    else list.push({ rule, where: item.name, text });
  };
  const add = into(findings);
  const seen = items.filter(({ panel }) => !panel);
  for (const item of seen) {
    for (const [rule, judge] of Object.entries(judges)) {
      const text = judge(item, screen);
      if (text) add(rule, item, text);
    }
  }
  const veiled = overlaps(items, add);
  firstFocus(items, add);
  if (screen.focus === null) stranded(items, add);
  else if (screen.focus !== undefined) focusWalk(items, screen, add);
  const key = (finding) => finding.rule + finding.where + finding.text;
  visualOrder(items, into(warnings));
  const game = screen.hud ? hudBudget(screen, items, into(warnings)) : 0;
  for (const list of [findings, warnings]) list.sort((a, b) => (key(a) < key(b) ? -1 : 1));

  const unjudged = seen.filter((i) => i.color && !i.disabled && textContrast(i) === null).length;
  const notes = [];
  if (seen.length === 0) notes.push("nothing visible was found, so nothing was checked");
  if (skipped > 0) notes.push(`${skipped} left out by a skip mark`);
  if (unjudged > 0) {
    notes.push(`${unjudged} text(s) on a picture or gradient: look at the contrast yourself`);
  }
  if (veiled > 0) {
    notes.push(`${veiled} element(s) under a picture: look whether it hides them`);
  }
  const flat = viewOf(screen) === "phone" ? [] : seen.filter((i) => i.textSize && !i.textHeight);
  if (flat.length > 0) {
    const why = "letters are lower: measure one in a screenshot";
    notes.push(`${flat.length} text(s) judged by font size; ${why}`);
  }
  if (screen.hidden > 0) {
    notes.push(`${screen.hidden} element(s) scrolled out of their list: scroll and run again`);
  }
  if (game > 0) {
    notes.push(`${game} plate(s) or picture(s) fill the screen and count as the game, not as HUD`);
  }
  return { screen: screen.name, findings, warnings, notes };
}

// What a dump must look like. A wrong or missing value would make a rule pass without a word, so
// it is an error and not a finding.
const WARNINGS = ["hud-share", "hud-middle", "uneven-size", "uneven-gap", "two-mains"];
const RULES = [...Object.keys(judges), "overlap", "no-way", ...WARNINGS];
const isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
const isNumber = (value) => Number.isFinite(value);
const isFlag = (value) => typeof value === "boolean";
const isName = (value) => typeof value === "string" && value !== "";
const isBox = (value) =>
  isObject(value) &&
  ["x", "y", "w", "h"].every((key) => isNumber(value[key])) &&
  value.w > 0 &&
  value.h > 0;
const isColor = (value) =>
  isObject(value) &&
  (value.picture === true ||
    (["r", "g", "b"].every((key) => value[key] >= 0 && value[key] <= 255 && isNumber(value[key])) &&
      (value.a === undefined || (isNumber(value.a) && value.a >= 0 && value.a <= 1))));
const isId = (value) => isNumber(value) || isName(value);
const COLOR = "{ r, g, b } from 0 to 255, or { picture: true }";

const SCREEN = {
  name: [isName, "a name"],
  w: [(value) => isNumber(value) && value > 0, "a number above 0"],
  h: [(value) => isNumber(value) && value > 0, "a number above 0"],
  touch: [isFlag, "true or false"],
  hud: [isFlag, "true or false"],
  view: [(value) => ["phone", "pc", "tv"].includes(value), "phone, pc or tv"],
  short: [(value) => isNumber(value) && value > 0, "a number above 0"],
  focus: [
    (value) => value === null || isId(value),
    "the id of the button that has the focus first, or null when none has it",
  ],
  safe: [isBox, "x, y, w and h"],
  hidden: [isNumber, "a number"],
  zones: [
    (value) => Array.isArray(value) && value.every((zone) => isBox(zone) && isName(zone.name)),
    "a list of zones with name, x, y, w and h",
  ],
};
const FLAGS =
  "button disabled panel picture named focusable bold unlimited cut".split(" ");
const ITEM = {
  name: [isName, "a name"],
  x: [isNumber, "a number"],
  y: [isNumber, "a number"],
  w: [(value) => isNumber(value) && value > 0, "a number above 0"],
  h: [(value) => isNumber(value) && value > 0, "a number above 0"],
  id: [isId, "a number or a name"],
  parent: [isId, "the id of another item"],
  ...Object.fromEntries(FLAGS.map((key) => [key, [isFlag, "true or false"]])),
  order: [isNumber, "a number"],
  group: [isName, "a name"],
  job: [isName, "a name"],
  text: [(value) => typeof value === "string", "a text"],
  textSize: [(value) => isNumber(value) && value > 0, "a number above 0"],
  textHeight: [(value) => isNumber(value) && value > 0, "a number above 0"],
  next: [(value) => Array.isArray(value) && value.every(isId), "a list of ids"],
  color: [isColor, COLOR],
  outline: [isColor, COLOR],
  backs: [(value) => Array.isArray(value) && value.every(isColor), `a list of ${COLOR}`],
  safe: [isBox, "x, y, w and h"],
  skip: [
    (value) => Array.isArray(value) && value.every((rule) => RULES.includes(rule)),
    `a list of rules (${RULES.join(", ")})`,
  ],
};

function wrongValues(value, shape, needed) {
  if (!isObject(value)) return ["is no object"];
  const missing = needed.filter((key) => value[key] === undefined).map((key) => `lacks ${key}`);
  const wrong = Object.keys(value)
    .filter((key) => value[key] !== undefined && !shape[key]?.[0](value[key]))
    .map((key) => (shape[key] ? `${key} must be ${shape[key][1]}` : `does not know "${key}"`));
  return [...missing, ...wrong];
}

function neededBy(item) {
  const needed = ["name", "x", "y", "w", "h"];
  if (item?.button) needed.push("named", "focusable");
  if (item?.text) needed.push("color", ...(item.unlimited ? [] : ["textSize"]));
  if (item?.order !== undefined) needed.push("group");
  return needed;
}

// Returns what keeps a dump from being judged, as a list of plain sentences.
export function problems(dump) {
  if (!isObject(dump)) return ["is no object with screen and items"];
  const screen = wrongValues(dump.screen, SCREEN, ["name", "w", "h"]);
  const found = screen.map((text) => `screen ${text}`);
  if (!Array.isArray(dump.items)) return [...found, "lacks a list of items"];
  const ids = dump.items.map((item) => item?.id).filter((id) => id !== undefined);
  dump.items.forEach((item, index) => {
    const at = `item ${index + 1}${isName(item?.name) ? ` (${item.name})` : ""}`;
    for (const text of wrongValues(item, ITEM, neededBy(item))) found.push(`${at} ${text}`);
    if (!isObject(item)) return;
    if (!item.button && !item.text && !item.panel) found.push(`${at} is no button, text or panel`);
    if (item.id !== undefined && ids.indexOf(item.id) !== ids.lastIndexOf(item.id)) {
      found.push(`${at} shares its id ${item.id} with another item`);
    }
    if (item.parent !== undefined && !ids.includes(item.parent)) {
      found.push(`${at} names a parent ${item.parent} that is not in the list`);
    }
    if (Array.isArray(item.next)) {
      const lost = item.next.filter((id) => !ids.includes(id));
      if (lost.length > 0) found.push(`${at} leads to ${lost.join(", ")}, not in the list`);
      if (item.id === undefined) found.push(`${at} has next, but no id`);
      if (dump.screen?.focus === undefined) found.push(`${at} has next, but screen lacks focus`);
    }
  });
  const focus = dump.screen?.focus;
  if (focus !== undefined && focus !== null && !ids.includes(focus)) {
    found.push(`screen names a focus ${focus} that is not in the list`);
  }
  return found;
}

function read(path) {
  try {
    return parse(readFileSync(path, "utf8"));
  } catch (problem) {
    throw new Error(`${path}: ${problem.message}`);
  }
}

function parse(text) {
  // Windows tools like to put a byte order mark in front, which JSON does not allow.
  const dumps = [JSON.parse(text.replace(/^\uFEFF/, ""))].flat();
  if (dumps.length === 0) throw new Error("the list is empty, so nothing would be checked");
  const found = dumps.flatMap((dump, i) => problems(dump).map((text) => `entry ${i + 1}: ${text}`));
  const more = found.length > 10 ? [`and ${found.length - 10} more`] : [];
  if (found.length > 0) throw new Error([...found.slice(0, 10), ...more].join("\n  "));
  return dumps;
}

// Only the limits of the warnings can be moved; the others decide whether a player can read.
function setLimit(pair) {
  const [name, value] = pair.split("=");
  const share = Number(value);
  if (!OPEN_LIMITS.includes(name) || !(share > 0 && share <= 1)) {
    throw new Error(`--limit takes ${OPEN_LIMITS.join(" or ")} and a share such as 0.25`);
  }
  LIMITS[name] = share;
}

function readCall(args) {
  const call = { paths: [], devices: null, out: null };
  const rest = [...args];
  while (rest.length > 0) {
    const arg = rest.shift();
    if (["--devices", "--out", "--limit"].includes(arg)) {
      const value = rest.shift();
      if (!value || value.startsWith("--")) throw new Error(`${arg} needs a value`);
      if (arg === "--out") call.out = value;
      else if (arg === "--limit") setLimit(value);
      else call.devices = value.split(",").map((name) => name.trim());
    } else if (arg.startsWith("--")) throw new Error(`does not know ${arg}`);
    // A pattern such as dumps/*.json also catches the result of the last run.
    else if (basename(arg) !== RESULT) call.paths.push(arg);
  }
  const strange = (call.devices ?? []).filter((name) => !Object.hasOwn(SIZES, name));
  if (strange.length > 0) {
    throw new Error(`--devices takes ${Object.keys(SIZES).join(", ")}, not "${strange[0]}"`);
  }
  if (call.paths.length === 0) throw new Error("names no dump");
  return call;
}

function missingSizes(dumps, devices) {
  const kindOf = (screen) => {
    const view = viewOf(screen);
    if (view !== "phone") return ` ${view}`;
    return screen.touch === false ? " phone without touch" : "";
  };
  const seen = new Set(dumps.map(({ screen }) => `${screen.w}x${screen.h}${kindOf(screen)}`));
  const missing = devices.flatMap((device) => SIZES[device]).filter((size) => !seen.has(size));
  return missing.map((size) => {
    const [points] = size.split(" ");
    const other = [...seen].find((name) => name.split(" ")[0] === points);
    const as = other?.slice(points.length + 1) || "phone";
    return other ? `${size} (only there as ${as})` : size;
  });
}

const TOOL = "ui-check";

function judgeAll(paths) {
  const judged = paths.flatMap((path) => read(path).map((dump) => ({ path, dump })));
  return judged.map(({ path, dump }) => ({ path, dump, ...check(dump) }));
}

export function main(args) {
  let call;
  try {
    call = readCall(args);
  } catch (problem) {
    console.error(`ui-check ${problem.message}`);
    console.error("Usage: node ui-check.mjs dump.json [...] [--devices phone,pc] [--out folder]");
    return 2;
  }
  const folder = resolve(call.out ?? dirname(call.paths[0]));
  clear(folder, TOOL);
  let reports;
  try {
    reports = judgeAll(call.paths);
  } catch (problem) {
    console.error(problem.message);
    const notRun = [problem.message.split("\n")[0]];
    const nothing = { verdict: "NOT RUN", passed: 0, total: 0, notRun };
    if (existsSync(folder)) report(folder, TOOL, nothing);
    return 2;
  }
  const isEmpty = ({ notes }) => notes[0]?.startsWith("nothing visible");
  const failures = reports.flatMap((one) => {
    const nothing = { rule: "empty", where: "the whole screen", text: one.notes[0] };
    const found = isEmpty(one) ? [nothing, ...one.findings] : one.findings;
    return found.map(({ rule, where, text }) => ({
      file: one.path,
      message: `[${one.screen}] ${rule}  ${where}: ${text}`,
    }));
  });
  const warnings = reports.flatMap((one) =>
    one.warnings.map(({ rule, where, text }) => {
      return { file: one.path, message: `[${one.screen}] ${rule}  ${where}: ${text}` };
    }),
  );
  const notes = reports.flatMap((one) =>
    (isEmpty(one) ? one.notes.slice(1) : one.notes).map((note) => `[${one.screen}] ${note}`),
  );
  const wanted = call.devices ?? Object.keys(SIZES);
  const missing = missingSizes(reports.map(({ dump }) => dump), wanted);
  const notRun = missing.length > 0 ? [missing.join(", ")] : [];
  const blind = reports.filter(({ dump }) => {
    const buttons = dump.items.some((item) => item.button && !item.disabled);
    return viewOf(dump.screen) === "tv" && dump.screen.focus === undefined && buttons;
  });
  if (blind.length > 0) {
    notRun.push(`arrow keys on ${blind.length} television dump(s), which lack focus and next`);
  }
  if (!reports.some(({ dump }) => dump.screen.hud)) {
    notRun.push('how much of the game the HUD covers: no dump has "hud": true on its screen');
  }
  const passed = reports.filter((one) => one.findings.length === 0 && !isEmpty(one)).length;
  const incomplete = blind.length > 0 || (call.devices !== null && missing.length > 0);
  const verdict = failures.length > 0 ? "FAIL" : incomplete ? "NOT RUN" : "PASS";
  if (!call.devices && missing.length > 0) {
    notes.push("name the devices the game is made for with --devices, and only those count");
  }
  const counts = { verdict, passed, total: reports.length };
  report(folder, TOOL, { ...counts, failures, warnings, notRun, notes });
  return exitOf(verdict);
}

if (isStarted(import.meta.url)) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (problem) {
    console.error(`ui-check could not finish: ${problem.message}`);
    process.exitCode = 2;
  }
}
