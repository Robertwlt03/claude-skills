// What a good description of an effect keeps to. Every rule gives a list of sentences; an empty
// list is a pass.
//
// Start:  imported by effect-check.mjs and preview.mjs, not started itself
// Needs:  Node 22.2 or newer and the files beside it, no packages

import { readFileSync } from "node:fs";
import { colorKeys, endOf, hexToRgb, layersFor, numberAt, spritesAt } from "./effect-core.mjs";
import { SHAPES } from "./shapes.mjs";

export const LIMITS = {
  // Documented by Roblox, read on 2 January 2027
  life: 20, // seconds a particle lives at most
  rate: 400, // particles one emitter makes in a second; 100 on phones
  phoneRate: 100,
  // WCAG 2.2, 2.3.1, taken without its exception for small areas
  flashes: 3,
  dark: 0.3, // luminance that stands out 3 to 1 from white, as WCAG 2.2 asks of graphics
  // Starting values: usual practice or judgment, never measured on a phone
  colors: 5,
  early: 0.25, // part of the duration in which the light reaches its top
  long: 3, // seconds after which something that happens once is gone
  flashShare: 0.01, // part of the screen from which a short bright layer is a flash
  mainShare: 0.04, // width of the main shape at least, as part of the height of the screen
  lowShare: 0.7, // what the small version may cost of the full one
  smallAnyway: 0.15, // screens of overdraw below which it need not shrink
  often: { emitters: 5, particles: 30, overdraw: 0.3 }, // happens at least once a second
  rare: { emitters: 12, particles: 120, overdraw: 1 },
};
const FIXED = ["rate", "life", "flashes", "red"]; // no reason lifts these
const FIELD_OF_VIEW = 70; // degrees from top to bottom, on a wide screen
const WIDE = 16 / 9;
const STEP = 1 / 120;

const isNumber = (value) => typeof value === "number" && Number.isFinite(value);
const isRange = (value, low = -Infinity) => Array.isArray(value) && value.length === 2
  && value.every(isNumber) && value[0] >= low && value[0] <= value[1];
const isKeys = (keys, isValue) => Array.isArray(keys) && keys.length >= 2 && keys.length <= 20
  && keys.every((key) => Array.isArray(key) && key.length === 2 && isNumber(key[0])
    && isValue(key[1]))
  && keys[0][0] === 0 && keys.at(-1)[0] === 1
  && keys.every(([at], index) => index === 0 || at > keys[index - 1][0]);
const isText = (value) => typeof value === "string" && value.trim() !== "";
const isCount = (value) => Number.isInteger(value) && value >= 0 && value <= 1000;
const oneOf = (...names) => [(value) => names.includes(value), `one of ${names.join(", ")}`];

// ---- The form -----------------------------------------------------------------------------

const NEEDED = {
  name: [isText, "a name"],
  job: [isText, "its job in one sentence; a layer without a job goes"],
  texture: [isText, "the name of a picture"],
  count: [(value) => isCount(value) && value > 0, "a whole number from 1 to 1000"],
  low: [isCount, "the count for weak devices, 0 to leave the layer out"],
  life: [(value) => isRange(value, 0.01), "[shortest, longest] in seconds"],
  size: [(value) => isKeys(value, (size) => isNumber(size) && size >= 0),
    "keys such as [[0, 1], [1, 2]], from 0 to 1, at most 20"],
  alpha: [(value) => isKeys(value, (alpha) => isNumber(alpha) && alpha >= 0 && alpha <= 1),
    "keys such as [[0, 1], [1, 0]] with values from 0 to 1"],
  blend: oneOf("normal", "add"),
};
const ALLOWED = {
  grid: oneOf(1, 2, 4, 8),
  at: [(value) => isNumber(value) && value >= 0, "seconds from 0"],
  over: [(value) => isNumber(value) && value >= 0, "seconds from 0"],
  lit: oneOf(true, false),
  flash: oneOf(true, false),
  direction: oneOf("up", "forward", "back"),
  lift: [(value) => isNumber(value) && Math.abs(value) <= 90, "degrees from -90 to 90"],
  spread: [(value) => isNumber(value) && value >= 0 && value <= 180, "degrees from 0 to 180"],
  speed: [(value) => isRange(value, 0), "[slowest, fastest] in units a second"],
  drag: [(value) => isNumber(value) && value >= 0, "a number from 0"],
  gravity: [isNumber, "a number"],
  align: oneOf("camera", "forward", "velocity", "flat"),
  turn: [isRange, "[lowest, highest] in degrees"],
  spin: [isRange, "[lowest, highest] in degrees a second"],
};

