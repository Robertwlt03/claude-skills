// Opens a small browser game in an installed Chrome, presses its real keys, touches it like a
// phone, and reports what a player would run into: an error, an empty picture, a dead key, a key
// that stays down, an end or a restart that the page never shows, text nobody can read. Keeps one
// picture of each phase.
//
// Start:  node page-check.mjs <index.html> <players.mjs> [--out <folder>] [--chrome <path>]
// Needs:  Node 22 or later and Chrome or Edge (or CHROME=<path>), no packages. It RUNS both files,
//         so use it on your own game only. The page gets no internet.
// Writes: the pictures, page-check.log and check-result.json into --out, without it into the
//         folder "page-check" next to the game. Exit 0 when clean, 1 on findings, 2 when the check
//         could not run. What the two files must offer stands in references/page.md.

import { Buffer } from "node:buffer";
import { existsSync, mkdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import process from "node:process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { isDeepStrictEqual, parseArgs } from "node:util";

import { Finding, findChrome, keyEvent, openChrome } from "./chrome.mjs";
import { randomFrom, specOf } from "./play-check.mjs";

const DESKTOP = { width: 1280, height: 720 };
const PHONE = { width: 390, height: 844, phone: true };
const PHONE_TURNED = { width: 844, height: 390, phone: true };
const FRAME = 1000 / 60; // ms
const DECIDE = 6; // frames between two decisions of a simulated player
const PRESS = 2; // frames a tap is held
const HOLD = 12; // frames a key is tried for
const ROUNDS = 10; // tries to reach each end
const SPOTS = 20; // pixels that must differ before two pictures, or a picture and nothing, do
const PHASES = ["ready", "play", "won", "lost"];
// px. Phone: Apple's smallest size for iOS text. Desktop: 18 at 1080p, as for games on a PC.
const SMALLEST = { phone: 11, desktop: 12 };
const ENDS = new Set(["won", "lost"]);
const STAGES = [ // in this order; each lists the checks it answers
  [["load", "start-key", "stands-still"], asAPersonOpensIt],
  [["frame-rate"], checkPace],
  [["blank"], checkFirstPictures],
  [["dead-key", "lost-tap", "unseen"], checkKeys],
  [["stuck-key"], checkFocusLoss],
  [["dead-touch", "outside"], checkPhone],
  [["no-end", "unseen-end", "restart"], checkEnds],
  [["tiny-text", "text-overlap", "text-cut"], checkTexts],
  [["page-error", "network"], () => {}], // collected on the way
];
const KINDS = STAGES.flatMap(([kinds]) => kinds);
const HARD = new Set(["load", "start-key", "stands-still", "frame-rate", "blank", "restart",
  "unseen-end", "page-error"]); // no excuse

const fail = (message) => { throw new Error(message); };
const asList = (value) => (Array.isArray(value) ? value : [value]);
const round2 = (value) => Math.round(value * 100) / 100;

// ---- What runs inside the page ------------------------------------------------------------

// Takes over clock, timers and chance, so that two visits with the same keys are the same round.
// Time passes in __frames(count, ms) only.
function ownClock(random) {
  const jobs = new Map(); // waiting callbacks by number
  const birth = Date.UTC(2027, 0, 1);
  let now = 0, last = 0;
  const plan = (call, wait, every) => {
    jobs.set(last += 1, { at: now + (Number(wait) || 0), every, call });
    return last;
  };
  const fire = (id, job) => {
    while (jobs.has(id) && job.at <= now) {
      if (job.every) job.at += job.every;
      else jobs.delete(id);
      try { job.call(); } catch (error) { reportError(error); }
    }
  };
  window.requestAnimationFrame = (call) => plan(() => call(now), 0);
  window.setTimeout = (call, wait, ...given) => plan(() => call(...given), wait);
  window.setInterval = (call, wait, ...given) =>
    plan(() => call(...given), wait, Math.max(4, Number(wait) || 0));
  for (const name of ["cancelAnimationFrame", "clearTimeout", "clearInterval"]) {
    window[name] = (id) => jobs.delete(id);
  }
  performance.now = () => now;
  window.Date = class extends Date {
    constructor(...given) { super(...(given.length ? given : [birth + now])); }
    static now() { return birth + now; }
  };
  Math.random = random;
  window.__frames = (count, ms) => {
    for (let i = 0; i < count; i += 1) {
      now += ms;
      window.__frame = (window.__frame ?? 0) + 1;
      for (const [id, job] of [...jobs]) fire(id, job);
    }
    window.__remember?.();
  };
  window.__isIdle = () => jobs.size === 0; // nobody asks for a next frame
}

// Where the playing field lies: the biggest canvas, without the bars object-fit leaves around it.
function fieldOf(canvas) {
  const rect = canvas.getBoundingClientRect();
  const fit = getComputedStyle(canvas).objectFit;
  let x = rect.width / canvas.width, y = rect.height / canvas.height;
  if (fit === "contain" || fit === "scale-down") x = y = Math.min(x, y);
  if (fit === "cover") x = y = Math.max(x, y);
  const width = canvas.width * x, height = canvas.height * y;
  return { x: rect.x + (rect.width - width) / 2, y: rect.y + (rect.height - height) / 2, width,
    height, scaleX: x, scaleY: y };
}

// Notes every text a canvas draws. __look() draws one more frame and says what can be read in it,
// and what of it was not there before the round ended.
function readTexts() {
  const drawn = [];
  const before = new Set(); // words and elements of the title and of the round
  const pen = CanvasRenderingContext2D.prototype;
  const hasEnded = () => ["won", "lost"].includes(window.game?.state?.phase);
  const wordsOf = (text) => String(text).replace(/\d[\d.,:]*/g, "#").trim(); // a score is no news
  let frame = 0;
  // A page that stops drawing leaves its last picture, so a list lasts until something is drawn.
  const startFrame = () => {
    if (frame !== window.__frame) drawn.length = 0;
    frame = window.__frame;
  };
  const note = (context, text, x, y) => {
    if (!context.canvas.isConnected || !String(text).trim() || context.globalAlpha === 0) return;
    const ink = context.measureText(text);
    const turn = context.getTransform();
    const field = fieldOf(context.canvas);
    const corners = [[x - ink.actualBoundingBoxLeft, y - ink.actualBoundingBoxAscent],
      [x + ink.actualBoundingBoxRight, y + ink.actualBoundingBoxDescent]]
      .map(([left, top]) => turn.transformPoint(new DOMPoint(left, top)))
      .map((point) => [field.x + point.x * field.scaleX, field.y + point.y * field.scaleY]);
    const size = parseFloat(/([\d.]+)px/.exec(context.font)?.[1]);
    drawn.push({ text: String(text), size: size * Math.hypot(turn.c, turn.d) * field.scaleY,
      left: Math.min(corners[0][0], corners[1][0]), right: Math.max(corners[0][0], corners[1][0]),
      top: Math.min(corners[0][1], corners[1][1]), bottom: Math.max(corners[0][1], corners[1][1]),
      room: { left: field.x, top: field.y, right: field.x + field.width,
        bottom: field.y + field.height } });
  };
  // window.__ink "none" leaves out the texts of the end, "loud" paints them so that they show.
  const paintLoud = (context, paint) => {
    context.save();
    Object.assign(context, { globalAlpha: 1, globalCompositeOperation: "source-over",
      filter: "none", shadowColor: "transparent", fillStyle: "#f0f", strokeStyle: "#f0f" });
    paint();
    context.restore();
  };
  for (const name of ["clearRect", "fillRect", "drawImage", "fill", "stroke", "fillText",
    "strokeText"]) {
    const real = pen[name];
    pen[name] = function draw(...given) {
      if (this.canvas.isConnected) startFrame();
      if (name.endsWith("Text")) note(this, ...given);
      if (!name.endsWith("Text") || !window.__ink || !isOfEnd({ text: given[0] })) {
        real.apply(this, given);
      } else if (window.__ink === "loud") {
        paintLoud(this, () => real.apply(this, given));
      }
    };
  }
  const isShown = (node) => node.data.trim() && node.parentElement.checkVisibility(
    { opacityProperty: true, visibilityProperty: true });
  function* pageTexts() {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const range = document.createRange();
      range.selectNodeContents(walker.currentNode);
      const { left, right, top, bottom } = range.getBoundingClientRect();
      if (right > left && isShown(walker.currentNode)) yield { text: walker.currentNode.data.trim(),
        owner: walker.currentNode.parentElement,
        size: parseFloat(getComputedStyle(walker.currentNode.parentElement).fontSize),
        left, right, top, bottom,
        room: { left: 0, top: 0, right: innerWidth, bottom: innerHeight } };
    }
  }
  const elements = () => [...document.body.querySelectorAll("*")].filter((one) =>
    one.getClientRects().length && one.checkVisibility({ opacityProperty: true,
      visibilityProperty: true }));
  window.__remember = () => {
    if (!document.body || hasEnded()) return;
    for (const { text } of [...drawn, ...pageTexts()]) before.add(wordsOf(text));
    for (const one of elements()) before.add(one);
  };
  const isNew = ({ text }) => /[^\s#%/()+-]/.test(wordsOf(text)) && !before.has(wordsOf(text));
  const isOfEnd = (text) => hasEnded() && isNew(text);
  const dye = ({ owner }) => {
    const color = window.__ink === "loud" ? "#f0f" : "transparent";
    owner.style.setProperty("-webkit-text-fill-color", color, "important");
    owner.style.setProperty("text-shadow", "none", "important");
  };
  const shrink = ({ owner, ...text }, by) => ({ ...text, size: text.size * by });
  window.__look = () => {
    window.__frames(1, 1000 / 60);
    if (window.__ink) [...pageTexts()].filter(isOfEnd).forEach(dye);
    const [canvas] = [...document.querySelectorAll("canvas")]
      .sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight);
    const { x, y, width, height } = canvas ? fieldOf(canvas)
      : { x: 0, y: 0, width: innerWidth, height: innerHeight };
    const page = document.documentElement; // its size, because a phone zooms out on a wide page
    const wide = page.clientWidth, high = page.clientHeight;
    return {
      fresh: [...drawn, ...pageTexts()].filter(isNew)
        .map((text) => ({ ...shrink(text, 1), text: wordsOf(text.text) })),
      hasNewElement: elements().some((one) => !before.has(one)),
      // A phone shrinks a page without a viewport tag, and its texts with it.
      texts: [...drawn, ...pageTexts()].map((text) => shrink(text, visualViewport.scale)),
      field: { x: Math.max(0, x), y: Math.max(0, y), width: Math.min(width, innerWidth),
        height: Math.min(height, innerHeight) },
      outside: Math.round(Math.max(page.scrollWidth - wide, page.scrollHeight - high, -x, -y,
        x + width - wide, y + height - high)),
      isWide: canvas ? canvas.width > canvas.height : false,
    };
  };
}

