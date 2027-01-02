// Checks feel-check.mjs: a good game passes every rule, and each planted fault breaks its own rule
// and no other. The game is simulated here with the feel core and recorded with feel-trace.mjs.
//
// Start:  node --test feel-check.test.mjs
// Needs:  Node 22 or later. Writes into the system's temp folder and removes it.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { judge, readRuns, RULES } from "./feel-check.mjs";
import { createFlashGate, createFreeze, createTrauma } from "./feel-core.mjs";
import { createTrace } from "./feel-trace.mjs";

const SCRIPT = fileURLToPath(new URL("feel-check.mjs", import.meta.url));
const AT = (times) => new Set(times.map((time) => Math.round(time * 60)));
const MASH = [6, 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 6.8, 6.9];

// Ten seconds at 60 frames: an attack, a double hit, a press in the freeze, ten hits in a second.
// `fault` changes what one frame writes: (channels, time, frame) => channels.
function play(header, { fault = (channels) => channels, late = 0, more = () => {} } = {}) {
  const lines = [];
  const trace = createTrace(header, (line) => lines.push(line));
  const [freeze, trauma, gate] = [createFreeze(), createTrauma(), createFlashGate()];
  const still = header.reducedMotion || header.shake === false || header.vr;
  const presses = AT([1, 3, 3.05, ...MASH]);
  let flash = 0;
  let waiting = -1;
  for (let frame = 0; frame < 600; frame += 1) {
    const now = frame / 60;
    if (presses.has(frame)) {
      trace.press("attack");
      waiting = waiting < 0 ? frame : waiting;
    }
    if (waiting >= 0 && frame - waiting >= late && !freeze.active(now)) {
      trace.answer("attack");
      waiting = -1;
    }
    if (presses.has(frame)) {
      trace.fx("hit");
      if (header.hitStop !== false) freeze.hit(now, 0.08);
      trauma.add(0.4);
      flash = header.flashes !== false && gate.allow(now) ? 1 : flash;
    }
    const shake = still ? 0 : trauma.step(1 / 60);
    more(trace, now, frame);
    trace.frame(now, fault({ speed: freeze.active(now) ? 0 : 1, shake: [shake, 0], fov: 0,
      scale: [1, 1], flash }, now, frame));
    flash = Math.max(0, flash - 0.2);
  }
  return lines.join("\n");
}

const GOOD = {};
const OTHERS = [{ reducedMotion: true }, { hitStop: false }, { shake: false }, { flashes: false }];
const others = () => OTHERS.map((header) => play(header));
const judged = (...logs) => judge(logs.flatMap((log, index) => readRuns(log, `run${index}`)));
const broken = (result) => [...new Set(result.failures.map((f) => f.message.split(":")[0]))];
const open = (result) => result.notRun.map((text) => text.split(":")[0]);

test("a good game passes every rule", () => {
  const result = judged(play(GOOD), ...others());
  assert.deepEqual(result, { total: 10, passed: 10, failures: [], notRun: [], looser: [],
    notes: [] });
});

const after = (key, value, from = 3.5) => (channels, now) =>
  now > from ? { ...channels, [key]: value } : channels;
const FAULTS = {
  "answer": { late: 12 },
  "press-count": { more: (trace, now) => now > 8 && now < 8.1 && trace.answer("attack") },
  "freeze-length": { fault: (c, now) => (now > 3 && now < 3.5 ? { ...c, speed: 0 } : c) },
  "rest": { fault: after("speed", 0.8) },
  "flashes": { fault: (c, now) => (now > 6 && now < 7
    ? { ...c, flash: Math.floor(now * 10) % 2 } : c) },
};
for (const [rule, options] of Object.entries(FAULTS)) {
  test(`planted fault: ${rule}`, () => {
    const found = broken(judged(play(GOOD, options), ...others()));
    assert.ok(found.includes(rule), `${found}`);
    const allowed = rule === "answer" ? ["freeze-input"] : []; // late is late after a freeze too
    assert.deepEqual(found.filter((name) => name !== rule && !allowed.includes(name)), []);
  });
}

test("planted fault: a press during hit stop is swallowed", () => {
  const log = ['FEEL {"feel":1}'];
  for (let frame = 0; frame < 120; frame += 1) {
    const inside = frame >= 10 && frame < 16;
    log.push(`FEEL ${JSON.stringify({ t: frame / 60, speed: inside ? 0 : 1, shake: 0, scale: 1,
      fov: 0, flash: 0, ...(frame === 12 && { press: "jump" }) })}`);
  }
  assert.deepEqual(broken(judged(log.join("\n"))), ["freeze-input"]);
  log[20] = log[20].replace("}", ',"answer":"jump"}');
  assert.deepEqual(broken(judged(log.join("\n"))), []);
});

