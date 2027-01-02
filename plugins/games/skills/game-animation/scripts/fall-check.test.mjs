// Tests fall-check.mjs: a clean fall passes, and each check finds a planted fault.
//
// Start:  node --test fall-check.test.mjs
// Needs:  Node 22 or newer. Writes only into a temporary folder that it deletes.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { rotated } from "./glb.mjs";

const SCRIPT = fileURLToPath(new URL("./fall-check.mjs", import.meta.url));
const HERE = mkdtempSync(join(tmpdir(), "st\u00fcrze und f\u00e4lle "));
after(() => rmSync(HERE, { recursive: true, force: true }));
let count = 0;

// Parts of a standing figure: name, height of its middle, size.
const PARTS = [["LowerTorso", 2, [2, 0.4, 1]], ["UpperTorso", 3, [2, 1.6, 1]],
  ["Head", 4.4, [1, 1, 1]], ["RightUpperLeg", 1, [1, 1.6, 1]]];
const JOINTS = [["LowerTorso", "UpperTorso", 2.2], ["UpperTorso", "Head", 3.9],
  ["LowerTorso", "RightUpperLeg", 1.8]];
const MIDDLE = Object.fromEntries(PARTS.map(([name, height]) => [name, height]));
const ease = (share) => {
  const part = Math.min(Math.max(share, 0), 1);
  return part * part * (3 - 2 * part);
};

// The figure tips over backward around its heels while it slides on, lies, and stands up again.
function fall({ kind = "knock-down", speed = 0, pushed = false, scale = 1, seconds = 4.5 } = {}) {
  const events = { fall: 0.5, rise: 2.5, up: 3.5 };
  const frames = Array.from({ length: Math.round(seconds * 60) }, (_, index) => {
    const t = index / 60;
    const down = ease((t - 0.5) / 0.9) * (kind === "death" ? 1 : 1 - ease(t - 2.5));
    const half = (down * Math.PI) / 4;
    const turn = [Math.sin(half), 0, 0, Math.cos(half)];
    // It runs until the fall and slows down on the ground within a second.
    const slowed = Math.min(Math.max(t - 0.7, 0), 1);
    const x = speed * (Math.min(t, 0.7) + slowed - (slowed * slowed) / 2);
    const places = PARTS.map(([, height]) => {
      const [, y, z] = rotated(turn, [0, height, 0]);
      return [...[x, y + 0.5 * down, z].map((value) => value * scale), ...turn];
    });
    return { t, floor: 0, places };
  });
  const state = { "Head collides": true, "Head joint on": true };
  if (kind === "death") { delete events.rise; delete events.up; }
  return { kind, events, pushed, before: state, after: { ...state }, frames,
    parts: PARTS.map(([name, , size]) => ({ name, size: size.map((value) => value * scale),
      mass: 2 })),
    joints: JOINTS.map(([above, below, height]) => ({ above, below,
      c0: [0, (height - MIDDLE[above]) * scale, 0],
      c1: [0, (height - MIDDLE[below]) * scale, 0] })) };
}

function run(trace, ...args) {
  count += 1;
  const path = join(HERE, `sturz ${count}.json`);
  writeFileSync(path, typeof trace === "string" ? trace : JSON.stringify(trace));
  return runFile(path, ...args);
}

function runFile(path, ...args) {
  const { stdout, status } = spawnSync(process.execPath, [SCRIPT, path, ...args],
    { encoding: "utf8" });
  return { stdout, status, first: stdout.split("\n")[0] };
}

// Changes the frames in a span of time.
function during(trace, from, to, change) {
  for (const frame of trace.frames) if (frame.t >= from && frame.t <= to) change(frame);
  return trace;
}
const HEAD = 2;
const LEG = 3;

test("clean falls of every kind pass", () => {
  for (const [options, total] of [[{}, 7], [{ kind: "death" }, 5],
    [{ kind: "death", speed: 16 }, 6], [{ pushed: true, speed: 16 }, 7]]) {
    const { stdout, status, first } = run(fall(options));
    assert.equal(status, 0, stdout);
    assert.equal(first, `PASS  fall-check  ${total}/${total}`);
  }
  const { stdout } = run(fall());
  assert.match(stdout, /at rest 0\.\d+ s after the fall/);
  assert.match(stdout, /not applicable: carry, the body stood/);
});