async function pixelsOf(data) {
  const image = new Image();
  image.src = `data:image/png;base64,${data}`;
  await image.decode();
  const pen = new OffscreenCanvas(image.width, image.height).getContext("2d");
  pen.drawImage(image, 0, 0);
  return pen.getImageData(0, 0, image.width, image.height).data;
}

// How many pixels the letters have, and how many pixels stand out from the same picture without
// the text by a contrast of 3 to 1 or more, counted as WCAG does.
async function compareInk(...pictures) {
  const [real, without, loud] = await Promise.all(pictures.map(pixelsOf));
  const light = (pixels, i) => [0.2126, 0.7152, 0.0722].reduce((sum, weight, k) => {
    const part = pixels[i + k] / 255;
    return sum + weight * (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4);
  }, 0.05);
  let letters = 0, seen = 0;
  for (let i = 0; i < real.length; i += 4) {
    if ([0, 1, 2].some((k) => Math.abs(loud[i + k] - without[i + k]) > 128)) letters += 1;
    const [one, other] = [light(real, i), light(without, i)];
    if (Math.max(one, other) / Math.min(one, other) >= 3) seen += 1;
  }
  return { letters, seen };
}

// Counts pixels: those unlike the second picture, or without one, unlike the most common color.
async function countPixels(...pictures) {
  const [one, other] = await Promise.all(pictures.map(pixelsOf));
  const colors = new Map();
  let changed = 0;
  for (let i = 0; i < one.length; i += 4) {
    const color = one[i] << 16 | one[i + 1] << 8 | one[i + 2];
    colors.set(color, (colors.get(color) ?? 0) + 1);
    if (other && [0, 1, 2].some((k) => Math.abs(one[i + k] - other[i + k]) > 24)) changed += 1;
  }
  return other ? changed : one.length / 4 - Math.max(...colors.values());
}