for (const key of ["shake", "scale", "fov", "flash"]) {
  test(`planted fault: ${key} stays after the double hit`, () => {
    const result = judged(play(GOOD, { fault: after(key, 0.5, 4.55) }), ...others());
    assert.ok(broken(result).includes("rest"));
    assert.match(result.failures[0].message, new RegExp(`"${key}" is`));
  });
}

test("planted fault: a switch or reduced motion without effect", () => {
  const moving = (header, key) => play(header, { fault: (c, now, frame) =>
    (frame === 62 ? { ...c, [key]: 0.3 } : c) });
  const cases = [["reduced-motion", { reducedMotion: true }, "shake"],
    ["reduced-motion", { reducedMotion: true }, "fov"], ["headset", { vr: true }, "fov"],
    ["shake-switch", { shake: false }, "shake"],
    ["hit-stop-switch", { hitStop: false }, "speed"],
    ["flash-switch", { flashes: false }, "flash"]];
  for (const [rule, header, key] of cases) {
    assert.deepEqual(broken(judged(play(GOOD), ...others(), moving(header, key))), [rule]);
  }
});

test("a flash every 0.34 s is allowed, every 0.3 s is not", () => {
  const blink = (gap) => (c, now) => ({ ...c, flash: now > 5 && (now - 5) % gap < 0.05 ? 1 : 0 });
  const rules = (gap) => broken(judged(play(GOOD, { fault: blink(gap) })));
  assert.ok(!rules(0.35).includes("flashes"));
  assert.ok(rules(0.3).includes("flashes"));
});

test("planted fault: a lamp of the room flickers five times a second", () => {
  const lamp = (light) => ({ fault: (c, now) => ({ ...c, lights: [light(now)] }) });
  const flicker = lamp((now) => (now > 8 && now < 9 ? Math.floor(now * 10) % 2 : 1));
  assert.deepEqual(broken(judged(play(GOOD, flicker), ...others())), ["flashes"]);
  assert.deepEqual(broken(judged(play(GOOD, lamp(() => 1)), ...others())), []);
});

test("what the recording does not hold is not run, never passed", () => {
  assert.deepEqual(open(judged(play(GOOD))), ["reduced-motion", "hit-stop-switch", "shake-switch",
    "flash-switch"]);
  const without = (key) => (channels) => ({ ...channels, [key]: undefined });
  const noSpeed = open(judged(play(GOOD, { fault: without("speed") }), ...others()));
  assert.deepEqual(noSpeed, []); // the other runs hold the speed
  const alone = open(judged(play(GOOD, { fault: without("speed") })));
  for (const rule of ["freeze-input", "freeze-length", "rest"]) assert.ok(alone.includes(rule));
  assert.ok(open(judged(play(GOOD, { fault: without("flash") }))).includes("flashes"));
});

test("a recording too short or too quiet is not run", () => {
  const cut = play(GOOD).split("\n").slice(0, 190).join("\n");
  assert.ok(open(judged(cut)).includes("rest")); // ends before the quiet after the double hit
  assert.ok(open(judged(cut)).includes("flashes")); // no ten hits in a second yet
  const silent = play(GOOD).split("\n").slice(0, 50).join("\n");
  assert.equal(open(judged(silent)).length, Object.keys(RULES).length);
});

test("a hole in the recording is no pass", () => {
  const holed = play(GOOD).split("\n");
  holed.splice(520, 10);
  const result = judged(holed.join("\n"));
  assert.equal(result.passed, 0);
  assert.match(result.notRun[0], /without a frame/);
});

test("an effect the game does not have is left out by name", () => {
  const result = judged(...[GOOD, ...OTHERS].map((header) =>
    play({ ...header, without: ["flash", "fov"] },
      { fault: (c) => ({ ...c, flash: undefined, fov: undefined }) })));
  assert.equal(result.total, 8);
  assert.deepEqual(result.failures, []);
  assert.match(result.notes.join("\n"), /left out flashes: the game has no flash/);
});

test("a pause menu is no hit stop and no late answer", () => {
  const paused = (c, now) => { // opened during a hit stop, which goes on for a moment afterwards
    if (now < 3.01 || now > 4.1) return c;
    return { ...c, speed: 0, paused: now < 4 };
  };
  assert.deepEqual(broken(judged(play(GOOD, { fault: paused }))), []);
});

