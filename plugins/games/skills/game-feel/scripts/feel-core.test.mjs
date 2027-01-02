// Checks the feel core: every window just inside and just outside at three frame rates, and every
// formula. The cases stand in feel-cases.json, which the Luau test reads as well. Then it runs the
// browser module of references/techniques.md and has feel-check.mjs judge the recording.
//
// Start:  node --test feel-core.test.mjs
// Needs:  Node 22 or later. Writes one file into the system's temp folder and removes it.

import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

import { judge, readRuns } from "./feel-check.mjs";
import * as core from "./feel-core.mjs";
import { createTrace } from "./feel-trace.mjs";

const cases = JSON.parse(readFileSync(new URL("feel-cases.json", import.meta.url), "utf8"));
const MAKERS = { freeze: core.createFreeze, trauma: core.createTrauma, mercy: core.createMercy,
  flashGate: core.createFlashGate, jump: core.createJump, path: core.createPath,
  cuts: core.createCuts, scene: loggedScene };

// A scene that writes down what its cleanup did; "broken" and "again" are steps that misbehave.
function loggedScene(options) {
  const log = [];
  const scene = core.createScene({ ...options, finish: (reason) => log.push(`finish:${reason}`) });
  const breaks = () => {
    throw new Error("broken");
  };
  const undo = (name) => () => {
    if (name === "broken") breaks();
    if (name === "again") scene.end("finished");
    log.push(name);
  };
  return { end: scene.end, change: (name) => scene.undo(undo(name)), log: () => log.join(" "),
    step: (now, time) => scene.step(now, time, () => {}),
    stepBroken: (now, time) => scene.step(now, time, breaks), problems: () => scene.errors.length };
}

function near(got, want, name) {
  if (typeof want === "number") return assert.ok(Math.abs(got - want) < 1e-6, `${name}: ${got}`);
  if (typeof want !== "object") return assert.equal(got, want, name);
  for (const key of Object.keys(want)) near(got[key], want[key], name);
}

for (const { name, make, options, steps } of cases.parts) {
  test(name, () => {
    const part = MAKERS[make](options);
    for (const [method, ...rest] of steps) {
      const want = rest.pop();
      near(part[method](...rest) ?? "nothing", want, `${method} ${rest}`);
    }
  });
}

for (const { call, args, want } of cases.formulas) {
  test(`${call} ${JSON.stringify(args)}`, () => near(core[call](...args), want, call));
}

// Walks off a ledge or lands `frames` frames apart from the press; returns how often it jumped.
function jumpsWith(part, seconds, rate, frames) {
  const jump = core.createJump({ [part]: seconds });
  const from = 20; // the frame of the first event
  let now = 0;
  let jumps = 0;
  for (let frame = 0; frame < from + frames + 20; frame += 1) {
    const grounded = part === "coyote" ? frame <= from : frame >= from + frames;
    if (frame === (part === "coyote" ? from + frames : from)) jump.press(now);
    if (jump.update(now, grounded) === "jump") jumps += 1;
    now += 1 / rate;
  }
  return jumps;
}

for (const { name, part, seconds } of cases.windows) {
  for (const rate of cases.frameRates) {
    test(`${name} ${seconds} s at ${rate} frames a second`, () => {
      const last = Math.floor(seconds * rate + 1e-6);
      assert.equal(jumpsWith(part, seconds, rate, last), 1, "just inside");
      assert.equal(jumpsWith(part, seconds, rate, last + 1), 0, "just outside");
    });
  }
}

// Runs one second in frames of this rate.
function second(rate, state, step) {
  let value = state;
  for (let frame = 0; frame < rate; frame += 1) value = step(value, 1 / rate);
  return value;
}

test("movement gives the same result at every frame rate", () => {
  const numbers = core.jumpNumbers(5, 0.5);
  for (const rate of cases.frameRates) {
    near(second(rate, 0, (v, dt) => core.smooth(v, 8, 0.1, dt)), 8 - 8 / 1024, `smooth ${rate}`);
    const [height] = second(rate, [0, numbers.speed], ([y, v], dt) => core.fall(y, v, numbers, dt));
    near(height, 0, `back on the ground at ${rate}`);
  }
});