// JSON has no Infinity, and the contract allows it.
const READ_STATE = `JSON.stringify(window.game.state, (key, value) =>
  (Math.abs(value) === Infinity ? "~" + value : value))`;
const revive = (key, value) => (/^~-?Infinity$/.test(value) ? Number(value.slice(1)) : value);
const HAS_LOADED = `[location.href !== "about:blank" && document.readyState === "complete",
  typeof window.game?.step === "function" && Boolean(window.game.state)]`;

// ---- A visit ------------------------------------------------------------------------------

const before = (seed) => `(${ownClock})((${randomFrom})(${seed}));\n${fieldOf}\n(${readTexts})();`;

async function load(tab, url) {
  await tab.go(url);
  let tries = 0; // counted from the moment the page is there, so a slow file costs none
  while (tries < 30) {
    const [isThere, hasHandle] = await tab.run(HAS_LOADED);
    if (isThere && hasHandle) return;
    if (isThere) tries += 1;
    await new Promise((done) => { setTimeout(done, 30); });
  }
  throw new Finding("load", "the page offers no window.game with the handle from contract.md");
}

const readState = async (tab, first = "") => JSON.parse(await tab.run(`${first};${READ_STATE}`),
  revive);

// What is down, whether key or finger, and how to change it.
function handOn(tab) {
  let down = []; // { code } or { id, from, to }
  const fingers = (list, end) => list.filter(({ from }) => from)
    .map(({ id, ...way }) => ({ id, x: way[end][0], y: way[end][1] }));
  const has = (list, one) => list.some((other) => isDeepStrictEqual(other, one));
  return async (wanted) => {
    const gone = down.filter((one) => !has(wanted, one));
    const added = wanted.filter((one) => !has(down, one));
    const kept = down.filter((one) => has(wanted, one));
    for (const { code } of gone.filter((one) => one.code)) await tab.key(code, false);
    for (const { code } of added.filter((one) => one.code)) await tab.key(code, true);
    down = wanted;
    const resting = fingers(kept, "to");
    if (fingers(gone, "to").length) await tab.fingers(resting.length ? "touchMove" : "touchEnd",
      resting);
    if (!fingers(added, "to").length) return;
    await tab.fingers("touchStart", [...resting, ...fingers(added, "from")]);
    await tab.fingers("touchMove", fingers(wanted, "to"));
  };
}

