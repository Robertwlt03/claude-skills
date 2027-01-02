// Tests glb-check.mjs and glb.mjs: each check passes a clean file and finds a planted fault.
//
// Start:  node --test glb-check.test.mjs
// Needs:  Node 22 or newer. Writes only into a temporary folder that it deletes.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { along, buildGlb, turn } from "./glb-fixture.mjs";
import { angle, poseAt, readGlb, worldOf } from "./glb.mjs";

const SCRIPT = fileURLToPath(new URL("./glb-check.mjs", import.meta.url));
const HERE = mkdtempSync(join(tmpdir(), "glb pr\u00fcfung "));
after(() => rmSync(HERE, { recursive: true, force: true }));
let count = 0;

const TIMES = along(31, (share) => share);
const BONES = [["Root", null, [0, 0, 0]], ["Hips", 0, [0, 1, 0]], ["Head", 1, [0, 0.8, 0]],
  ["Hand.L", 1, [0.6, 0.3, 0]], ["Foot.L", 1, [0.2, -1, 0]], ["Foot.R", 1, [-0.2, -1, 0]]];

// Feet that go back on the ground with 1.2 units a second and come forward through the air.
const step = (side) => along(31, (share) => {
  const phase = (share + (side < 0 ? 0.5 : 0)) % 1;
  const back = phase < 0.5;
  return [0.2 * side, back ? -1 : -1 + 0.2 * Math.sin((phase - 0.5) * 2 * Math.PI),
    back ? 0.3 - 1.2 * phase : -0.3 + 1.2 * (phase - 0.5)];
});
const CLIPS = () => ({
  Run: { Head: ["rotation", along(31, (share) => turn(10 * Math.sin(share * 2 * Math.PI)))],
    "Foot.L": ["translation", step(1)], "Foot.R": ["translation", step(-1)] },
  Cut: { Hips: ["rotation", along(31, (share) => turn(70 * share, 1))],
    "Hand.L": ["translation", along(31, (share) => [0.6, 0.3 + share / 2, 0])] },
});

const build = (options = {}) => buildGlb(join(HERE, `figur ${count += 1}.glb`),
  { bones: BONES, clips: CLIPS(), times: TIMES, ...options });

function run(...args) {
  const { stdout, status } = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8" });
  return { stdout, status, first: stdout.split("\n")[0] };
}

const ALL = ["--clips", "Run,Cut", "--loops", "Run", "--length", "Cut=1", "--feet", "FootL,Foot.R",
  "--speed", "Run=1.2", "--bones", "none"];

test("a clean file passes and measures the ground speed", () => {
  const { stdout, status, first } = run(build(), ...ALL);
  assert.equal(status, 0, stdout);
  assert.match(first, /^PASS {2}glb-check {2}(\d+)\/\1$/);
  assert.match(stdout, /Run: 1 s, feet fit 1\.2 units\/s/);
  assert.match(stdout, /root bone Root$/m);
});

const withTrack = (clip, bone, track) => {
  const clips = CLIPS();
  return { clips: { ...clips, [clip]: { ...clips[clip], [bone]: track } } };
};
const slide = ["translation", along(31, (share) => [0, 0, share])];

test("every planted fault is found by its own check", () => {
  const faults = {
    root: [{ bones: [...BONES, ["IK", null, [0, 0, 0]]] }],
    scale: [{ bones: BONES.map((row, index) => (
      index ? row : [...row, { scale: [100, 100, 100] }])) }],
    names: [{ bones: [...BONES, ["Hand L", 1, [0, 0, 0]]] }],
    clips: [{ clips: { Run: CLIPS().Run } }],
    data: [withTrack("Cut", "Head", ["rotation", along(31, () => [0, 0, 0, 2])])],
    moves: [{ clips: { ...CLIPS(), Cut: { Hips: ["rotation", along(31, () => turn(5))] } } }],
    start: [{ times: TIMES.map((time) => time + 0.04) }, "--length", "Cut=1.04"],
    length: [{}, "--length", "Cut=1.5"],
    travel: [{}, "--travel", "Cut"],
    "in place": [withTrack("Cut", "Root", slide)],
    loop: [{}, "--loops", "Cut"],
    speed: [{}, "--speed", "Run=3"],
  };
  for (const [check, [file, ...options]] of Object.entries(faults)) {
    const { stdout, status } = run(build(file), ...ALL, ...options);
    assert.equal(status, 1, `${check}: ${stdout}`);
    assert.match(stdout, new RegExp(`^[^\\n]*: ${check}: `, "m"), `${check}: ${stdout}`);
  }
  assert.equal(run(build(withTrack("Cut", "Root", slide)), ...ALL, "--travel", "Cut").status, 0);
});

test("a clip that carries the character along has a ground speed too", () => {
  const moving = withTrack("Run", "Root",
    ["translation", along(31, (share) => [0, 0, 1.2 * share])]);
  const path = build(moving);
  const { stdout, status } = run(path, ...ALL, "--travel", "Run");
  assert.equal(status, 0, stdout);
  assert.match(stdout, /Run: 1 s, root travels 1\.2, feet fit 1\.2 units\/s/);
  assert.equal(run(path, ...ALL, "--travel", "Run", "--speed", "Run=3").status, 1);
});

test("old motions and doubled names are named", () => {
  const { Run, Cut } = CLIPS();
  const twice = build({ clips: { Run, Cut, "Cut ": Cut, "Cut.001": Cut } });
  const { stdout } = run(twice, "--bones", "none");
  assert.match(stdout, /two clips are called Cut/);
  assert.match(stdout, /Cut\.001 is a copy/);
});

