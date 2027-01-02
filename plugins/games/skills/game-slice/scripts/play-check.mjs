// Plays a small game without a browser and reports what a player would run into: an end nobody
// reaches, a restart that keeps something, broken numbers, a game that runs faster on a fast
// screen, a key that does nothing. Also prints how long simple players of different skill last.
//
// Start:  node play-check.mjs <game.html|rules.js|rules.mjs> <players.mjs> [--seeds 20]
//         [--out <folder>]
// Needs:  Node 22 or later, no packages, no network. It RUNS both files, so use it on your own
//         game only. Writes nothing, or with --out play-check.log and check-result.json there.
//         Exit 0 when clean, 1 on findings, 2 on bad input.
//         What the two files must offer stands in references/contract.md.

import { mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { dirname, extname, join as joinPath, resolve } from "node:path";
import process from "node:process";
import { fileURLToPath, pathToFileURL } from "node:url";
import vm from "node:vm";

const PHASES = new Set(["ready", "play", "won", "lost"]);
const DECIDE = 0.1; // seconds between two decisions of a simulated player, about
const PRESS = 2; // ticks a tap is held
const PART = 0.75; // of a tick, left over when a frame ends between two ticks
// Starting values for simulated players, not measurements of people. `delay` is how old the
// picture is that the player reacts to, `slip` how often a decision is missed.
export const PLAYERS = [
  { name: "idle", idle: true },
  { name: "random", random: true },
  { name: "slow", delay: 0.5, slip: 0.3 },
  { name: "average", delay: 0.3, slip: 0.1 },
  { name: "good", delay: 0.1, slip: 0 },
];
const LIMITS = { seconds: 120, grace: 3, hitch: 0.3, growthFrom: 30, growthFactor: 1.6,
  bigTable: 8,
  bigState: 2000, rounds: 30, roundsTime: 4000, stuck: 3000, stage: 10000, total: 120000 };
const HARD = new Set(["contract", "crash", "endless", "clock", "random", "broken-number", "restart",
  "frame-rate"]); // no excuse
const KINDS = [...HARD, "hitch", "growth", "dead-input", "lost-tap", "no-win", "no-loss",
  "no-threat", "plays-itself", "skill-flat", "sudden-loss"];
const SHOWN = 8; // findings printed; the log has them all
const PAGE_ONLY = new Set(["document", "window", "location", "navigator", "localStorage", "Image",
  "screen", "alert", "AudioContext", "webkitAudioContext", "Audio", "requestAnimationFrame",
  "setTimeout", "setInterval", "addEventListener"]);

const fail = (message) => { throw new Error(message); };
const flaw = (kind, message) => { throw Object.assign(new Error(message), { kind }); };
const isTimeout = (error) => error?.code === "ERR_SCRIPT_EXECUTION_TIMEOUT";
const explain = ({ message }) => (PAGE_ONLY.has(/^(\w+) is not defined/.exec(message)?.[1])
  ? `${message}. The rules run without a page: move that line into the page's own script`
  : message);
const show = (value) => (typeof value === "number" ? String(Math.round(value * 1000) / 1000)
  : JSON.stringify(value) ?? String(value));

// ---- Loading ------------------------------------------------------------------------------

function rulesFromHtml(html, folder) {
  // Comments are matched too, so that a tag inside one is passed over.
  const parts = html.matchAll(/<!--[\s\S]*?-->|<script\b([^>]*)>([\s\S]*?)<\/script>/gi);
  const isRules = /(?:^|\s)id\s*=\s*(?:"rules"|'rules'|rules(?=\s|$))/i;
  const tag = [...parts].find(([, attributes]) => isRules.test(attributes ?? ""))
    ?? fail('no script tag with id="rules": put the rules there, without page code');
  const src = /\bsrc=["']([^"']+)["']/i.exec(tag[1]);
  return src ? readFileSync(resolve(folder, src[1]), "utf8") : tag[2];
}

const clock = performance.now.bind(performance); // the script's own, before the rules lose theirs
const noClock = () => flaw("clock", "clock in the rules: take time from step(), nothing else");
const noChance = () => flaw("random", "Math.random in the rules: take chance from the seed");

// Takes the clock and Math.random away from a global object. Returns what puts them back.
function takeAway(target) {
  const { Date: RealDate, performance: realPerformance } = target;
  const realRandom = target.Math.random;
  target.Date = new Proxy(RealDate, {
    get: (date, key) => (key === "now" ? noClock : Reflect.get(date, key)),
    construct: (Real, given) => (given.length ? new Real(...given) : noClock()),
    apply: noClock,
  });
  target.performance = { now: noClock };
  target.Math.random = noChance;
  return () => {
    target.Date = RealDate;
    target.performance = realPerformance;
    target.Math.random = realRandom;
  };
}

// Runs the rules with no window and no document, so page code inside them shows up at once.
export function gameFromSource(source, name = "rules") {
  const context = vm.createContext({ console, structuredClone });
  takeAway(vm.runInContext("globalThis", context));
  try {
    vm.runInContext(source, context, { filename: name, timeout: LIMITS.stuck });
  } catch (error) {
    const reason = isTimeout(error) ? "it never finishes, an endless loop" : explain(error);
    throw new Error(`${name} does not load: ${reason}`, { cause: error });
  }
  return vm.runInContext("typeof createGame === 'function' ? createGame : undefined", context)
    ?? fail(`${name} defines no function createGame`);
}

export async function loadGame(path) {
  if (extname(path) === ".mjs") {
    const { createGame } = await import(pathToFileURL(resolve(path)).href);
    return createGame ?? fail(`${path} exports no createGame`);
  }
  const text = readFileSync(path, "utf8");
  const isPage = /\.html?$/i.test(path);
  return gameFromSource(isPage ? rulesFromHtml(text, dirname(path)) : text, path);
}

// ---- Reading a state ----------------------------------------------------------------------

const isList = Array.isArray;
const isTable = (value) => value !== null && typeof value === "object";
const join = (path, key, parent) => (isList(parent) ? `${path}[${key}]` : `${path}.${key}`);

// Lists and simple tables only: a Map, a Set or a class would hide its content from every check.
function mustBePlain(value, path, depth) {
  if (depth > 60) {
    flaw("contract", `${path().slice(0, 60)}... is nested too deep or points to itself`);
  }
  const isFunction = typeof value === "function";
  if (!isFunction && (!isTable(value) || isList(value))) return;
  const proto = isFunction ? value : Object.getPrototypeOf(value);
  if (!isFunction && (proto === null || Object.getPrototypeOf(proto) === null)) return;
  const what = isFunction ? "function" : proto.constructor?.name ?? "special object";
  flaw("contract", `${path()} is a ${what}: the state must be plain data, that is numbers, texts, `
    + "true or false, lists and simple tables");
}

// Walks through the state once: finds NaN, counts values and the length of every list. A table
// with many keys counts as a list too, because shots can also be kept by name. Paths are
// functions, because writing them out for every value is what makes a big state slow.
export function inspect(state) {
  const found = { broken: null, count: 0, sizes: new Map() };
  const walk = (value, path, depth) => {
    found.count += 1;
    if (Number.isNaN(value)) found.broken ??= `${path()} is NaN`;
    if (typeof value === "function" || isTable(value)) mustBePlain(value, path, depth);
    if (!isTable(value)) return;
    const keys = Object.keys(value);
    if (isList(value) || keys.length >= LIMITS.bigTable) {
      const name = path().replace(/\[\d+]/g, "[]");
      found.sizes.set(name, Math.max(keys.length, found.sizes.get(name) ?? 0));
    }
    for (const key of keys) {
      walk(value[key], () => join(path(), key, value), depth + 1);
    }
  };
  walk(state, () => "state", 0);
  return found;
}

function copy(value) {
  if (isList(value)) return value.map(copy);
  if (!isTable(value)) return value;
  const twin = {};
  for (const key of Object.keys(value)) twin[key] = copy(value[key]);
  return twin;
}

const same = (x, y) => Object.is(x, y) || (typeof x === "number" && typeof y === "number"
  && Math.abs(x - y) <= 1e-6 * Math.max(1, Math.abs(x), Math.abs(y)));

function firstDifference(a, b, skip = [], path = "state") {
  if (!isTable(a) || !isTable(b)) {
    return same(a, b) ? null : `${path} is ${show(b)} instead of ${show(a)}`;
  }
  if (isList(a) && isList(b) && a.length !== b.length) {
    return `${path} has ${b.length} entries instead of ${a.length}`;
  }
  for (const key of Object.keys({ ...a, ...b })) {
    if (skip.includes(key) || same(a[key], b[key])) continue;
    const difference = firstDifference(a[key], b[key], [], join(path, key, a));
    if (difference) return difference;
  }
  return null;
}

// ---- Playing ------------------------------------------------------------------------------

export function randomFrom(seed) { // mulberry32, a small public-domain generator
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const over = (game) => game.state.phase === "won" || game.state.phase === "lost";
const send = (game, inputs) => Object.entries(inputs).forEach(([k, v]) => game.input(k, v));

// Where the script is right now, so that a crash or an endless loop can be placed.
const now = { text: "", game: null, since: 0 };
function watch(text, game) {
  Object.assign(now, { text, game });
  return game;
}
const place = () => (now.game?.state ? `${now.text}, after ${show(now.game.state.time)} s of play`
  : now.text);

// Time is counted in whole ticks. `perFrame` is how many ticks one frame lasts: 2, 1 or a half.
function advance(game, spec, ticks, perFrame = 1) {
  for (let left = ticks / perFrame; left > 0; left -= 1) {
    now.since = clock();
    game.step(spec.tick * perFrame);
  }
}

// An unknown phase, or "ready" again, would count as an open round and hide the flaw.
function checkPhase({ state: { phase } }, before) {
  if (!PHASES.has(phase)) {
    flaw("contract", `the phase changes to ${show(phase)}, not one of ${[...PHASES].join(", ")}`);
  }
  if (phase === "ready" && before === "play") {
    flaw("contract", 'the phase goes back to "ready" in the middle of a round');
  }
}

// What is pressed for one decision. Taps and the start key are let go again within it.
function drive(game, spec, { inputs, taps }, perFrame = 1) {
  send(game, inputs);
  const letGo = Object.fromEntries(taps.filter((name) => name in inputs)
    .map((name) => [name, spec.resting(name)]).filter(([name, v]) => inputs[name] !== v));
  if (!Object.keys(letGo).length) {
    advance(game, spec, spec.decide, perFrame);
    return;
  }
  advance(game, spec, PRESS, perFrame);
  send(game, letGo);
  advance(game, spec, spec.decide - PRESS, perFrame);
}

function begin(game, spec, ticks) {
  drive(game, spec, spec.starting);
  send(game, spec.rest);
  advance(game, spec, ticks);
  return game;
}

function randomInputs(spec, random) {
  return Object.fromEntries(Object.entries(spec.inputs)
    .map(([name, values]) => [name, values[Math.floor(random() * values.length)]]));
}

function ask(spec, state, tools) {
  try {
    const pressed = spec.play(state, tools) ?? {};
    for (const [name, value] of Object.entries(pressed)) {
      const known = name in spec.inputs || name in spec.start;
      if (!known) fail(`"${name}" is not among the inputs`);
      if (value === undefined || Number.isNaN(value)) fail(`"${name}" is pressed with ${value}`);
    }
    return pressed;
  } catch (error) {
    throw new Error(`play() in the players file failed: ${error.message}`, { cause: error });
  }
}

// One simulated player. Returns a function that says what is pressed for the current state.
function mind(player, spec, random) {
  const seen = [];
  const memory = {};
  let held = {};
  return (state) => {
    if (state.phase === "ready") return spec.starting;
    const { taps } = spec;
    if (player.idle) return { inputs: spec.rest, taps };
    if (player.random) return { inputs: randomInputs(spec, random), taps };
    seen.push(copy(state));
    const late = Math.round(player.delay / (spec.decide * spec.tick));
    if (seen.length > late + 1) seen.shift();
    if (random() >= player.slip) held = ask(spec, seen[0], { random, memory });
    return { inputs: { ...spec.rest, ...held }, taps };
  };
}

export function playOnce(createGame, spec, player, seed) {
  const game = watch(`player ${player.name}, seed ${seed}`, createGame({ seed }));
  const think = mind(player, spec, randomFrom(seed * 7919 + 1));
  const run = { seed, player: player.name, log: [], sizes: [], broken: null };
  const rounds = spec.limits.seconds / (spec.decide * spec.tick);
  let every = 1;
  while (!over(game) && run.log.length < rounds && !run.broken) {
    const pressed = think(game.state);
    run.log.push(pressed);
    const before = game.state.phase;
    drive(game, spec, pressed);
    checkPhase(game, before);
    // A big state is looked through more rarely. NaN spreads and stays, so it is still found.
    if (run.log.length % every !== 0 && !over(game)) continue;
    const { broken, sizes, count } = inspect(game.state);
    every = count > LIMITS.bigState ? 10 : 1;
    run.broken = broken;
    run.sizes.push(sizes);
  }
  return { ...run, phase: game.state.phase, seconds: game.state.time, game };
}

// ---- The checks ---------------------------------------------------------------------------

// The tick is read off the clock of the game: fed with tiny frames, it moves in whole ticks.
function findTick(createGame, spec) {
  const game = watch("while measuring the tick", createGame({ seed: 1 }));
  const slice = 1 / 960;
  const jumps = [];
  send(game, spec.start);
  for (let i = 0; i < 480; i += 1) {
    const before = game.state.time;
    now.since = clock();
    game.step(slice);
    if (game.state.time > before) jumps.push(game.state.time - before);
  }
  jumps.sort((a, b) => a - b);
  const jump = jumps[Math.floor(jumps.length / 2)];
  if (!(jump > slice * 1.5 && jump <= 0.1)) return null; // no fixed tick, or none that shows
  const rate = Math.round(1 / jump);
  return Math.abs(rate * jump - 1) < 1e-3 ? 1 / rate : jump;
}

// Two ticks in one frame must fit into a decision and into a press, hence the even numbers.
function setTick(spec, tick) {
  return { ...spec, tick, decide: Math.max(4, 2 * Math.round(DECIDE / tick / 2)) };
}

function checkContract(createGame, spec) {
  const game = watch("at the first start", createGame({ seed: 1 }));
  for (const name of ["step", "input", "restart"]) {
    if (typeof game?.[name] !== "function") return [`game.${name} is missing`];
  }
  const { state } = game;
  if (!PHASES.has(state?.phase)) return [`state.phase is ${show(state?.phase)}, not one of `
    + [...PHASES].join(", ")];
  if (typeof state.time !== "number") return ["state.time (seconds played) is missing"];
  inspect(state);
  const before = state.time;
  advance(game, spec, spec.decide);
  if (game.state.phase === "ready" && game.state.time !== before) {
    return ['state.time runs while the phase is "ready": count it in "play" only'];
  }
  send(game, spec.start);
  advance(game, spec, spec.decide * 5);
  if (game.state.phase === "ready") return ["the start input does not start the game"];
  if (!(game.state.time > 0)) return ["state.time stands still while the game runs"];
  return [];
}

// A finished round must stay finished, or a win turns into a loss while its text is shown.
function checkAfterEnd(spec, { game, phase, seed }) {
  watch(`after the end, seed ${seed}`, game);
  const { time } = game.state;
  send(game, spec.rest);
  advance(game, spec, spec.decide * 10);
  const { state } = game;
  const where = `with nothing pressed after "${phase}" (seed ${seed})`;
  if (state.phase !== phase && state.phase !== "ready") {
    return [`the phase changes to ${show(state.phase)} ${where}: stop the rules at the end`];
  }
  return state.phase === phase && state.time !== time
    ? [`state.time runs on ${where}: count it in "play" only`] : [];
}

function checkSameSeed(createGame, spec, { seed, log }) {
  const [a, b] = [createGame({ seed }), createGame({ seed })];
  watch("same seed played twice", a);
  for (const pressed of log) {
    for (const game of [a, b]) drive(game, spec, pressed);
    const difference = firstDifference(a.state, b.state);
    if (difference) return [`same seed, same input, other result after ${show(a.state.time)} s: `
      + `${difference}. Take chance from the seed and time from step(), nothing else`];
  }
  return [];
}

// Each value of an input is held for a moment and tapped between two ticks; both must change
// something. A figure at the left wall cannot go left, so each value is also tried after another.
function checkInputs(createGame, spec) {
  const findings = [];
  const hold = (game, name, value) => {
    game.input(name, value);
    advance(game, spec, spec.decide);
  };
  const differs = (prepare, press, leave) => {
    const [pressed, untouched] = [press, leave].map((act) => {
      const game = begin(watch("while trying the inputs", createGame({ seed: 3 })), spec,
        spec.decide * 5);
      prepare(game);
      act(game);
      return game.state;
    });
    return firstDifference(untouched, pressed) !== null;
  };
  for (const [name, values] of Object.entries(spec.inputs)) {
    const rest = spec.rest[name];
    const active = values.filter((value) => value !== rest);
    const answers = (value, prepare) => differs(prepare, (game) => hold(game, name, value),
      (game) => hold(game, name, rest));
    const live = active.filter((value) => answers(value, () => {})
      || active.some((other) => other !== value
        && answers(value, (game) => hold(game, name, other))));
    const time = `${show(spec.decide * spec.tick)} s`;
    if (!live.length) {
      findings.push(["dead-input", `"${name}" changes nothing within ${time}`]);
      continue;
    }
    for (const value of active.filter((found) => !live.includes(found))) {
      findings.push(["dead-input", `"${name}" with the value ${show(value)} changes nothing within `
        + time]);
    }
    if (!spec.taps.includes(name)) continue;
    const tapped = differs(() => {}, (game) => {
      game.input(name, live[0]);
      hold(game, name, rest);
    }, (game) => hold(game, name, rest));
    if (!tapped) findings.push(["lost-tap", `a quick tap on "${name}" between two ticks is lost: `
      + "remember the press until a tick has used it"]);
  }
  return findings;
}

// The first half of a round, left while it still runs: people also restart in the middle.
function halfWay(createGame, spec, { seed, log }) {
  const game = watch(`halfway through seed ${seed}`, createGame({ seed }));
  const half = log.slice(0, Math.max(1, Math.floor(log.length / 2)));
  for (const pressed of half) drive(game, spec, pressed);
  return { seed, log: half, game, midway: true };
}

// Restarts a game and plays the same round again, next to a new game with that seed.
function checkRestart(createGame, spec, run) {
  const again = { seed: run.seed };
  const old = watch(`after restart(), seed ${run.seed}`, run.game);
  send(old, run.log.at(-1).inputs); // a key is still down while the player restarts
  old.step(spec.tick * PART); // and a frame ended between two ticks
  old.restart(again);
  const fresh = createGame(again);
  const difference = firstDifference(fresh.state, old.state, spec.keep);
  if (difference) {
    const hint = old.state.phase === "ready" ? "" : ". If restart() makes a new state, game.state "
      + "must point to it, and the page must read game.state again in every frame";
    if (run.midway) return [`in the middle of a round, right after restart(): ${difference}`];
    return [`right after restart(): ${difference}${hint}`];
  }
  for (const [i, pressed] of run.log.entries()) {
    for (const game of [fresh, old]) {
      drive(game, spec, pressed);
      if (i === 0) game.step(spec.tick * PART); // two parts make a tick, if one was kept
    }
    const later = firstDifference(fresh.state, old.state, spec.keep);
    if (later) return [`${show(fresh.state.time)} s into the round after restart(): ${later}. `
      + "Something outside the state was kept, such as a timer, a pace, a held key or the rest "
      + "of a tick"];
  }
  return [];
}

// A counter that no state shows can wait for many rounds. So one game plays on and on, wins and
// losses in turn, each time next to a new one. Says how many rounds that were.
function checkManyRounds(createGame, spec, runs) {
  const ended = ["lost", "won"].map((phase) => runs
    .filter((run) => run.phase === phase && run.player !== "idle")
    .reduce((a, b) => (a && a.log.length <= b.log.length ? a : b), null)).filter(Boolean);
  const samples = ended.length ? ended : [runs.at(-1)];
  const game = createGame({ seed: samples[0].seed });
  const started = clock();
  let rounds = 0;
  while (rounds < LIMITS.rounds && clock() - started < LIMITS.roundsTime) {
    const run = samples[rounds % samples.length];
    const [found] = checkRestart(createGame, spec, { ...run, game });
    rounds += 1;
    if (found) return { rounds, found: [`the same game restarted ${rounds} times: ${found}`] };
  }
  return { rounds, found: [] };
}

// Frames of two ticks, one tick, a half and a quarter: 30, 60, 120 and 240 frames per second when
// the tick is 1/60. The parts add up to whole ticks, so a fixed tick gives the same state.
function checkFrameRates(createGame, spec, { seed, log }) {
  const [normal, ...others] = [1, 2, 0.5, 0.25]
    .map((perFrame) => ({ perFrame, game: createGame({ seed }) }));
  watch("at another frame rate", normal.game);
  for (const pressed of log) {
    for (const { perFrame, game } of [normal, ...others]) drive(game, spec, pressed, perFrame);
    for (const { perFrame, game } of others) {
      const difference = firstDifference(normal.game.state, game.state);
      if (difference) return [`after ${show(normal.game.state.time)} s at `
        + `${Math.round(1 / spec.tick / perFrame)} frames per second instead of `
        + `${Math.round(1 / spec.tick)}: ${difference}`];
    }
  }
  return [];
}

function checkHitch(createGame, spec) {
  const game = begin(watch("in a frame of 5 s", createGame({ seed: 2 })), spec, spec.decide * 5);
  const before = game.state.time;
  now.since = clock();
  game.step(5);
  const jumped = game.state.time - before;
  return jumped > LIMITS.hitch ? [`one slow frame of 5 s lets the game run ${show(jumped)} s on: `
    + "cap a frame at 0.25 s"] : [];
}

// Peaks per quarter of the run. A list that is never cleaned up keeps rising.
export function growing(sizes) {
  const found = [];
  const quarter = Math.floor(sizes.length / 4);
  if (quarter < 10) return found;
  for (const path of new Set(sizes.flatMap((size) => [...size.keys()]))) {
    const peaks = [0, 1, 2, 3].map((q) => sizes.slice(q * quarter, (q + 1) * quarter)
      .reduce((most, size) => Math.max(most, size.get(path) ?? 0), 0));
    const rises = peaks.every((peak, i) => i === 0 || peak > peaks[i - 1]);
    if (rises && peaks[3] >= LIMITS.growthFrom && peaks[3] >= LIMITS.growthFactor * peaks[1]) {
      found.push(`${path} grows through the whole run: at most ${peaks.join(", ")} per quarter`);
    }
  }
  return found;
}

// ---- The curve ----------------------------------------------------------------------------

// A seed that changes nothing makes twenty rounds out of one. Right for a fixed level, so a note.
function seedNote(groups) {
  const steady = [groups[0], groups.at(-1)]; // idle and good: neither acts by chance
  const alike = steady.every(([first, ...rest]) => rest.every((run) => run.phase === first.phase
    && firstDifference(first.game.state, run.game.state) === null));
  return alike ? ["every seed plays the same round, so the table counts one round many times: fine "
    + "for a fixed level, wrong if chance should matter"] : [];
}

const at = (sorted, share) => sorted[Math.round(share * (sorted.length - 1))];

export function summarize(runs) {
  const times = runs.map((run) => run.seconds).sort((a, b) => a - b);
  const count = (phase) => runs.filter((run) => run.phase === phase).length;
  const [won, lost] = [count("won"), count("lost")];
  return { name: runs[0].player, runs: runs.length, won, lost, open: runs.length - won - lost,
    median: at(times, 0.5), low: at(times, 0.25), high: at(times, 0.75),
    first: runs.filter((run) => run.phase === "lost").sort((a, b) => a.seconds - b.seconds)[0] };
}

function better(good, weak) {
  if (Math.abs(good.won - weak.won) >= 0.1 * good.runs) return good.won > weak.won;
  if (good.won > 0.5 * good.runs) return good.median < weak.median * 0.85; // both win: faster
  return good.median > weak.median * 1.2; // both lose: lasts longer
}

function checkCurve(curve, spec) {
  const findings = [];
  const row = Object.fromEntries(curve.map((entry) => [entry.name, entry]));
  const has = (end) => spec.ends.includes(end);
  const total = (end) => curve.reduce((sum, entry) => sum + entry[end], 0);
  if (has("won") && total("won") === 0) findings.push(["no-win", "no simulated player ever wins"]);
  if (has("lost") && total("lost") === 0) {
    findings.push(["no-loss", "no simulated player ever loses"]);
  } else if (has("lost") && row.idle.lost === 0) {
    findings.push(["no-threat", "a player who does nothing never loses"]);
  }
  if (row.idle.won > 0) {
    findings.push(["plays-itself", `doing nothing wins ${row.idle.won} of ${row.idle.runs}`]);
  }
  if (!better(row.good, row.random)) {
    findings.push(["skill-flat", "playing well ends no better than pressing at random"]);
  }
  const early = row.good.first;
  if (early && early.seconds < LIMITS.grace) {
    findings.push(["sudden-loss", `the good player is out after ${show(early.seconds)} s with `
      + `seed ${early.seed}: nobody can react to that`]);
  }
  return findings;
}

// ---- Putting it together ------------------------------------------------------------------

export function specOf(players) {
  const { inputs, play } = players;
  if (typeof play !== "function") fail("the players file exports no function play(state, tools)");
  if (!inputs || !Object.values(inputs).every((v) => Array.isArray(v) && v.length > 1)) {
    fail('the players file needs inputs like { left: [false, true] }, the resting value first');
  }
  const rest = Object.fromEntries(Object.entries(inputs).map(([name, v]) => [name, v[0]]));
  const ends = players.ends ?? ["won", "lost"];
  if (!ends.length || !ends.every((end) => end === "won" || end === "lost")) {
    fail('ends must be a list with "won", "lost" or both');
  }
  const keep = players.keep ?? [];
  if (keep.includes("phase") || keep.includes("time")) fail("keep must not hold phase or time");
  for (const [kind, reason] of Object.entries(players.accept ?? {})) {
    if (!KINDS.includes(kind)) fail(`accept names "${kind}", which is no finding`);
    if (typeof reason !== "string" || reason.trim().length < 5) {
      fail(`accept needs a reason in words for "${kind}"`);
    }
  }
  const start = players.start ?? {};
  const taps = players.taps ?? [];
  const unknown = taps.find((name) => !(name in inputs));
  if (unknown !== undefined) fail(`taps names "${unknown}", which is not among the inputs`);
  return setTick({ inputs, play, rest, ends, start, taps,
    starting: { inputs: start, taps: Object.keys(start) },
    // A start key need not be among the inputs; then its resting value follows from its kind.
    resting: (name) => rest[name] ?? (typeof start[name] === "number" ? 0 : false),
    keep, accept: players.accept ?? {}, given: players.tick,
    limits: { seconds: players.seconds ?? LIMITS.seconds } }, players.tick ?? 1 / 60);
}

// Only vm can stop code that never returns. It stops everything called from here.
const within = (milliseconds, run) => vm.runInNewContext("run()", { run },
  { timeout: milliseconds });

function playAll(createGame, spec, seeds) {
  return PLAYERS.map((player) => Array.from({ length: seeds },
    (_, i) => within(LIMITS.stage, () => playOnce(createGame, spec, player, i + 1))));
}

// What ends the check early leaves the other checks without a result.
const cutShort = (open) => ({ open, accepted: [], curve: [], notes: [],
  notRun: KINDS.filter((kind) => open.every((found) => found.kind !== kind)) });

function crashed(error) {
  const text = isTimeout(error) ? timedOut() : `${explain(error)} (${place()})`;
  const kind = isTimeout(error) ? "endless" : error.kind ?? "crash";
  return cutShort([{ kind, text }]);
}

function timedOut() {
  return clock() - now.since > LIMITS.stuck
    ? `one step() never came back, an endless loop in the rules (${place()})`
    : `the check did not finish in time (${place()}): use fewer --seeds, a lower \`seconds\` in `
      + "the players file, or a smaller state";
}

export function checkGame(createGame, players, seeds = 20, milliseconds = LIMITS.total) {
  const spec = specOf(players);
  const giveBack = takeAway(globalThis); // for rules in an .mjs file, which share this one
  try {
    return within(milliseconds, () => runChecks(createGame, spec, seeds));
  } catch (error) {
    return crashed(error);
  } finally {
    giveBack();
  }
}

function runChecks(createGame, given, seeds) {
  let spec = given;
  const all = [];
  const add = (kind, texts) => texts.forEach((text) => all.push({ kind, text }));
  add("contract", within(LIMITS.stage, () => checkContract(createGame, spec)));
  if (all.length) return cutShort(all);
  const tick = findTick(createGame, spec);
  if (tick && spec.given && Math.abs(tick - spec.given) > 1e-4) {
    add("contract", [`the players file says tick ${show(spec.given)}, but the game moves in steps `
      + `of ${show(tick)} s`]);
  }
  if (tick) spec = setTick(spec, tick);

  const groups = playAll(createGame, spec, seeds);
  const runs = groups.flat();
  const broken = runs.find((run) => run.broken);
  if (broken) {
    add("broken-number", [`${broken.broken} after ${show(broken.seconds)} s `
      + `(player ${broken.player}, seed ${broken.seed})`]);
    return cutShort(all);
  }
  const curve = groups.map(summarize);
  const longest = groups.at(-1).reduce((a, b) => (b.log.length > a.log.length ? b : a));
  const notes = seedNote(groups);
  add("random", checkSameSeed(createGame, spec, longest));
  add("frame-rate", checkFrameRates(createGame, spec, longest));
  add("hitch", checkHitch(createGame, spec));
  add("growth", [...new Set(runs.flatMap((run) => growing(run.sizes)
    .map((text) => `${text} (player ${run.player}, seed ${run.seed})`)))].slice(0, 1));
  for (const [kind, text] of [...checkInputs(createGame, spec), ...checkCurve(curve, spec)]) {
    add(kind, [text]);
  }
  // Last, because it plays on with games that are over: one won, one lost, one cut off.
  const samples = ["won", "lost", "play"].map((phase) => runs.find((run) => run.phase === phase));
  add("contract", samples.slice(0, 2).filter(Boolean).flatMap((run) => checkAfterEnd(spec, run))
    .slice(0, 1));
  add("restart", [...samples.filter(Boolean), halfWay(createGame, spec, longest)]
    .flatMap((run) => checkRestart(createGame, spec, run)).slice(0, 1));
  if (all.every(({ kind }) => kind !== "restart")) {
    const { rounds, found } = checkManyRounds(createGame, spec, runs);
    add("restart", found);
    notes.push(`played ${rounds} rounds in one game; what changes after more would not show`);
  }
  if (spec.keep.length) notes.push(`kept after a restart, as the players file says: ${spec.keep}`);
  const left = { won: ["no-win"], lost: ["no-loss", "no-threat"] };
  const notRun = ["won", "lost"].filter((end) => !spec.ends.includes(end))
    .flatMap((end) => left[end]);
  if (!spec.taps.length) notRun.push("lost-tap");

  const reason = ({ kind }) => !HARD.has(kind) && spec.accept[kind];
  return { curve, notes, notRun, open: all.filter((f) => !reason(f)),
    accepted: all.filter(reason).map((f) => ({ ...f, reason: spec.accept[f.kind] })) };
}

function table(curve, seeds) {
  if (!curve.length) return [];
  return [`Simulated players, ${seeds} seeds each (no measure of fun):`,
    "player    won  lost  open  median s  middle half s",
    ...curve.map((row) => `${row.name.padEnd(8)}${[row.won, row.lost, row.open].map((v) =>
      String(v).padStart(5)).join(" ")}${row.median.toFixed(1).padStart(10)}  `
      + `${row.low.toFixed(1)} to ${row.high.toFixed(1)}`)];
}

// First line: the verdict. Last line: where the log is. Between them at most 18 lines.
function report({ curve, open, accepted, notes, notRun }, seeds, out) {
  const verdict = open.length ? "FAIL" : "PASS";
  const total = KINDS.length - notRun.length;
  const passed = total - new Set(open.map((f) => f.kind)).size;
  const head = `${verdict}  play-check  ${passed}/${total}`;
  const found = open.map((f) => `FINDING   ${f.kind}: ${f.text}`);
  const excused = accepted.map((f) => `accepted  ${f.kind}: ${f.text} (${f.reason})`);
  const remarks = [...excused, ...notes.map((note) => `note      ${note}`),
    ...(notRun.length ? [`not run   ${notRun.join(", ")}`] : [])];
  const tail = [open.length ? `${open.length} finding(s)` : "0 findings",
    "Not checked: the page, drawing, sound, touch and gamepad, and whether it is fun."];
  const few = (lines, most, name) => (lines.length <= most ? lines
    : [...lines.slice(0, most - 1), `and ${lines.length - most + 1} more ${name}, see --out`]);
  const rows = table(curve, seeds);
  const shown = few(found, curve.length ? 5 : SHOWN, "findings");
  const room = 18 - rows.length - shown.length - tail.length;
  const log = out ? joinPath(out, "play-check.log") : "none";
  console.log([head, ...shown, ...few(remarks, room, "remarks"), ...rows, ...tail, `log: ${log}`]
    .join("\n"));
  if (!out) return;
  mkdirSync(out, { recursive: true });
  writeFileSync(log, `${[head, ...found, ...remarks, ...rows, ...tail].join("\n")}\n`);
  const saved = { tool: "play-check", engine: "browser", engineVersion: "", verdict, passed, total,
    minimum: 1, failures: open.map((f) => ({ message: `${f.kind}: ${f.text}` })), notRun,
    accepted, players: curve.map(({ first: _, ...row }) => row), seeds, log };
  writeFileSync(joinPath(out, "check-result.json"), `${JSON.stringify(saved, null, 2)}\n`);
}

// Takes "--name value" out of the arguments and returns the value.
function option(args, name) {
  const place = args.indexOf(name);
  return place < 0 ? undefined : args.splice(place, 2)[1] ?? "";
}

async function main(given) {
  const files = [...given];
  const seeds = Number(option(files, "--seeds") ?? 20);
  const folder = option(files, "--out");
  if (files.length !== 2 || !Number.isInteger(seeds) || seeds < 5 || seeds > 500 || folder === "") {
    fail("usage: node play-check.mjs <game.html|rules.js|rules.mjs> <players.mjs> "
      + "[--seeds 5 to 500] [--out <folder>]");
  }
  const out = folder && resolve(folder);
  if (out) { // an old result must not pass for this run's
    for (const name of ["play-check.log", "check-result.json"]) {
      rmSync(joinPath(out, name), { force: true });
    }
  }
  const createGame = await loadGame(files[0]);
  const players = await import(pathToFileURL(resolve(files[1])).href);
  const result = checkGame(createGame, players, seeds);
  report(result, seeds, out);
  return result.open.length ? 1 : 0;
}

// Real paths, because skills are often reached through a linked folder.
const isStarted = () => Boolean(process.argv[1])
  && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));

if (isStarted()) {
  main(process.argv.slice(2)).then((code) => { process.exitCode = code; }, (error) => {
    console.log(`NOT RUN  play-check  0/${KINDS.length}`);
    console.error(`play-check: ${error.message}`);
    process.exitCode = 2;
  });
}