/** One round in its own tab. The clock stands still until frames() lets time pass. */
async function openRound(game, { seed = 1, device = game.device } = {}) {
  const size = device === "touch" ? game.phoneSize : DESKTOP;
  const tab = await game.openTab({ ...size, before: before(seed) });
  await load(tab, game.url);
  const hold = handOn(tab);
  const visit = {
    tab, hold, device, seed, state: null, log: [],
    async frames(count, ms = FRAME) {
      visit.state = await readState(tab, `__frames(${count}, ${ms})`);
      return visit.state;
    },
    async tap(controls) {
      await hold(controls);
      await visit.frames(PRESS);
      await hold([]);
      return visit.frames(PRESS);
    },
    async look(phase) {
      const seen = await tab.run("__look()");
      const png = await tab.picture(seen.field);
      const name = `${device === "touch" ? "phone-" : ""}${phase}`;
      if (game.out) writeFileSync(join(game.out, `${name}.png`), Buffer.from(png, "base64"));
      game.texts.push({ name, device, texts: seen.texts });
      if (await game.count(png) < SPOTS) {
        game.add("blank", `the picture "${name}" shows a single color`);
      }
      return { ...seen, png };
    },
  };
  await visit.frames(5);
  return visit;
}

async function startRound(game, options) {
  const visit = await openRound(game, options);
  const { phase } = await visit.tap(game.startControls(visit.device));
  if (phase === "ready") {
    throw new Finding(visit.device === "touch" ? "dead-touch" : "start-key",
      `the start ${visit.device === "touch" ? "touch" : "key"} leaves the phase at "ready"`);
  }
  return visit;
}

// ---- The checks ---------------------------------------------------------------------------

// With the browser's own clock, as after a double click.
async function asAPersonOpensIt(game) {
  const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });
  const tab = await game.openTab(game.device === "touch" ? game.phoneSize : DESKTOP);
  await load(tab, game.url);
  await wait(300);
  const opened = await readState(tab);
  if (opened.phase !== "ready") {
    throw new Finding("load", `the page opens in the phase "${opened.phase}", not in "ready"`);
  }
  const hold = handOn(tab);
  await hold(game.startControls(game.device));
  await wait(80);
  await hold([]);
  await wait(200);
  const started = await readState(tab);
  if (started.phase === "ready") {
    throw new Finding("start-key", 'pressing start as a person does leaves the phase at "ready"');
  }
  await wait(600);
  const later = await readState(tab);
  if (later.phase === "play" && later.time - started.time < 0.1) {
    throw new Finding("stands-still", "the round starts, but no time passes: does the page ask for "
      + "the next frame, and call step()?");
  }
  if (game.spec.page.touch) await turnPhone(game);
}

// People turn the phone for a game that is wider than high.
async function turnPhone(game) {
  const visit = await openRound(game, { device: "touch" });
  const { isWide } = await visit.tab.run("__look()");
  if (isWide) game.phoneSize = PHONE_TURNED;
}

// play-check shows that the rules keep time. This shows that the page hands them the right time.
async function checkPace(game) {
  for (const rate of [30, 60, 120]) {
    const visit = await startRound(game);
    const { time } = visit.state;
    const { phase, time: later } = await visit.frames(rate / 2, 1000 / rate);
    if (phase !== "play" || Math.abs(later - time - 0.5) <= 0.07) continue;
    throw new Finding("frame-rate", `at ${rate} frames per second, half a second counts as `
      + `${round2(later - time)} s: hand step() the seconds since the last frame`);
  }
}

async function checkFirstPictures(game) {
  const visit = await openRound(game);
  await visit.look("ready");
  await visit.tap(game.startControls(visit.device));
  await visit.frames(30);
  await visit.look("play");
}

const activeValues = ({ spec }, name) => spec.inputs[name]
  .filter((value) => value !== spec.rest[name]);

// A round in which `first` is held for a moment and then `pressed`, for 0 frames or HOLD.
async function tryOut(game, device, { first, pressed, frames }) {
  const visit = await startRound(game, { device });
  await visit.frames(HOLD);
  await visit.hold(first);
  await visit.frames(first.length ? HOLD : 0);
  await visit.hold(pressed);
  await visit.frames(frames);
  if (!frames) await visit.hold([]);
  await visit.frames(HOLD - frames);
  return visit;
}

// Presses `control` in one visit and not in another, and says whether the rules noticed. The
// visit without it is the same for many controls, so it is kept until the check is over.
async function answers(game, device, control, { first = [], frames = HOLD } = {}) {
  const name = JSON.stringify([device, first]);
  const untouched = game.untouched.get(name)
    ?? await tryOut(game, device, { first, pressed: [], frames: HOLD });
  game.untouched.set(name, untouched);
  const pressed = await tryOut(game, device, { first, pressed: [control], frames });
  return { ends: [pressed, untouched],
    noticed: !isDeepStrictEqual(pressed.state, untouched.state) };
}

// A figure at the left wall cannot go left, so a dead control gets a second try after another one.
async function isLive(game, device, name, value, control) {
  const plain = await answers(game, device, control);
  if (plain.noticed) return plain;
  const other = activeValues(game, name).filter((one) => one !== value)
    .flatMap((one) => game.controls(device, name, one).slice(0, 1))[0];
  return other ? answers(game, device, control, { first: [other] }) : plain;
}

const nameOf = ({ code, from }) => code ?? `a finger at ${from.map(round2).join(", ")}`;