function layerProblems(layer, palette) {
  if (!layer || typeof layer !== "object") return ["a layer is no object"];
  const named = `layer ${layer.name ?? "without a name"}`;
  const problems = Object.entries(NEEDED)
    .filter(([key, [isGood]]) => !isGood(layer[key]))
    .map(([key, [, wanted]]) => `${named}: "${key}" needs ${wanted}`);
  for (const [key, value] of Object.entries(layer)) {
    if (key in NEEDED || key === "color") continue;
    if (!Object.hasOwn(ALLOWED, key)) problems.push(`${named}: nobody reads "${key}"`);
    else if (!ALLOWED[key][0](value)) problems.push(`${named}: "${key}" needs ${ALLOWED[key][1]}`);
  }
  const isColor = (name) => typeof name === "string" && Object.hasOwn(palette, name);
  if (!isColor(layer.color) && !isKeys(layer.color, isColor)) {
    problems.push(`${named}: "color" needs a name from the palette or keys of such names`);
  }
  return problems;
}

const FIELDS = ["name", "role", "main", "distance", "repeat", "duration", "palette", "layers",
  "allow", "onGround"];

export function formProblems(effect) {
  if (!effect || typeof effect !== "object") return ["it holds no effect"];
  const { name, role, main, distance, repeat, duration, palette, layers, allow, onGround } = effect;
  const problems = [];
  const need = (isGood, text) => { if (!isGood) problems.push(text); };
  need(isText(name), '"name" is missing');
  need(isText(role), '"role" needs one sentence: what, how often, from how far, what it says');
  need(isNumber(distance) && distance > 0, '"distance" needs the units from camera to effect');
  need(isNumber(repeat) && repeat > 0, '"repeat" needs how often a second it happens in play');
  need(isNumber(duration) && duration > 0 && duration <= 60,
    '"duration" needs the seconds after which everything is gone');
  need(onGround === undefined || typeof onGround === "boolean", '"onGround" is true or false');
  need(allow === undefined || (allow && typeof allow === "object"
    && Object.values(allow).every(isText)), '"allow" needs a reason for every check in it');
  problems.push(...Object.keys(effect).filter((key) => !FIELDS.includes(key))
    .map((key) => `nobody reads "${key}"`));
  const colors = palette && typeof palette === "object" ? palette : {};
  need(Object.keys(colors).length > 0 && Object.values(colors)
    .every((hex) => isText(hex) && /^#[0-9a-f]{6}$/i.test(hex)),
  '"palette" needs names with #RRGGBB');
  if (!Array.isArray(layers) || layers.length === 0) return [...problems, '"layers" is empty'];
  problems.push(...layers.flatMap((layer) => layerProblems(layer, colors)));
  need(new Set(layers.map((layer) => layer?.name)).size === layers.length,
    "two layers share a name");
  need(layers.some((layer) => layer?.name === main), '"main" must name the layer with the shape');
  return problems;
}

// Reads a description; one with a broken form cannot be played, so this stops.
export function readEffect(path) {
  let effect;
  try {
    effect = JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    if (error instanceof SyntaxError) throw new Error(`${path} is no JSON: ${error.message}`);
    throw error;
  }
  const problems = formProblems(effect);
  if (problems.length > 0) throw new Error([`${path}:`, ...problems.slice(0, 16)].join("\n"));
  return effect;
}

// ---- Measuring ----------------------------------------------------------------------------

const linear = (value) => (value <= 10.31475 ? value / 255 / 12.92
  : ((value / 255 + 0.055) / 1.055) ** 2.4);
const luminance = ([red, green, blue]) =>
  0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue);

