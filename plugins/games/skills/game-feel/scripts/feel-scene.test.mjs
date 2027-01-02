// Checks the rules for recorded cutscenes: a good scene passes them all, and each planted fault
// breaks its own rule and no other. The scene is played here with the feel core.
//
// Start:  node --test feel-scene.test.mjs
// Needs:  Node 22 or later. Writes into the system's temp folder and removes it.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { judge, readRuns } from "./feel-check.mjs";
import { createCuts, createPath, createScene, ease } from "./feel-core.mjs";
import { EXITS, SCENE_RULES } from "./feel-scene.mjs";
import { createTrace } from "./feel-trace.mjs";

const SCRIPT = fileURLToPath(new URL("feel-check.mjs", import.meta.url));
const GATE = [0, 5, 0];
const HOME = { cam: [0, 8, 60], look: [0, -0.1, -1], lens: 70 };
const SHOTS = { wide: { way: [[30, 12, 40], [24, 11, 34], [18, 10, 28]], lens: 60 },
  near: { way: [[-12, 6, 14], [-10, 6, 12]], lens: 40 } };
const WANTED = { door: "open", control: true };
const HEADER = { scene: { height: 5, end: WANTED, aspect: [16 / 9, 4 / 3] } };

const aim = (cam) => GATE.map((value, axis) => value - cam[axis]);

// Half a second of game, a scene of two shots, then a second of the way back to the game's camera.
// `exit` is the way out, taken `from` seconds into the scene; `fault` changes what one frame
// writes: (channels, time) => channels.
function play({ header = HEADER, exit = "finished", rate = 60, from = 1, fault = (c) => c } = {}) {
  const lines = [];
  const trace = createTrace(header, (line) => lines.push(line));
  const cuts = createCuts({ shots: [{ name: "wide", seconds: 3 }, { name: "near", seconds: 2 }],
    still: header.reducedMotion });
  const paths = Object.fromEntries(Object.entries(SHOTS)
    .map(([name, { way }]) => [name, createPath({ points: way })]));
  const game = { door: "closed", control: false };
  const scene = createScene({ seconds: cuts.seconds, finish: () => Object.assign(game, WANTED) });
  let [view, cut, told, endAt] = [HOME, false, false, 0];
  const draw = (time) => {
    const shot = cuts.at(time);
    const cam = paths[shot.name].at(ease(shot.share));
    [view, cut] = [{ cam, look: aim(cam), lens: SHOTS[shot.name].lens }, shot.cut];
  };
  for (let frame = 0; frame < 8 * rate; frame += 1) {
    const now = frame / rate;
    const time = now - 0.5;
    cut = false;
    if (exit !== "finished" && time >= from) scene.end(exit);
    if (time >= 0) scene.step(now, time, draw);
    const over = scene.reason();
    if (over && !endAt) endAt = now;
    if (over) [view, cut] = [HOME, !told && view !== HOME];
    trace.frame(now, fault({ ...view, subject: time < 0 || over ? false : GATE, hidden: false,
      flash: 0, lights: [0.6], ...(cut && { cut }), ...(over && !told && { ended: over }),
      state: { ...game } }, time));
    told = Boolean(over);
  }
  return lines.join("\n");
}

const REDUCED = { ...HEADER, reducedMotion: true };
const others = () => [...EXITS.slice(1).map((exit) => play({ exit })), play({ header: REDUCED })];
const judged = (...logs) => judge(logs.flatMap((log, index) => readRuns(log, `run${index}`)));
const broken = (result) => [...new Set(result.failures.map((f) => f.message.split(":")[0]))];
const open = (result) => result.notRun.map((text) => text.split(":")[0]);

test("a good scene passes every rule, at 30, 60 and 144 frames a second", () => {
  for (const rate of [30, 60, 144]) {
    const result = judged(play({ rate }), ...others());
    assert.deepEqual(result, { total: 9, passed: 9, failures: [], notRun: [], looser: [],
      notes: [] });
  }
});

const during = (from, to, change) => (channels, time) =>
  time >= from && time < to ? { ...channels, ...change(channels, time) } : channels;