async function checkControls(game, device, kind) {
  for (const name of Object.keys(game.spec.inputs)) {
    let seen = null;
    for (const value of activeValues(game, name)) {
      const controls = game.controls(device, name, value);
      if (!controls.length) game.skip(kind, `${device} for ${name} = ${value}: not in the file`);
      for (const control of controls) {
        const { ends, noticed } = await isLive(game, device, name, value, control);
        if (noticed) seen ??= { control, ends };
        else game.add(kind, `${nameOf(control)} (${name} = ${value}) changes nothing in the game`);
      }
    }
    if (seen) await checkAnswer(game, name, seen);
  }
}

// The first live control of an input: does the picture follow, and does a quick tap count?
async function checkAnswer(game, name, { control, ends: [pressed, untouched] }) {
  const [one, other] = [await pressed.tab.picture(), await untouched.tab.picture()];
  if (await game.count(one, other) < SPOTS) {
    game.add("unseen", `${nameOf(control)} changes the state, but not the picture`);
  }
  if (!game.spec.taps.includes(name)) return;
  const { noticed } = await answers(game, pressed.device, control, { frames: 0 });
  if (!noticed) {
    game.add("lost-tap", `${nameOf(control)}: a tap between two frames is lost in the page`);
  }
}

async function checkKeys(game) {
  if (!game.spec.taps.length) game.skip("lost-tap", "no taps in the players file");
  if (game.device === "keys") await checkControls(game, "keys", "dead-key");
  else game.skip("dead-key", "no keys in the players file");
}

// Alt and Tab while a key is down: its release never reaches the page.
async function checkFocusLoss(game) {
  const name = Object.keys(game.spec.inputs).find((one) => !game.spec.taps.includes(one)
    && game.controls("keys", one, activeValues(game, one)[0]).length);
  if (!name) {
    game.skip("stuck-key", "no key that is held");
    return;
  }
  const [control] = game.controls("keys", name, activeValues(game, name)[0]);
  const ends = [];
  for (const releases of [true, false]) {
    const visit = await startRound(game, { device: "keys" });
    await visit.hold([control]);
    await visit.frames(PRESS);
    if (releases) await visit.hold([]);
    await visit.tab.run("void dispatchEvent(new Event('blur'))");
    await visit.frames(PRESS);
    for (const { code } of game.startControls("keys")) { // wakes a game that has paused
      await visit.tab.key(code, true);
      await visit.tab.key(code, false);
    }
    ends.push(await visit.frames(HOLD));
  }
  if (!isDeepStrictEqual(ends[0], ends[1])) {
    game.add("stuck-key", `${nameOf(control)} stays down after the window lost the focus: forget `
      + 'all keys on "blur"');
  }
}

async function checkPhone(game) {
  if (!game.spec.page.touch) {
    for (const kind of ["dead-touch", "outside"]) game.skip(kind, "no touch in the players file");
    return;
  }
  const visit = await openRound(game, { device: "touch" });
  const { outside } = await visit.look("ready");
  const { width, height } = game.phoneSize;
  if (outside > 1) {
    game.add("outside", `${outside} px lie outside a phone screen of ${width} by ${height}`);
  }
  await visit.tap(game.startControls("touch"));
  await visit.frames(30);
  await visit.look("play");
  await checkControls(game, "touch", "dead-touch");
}

// Who tries to reach an end: somebody who does nothing, the players file, and pure chance.
function* playersFor({ spec }, missing) {
  const random = randomFrom(7);
  const any = (values) => values[Math.floor(random() * values.length)];
  yield { seed: 1, decide: () => ({}) };
  for (let seed = 1; seed <= ROUNDS && missing.size; seed += 1) {
    const memory = {};
    yield { seed, decide: (state) => spec.play(state, { random, memory }) ?? {} };
  }
  for (let seed = 1; seed <= ROUNDS && missing.size; seed += 1) {
    yield { seed, decide: () => Object.fromEntries(Object.entries(spec.inputs)
      .map(([name, values]) => [name, any(values)])) };
  }
}

async function playOut(game, visit, decide) {
  const turns = (game.spec.limits.seconds * 60) / DECIDE;
  for (let turn = 0; turn < turns && !ENDS.has(visit.state.phase); turn += 1) {
    visit.log[turn] = decide(visit.state, turn);
    const pressed = Object.entries(visit.log[turn])
      .filter(([name, value]) => value !== game.spec.rest[name] && value !== false);
    const held = [], all = [];
    for (const [name, value] of pressed) {
      const [control] = game.controls(visit.device, name, value);
      if (!control) game.leftOut.add(`${name} = ${value}`);
      if (control) all.push(control);
      if (control && !game.spec.taps.includes(name)) held.push(control);
    }
    await visit.hold(all);
    await visit.frames(PRESS);
    await visit.hold(held);
    await visit.frames(DECIDE - PRESS);
  }
  await visit.hold([]);
  return visit.state.phase;
}

// Plays the recorded round again with the texts of its end painted in another way, see `__ink`.
async function repeatEnd(game, { seed, log, state: { phase } }, ink) {
  const visit = await openRound(game, { seed });
  await visit.tab.run(`void (window.__ink = "${ink}")`);
  await visit.tap(game.startControls(visit.device));
  const again = await playOut(game, visit, (_, turn) => log[turn] ?? {});
  await visit.frames(60);
  await visit.tab.run("void __look()");
  const picture = (box) => visit.tab.picture(box);
  return { isSame: again === phase, picture, close: () => visit.tab.close() };
}