test("the header sets limits, automatic actions and refused presses", () => {
  const late = play({ limits: { attack: 0.3 } }, { late: 12 });
  assert.deepEqual(broken(judged(late)), []);
  const fires = { more: (trace, now) => now > 8 && now < 8.1 && trace.answer("fire") };
  assert.deepEqual(broken(judged(play(GOOD, fires))), ["press-count"]);
  assert.deepEqual(broken(judged(play({ auto: ["fire"] }, fires))), []);
  const refuse = (trace) => {
    trace.press("jump");
    trace.ignored("jump");
  };
  const refused = { more: (trace, now, frame) => frame === 500 && refuse(trace) };
  assert.deepEqual(broken(judged(play(GOOD, refused))), []);
});

test("proof.md shows a valid recording and explains every rule", () => {
  const text = readFileSync(new URL("../references/proof.md", import.meta.url), "utf8");
  const shown = text.split("\n").filter((line) => line.startsWith("FEEL {")).slice(0, 2);
  const next = JSON.stringify({ t: 12.37, speed: 1, shake: 1, scale: 1, fov: 0, flash: 0 });
  const [run] = readRuns([...shown, `FEEL ${next}`].join("\n"), "proof.md");
  assert.equal(run.frames.length, 2);
  assert.ok(!judge([run]).notRun.some((reason) => reason.includes("has no number")));
  for (const rule of Object.keys(RULES)) assert.ok(text.includes(`\`${rule}\``), rule);
});

// A freeze of 0.9 s in an otherwise good game.
const LONG = { fault: (c, now) => (now > 3 && now < 3.9 ? { ...c, speed: 0 } : c) };

test("a header value of the wrong kind stops the check", () => {
  const wrong = [{ maxFreeze: "0.25" }, { maxFreeze: null }, { maxFreeze: 0 }, { maxFreeze: [1] },
    { settle: "1" }, { settle: -1 }, { limits: { attack: "0.1" } }, { limits: 0.3 },
    { limits: [0.3] }, { reducedMotion: "true" }, { shake: 0 }, { flashes: "off" }, { vr: 1 },
    { hitStop: "false" }, { without: "flash" }, { without: ["flashes"] }, { auto: "fire" },
    { auto: [1] }, { rest: { speed: "1" } }, { rest: { speed: 0 } }, { rest: { flash: 1 } },
    { rest: { shake: 2 } }, { rest: { scale: [] } }, { maxfreeze: 5 }, { maxFlashes: 9 }];
  for (const header of wrong) {
    const key = Object.keys(header)[0];
    assert.throws(() => judged(play(header, LONG)), new RegExp(`run0:1 .*"${key}"`), key);
  }
  for (const text of ['"maxFreeze":1e999', '"maxFreeze":"0.25"', '"feel":"1"', '"feel":0']) {
    const log = play(GOOD).replace('"feel":1', `"feel":1,${text}`);
    assert.throws(() => judged(log), /must be/, text);
  }
});

test("a resting value no frame shows is named, not a raw error", () => {
  for (const rest of [{ speed: 20 }, { speed: 0.05 }, { scale: 3 }, { scale: [1, 2] }]) {
    const [key] = Object.keys(rest);
    assert.throws(() => judged(play({ rest })),
      new RegExp(`run0:1 "rest" says "${key}" rests at .*, but no frame shows that`), key);
  }
  const frozenToTheEnd = { fault: (c, now) => (now > 3 ? { ...c, speed: 0 } : c) };
  assert.ok(broken(judged(play(GOOD, frozenToTheEnd))).includes("freeze-length"));
});