const screenHeight = (distance) => 2 * distance * Math.tan((FIELD_OF_VIEW * Math.PI) / 360);
const screenArea = (distance) => screenHeight(distance) ** 2 * WIDE;
const coverOf = ({ texture }) => SHAPES[texture]?.cover ?? 0.3;

// Light and cost at every moment, as parts of the screen.
function course(effect, options) {
  const screen = screenArea(effect.distance);
  const end = endOf(layersFor(effect, options));
  const moments = [];
  for (let index = 0; index * STEP <= end; index += 1) {
    const sprites = spritesAt(effect, index * STEP, options);
    const area = ({ size }) => Math.min(size * size, screen) / screen;
    moments.push({ time: index * STEP, alive: sprites.length,
      // An engine fills the whole square of a particle, the empty part of its picture too.
      cost: sprites.reduce((sum, one) => sum + area(one), 0),
      light: sprites.reduce((sum, one) =>
        sum + area(one) * coverOf(one.layer) * one.alpha * luminance(one.color), 0) });
  }
  return moments;
}

// The highest value when the effect starts again `repeat` times a second.
function overlapping(moments, key, repeat) {
  const gap = Math.max(1, Math.round(1 / repeat / STEP));
  let most = 0;
  for (let first = 0; first < Math.min(gap, moments.length); first += 1) {
    let sum = 0;
    for (let at = first; at < moments.length; at += gap) sum += moments[at][key];
    most = Math.max(most, sum);
  }
  return most;
}

// Times at which a curve has gone up and down again by `step`, a tenth of its top if not given.
export function swings(values, times, step = Math.max(...values) * 0.1) {
  const found = [];
  let [rising, low, high] = [false, 0, 0];
  let top = 0;
  values.forEach((value, index) => {
    if (rising) {
      if (value > high) [high, top] = [value, times[index]];
      if (value < high - step) [rising, low] = [false, value];
      if (!rising) found.push(top);
    } else {
      low = Math.min(low, value);
      if (value > low + step) [rising, high, top] = [true, value, times[index]];
    }
  });
  if (rising) found.push(top);
  return found;
}

const mostInOneSecond = (times) => Math.max(0,
  ...times.map((start) => times.filter((time) => time >= start && time < start + 1 - 1e-9).length));

// Most ups and downs in a second when the effect starts again and again. What the gate does not
// hold back counts here, from the part of the screen that makes a flash.
function repeatedFlashes(effect) {
  const moments = course(effect, { flash: false });
  const gap = Math.max(1, Math.round(1 / effect.repeat / STEP));
  const light = Array.from({ length: moments.length + 2 * gap + Math.round(2 / STEP) }, () => 0);
  for (let first = 0; first < light.length; first += gap) {
    moments.forEach((moment, at) => {
      if (first + at < light.length) light[first + at] += moment.light;
    });
  }
  const ups = swings(light, light.map((_, index) => index * STEP), LIMITS.flashShare);
  // Only while the starts overlap as they do in play; the first and the last have other tops.
  const from = moments.length * STEP;
  return mostInOneSecond(ups.filter((time) => time >= from && time < from + 2));
}

const percent = (part) => `${(part * 100).toFixed(0)} %`;

export function measure(effect) {
  const full = course(effect, {});
  const low = course(effect, { low: true });
  return {
    full, low, end: endOf(effect.layers),
    particles: Math.round(overlapping(full, "alive", effect.repeat)),
    overdraw: overlapping(full, "cost", effect.repeat),
    lowOverdraw: overlapping(low, "cost", effect.repeat),
  };
}

// ---- The rules ----------------------------------------------------------------------------

const isFade = ({ alpha, size }) => alpha.at(-1)[1] === 0 || size.at(-1)[1] === 0;

function rateProblems({ layers }) {
  return layers.flatMap(({ name, over, count, low }) => {
    if (!over) return [];
    const [full, small] = [count / over, low / over];
    if (full > LIMITS.rate) {
      return [`${name} makes ${full.toFixed(0)} a second; Roblox stops at ${LIMITS.rate}`];
    }
    return small > LIMITS.phoneRate ? [`${name} makes ${small.toFixed(0)} a second in the small `
      + `version; Roblox stops at ${LIMITS.phoneRate} on phones`] : [];
  });
}