test("wobble stays within its limits, moves smoothly and differs per channel", () => {
  let largestStep = 0;
  for (let time = 0; time < 50; time += 0.01) {
    const here = core.wobble(time, 1);
    assert.ok(Math.abs(here) <= 1);
    largestStep = Math.max(largestStep, Math.abs(core.wobble(time + 0.01, 1) - here));
  }
  assert.ok(largestStep < 0.1, `${largestStep}`);
  assert.notEqual(core.wobble(1, 1), core.wobble(1, 2));
});

test("a curved path passes its points and keeps its speed", () => {
  const points = [[0, 0, 0], [10, 0, 0], [12, 0, 8], [40, 5, 8]];
  const path = core.createPath({ points });
  const places = Array.from({ length: 401 }, (_, i) => path.at(i / 400));
  const away = (a, b) => Math.hypot(...a.map((value, axis) => value - b[axis]));
  for (const point of points) {
    assert.ok(Math.min(...places.map((place) => away(place, point))) < 0.1, `${point}`);
  }
  const steps = places.slice(1).map((place, i) => away(place, places[i]));
  assert.ok(Math.max(...steps) / Math.min(...steps) < 1.02, `${Math.max(...steps)}`);
  near(steps.reduce((a, b) => a + b) / path.length > 0.999, true, "length");
});

// Loads the module written out in techniques.md, with this folder's feel-core.mjs.
async function browserModule() {
  const text = readFileSync(new URL("../references/techniques.md", import.meta.url), "utf8");
  const written = /```js\n(\/\/ feel\.js\n[\s\S]*?)```/.exec(text)[1];
  const code = written.replace("./feel-core.mjs", new URL("feel-core.mjs", import.meta.url).href);
  const folder = mkdtempSync(join(tmpdir(), "feel-"));
  writeFileSync(join(folder, "feel.mjs"), code);
  try {
    return await import(pathToFileURL(join(folder, "feel.mjs")).href);
  } finally {
    rmSync(folder, { recursive: true });
  }
}

// Plays seven seconds of a game that uses the module: presses, a double hit, ten hits in a second.
function record(createFeel, settings, { header = settings } = {}) {
  const lines = [];
  const trace = createTrace({ ...header, without: ["scale", "fov"] }, (line) => lines.push(line));
  const feel = createFeel(settings);
  const presses = new Set([30, 32, 180, 186, 192, 198, 204, 210, 216, 222, 228, 234]);
  let [time, open] = [0, false];
  for (let frame = 0; frame < 420; frame += 1) {
    const moved = feel.step(1 / 60);
    time += moved;
    if (presses.has(frame)) {
      trace.press("attack");
      trace.fx("hit");
      feel.hit();
      open = true;
    }
    if (open && moved > 0) {
      trace.answer("attack");
      open = false;
    }
    const { x, y } = feel.offset();
    trace.frame(frame / 60, { speed: moved ? 1 : 0, shake: [x, y], flash: feel.light() });
  }
  assert.equal(time < 6.9, settings.hitStop, "only hit stop makes the game wait");
  return lines.join("\n");
}

test("the browser module of techniques.md passes the checker, also with every switch", async () => {
  const system = { matches: false };
  globalThis.matchMedia = () => system;
  const { createFeel } = await browserModule();
  const on = { shake: true, flashes: true, hitStop: true, reducedMotion: false };
  const logs = [{}, { reducedMotion: true }, { shake: false }, { flashes: false },
    { hitStop: false }]
    .map((change) => record(createFeel, { ...on, ...change }));
  const result = judge(logs.flatMap((log) => readRuns(log, "feel.js")));
  assert.deepEqual([result.failures, result.notRun], [[], []]);
  system.matches = true;
  const reduced = record(createFeel, on, { header: { reducedMotion: true } });
  assert.deepEqual(judge(readRuns(reduced, "system setting")).failures, []);
  system.matches = false;
  const moving = record(createFeel, on, { header: { reducedMotion: true } });
  assert.match(judge(readRuns(moving, "x")).failures[0].message, /^reduced-motion/);
});