test("a looser limit is named, a stricter one is not", () => {
  const loose = judged(play({ maxFreeze: 5, settle: 3, limits: { attack: 0.3 }, auto: ["fire"],
    rest: { scale: 1, speed: 1 } }, LONG));
  assert.deepEqual(broken(loose), []);
  assert.deepEqual(loose.looser.map((line) => line.replace(/^looser limit: (the header sets )?/, "")
    .split(" ")[0]), ["maxFreeze", "settle", "limits.attack", '"fire"']);
  assert.match(loose.looser[0], /to 5 s, the skill's own is 0.25 s/);
  assert.deepEqual(judged(play({ maxFreeze: 0.2, settle: 1, limits: { attack: 0.1 } })).looser, []);
  assert.match(judged(play({ rest: { scale: 2 } },
    { fault: (c) => ({ ...c, scale: 2 }) })).looser[0], /resting value: scale 2/);
});

test("nothing in the header loosens the flash limit", () => {
  const blink = (c, now) => ({ ...c, flash: Math.floor(now * 10) % 2 });
  const headers = [{ limits: { flash: 9, flashes: 9 } }, { settle: 9 }, { auto: ["flash"] }];
  for (const header of headers) {
    assert.ok(broken(judged(play(header, { fault: blink }))).includes("flashes"));
  }
  assert.throws(() => judged(play({ without: ["flash"] }, { fault: blink })),
    /shows "flash", but the header lists it in "without"/);
});

test("a frame value of the wrong kind is never at rest", () => {
  const empty = judged(play(GOOD, { fault: (c) => ({ ...c, shake: [] }) }));
  assert.match(empty.notRun.find((text) => text.startsWith("rest")), /no number for "shake"/);
  const paused = { fault: (c) => ({ ...c, paused: "false" }) };
  assert.throws(() => judged(play(GOOD, paused)), /"paused" must be true or false/);
});

test("lines of a real log around the recording do no harm", () => {
  const noisy = play(GOOD).split("\n").map((line) => `12:00:01.123  ${line}  -  Client - Trace:20`);
  assert.deepEqual(broken(judged(["Studio started", ...noisy, "bye"].join("\r\n"))), []);
});

test("broken input is refused with its line", () => {
  const head = 'FEEL {"feel":1}\n';
  assert.throws(() => readRuns("hello", "a"), /holds no line/);
  assert.throws(() => readRuns('FEEL {"t":1}', "a"), /before the header/);
  assert.throws(() => readRuns(`${head}FEEL {"t":1,,}`, "a"), /a:2 is not valid JSON/);
  assert.throws(() => readRuns(`${head}FEEL {"t":1}`, "a"), /fewer than two frames/);
  assert.throws(() => readRuns(`${head}FEEL {"t":1}\nFEEL {"t":1}`, "a"), /does not rise/);
});

test("the command: exit codes, the saved result and no stale pass", () => {
  const folder = mkdtempSync(join(tmpdir(), "feel \u00fc "));
  const run = (...given) => spawnSync(process.execPath, given, { encoding: "utf8" });
  const write = (name, text) => {
    writeFileSync(join(folder, name), text);
    return join(folder, name);
  };
  const saved = () => JSON.parse(readFileSync(join(folder, "out", "check-result.json"), "utf8"));
  try {
    const good = write("good.log", [play(GOOD), ...others()].join("\n"));
    const pass = run(SCRIPT, good, "--out", join(folder, "out"));
    assert.equal(pass.status, 0, pass.stdout + pass.stderr);
    assert.match(pass.stdout, /^PASS {2}game feel {2}10\/10\n/);
    assert.equal(saved().verdict, "PASS");
    const missing = run(SCRIPT, join(folder, "none.log"), "--out", join(folder, "out"));
    assert.equal(missing.status, 2);
    assert.equal(saved().verdict, "NOT RUN");
    const long = [play({ maxFreeze: 5 }, LONG), ...others()].join("\n");
    const loose = run(SCRIPT, write("loose.log", long), "--out", join(folder, "out"));
    assert.match(loose.stdout, /^PASS {2}game feel {2}10\/10, with looser limits\nlooser limit: /);
    assert.equal(saved().looser.length, 1);
    const text = long.replace('"maxFreeze":5', '"maxFreeze":"0.25"');
    const wrong = run(SCRIPT, write("text.log", text), "--out", join(folder, "out"));
    assert.equal(wrong.status, 2);
    assert.match(wrong.stdout, /^NOT RUN[\s\S]*"maxFreeze" is "0.25", it must be a number/);
    assert.equal(saved().verdict, "NOT RUN");
    const half = run(SCRIPT, write("half.log", play(GOOD)));
    assert.equal(half.status, 2);
    assert.match(half.stdout, /^NOT RUN {2}game feel {2}6\/10\n/);
    const bad = write("bad.log", play(GOOD, FAULTS.rest));
    assert.equal(run(SCRIPT, bad).status, 1);
    assert.equal(run(SCRIPT).status, 2);
    symlinkSync(SCRIPT, join(folder, "link.mjs"));
    assert.equal(run(join(folder, "link.mjs"), good).status, 0);
  } finally {
    rmSync(folder, { recursive: true });
  }
});