test("a stumble is measured without rest, with jumps from the first moment", () => {
  const trace = during({ ...fall(), kind: "stumble", events: { fall: 0.5 } }, 0, 9, (frame) => {
    frame.places = fall().frames[0].places;
  });
  assert.equal(run(trace).first, "PASS  fall-check  6/6");
  during(trace, 1, 1, ({ places }) => { places[HEAD][0] += 0.45; });
  assert.match(run(trace, "--limit", "apart=1").stdout, /jump: Head jumps by 0\.45/);
});

test("every planted fault is found by its own check, and only by it", () => {
  const faults = {
    trace: [fall(), (trace) => { trace.frames.splice(100, 6); }],
    apart: [fall(), (trace) => during(trace, 1.9, 2.1,
      ({ places }) => { places[HEAD][1] += 0.3; })],
    speed: [fall({ kind: "death" }), (trace) => during(trace, 0.6, 1,
      ({ places }) => { for (const place of places) place[1] += 2.1; })],
    settle: [fall({ kind: "death" }), (trace) => during(trace, 1, 9,
      ({ t, places }) => { for (const place of places) place[0] += 2 * (t - 1); })],
    floor: [fall({ kind: "death" }), (trace) => during(trace, 0.5, 9,
      ({ t, places }) => { for (const place of places) place[1] -= 0.4 * ease((t - 0.5) / 0.9); })],
    carry: [fall({ kind: "death", speed: 16 }), (trace) => during(trace, 0.5, 9, ({ places }) => {
      for (const place of places) place[0] = 8;
    })],
    jump: [fall(), (trace) => during(trace, 2.5, 9,
      ({ places }) => { for (const place of places) place[2] += 1.5; })],
    restored: [fall(), (trace) => { trace.after["Head joint on"] = false; }],
  };
  for (const [check, [trace, plant]] of Object.entries(faults)) {
    plant(trace);
    const { stdout, status } = run(trace);
    assert.equal(status, 1, `${check}: ${stdout}`);
    const found = [...stdout.matchAll(/^[a-z-]+: (\w+): /gm)].map(([, name]) => name);
    assert.deepEqual([...new Set(found)], [check], stdout);
  }
});

test("other ways to fail are named too", () => {
  const turned = during(fall(), 3, 3, ({ places }) => { places[LEG].splice(3, 4, 0, 1, 0, 0); });
  assert.match(run(turned, "--allow", "apart").stdout, /RightUpperLeg jumps by .* and \d+°/);
  const lost = during(fall(), 2, 2, ({ places }) => { places[HEAD] = [0, null, 0, 0, 0, 0, 1]; });
  assert.match(run(lost).stdout, /Head has no place at 2 s/);
  const back = fall();
  back.frames[50].t = 0.1;
  assert.match(run(back).stdout, /time does not go on at frame 51/);
  const gone = fall();
  delete gone.after["Head collides"];
  assert.match(run(gone).stdout, /Head collides was true, is gone/);
  const slipping = during(fall({ kind: "death" }), 3.5, 9, ({ t, places }) => {
    for (const place of places) place[0] += 2 * (t - 3.5);
  });
  assert.match(run(slipping).stdout, /settle: the hips still move/);
  const slow = during(fall({ kind: "death", seconds: 8 }), 1, 9, ({ t, places }) => {
    for (const place of places) place[0] += 2 * Math.min(t - 1, 5);
  });
  assert.match(run(slow).stdout, /at rest only after 5\.\d+ s/);
});

test("meters get the same limits as studs", () => {
  const small = { ...fall({ scale: 0.28 }), unit: "meters" };
  assert.equal(run(small).status, 0, run(small).stdout);
  during(small, 1.9, 2.1, ({ places }) => { places[HEAD][1] += 0.1; });
  assert.match(run(small).stdout, /apart: UpperTorso and Head are 0\.1 apart/);
});