// The words of the end that stand out from what lies behind them: the same moment without them
// and in a loud color shows where the letters are and what they cover.
async function readableWords(game, visit, fresh) {
  const without = await repeatEnd(game, visit, "none"), loud = await repeatEnd(game, visit, "loud");
  const words = [];
  for (const { text, left, top, right, bottom, room } of fresh) {
    const x = Math.max(left, room.left, 0), y = Math.max(top, room.top, 0);
    const width = Math.min(right, room.right) - x, height = Math.min(bottom, room.bottom) - y;
    if (width < 1 || height < 1) continue;
    const box = { x, y, width, height };
    const { letters, seen } = await game.compareInk(await visit.tab.picture(box),
      await without.picture(box), await loud.picture(box));
    if (seen >= SPOTS && seen >= letters / 2) words.push(text);
  }
  await without.close();
  await loud.close();
  return without.isSame && loud.isSame ? words.sort().join(" ") : null;
}

// Draws the same moment twice more, once as if the round still ran. Without a difference the page
// does not show the end. Returns what was found out: "same", "differs" or "unknown".
async function compareWithPlay({ count }, { tab, state: { phase } }) {
  if (await tab.run("__isIdle()")) return "unknown"; // it draws no more, whatever the phase
  const draw = async (shown) => {
    const now = await tab.run(`game.state.phase = "${shown}"; __frames(1, 0); game.state.phase`);
    return now === shown ? tab.picture() : null;
  };
  const pictures = [await draw(phase), await draw(phase), await draw("play")];
  await draw(phase);
  if (pictures.includes(null)) return "unknown";
  const [first, second, asPlay] = pictures;
  if (await count(first, second) >= SPOTS) return "unknown"; // it flickers by itself
  return await count(second, asPlay) < SPOTS ? "same" : "differs";
}

// Does the page say that the round is over? A new text does. Of a picture only a person can tell.
async function checkEndShown(game, visit, seen) {
  const { phase } = visit.state;
  const words = seen.fresh.length ? await readableWords(game, visit, seen.fresh) : "";
  game.endWords.set(phase, words);
  if (words) return;
  if (words === null) {
    game.skip("unseen-end", `"${phase}" came out otherwise when the round was played again`);
    return;
  }
  if (seen.fresh.length) {
    game.add("unseen-end", `after "${phase}" the text ${quote(seen.fresh[0])} cannot be read: too `
      + "close to the color behind it, covered, or outside the picture");
    return;
  }
  const result = await compareWithPlay(game, visit);
  if (result === "same" && !seen.hasNewElement) {
    game.add("unseen-end", `after "${phase}" the page looks as if the round still ran: say that it `
      + "is over, and why");
    return;
  }
  game.skip("unseen-end", `no new text after "${phase}": look at the picture, does it say so?`);
}

async function checkEnds(game) {
  const missing = new Set(game.spec.ends);
  for (const { seed, decide } of playersFor(game, missing)) {
    const visit = await startRound(game, { seed });
    const phase = await playOut(game, visit, decide);
    if (missing.delete(phase)) await checkEnd(game, visit);
    await visit.tab.close();
  }
  for (const phase of missing) {
    game.add("no-end", `${2 * ROUNDS + 1} rounds through the page, and none was "${phase}"`);
  }
  if (missing.size) game.skip("unseen-end", `never saw ${[...missing].join(" and ")}`);
  if (missing.size === game.spec.ends.length) game.skip("restart", "no round came to an end");
  const [one, other] = [game.endWords.get("won"), game.endWords.get("lost")];
  if (one && one === other) {
    game.add("unseen-end", `a win and a loss show the same words: "${one.slice(0, 60)}"`);
  }
  if (game.leftOut.size) game.note(`played without ${[...game.leftOut].slice(0, 3).join(", ")}: `
    + "no key or touch for it in the players file");
}

async function checkEnd(game, visit) {
  const { phase } = visit.state;
  await visit.frames(60); // pages ignore the keys of the last moment
  const { png, ...seen } = await visit.look(phase);
  await checkEndShown(game, visit, seen);
  await visit.frames(60);
  const { phase: next, time } = await visit.tap(game.restartControls(visit.device));
  const press = game.restartControls(visit.device).map(nameOf).join(" and ");
  if (ENDS.has(next)) {
    game.add("restart", `${press} after "${phase}" starts no new round`);
    return;
  }
  if (time > 1) game.add("restart", `after "${phase}" the new round begins at ${round2(time)} s`);
  await visit.frames(10);
  const { field } = await visit.tab.run("__look()");
  if (await game.count(png, await visit.tab.picture(field)) < SPOTS) {
    game.add("restart", `the picture of "${phase}" and that of the new round are the same: `
      + "show the end, and read game.state again in every frame");
  }
}

const overlap = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left))
  * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
const area = ({ left, right, top, bottom }) => (right - left) * (bottom - top);
const quote = ({ text }) => `"${text.length > 30 ? `${text.slice(0, 29)}...` : text}"`;