// A short bright layer that fills a visible part of the screen.
function isFlash(layer, effect) {
  const brightest = Math.max(...colorKeys(layer.color)
    .map(([, name]) => luminance(hexToRgb(effect.palette[name]))));
  const share = (widest(layer) ** 2 * coverOf(layer)) / screenArea(effect.distance);
  return layer.life[1] <= 0.2 && brightest >= 0.5 && share >= LIMITS.flashShare;
}

function flashProblems(effect, { full }) {
  const { layers, repeat, main } = effect;
  const problems = layers.filter((layer) => !layer.flash && isFlash(layer, effect))
    .map(({ name }) => `${name} is a flash; mark it "flash": true, so the player can hold it back`);
  const flashes = layers.filter(({ flash }) => flash === true);
  const moments = flashes.map(({ at = 0 }) => at);
  if (moments.length > 0 && Math.max(...moments) - Math.min(...moments) > 0.03) {
    problems.push("its flashes start at different moments; one flash per effect");
  }
  for (const { name, alpha, count, over } of flashes) {
    const times = Array.from({ length: 101 }, (_, index) => index / 100);
    if (over || count > 1 || swings(times.map((time) => numberAt(alpha, time)), times).length > 1) {
      problems.push(`${name} flickers; a flash goes up and down once`);
    }
  }
  if (repeat > LIMITS.flashes && flashes.some(({ name }) => name === main)) {
    problems.push(`${main} is the main shape and a flash, ${repeat} times a second; only `
      + `${LIMITS.flashes} may flash, so the others would show nothing`);
  }
  const ups = swings(full.map(({ light }) => light), full.map(({ time }) => time));
  const most = mostInOneSecond(ups);
  if (most > LIMITS.flashes) {
    problems.push(`its light goes up and down ${most} times in a second, `
      + `${LIMITS.flashes} at most`);
  }
  const repeated = repeatedFlashes(effect);
  if (repeated > LIMITS.flashes) {
    problems.push(`started ${repeat} times a second, its light goes up and down ${repeated} times `
      + `on ${percent(LIMITS.flashShare)} of the screen or more, ${LIMITS.flashes} at most`);
  }
  return problems;
}

function redProblems({ layers, palette }) {
  return layers.filter(({ flash }) => flash).flatMap(({ name, color }) => colorKeys(color)
    .filter(([, key]) => {
      const [red, green, blue] = hexToRgb(palette[key]).map(linear);
      return red / (red + green + blue || 1) >= 0.8;
    }).map(([, key]) => `${name} flashes in saturated red (${key}), the riskiest color`));
}

const widest = ({ size }) => Math.max(...size.map(([, value]) => value));

// The main shape 0.1 s after the start, for the particle that dies first.
function mainProblems({ layers, main, distance }) {
  const { at = 0, life, alpha, size } = layers.find(({ name }) => name === main);
  const part = (0.1 - at) / life[0];
  if (part < 0 || part >= 1 || numberAt(alpha, part) < 0.5) {
    return [`the main shape ${main} cannot be seen 0.1 s after the start`];
  }
  const share = numberAt(size, part) / screenHeight(distance);
  return share >= LIMITS.mainShare ? [] : [`the main shape ${main} is ${percent(share)} of the `
    + `screen's height wide 0.1 s after the start, ${percent(LIMITS.mainShare)} at least`];
}

function groundProblems({ layers, palette, main, duration }) {
  const needed = widest(layers.find(({ name }) => name === main)) * 0.8;
  const holding = layers.filter((layer) => layer.blend === "normal" && widest(layer) >= needed
    && (layer.at ?? 0) <= duration * LIMITS.early
    && Math.max(...layer.alpha.map(([, value]) => value)) >= 0.5
    && colorKeys(layer.color).some(([from, name]) =>
      from <= 0.5 && luminance(hexToRgb(palette[name])) <= LIMITS.dark));
  if (holding.length === 0) {
    return [`only light colors, added light or small dark parts: ${main} vanishes on snow, sand `
      + "and sky; put a darker layer with normal blending behind it"];
  }
  return holding.some(({ low }) => low > 0) ? [] : ["the small version drops the dark layer "
    + `${holding[0].name}, so ${main} vanishes on light ground`];
}