const FAULTS = {
  "scene-subject": during(0, 1, () => ({ subject: [200, 5, 0] })),
  "scene-hidden": during(3.2, 3.8, () => ({ hidden: true })),
  "scene-jumps": during(3, 3.01, () => ({ cut: undefined })),
  "scene-cuts": during(1, 1.01, () => ({ cut: true })),
  "scene-speed": during(1, 1.3, ({ cam }, time) => ({ cam: [cam[0], cam[1] + 75 * (time - 1),
    cam[2]] })),
  "scene-flashes": during(1, 2, (_, time) => ({ lights: [Math.floor(time * 10) % 2] })),
  "scene-end": during(7, 9, () => ({ state: { door: "closed", control: true } })),
};
for (const [rule, fault] of Object.entries(FAULTS)) {
  test(`planted fault: ${rule}`, () => {
    const found = broken(judged(play({ fault }), ...others()));
    const also = rule === "scene-speed" ? ["scene-jumps"] : []; // the camera snaps back at its end
    assert.ok(found.includes(rule), `${found}`);
    assert.deepEqual(found.filter((name) => name !== rule && !also.includes(name)), []);
  });
}

test("planted fault: the camera goes on moving with reduced motion", () => {
  const moving = play().replace('"feel":1', '"feel":1,"reducedMotion":true');
  assert.deepEqual(broken(judged(play(), moving)), ["scene-reduced"]);
});

test("planted faults: a fast turn, a zoom, a screen flash, a second cleanup", () => {
  const cases = [
    ["scene-speed", during(1, 2, (_, time) => ({ look: [Math.sin(time * 2), 0, -Math.cos(time * 2)],
      subject: false }))],
    ["scene-speed", during(1, 1.5, (_, time) => ({ lens: 60 + 40 * (time - 1) }))],
    ["scene-flashes", during(1, 2, (_, time) => ({ flash: Math.floor(time * 10) % 2 }))],
    ["scene-end", during(6, 6.01, () => ({ ended: "finished" }))],
  ];
  for (const [rule, fault] of cases) {
    assert.ok(broken(judged(play({ fault }), ...others())).includes(rule), rule);
  }
});

test("the way back to the game's camera must not jump either", () => {
  const silent = during(5, 5.01, () => ({ cut: undefined }));
  const result = judged(play({ fault: silent }));
  assert.deepEqual(broken(result), ["scene-jumps"]);
});

test("a narrow picture can lose a subject that a wide one shows", () => {
  const beside = during(0, 5, ({ cam }) => ({ look: [GATE[0] - cam[0] + 14, 0, -cam[2]] }));
  const on = (aspect) => broken(judged(play({ fault: beside,
    header: { scene: { ...HEADER.scene, aspect } } })));
  assert.ok(!on(16 / 9).includes("scene-subject"));
  assert.ok(on([16 / 9, 0.46]).includes("scene-subject"));
});

test("a subject at the very edge of the picture, or behind the camera, does not count", () => {
  const at = (share, depth = 10) => during(0, 3, () => ({ cam: [0, 5, 10], look: [0, 0, -1],
    lens: 60, subject: [0, 5 + share * depth * Math.tan(Math.PI / 6), 10 - depth] }));
  const fails = (fault) => broken(judged(play({ fault }))).includes("scene-subject");
  assert.deepEqual([fails(at(0.85)), fails(at(0.95)), fails(at(0, -10))], [false, true, true]);
});

test("what the recording does not hold is not run or left out by name", () => {
  const alone = judged(play());
  assert.deepEqual(open(alone), ["scene-reduced", "scene-exits"]);
  assert.match(alone.notRun[1], /skipped, died, left, failed/);
  const without = (key) => judged(play({ fault: (c) => ({ ...c, [key]: undefined }) }));
  assert.ok(open(without("subject")).includes("scene-subject"));
  assert.ok(open(without("lights")).includes("scene-flashes"));
  assert.ok(open(without("state")).includes("scene-end"));
  for (const rule of ["scene-subject", "scene-jumps", "scene-speed"]) {
    assert.ok(open(without("cam")).includes(rule), rule);
  }
  assert.match(without("hidden").notes[0], /left out scene-hidden/);
});