/** Texts of one picture that are too small, lie on each other, or are cut off at the edge. */
export function judgeTexts(texts, smallest) {
  const found = texts.filter(({ size }) => size < smallest - 0.05)
    .map((text) => ["tiny-text", `${quote(text)} is ${round2(text.size)} px high, under `
      + `${smallest}`]);
  const isCut = ({ room, ...box }) => box.left < room.left - 2 || box.top < room.top - 2
    || box.right > room.right + 2 || box.bottom > room.bottom + 2;
  found.push(...texts.filter(isCut)
    .map((text) => ["text-cut", `${quote(text)} runs over the edge`]));
  texts.forEach((one, i) => texts.slice(i + 1)
    .filter((other) => other.text !== one.text // the same text twice is a shadow or an outline
      && overlap(one, other) > 0.2 * Math.min(area(one), area(other)))
    .forEach((other) => found.push(["text-overlap", `${quote(one)} lies on ${quote(other)}`])));
  return found;
}

async function checkTexts(game) {
  const all = game.texts.flatMap(({ name, device, texts }) => judgeTexts(texts,
    SMALLEST[device === "touch" ? "phone" : "desktop"]).map(([kind, text]) =>
    [kind, `picture "${name}": ${text}`]));
  for (const [kind, text] of all) game.add(kind, text);
  if (game.texts.some(({ texts }) => texts.length)) return;
  for (const kind of ["tiny-text", "text-overlap", "text-cut"]) {
    game.skip(kind, "no text found; text drawn by WebGL or from pictures cannot be read");
  }
}

// ---- Putting it together ------------------------------------------------------------------

/** The players file with its part for the page, or an error that says what is missing there. */
export function pageSpecOf(players) {
  const spec = specOf(players);
  const { page } = players;
  if (!page?.keys && !page?.touch) {
    fail("the players file exports no page with keys or touch, see references/page.md");
  }
  for (const device of ["keys", "touch"].filter((one) => page[one])) {
    const stranger = Object.keys(page[device]).find((name) => !(name in spec.inputs)
      && !(name in spec.start));
    if (stranger) fail(`page.${device} names "${stranger}", which is not among the inputs`);
    for (const [name, value] of Object.entries(spec.start)) {
      if (!controlsOf(page, device, name, value).length) {
        fail(`page.${device} has nothing for the start input ${name} = ${value}`);
      }
    }
  }
  const codes = [...Object.values(page.keys ?? {}).flatMap(Object.values), page.restart ?? []]
    .flat();
  const unknown = codes.find((code) => !keyEvent(code));
  if (unknown !== undefined) fail(`page.keys: unknown key code "${unknown}", use event.code`);
  for (const [kind, reason] of Object.entries(page.accept ?? {})) {
    if (!KINDS.includes(kind)) fail(`page.accept names "${kind}", which is no finding`);
    if (HARD.has(kind)) fail(`page.accept: "${kind}" has no excuse`);
    if (typeof reason !== "string" || reason.trim().length < 5) {
      fail(`page.accept needs a reason in words for "${kind}"`);
    }
  }
  return { ...spec, page };
}

function controlsOf(page, device, name, value) {
  const map = page[device]?.[name];
  const found = typeof map === "function" ? map(value) : map?.[value];
  if (found === undefined) return [];
  if (device === "keys") return asList(found).map((code) => ({ code }));
  const [x, y, toX = x, toY = y] = found;
  return [{ id: Object.keys(page.touch).indexOf(name), from: [x, y], to: [toX, toY] }];
}

/** Runs every check and returns what it found. `out` is a folder for the pictures, or nothing.
 *  With `only`, a list of checks, the others are skipped and named as such. */
export async function checkPage(chrome, file, players, { out, only } = {}) {
  const spec = pageSpecOf(players);
  const { page } = spec;
  const found = [], notes = [];
  const skipped = new Map(); // check -> reason
  const tabs = [];
  const lab = await chrome.tab(DESKTOP);
  const inLab = (work, pictures) =>
    lab.run(`${pixelsOf}\n(${work})(${pictures.map((png) => `"${png}"`).join(", ")})`);
  const game = {
    spec, out, url: pathToFileURL(resolve(file)).href, device: page.keys ? "keys" : "touch",
    phoneSize: PHONE, texts: [], leftOut: new Set(), untouched: new Map(), endWords: new Map(),
    add: (kind, text) => found.push({ kind, text }),
    skip: (kind, reason) => skipped.set(kind, reason),
    note: (text) => notes.push(text),
    controls: (device, name, value) => controlsOf(page, device, name, value),
    startControls: (device) => Object.entries(spec.start)
      .flatMap(([name, value]) => controlsOf(page, device, name, value).slice(0, 1)),
    restartControls: (device) => (device === "keys" && page.restart
      ? [{ code: page.restart }] : game.startControls(device)),
    count: (...pictures) => inLab(countPixels, pictures),
    compareInk: (...pictures) => inLab(compareInk, pictures),
    async openTab(options) {
      const tab = await chrome.tab(options);
      tabs.push(tab);
      return tab;
    },
  };
  for (const [kinds, check] of STAGES) {
    const isWanted = !only || kinds.some((kind) => only.includes(kind));
    if (isWanted) await runStage({ game, kinds, check, tabs, found, skipped });
    else kinds.forEach((kind) => game.skip(kind, "not asked for"));
  }
  await lab.close();
  const unique = [...new Map(found.map((one) => [one.kind + one.text, one])).values()];
  const reason = ({ kind }) => page.accept?.[kind];
  const open = unique.filter((one) => !reason(one));
  for (const { kind } of unique) skipped.delete(kind);
  return { open, notes, skipped, texts: game.texts,
    accepted: unique.filter(reason).map((one) => ({ ...one, reason: reason(one) })) };
}