// The same pose as an engine would show it: centimeters, other axes, other place.
function dump(path, spoil = (spot) => spot) {
  const file = readGlb(path);
  const rows = file.clips.flatMap((clip) => [0, 0.5, 1].map((time) => {
    const placed = worldOf(file, poseAt(file, clip, time));
    return { clip: clip.name, time, bones: Object.fromEntries(file.nodes.map(({ name }, index) => {
      const [x, y, z] = spoil(placed[index].spot, name, time);
      return [name.replace(".", "_"), [z * 100 + 7, x * 100, y * 100 - 3]];
    })) };
  }));
  const target = join(HERE, "engine.json");
  writeFileSync(target, JSON.stringify(rows));
  return [target, rows];
}

test("the engine is compared whatever its axes and units are", () => {
  const path = build();
  const compared = (spoil) => run(path, ...ALL, "--compare", dump(path, spoil)[0]);
  assert.equal(compared().status, 0, compared().stdout);
  const broken = compared(([x, y, z], name, time) => (
    name === "Hand.L" && time === 0.5 ? [x, y + 0.2, z] : [x, y, z]));
  assert.match(broken.stdout, /engine: .*Hand_L.* at 0\.5 s is off by/);
  const [, rows] = dump(path);
  const still = rows.map((row) => ({ ...row,
    bones: rows.find(({ clip }) => clip === row.clip).bones }));
  writeFileSync(join(HERE, "engine.json"), JSON.stringify(still));
  const spoiled = run(path, "--compare", join(HERE, "engine.json"), "--bones", "none");
  assert.match(spoiled.stdout, /Cut: engine: /);
});

test("a thin comparison is not run, not passed", () => {
  const path = build();
  const [target, rows] = dump(path);
  const thin = rows.filter(({ clip, time }) => clip === "Run" || time > 0.9);
  writeFileSync(target, JSON.stringify(thin));
  const { status, first, stdout } = run(path, ...ALL, "--compare", target);
  assert.equal(status, 2, stdout);
  assert.match(first, /^NOT RUN/);
  writeFileSync(target, "[{}]");
  assert.equal(run(path, "--compare", target).status, 2);
  assert.equal(run(path, "--speed", "Run=1.2").status, 2);
});

test("bad input ends with 2", () => {
  const text = join(HERE, "text.glb");
  writeFileSync(text, "no model");
  const packed = build({ change: ({ bufferViews }) => {
    bufferViews[0].extensions = { EXT_meshopt_compression: {} };
  } });
  for (const args of [[text], [join(HERE, "nirgends.glb")], [], [build({ skin: false })], [packed],
    [build(), "--feet", "Toe"], [build(), "--length", "Cut"], [build(), "--bogus"]]) {
    const { status, first } = run(...args);
    assert.equal(status, 2, args.join(" "));
    assert.match(first, /^NOT RUN/);
  }
  assert.equal(run(build({ clips: {} })).status, 1);
});

test("stepped and curved keys, matrices and packed turns are read", () => {
  const clips = { A: { Head: ["translation", [[0, 1, 0], [0, 3, 0]]] } };
  const head = (path, time) => {
    const file = readGlb(path);
    return poseAt(file, file.clips[0], time)[2].translation[1];
  };
  assert.equal(head(build({ clips, times: [0, 1], way: "STEP" }), 0.9), 1);
  assert.ok(Math.abs(head(build({ clips, times: [0, 1] }), 0.25) - 1.5) < 1e-6);
  const cubic = [[0, 0, 0], [0, 1, 0], [0, 0, 0], [0, 0, 0], [0, 3, 0], [0, 0, 0]];
  const curved = build({ clips: { A: { Head: ["translation", cubic] } }, times: [0, 1],
    way: "CUBICSPLINE" });
  assert.ok(Math.abs(head(curved, 0.25) - (1 + 2 * (3 / 16 - 2 / 64))) < 1e-6);
  // 90 degrees around Y, twice as big
  const matrix = [0, 0, -2, 0, 0, 2, 0, 0, 2, 0, 0, 0, 1, 2, 3, 1];
  const file = readGlb(build({ change: ({ nodes }) => {
    delete nodes[0].translation;
    nodes[0].matrix = matrix;
  } }));
  const { rotation, scale, translation } = file.nodes[0].rest;
  assert.ok(angle(rotation, turn(90, 1)) < 0.01);
  assert.deepEqual([scale, translation], [[2, 2, 2], [1, 2, 3]]);
  const [, hips] = worldOf(file, poseAt(file));
  assert.deepEqual(hips.spot.map((value) => Math.round(value * 1e6) / 1e6), [1, 4, 3]);
});

test("a report is written and a link to the script works", () => {
  const report = join(HERE, "check-result.json");
  assert.equal(run(build(), ...ALL, "--loops", "Cut", "--json", report).status, 1);
  const written = JSON.parse(readFileSync(report, "utf8"));
  assert.equal(written.verdict, "FAIL");
  assert.equal(written.failures[0].check, "loop");
  if (process.platform === "win32") return;
  const link = join(HERE, "verweis.mjs");
  symlinkSync(SCRIPT, link);
  const { stdout } = spawnSync(process.execPath, [link, build(), "--bones", "none"],
    { encoding: "utf8" });
  assert.match(stdout, /^PASS/);
});