test("what the trace lacks is not run, never passed", () => {
  const short = fall({ seconds: 2.4 });
  delete short.events.rise;
  delete short.events.up;
  const ended = run(short);
  assert.equal(ended.status, 2, ended.stdout);
  assert.match(ended.stdout, /not run: jump, restored: the trace ends before the body stands/);
  const air = fall({ kind: "death" });
  for (const frame of air.frames) delete frame.floor;
  assert.match(run(air).stdout, /^NOT RUN[^]*not run: floor/);
  const bare = fall();
  delete bare.before;
  assert.match(run(bare).stdout, /^NOT RUN[^]*not run: restored/);
});

test("a body that never goes limp, or is not watched to the end, does not pass", () => {
  for (const kind of ["knock-down", "death"]) {
    const stiff = fall({ kind });
    for (const frame of stiff.frames) frame.places = stiff.frames[0].places;
    const { stdout, status } = run(stiff);
    assert.equal(status, 1, stdout);
    assert.match(stdout, /settle: the hips came down by 0 only/);
  }
  for (const [trace, reason] of [[fall({ seconds: 3.6 }), /ends less than/],
    [fall({ kind: "death", seconds: 0.8 }), /ends less than/],
    [{ ...fall(), events: { fall: 2.5, rise: 0.5, up: 3.5 } }, /out of order/],
    [{ ...fall(), events: { fall: -1, rise: 2.5, up: 3.5 } }, /starts after the fall/]]) {
    assert.match(run(trace).stdout, reason);
    const { stdout, status } = run(trace, "--allow", "trace");
    assert.equal(status, 2, stdout);
  }
  const loose = fall();
  loose.joints.pop();
  assert.match(run(loose).stdout, /no joint in the trace, gaps not measured: RightUpperLeg/);
});

test("limits and accepted checks", () => {
  const trace = during(fall(), 1.9, 2.1, ({ places }) => { places[HEAD][1] += 0.3; });
  assert.equal(run(trace, "--limit", "apart=0.4").status, 0);
  const { stdout, status } = run(trace, "--allow", "apart");
  assert.equal(status, 0, stdout);
  assert.match(stdout, /allowed: knock-down: apart/);
});

test("wrong input is not run, with a reason", () => {
  for (const [trace, args, reason] of [["{", [], /JSON/], [{}, [], /needs a kind/],
    [{ ...fall(), unit: "feet" }, [], /unknown unit/], [{ ...fall(), frames: [] }, [], /no frames/],
    [{ ...fall(), events: {} }, [], /no moment of the fall/],
    [{ ...fall(), hips: "Bauch" }, [], /name the hips/],
    [{ ...fall(), joints: [{ above: "Head", below: "Tail" }] }, [], /Tail names an unknown part/],
    [fall(), ["--allow", "gravity"], /unknown check/],
    [fall(), ["--limit", "gravity=1"], /unknown limit/],
    [fall(), ["--limit", "speed=-1"], /above 0/]]) {
    const { stdout, status } = run(trace, ...args);
    assert.equal(status, 2, stdout);
    assert.match(stdout, /^NOT RUN {2}fall-check/);
    assert.match(stdout, reason);
  }
});

test("the report is written once and never over a foreign file", () => {
  const report = join(HERE, "bericht.json");
  run(fall(), "--json", report);
  assert.equal(JSON.parse(readFileSync(report, "utf8")).verdict, "PASS");
  assert.equal(run("{", "--json", report).status, 2);
  assert.equal(existsSync(report), false, "an old report stands in for a broken run");
  writeFileSync(report, "notes");
  assert.equal(run(fall(), "--json", report).status, 2);
  assert.equal(readFileSync(report, "utf8"), "notes");
  assert.equal(run(fall(), "--json", report, "--force").status, 0);
});

test("it starts through a symlink", () => {
  const link = join(HERE, "pr\u00fcfer.mjs");
  symlinkSync(SCRIPT, link);
  const path = join(HERE, "sturz 1.json");
  const { stdout, status } = spawnSync(process.execPath, [link, path], { encoding: "utf8" });
  assert.equal(status, 0, stdout);
});
