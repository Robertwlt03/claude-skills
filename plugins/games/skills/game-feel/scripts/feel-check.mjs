// Judges a recording of a running game: does every press get a quick answer, does everything come
// back to rest, do flashes, reduced motion and the switches keep their limits? A recorded cutscene
// gets rules of its own, which stand in feel-scene.mjs.
//
// Start:  node feel-check.mjs <recording> [more recordings] [--out <folder>]
// Needs:  Node 22 or later. Reads only the files named: any log whose lines hold "FEEL {...}", as
//         references/proof.md describes. Writes check-result.json and check.log, only with --out.
// Exit:   0 every rule was checked and holds, 1 a rule is broken, 2 something was not checked.

import { existsSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

import { flashBurst, inOneSecond } from "./feel-flashes.mjs";
import { CHANNELS, LIMITS, looserThan, settingsOf } from "./feel-header.mjs";
import { SCENE_RULES } from "./feel-scene.mjs";

// Fixed here; what a recording's header may set stands in feel-header.mjs.
const DOUBLE = 0.1; // two effects this close count as a double hit
const FROZEN = 0.1; // a tenth of the normal speed or less counts as frozen
const LARGEST_GAP = 0.1; // a longer pause between two frames hides what happened in it
const TINY = 1e-6;

const list = (value) => [value ?? []].flat();
const seconds = (value) => `${Math.round(value * 1000) / 1000} s`;

/** Reads the runs of one log. A header line starts a new run; other lines are skipped. */
export function readRuns(text, name) {
  const runs = [];
  text.split(/\r?\n/).forEach((line, index) => {
    const found = /FEEL (\{.*})/.exec(line);
    if (!found) return;
    const where = `${name}:${index + 1}`;
    const data = parse(found[1], where);
    if (Object.hasOwn(data, "feel")) {
      return void runs.push({ name: where, header: settingsOf(data, where), frames: [] });
    }
    if (!runs.length) throw new Error(`${where} a frame stands before the header line`);
    runs.at(-1).frames.push({ ...data, where });
  });
  if (!runs.length) throw new Error(`${name} holds no line with FEEL {"feel":1}`);
  return runs.map(prepare);
}

function parse(json, where) {
  try {
    return JSON.parse(json);
  } catch {
    throw new Error(`${where} is not valid JSON; was the line cut off?`);
  }
}

// Adds to each frame `game`, a clock that stands still while the game is paused.
function prepare(run) {
  const { frames, header, name } = run;
  if (frames.length < 2) throw new Error(`${name} has fewer than two frames`);
  let game = 0;
  frames.forEach((frame, index) => {
    const dt = index ? frame.t - frames[index - 1].t : 0;
    if (!Number.isFinite(frame.t) || (index && dt <= 0)) {
      throw new Error(`${frame.where} the time "t" is missing or does not rise`);
    }
    if (![undefined, true, false].includes(frame.paused)) {
      throw new Error(`${frame.where} "paused" must be true or false`);
    }
    if (!frame.paused) game += dt;
    frame.game = game;
  });
  const steps = frames.slice(1).map((frame, index) => frame.t - frames[index].t);
  const hole = steps.findIndex((dt) => dt > LARGEST_GAP);
  run.step = steps.toSorted((a, b) => a - b)[steps.length >> 1];
  run.hole = hole < 0 ? "" : `${frames[hole + 1].where} ${seconds(steps[hole])} without a frame`;
  run.absent = new Set(header.without);
  run.rest = header.rest;
  run.looser = looserThan(header);
  for (const key of run.absent) contradicts(run, key);
  for (const key of Object.keys(CHANNELS)) neverRests(run, key);
  return run;
}

// An effect the header denies, and yet a frame shows it: one of the two is wrong.
function contradicts(run, key) {
  const shown = run.frames.find((frame) => frame[key] !== undefined
    && (key === "lights" || isAway(run, key, frame)));
  if (shown) throw new Error(`${shown.where} shows "${key}", but the header lists it in "without"`);
}

// A resting value the recording never shows is a mistake in the header, no fault of the game.
function neverRests(run, key) {
  const isOwn = [run.rest[key]].flat().some((value) => value !== CHANNELS[key].rest);
  if (!isOwn || gapIn(run, key) || run.frames.some((f) => !isAway(run, key, f))) return;
  const [rest, first] = [run.rest[key], run.frames[0][key]].map((value) => JSON.stringify(value));
  throw new Error(`${run.name} "rest" says "${key}" rests at ${rest}, but no frame shows that; `
    + `the first frame has ${first}`);
}

const fail = (frame, message) => ({ file: frame.where, message });

// Why a channel cannot be judged in this run, or "" when it can.
function gapIn(run, key) {
  if (run.absent.has(key)) return `the game has no ${key}, says the header`;
  const isNumber = (value) => value.length > 0 && value.every(Number.isFinite);
  const frame = run.frames.find((f) => !isNumber([f[key]].flat()));
  return frame ? `${frame.where} has no number for "${key}"` : "";
}

// Whether a frame's value is away from rest; `scale` may be one number or one per axis.
function isAway(run, key, frame) {
  const rest = [run.rest[key]].flat();
  const off = [frame[key]].flat().map((value, axis) => value - (rest[axis] ?? rest[0]));
  return Math.hypot(...off) > CHANNELS[key].off;
}

const frozen = (run, frame) => !frame.paused && frame.speed <= run.rest.speed * FROZEN + TINY;

// Every press with the frame that answered it. One answer serves all presses waiting for it.
function pressesOf(run) {
  const waiting = {};
  const all = [];
  for (const frame of run.frames) {
    for (const action of list(frame.press)) {
      const press = { action, frame };
      all.push(press);
      (waiting[action] ??= []).push(press);
    }
    for (const key of ["answer", "ignored"]) {
      for (const action of list(frame[key])) {
        for (const press of waiting[action] ?? []) press[key] = frame;
        waiting[action] = [];
      }
    }
  }
  return all.filter((press) => !press.ignored);
}

// The frame from which a press can be answered: its own, or the first one after the freeze.
function readyAt(run, frame) {
  if (gapIn(run, "speed") || !frozen(run, frame)) return frame;
  return run.frames.find((f) => f.game >= frame.game && !f.paused && !frozen(run, f));
}

function judgePress(run, { action, frame, answer }) {
  const limit = run.header.limits[action] ?? LIMITS.answer;
  const ready = readyAt(run, frame);
  const last = run.frames.at(-1);
  if (!answer && (!ready || last.game - ready.game <= limit + run.step)) return null; // cut off
  if (!answer) return `the press "${action}" was never answered`;
  const took = ready ? answer.game - ready.game : 0; // the recording ends inside the freeze
  if (took <= limit + run.step + TINY) return "";
  return `"${action}" was answered after ${seconds(took)}, the limit is ${seconds(limit)}`;
}

function judgePresses(run, presses) {
  const judged = presses.map((press) => [press, judgePress(run, press)])
    .filter(([, message]) => message !== null);
  const bad = judged.filter(([, message]) => message);
  return { count: judged.length, failures: bad.map(([press, text]) => fail(press.frame, text)) };
}

function checkAnswers(run) {
  const open = pressesOf(run).filter((p) => gapIn(run, "speed") || !frozen(run, p.frame));
  const { count, failures } = judgePresses(run, open);
  return count ? { failures } : { missing: "no press with time for its answer" };
}

function checkFreezeInput(run) {
  const gap = gapIn(run, "speed");
  if (gap) return { missing: gap, absent: run.absent.has("speed") };
  const { count, failures } = judgePresses(run, pressesOf(run).filter((p) => frozen(run, p.frame)));
  const swallowed = failures.map((f) => ({ ...f, message: `during hit stop: ${f.message}` }));
  return count ? { failures: swallowed } : { missing: "press a button during a hit stop" };
}

// A held button that fires again, or a jump that works twice, answers more often than it was asked.
function checkCounts(run) {
  const open = {};
  const auto = new Set(run.header.auto);
  const failures = [];
  for (const frame of run.frames) {
    for (const action of list(frame.press)) open[action] = (open[action] ?? 0) + 1;
    for (const action of list(frame.answer).filter((name) => !auto.has(name))) {
      open[action] = (open[action] ?? 0) - 1;
      if (open[action] < 0) failures.push(fail(frame, `"${action}" happened without a press`));
      open[action] = Math.max(0, open[action]);
    }
  }
  const answered = run.frames.some((frame) => list(frame.answer).some((name) => !auto.has(name)));
  return answered ? { failures } : { missing: "no answer to a press in the recording" };
}

// Every hit stop with its first frame and its length; a pause menu inside does not count.
function freezesOf(run) {
  const freezes = [];
  let open = false;
  for (const frame of run.frames.filter((f) => !f.paused)) {
    const still = frozen(run, frame);
    if (still && !open) freezes.push({ from: frame, length: 0 });
    if (still) freezes.at(-1).length = frame.game - freezes.at(-1).from.game;
    open = still;
  }
  return freezes;
}

function checkFreezeLength(run) {
  const gap = gapIn(run, "speed");
  if (gap) return { missing: gap, absent: run.absent.has("speed") };
  const limit = run.header.maxFreeze;
  const freezes = freezesOf(run);
  const failures = freezes.filter(({ length }) => length > limit + run.step + TINY)
    .map(({ from }) => fail(from, `a hit stop lasts longer than ${seconds(limit)}`));
  return freezes.length ? { failures } : { missing: "no hit stop in the recording" };
}

// The frames in which everything should be at rest: long enough after an effect, until the next.
function quietAfter(run, effects, index, settle) {
  const from = effects[index].game + settle;
  const until = effects[index + 1]?.game ?? Infinity;
  return run.frames.filter((f) => !f.paused && f.game >= from - TINY && f.game < until - TINY);
}

function restFailures(run, effects, settle) {
  const failures = [];
  const keys = Object.keys(CHANNELS).filter((key) => !gapIn(run, key));
  for (const key of keys) {
    const stuck = effects.flatMap((_, index) => quietAfter(run, effects, index, settle))
      .find((frame) => isAway(run, key, frame));
    const value = JSON.stringify(stuck?.[key]);
    if (stuck) failures.push(fail(stuck, `"${key}" is ${value} long after the effect, `
      + `at rest it is ${JSON.stringify(run.rest[key])}`));
  }
  return failures;
}

function checkRest(run) {
  const missing = Object.keys(CHANNELS).map((key) => !run.absent.has(key) && gapIn(run, key))
    .find(Boolean);
  const settle = run.header.settle;
  const effects = run.frames.filter((frame) => list(frame.fx).length);
  const failures = restFailures(run, effects, settle);
  if (failures.length) return { failures };
  if (missing) return { missing };
  const doubled = effects.some((frame, index) => list(frame.fx).length > 1
    || (index && frame.game - effects[index - 1].game <= DOUBLE + TINY));
  if (!doubled) return { missing: "trigger the same effect twice within 0.1 s" };
  const quiet = quietAfter(run, effects, effects.length - 1, settle);
  return quiet.length ? { failures }
    : { missing: `record ${seconds(settle)} of quiet after the last effect` };
}

function checkFlashes(run) {
  const gap = gapIn(run, "flash");
  if (gap) return { missing: gap, absent: run.absent.has("flash") };
  const burst = flashBurst(run.frames);
  if (burst) return { failures: [fail(burst, "more than three flashes start within one second")] };
  const hits = run.frames.flatMap((frame) => list(frame.fx).map(() => frame));
  return inOneSecond(hits) ? { failures: [] }
    : { missing: "trigger ten effects within one second" };
}

// A switch is tested by a run with the switch set and an effect that would show.
function checkStill(run, keys, label) {
  const usable = keys.filter((key) => !gapIn(run, key));
  const unknown = keys.find((key) => gapIn(run, key) && !run.absent.has(key));
  const failures = usable.flatMap((key) => {
    const frame = run.frames.find((f) => !f.paused && isAway(run, key, f));
    return frame ? [fail(frame, `"${key}" changes although ${label}`)] : [];
  });
  if (failures.length) return { failures };
  if (unknown) return { missing: gapIn(run, unknown) };
  const effect = run.frames.some((frame) => list(frame.fx).length);
  return effect ? { failures } : { missing: `no effect was triggered while ${label}` };
}

const withHeader = (wanted, keys, label) => (run) => {
  const absent = keys.every((key) => run.absent.has(key));
  if (absent) return { missing: gapIn(run, keys[0]), absent };
  if (!wanted(run.header)) return { missing: `no recording in which ${label}`, otherRun: true };
  return checkStill(run, keys, label);
};

// Each rule needs one run that can check it; every run can break it.
export const RULES = {
  "answer": checkAnswers,
  "freeze-input": checkFreezeInput,
  "press-count": checkCounts,
  "freeze-length": checkFreezeLength,
  "rest": checkRest,
  "flashes": checkFlashes,
  "reduced-motion": withHeader((h) => h.reducedMotion === true, ["shake", "fov"],
    "reduced motion is on"),
  "hit-stop-switch": withHeader((h) => h.hitStop === false, ["speed"],
    "the hit stop switch is off"),
  "shake-switch": withHeader((h) => h.shake === false, ["shake"], "the shake switch is off"),
  "flash-switch": withHeader((h) => h.flashes === false, ["flash"], "the flash switch is off"),
};
const HEADSET = withHeader((h) => h.vr === true, ["shake", "fov"], "a headset is on");

function judgeRule(check, runs) {
  const results = runs.map((run) => {
    const result = check(run, runs);
    return run.hole && result.failures?.length === 0 ? { missing: run.hole } : result;
  });
  const failures = results.flatMap((result) => result.failures ?? []);
  if (failures.length) return { failures };
  // Each recording of a scene shows another way out, so none can stand in for another one's gap.
  const gap = results.find((result) => result.missing && !result.absent && !result.otherRun);
  if (gap && runs[0].header.scene) return { missing: gap.missing };
  if (results.some((result) => result.failures)) return { failures };
  const open = results.filter((result) => !result.absent);
  if (!open.length) return { absent: results[0].missing };
  return { missing: (open.find((result) => !result.otherRun) ?? open[0]).missing };
}

// Runs with a "scene" in their header get the scene's rules, all others those of the actions.
function rulesFor(runs) {
  const scenes = runs.filter((run) => run.header.scene);
  const actions = runs.filter((run) => !run.header.scene);
  const headset = actions.some((run) => run.header.vr) ? { headset: HEADSET } : {};
  return [
    ...(actions.length ? Object.entries({ ...RULES, ...headset }) : [])
      .map(([rule, check]) => [rule, check, actions]),
    ...(scenes.length ? Object.entries(SCENE_RULES) : [])
      .map(([rule, check]) => [rule, check, scenes]),
  ];
}

/** Judges all runs together. Returns { total, passed, failures, notRun, notes }. */
export function judge(runs) {
  const looser = [...new Set(runs.flatMap((run) => run.looser))];
  const result = { total: 0, passed: 0, failures: [], notRun: [], looser, notes: [] };
  for (const [rule, check, own] of rulesFor(runs)) {
    const { failures, missing, absent } = judgeRule(check, own);
    if (absent) {
      result.notes.push(`left out ${rule}: ${absent}`);
      continue;
    }
    result.total += 1;
    if (missing) result.notRun.push(`${rule}: ${missing}`);
    else if (failures.length) {
      result.failures.push(...failures.map((f) => ({ ...f, message: `${rule}: ${f.message}` })));
    } else result.passed += 1;
  }
  return result;
}

const verdictOf = ({ failures, notRun, passed }) =>
  failures.length ? "FAIL" : notRun.length || !passed ? "NOT RUN" : "PASS";

const RESULT = "check-result.json";
const LOG = "check.log";

// Prints the verdict, at most 18 lines and the log's path, and returns the exit code.
function tell(result, folder) {
  const { passed, total, failures, notRun, looser, notes } = result;
  const verdict = verdictOf(result);
  const lines = [...looser, ...failures.map((f) => `${f.file} ${f.message}`),
    ...notRun.map((text) => `not run: ${text}`), ...notes,
    "cannot judge: whether it feels good, what is heard, the delay of the screen"];
  const remark = looser.length ? ", with looser limits" : "";
  const head = `${verdict}  game feel  ${passed}/${total}${remark}`;
  const log = folder ? join(folder, LOG) : "not saved";
  const rest = lines.length > 18 ? [`and ${lines.length - 17} more lines, see --out`] : [];
  console.log([head, ...lines.slice(0, rest.length ? 17 : 18), ...rest, `log: ${log}`].join("\n"));
  if (folder) {
    writeFileSync(log, `${[head, ...lines].join("\n")}\n`);
    const saved = { tool: "feel-check.mjs", engine: "", engineVersion: "", verdict, passed, total,
      minimum: total, failures, notRun, looser, notes, log };
    writeFileSync(join(folder, RESULT), `${JSON.stringify(saved, null, 2)}\n`);
  }
  return { PASS: 0, FAIL: 1, "NOT RUN": 2 }[verdict];
}

// An old result goes first, so that a crash never leaves a pass behind.
function emptied(folder) {
  mkdirSync(folder, { recursive: true });
  for (const name of [RESULT, LOG]) rmSync(join(folder, name), { force: true });
}

function main(given) {
  const at = given.indexOf("--out");
  const folder = at < 0 ? "" : given[at + 1];
  const files = given.filter((_, index) => at < 0 || (index !== at && index !== at + 1));
  if (!files.length || folder === undefined || files.some((file) => file.startsWith("--"))) {
    console.error("usage: node feel-check.mjs <recording> [more recordings] [--out <folder>]");
    return 2;
  }
  if (folder) emptied(folder);
  try {
    return tell(judge(files.flatMap((file) => readRuns(readFileSync(file, "utf8"),
      basename(file)))), folder);
  } catch (error) {
    const total = Object.keys(RULES).length;
    return tell({ passed: 0, total, failures: [], notRun: [error.message], looser: [], notes: [] },
      folder);
  }
}

// Real paths on both sides, so that a start through a linked folder is noticed as well.
const started = process.argv[1];
if (started && existsSync(started)
  && realpathSync(started) === realpathSync(fileURLToPath(import.meta.url))) {
  process.exitCode = main(process.argv.slice(2));
}