function lowProblems({ layers, main }, { overdraw, lowOverdraw }) {
  const problems = [];
  if (layers.find(({ name }) => name === main).low === 0) {
    problems.push(`the small version drops the main shape ${main}`);
  }
  const bigger = layers.find(({ low, count }) => low > count);
  if (bigger) problems.push(`${bigger.name} has more particles in the small version`);
  if (overdraw > LIMITS.smallAnyway && lowOverdraw > overdraw * LIMITS.lowShare) {
    problems.push(`the small version costs ${percent(lowOverdraw / overdraw)} of the full one, `
      + `${percent(LIMITS.lowShare)} at most; take away large soft layers first`);
  }
  return problems;
}

export function judge(effect, measured) {
  const { layers, palette, duration, repeat } = effect;
  const { full, end, particles, overdraw } = measured;
  const often = repeat >= 1;
  const budget = often ? LIMITS.often : LIMITS.rare;
  const which = often ? "something frequent" : "something rare";
  const used = new Set(layers.flatMap(({ color }) => colorKeys(color).map(([, name]) => name)));
  const unused = Object.keys(palette).filter((name) => !used.has(name));
  const top = Math.max(...full.map(({ light }) => light));
  const peak = full.find(({ light }) => light >= top * 0.9).time;
  const say = (isBad, text) => (isBad ? [text] : []);
  const results = {
    rate: rateProblems(effect),
    life: layers.filter(({ life }) => life[1] > LIMITS.life).map(({ name, life }) =>
      `${name} lives ${life[1]} s; Roblox cuts it at ${LIMITS.life}`),
    emitters: say(layers.length > budget.emitters,
      `${layers.length} layers for ${which}, ${budget.emitters} at most`),
    particles: say(particles > budget.particles,
      `${particles} particles at once for ${which}, ${budget.particles} at most`),
    overdraw: say(overdraw > budget.overdraw, `its squares fill ${percent(overdraw)} of the screen `
      + `on top of each other, ${percent(budget.overdraw)} at most for ${which}`),
    colors: [
      ...say(used.size > LIMITS.colors, `${used.size} colors, ${LIMITS.colors} at most`),
      ...say(unused.length > 0, `colors nobody uses: ${unused.join(", ")}`)],
    early: say(peak > duration * LIMITS.early, `it is brightest at ${peak.toFixed(2)} s, `
      + `later than the first quarter of ${duration} s`),
    main: mainProblems(effect),
    fade: layers.filter((layer) => !isFade(layer)).map(({ name }) =>
      `${name} pops away; end its alpha or its size at 0`),
    cleanup: [
      ...say(end > duration + 1e-9, `the last particle dies at ${end.toFixed(2)} s, after the `
        + `duration of ${duration} s`),
      ...say(duration > LIMITS.long, `it stays ${duration} s, ${LIMITS.long} at most`)],
    flat: layers.filter(({ align, texture }) => align === "flat"
      && Object.hasOwn(SHAPES, texture) && !["dot", "ring"].includes(texture)).map(({ name }) =>
      `${name} lies flat, and which way its picture then points is not documented; `
      + "use a round picture"),
    flashes: flashProblems(effect, measured),
    red: redProblems(effect),
    "light-ground": groundProblems(effect),
    low: lowProblems(effect, measured),
  };
  const allowed = effect.allow ?? {};
  const wrong = Object.keys(allowed).filter((name) =>
    FIXED.includes(name) || !Object.hasOwn(results, name));
  results.allow = wrong.map((name) => `"${name}" cannot be allowed away`);
  return Object.entries(results).map(([check, problems]) => {
    const reason = wrong.includes(check) ? undefined : allowed[check];
    return { check, problems: reason ? [] : problems,
      waived: reason && problems.length > 0
        ? `${check}: ${problems.join("; ")} (${reason})` : null };
  });
}