test("one recording with a gap is not covered by the others", () => {
  const gap = (key) => judged(play({ fault: (c) => ({ ...c, [key]: undefined }) }), ...others());
  for (const [key, rule] of [["subject", "scene-subject"], ["hidden", "scene-hidden"],
    ["cam", "scene-jumps"], ["lights", "scene-flashes"], ["state", "scene-end"]]) {
    assert.ok(open(gap(key)).includes(rule), key);
  }
  const holed = play().split("\n").filter((line) => !/"t":2\.\d/.test(line)).join("\n");
  assert.ok(open(judged(holed, ...others())).includes("scene-jumps"));
});

test("a skip before the first picture is a recording like the others", () => {
  const early = play({ exit: "skipped", from: 0 });
  const rest = others().slice(1);
  const result = judged(play(), early, ...rest);
  assert.deepEqual([broken(result), open(result)], [[], []]);
});

test("a scene that denies flashes and lamps has no flash rule passed", () => {
  const fault = ({ flash, lights, ...rest }) => rest;
  const header = { ...HEADER, without: ["flash", "lights"] };
  const result = judged(play({ header, fault }));
  assert.match(result.notes.join("\n"), /left out scene-flashes/);
});

test("a shot without a subject, and a look straight down, are not run", () => {
  const empty = judged(play({ fault: during(3, 5, () => ({ subject: false })) }));
  assert.match(empty.notRun[0], /this shot has no subject/);
  const down = during(0, 3, () => ({ cam: [0, 40, 0], look: [0, -1, 0] }));
  assert.match(judged(play({ fault: down })).notRun[0], /straight up or down/);
  const withTop = during(0, 3, () => ({ cam: [0, 40, 0], look: [0, -1, 0], top: [0, 0, -1] }));
  assert.ok(!broken(judged(play({ fault: withTop }))).includes("scene-subject"));
});

test("a steady lamp is no flash, and fewer exits or looser limits are named", () => {
  const scene = { ...HEADER.scene, exits: ["finished", "skipped"], limits: { turn: 200 } };
  const result = judged(play({ header: { scene } }), play({ header: { scene }, exit: "skipped" }));
  assert.deepEqual([broken(result), open(result)], [[], ["scene-reduced"]]);
  assert.equal(result.looser.length, 2);
  assert.match(result.looser.join("\n"), /turn to 200[\s\S]*not checked for the exits died, left/);
});

test("a wrong scene header stops the check", () => {
  const wrong = [{}, { height: "5" }, { height: 5, up: "x" }, { height: 5, aspect: [] },
    { height: 5, end: {} }, { height: 5, exits: ["bored"] }, { height: 5, limits: { speed: 0 } },
    { height: 5, heigth: 5 }];
  for (const scene of wrong) {
    assert.throws(() => judged(play({ header: { scene } })), /run0:1 .*scene/,
      JSON.stringify(scene));
  }
  assert.throws(() => judged(play({ header: { ...HEADER, without: ["lights"] } })),
    /shows "lights", but the header lists it/);
});

test("proof.md shows a valid scene recording and explains every rule", () => {
  const text = readFileSync(new URL("../references/proof.md", import.meta.url), "utf8");
  const shown = text.split("\n").filter((line) => line.startsWith("FEEL {"));
  const from = shown.findIndex((line) => line.includes('"scene"'));
  const [run] = readRuns(shown.slice(from).join("\n"), "proof.md");
  const gaps = judge([run]).notRun.filter((reason) => reason.includes("needs"));
  assert.deepEqual(gaps, []);
  for (const rule of Object.keys(SCENE_RULES)) assert.ok(text.includes(`\`${rule}\``), rule);
});

test("the command judges a scene in a folder with a space and an umlaut", () => {
  const folder = mkdtempSync(join(tmpdir(), "scene \u00fc "));
  const run = (name, text) => {
    writeFileSync(join(folder, name), text);
    return spawnSync(process.execPath, [SCRIPT, join(folder, name)], { encoding: "utf8" });
  };
  try {
    const good = run("good.log", [play(), ...others()].join("\n"));
    assert.equal(good.status, 0, good.stdout + good.stderr);
    assert.match(good.stdout, /^PASS {2}game feel {2}9\/9\n/);
    assert.equal(run("bad.log", play({ fault: FAULTS["scene-jumps"] })).status, 1);
    assert.equal(run("half.log", play()).status, 2);
  } finally {
    rmSync(folder, { recursive: true });
  }
});