const STOPS = new Set(["load", "start-key"]); // without these nothing else can be tried

async function runStage({ game, kinds, check, tabs, found, skipped }) {
  const stop = found.find(({ kind }) => STOPS.has(kind));
  const isCollected = kinds.includes("page-error");
  if (stop && !isCollected) {
    for (const kind of kinds) skipped.set(kind, `stopped at ${stop.kind}`);
    return;
  }
  try {
    await check(game);
  } catch (error) {
    if (!(error instanceof Finding)) throw error;
    game.add(error.kind, error.message);
    for (const kind of kinds) skipped.set(kind, `stopped at ${error.kind}`);
  }
  game.untouched.clear();
  for (const tab of tabs.splice(0)) {
    found.push(...tab.problems);
    await tab.close().catch(() => {}); // most are closed already
  }
}

// First line: the verdict. Last line: where the log is. Between them at most 18 lines.
function report({ open, accepted, notes, skipped }, { out, version }) {
  const total = KINDS.length - skipped.size;
  const passed = total - new Set(open.map(({ kind }) => kind)).size;
  const verdict = open.length ? "FAIL" : "PASS";
  const byReason = Map.groupBy(skipped.keys(), (kind) => skipped.get(kind));
  const findings = open.map(({ kind, text }) => `FINDING   ${kind}: ${text}`);
  const remarks = [
    ...accepted.map(({ kind, text, reason }) => `accepted  ${kind}: ${text} (${reason})`),
    ...notes.map((text) => `note      ${text}`),
    ...[...byReason].map(([reason, kinds]) => `not run   ${kinds.join(", ")} (${reason})`)];
  const pictures = PHASES.flatMap((phase) => [`${phase}.png`, `phone-${phase}.png`])
    .filter((name) => existsSync(join(out, name)));
  const tail = [`Pictures: ${pictures.join(", ") || "none"}. Look at them yourself.`,
    "Not checked: sound, gamepad, other browsers, a real phone, and whether it is fun."];
  const head = `${verdict}  page-check  ${passed}/${total}`;
  const log = join(out, "page-check.log");
  const rows = [...findings, ...remarks];
  const shown = rows.length > 16
    ? [...rows.slice(0, 15), `and ${rows.length - 15} more, see the log`] : rows;
  console.log([head, ...shown, ...tail, `log: ${log}`].join("\n"));
  writeFileSync(log, `${[head, version, ...rows, ...tail].join("\n")}\n`);
  writeFileSync(join(out, "check-result.json"), `${JSON.stringify({ tool: "page-check",
    engine: "browser", engineVersion: version, verdict, passed, total, minimum: 1,
    failures: open.map(({ kind, text }) => ({ message: `${kind}: ${text}` })),
    notRun: [...skipped.keys()], accepted, pictures, log }, null, 2)}\n`);
}

async function main() {
  const { values, positionals } = parseArgs({ allowPositionals: true,
    options: { out: { type: "string" }, chrome: { type: "string" } } });
  const [file, playersFile] = positionals;
  if (positionals.length !== 2) {
    fail("usage: node page-check.mjs <index.html> <players.mjs> [--out <folder>] "
      + "[--chrome <path>]");
  }
  const out = resolve(values.out ?? join(dirname(file), "page-check"));
  const old = PHASES.flatMap((phase) => [`${phase}.png`, `phone-${phase}.png`]);
  for (const name of [...old, "page-check.log", "check-result.json"]) { // no old result as new
    rmSync(join(out, name), { force: true });
  }
  if (!existsSync(file)) fail(`no such file: ${file}`);
  const players = await import(pathToFileURL(resolve(playersFile)).href);
  pageSpecOf(players);
  const program = findChrome(values.chrome)
    ?? fail("no Chrome or Edge found: pass --chrome <path>, or look at the page by hand");
  mkdirSync(out, { recursive: true });
  const chrome = await openChrome(program);
  try {
    const result = await checkPage(chrome, file, players, { out });
    report(result, { out, version: chrome.version });
    return result.open.length ? 1 : 0;
  } finally {
    await chrome.close();
  }
}

// Real paths, because skills are often reached through a linked folder.
const [, started] = process.argv;
if (started && realpathSync(started) === realpathSync(fileURLToPath(import.meta.url))) {
  main().then((code) => { process.exitCode = code; }, (error) => {
    console.log(`NOT RUN  page-check  0/${KINDS.length}`);
    console.error(`page-check: ${error.message}`);
    process.exitCode = 2;
  });
}
