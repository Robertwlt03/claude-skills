// Tests what motion.mjs and films.mjs measure, through glb-check.mjs, on a small walking figure.
//
// Start:  node --test motion.test.mjs
// Needs:  Node 22 or newer, no packages. Writes only into a temporary folder that it deletes.
// Every rule gets one clip that must pass and one, broken on purpose, that must fail in this rule.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { along, buildGlb, turn } from "./glb-fixture.mjs";
import { poseAt, readGlb, worldOf } from "./glb.mjs";
import { footProblems, LIMITS } from "./motion.mjs";

const SCRIPT = fileURLToPath(new URL("./glb-check.mjs", import.meta.url));
const HERE = mkdtempSync(join(tmpdir(), "motion "));
after(() => rmSync(HERE, { recursive: true, force: true }));
let count = 0;

// A figure 1.7 units tall that looks to -Z, with soles 0.05 under its ankles.
const sides = (name, parent, [x, y, z]) => [["Left", -1], ["Right", 1]].map(([side, way]) => [
  side + name, parent.replace("+", side), [x * way, y, z]]);
const FIGURE = [["Root", null, [0, 0, 0]], ["LowerTorso", "Root", [0, 1, 0]],
  ["Head", "LowerTorso", [0, 0.7, 0]],
  ...sides("UpperArm", "LowerTorso", [0.25, 0.5, 0]),
  ...sides("LowerArm", "+UpperArm", [0, -0.3, 0]), ...sides("Hand", "+LowerArm", [0, -0.3, 0]),
  ...sides("UpperLeg", "LowerTorso", [0.1, 0, 0]),
  ...sides("LowerLeg", "+UpperLeg", [0, -0.48, 0]), ...sides("Foot", "+LowerLeg", [0, -0.47, 0])];
const ORDER = FIGURE.map(([name]) => name);
const BONES = FIGURE.map(([name, parent, spot]) => [name, parent && ORDER.indexOf(parent), spot]);
const SOLE = [-0.05, 0.05].flatMap((x) => [-0.18, 0.07].map((z) => [x, -0.05, z]));
const SOLES = { LeftFoot: SOLE, RightFoot: SOLE };
const TIMES = along(61, (share) => share);
const SPEED = 0.8;
const HIPS = 0.95; // a little lower than at rest, so that no leg has to stretch out
const degrees = (value) => (value * 180) / Math.PI;

// Turns of a leg that bring its ankle to a place ahead of the hip and above the floor.
function leg(side, [ahead, height]) {
  const [upper, lower] = [0.48, 0.47];
  const down = HIPS - height;
  const far = Math.hypot(ahead, down);
  const knee = degrees(Math.acos((far ** 2 - upper ** 2 - lower ** 2) / (2 * upper * lower)));
  const inner = degrees(Math.acos((far ** 2 + upper ** 2 - lower ** 2) / (2 * far * upper)));
  const hip = degrees(Math.atan2(ahead, down)) + inner;
  return { [`${side}UpperLeg`]: hip, [`${side}LowerLeg`]: -knee, [`${side}Foot`]: knee - hip };
}

// Down for 60 % of the loop, going back with the ground, then forward through the air.
function ankle(share, late) {
  const phase = (share + late) % 1;
  const reach = SPEED * 0.3;
  if (phase < 0.6) return [reach - SPEED * phase, 0.05];
  const air = (phase - 0.6) / 0.4;
  const smooth = air * air * (3 - 2 * air);
  return [-reach + 2 * reach * smooth, 0.05 + 0.12 * Math.sin(Math.PI * air) ** 2];
}

// { bone: [degrees at every moment] } for a walk; `late` shifts all of it in its loop.
function walk(late = 0) {
  const rows = along(61, (share) => ({
    ...leg("Left", ankle(share, late)), ...leg("Right", ankle(share, late + 0.5)),
    LeftUpperArm: -20 * Math.cos((share + late) * 2 * Math.PI), LeftLowerArm: 25,
    RightUpperArm: 20 * Math.cos((share + late) * 2 * Math.PI), RightLowerArm: 25, Head: 2 }));
  return Object.fromEntries(Object.keys(rows[0]).map((bone) => [bone,
    rows.map((row) => row[bone])]));
}

const tracks = (rows) => ({ ...Object.fromEntries(Object.entries(rows).map(([bone, values]) => [
  bone, ["rotation", values.map((value) => turn(value))]])),
LowerTorso: ["translation", along(61, () => [0, HIPS, 0])] });
const changed = (bone, change) => {
  const rows = walk();
  return tracks({ ...rows, [bone]: rows[bone].map(change) });
};
const moved = (read) => ({ ...tracks(walk()), LowerTorso: ["translation", along(61, read)] });

const build = (clips, options = {}) => buildGlb(join(HERE, `walker ${count += 1}.glb`),
  { bones: BONES, times: TIMES, soles: SOLES, clips, ...options });

function run(...args) {
  const { stdout, status } = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8" });
  return { stdout, status, first: stdout.split("\n")[0] };
}
const LOOP = ["--loops", "Walk"];
const failsIn = (clip, pattern, ...more) => {
  const { stdout, status } = run(build({ Walk: clip }), ...LOOP, ...more);
  assert.equal(status, 1, stdout);
  assert.match(stdout, pattern);
};

const FAULTS = {
  jumps: changed("LeftUpperArm", (value, index) => value + (index > 20 && index < 50 ? 30 : 0)),
  "knees and elbows": changed("LeftLowerLeg", (value) => -value),
  feet: moved((share) => [0.12 * Math.sin(share * 2 * Math.PI), HIPS, 0]),
};

test("a walk passes, with its soles taken from the mesh", () => {
  const { stdout, status } = run(build({ Walk: tracks(walk()) }), ...LOOP, "--speed",
    `Walk=${SPEED}`);
  assert.equal(status, 0, stdout);
  assert.match(stdout, /bones named as: r15/);
});

test("a jump of 30 degrees, a reversed knee and a sliding foot fail", () => {
  failsIn(FAULTS.jumps, /jumps: LeftUpperArm jumps by \d+ degrees/);
  failsIn(FAULTS["knees and elbows"], /knees and elbows: leftLowerLeg bends -\d+ degrees/);
  failsIn(FAULTS.feet, /feet: \w+Foot slides/);
});

test("a foot under the ground, a sideways knee and one bad key fail", () => {
  failsIn(moved(() => [0, HIPS - 0.05, 0]), /feet: .* into the ground/);
  const aside = { ...tracks(walk()), RightLowerLeg: ["rotation", along(61, () => turn(40, 2))] };
  failsIn(aside, /rightLowerLeg bends \d+ degrees sideways/);
  failsIn(changed("Head", (value, index) => value + (index > 29 && index < 32 ? 25 : 0)),
    /jumps: Head jumps out and back/);
});

test("a blow may whip the arm, not the head", () => {
  const whip = (bone) => build({ Walk: changed(bone, (value, index) => {
    const up = Math.min(Math.max((index - 30) / 2, 0), 1);
    return value + 38 * up * Math.min((60 - index) / 20, 1);
  }) });
  for (const [bone, options, status] of [["RightUpperArm", ["--strike", "Walk=0.52"], 0],
    ["Head", ["--strike", "Walk=0.52"], 1], ["RightUpperArm", [], 1]]) {
    const result = run(whip(bone), ...LOOP, ...options);
    assert.equal(result.status, status, `${bone} ${options}: ${result.stdout}`);
  }
});

test("a walk that nobody named as a loop is no sliding foot", () => {
  const good = run(build({ Walk: tracks(walk(0.3)) }));
  assert.equal(good.status, 0, good.stdout);
  assert.match(good.stdout, /Walk: taken as a loop/);
  const slides = run(build({ Walk: { ...tracks(walk(0.3)), ...FAULTS.feet } }));
  assert.match(slides.stdout, /feet: \w+Foot slides/);
  // Cut off while a foot lands: nothing tells whether this should be a loop.
  const cut = build({ Walk: Object.fromEntries(Object.entries(tracks(walk())).map(
    ([bone, [path, rows]]) => [bone, [path, rows.slice(0, 32)]])) }, { times: TIMES.slice(0, 32) });
  const asked = run(cut);
  assert.equal(asked.status, 2, asked.stdout);
  assert.match(asked.stdout, /feet: .*--loops/);
  assert.match(run(cut, "--once", "Walk").stdout, /feet: \w+Foot slides/);
  assert.match(run(cut, ...LOOP).stdout, /Walk: loop: /);
});

test("unknown names are not run until a map names the bones", () => {
  const alias = (name) => `Bip_${ORDER.indexOf(name)}`;
  const named = (rows) => Object.fromEntries(Object.entries(rows).map(([name, row]) => [
    alias(name), row]));
  const other = { bones: BONES.map(([name, ...rest]) => [alias(name), ...rest]),
    soles: named(SOLES) };
  const path = build({ Walk: named(tracks(walk())) }, other);
  const silent = run(path, ...LOOP);
  assert.equal(silent.status, 2, silent.stdout);
  assert.match(silent.first, /^NOT RUN/);
  assert.equal(run(path, ...LOOP, "--bones", "none").status, 0);

  const limbs = ORDER.slice(3).map((name) => [name[0].toLowerCase() + name.slice(1), alias(name)]);
  const map = { hips: alias("LowerTorso"), head: alias("Head"), ...Object.fromEntries(limbs) };
  const target = join(HERE, "map.json");
  const mapped = (rows, file = path) => {
    writeFileSync(target, JSON.stringify(rows));
    return run(file, ...LOOP, "--bones", target);
  };
  assert.equal(mapped(map).status, 0, mapped(map).stdout);
  const bad = build({ Walk: named(FAULTS.feet) }, other);
  assert.match(mapped(map, bad).stdout, /feet: \w+Foot slides/);
  for (const wrong of [{ hips: map.hips }, { ...map, head: "Kopf" }, { ...map, tail: map.head }]) {
    assert.match(mapped(wrong).first, /^NOT RUN/);
  }
  const oneArm = mapped({ ...map, leftHand: null, leftLowerArm: null, leftUpperArm: null });
  assert.equal(oneArm.status, 0, oneArm.stdout);
});

test("a file without soles says that feet were not measured", () => {
  const { status, stdout } = run(build({ Walk: tracks(walk()) }, { soles: {} }), ...LOOP);
  assert.equal(status, 2, stdout);
  assert.match(stdout, /feet: no mesh/);
});

test("loops that fade into each other land together", () => {
  const pair = (late) => run(build({ Walk: tracks(walk()), Run: tracks(walk(late)) }),
    "--loops", "Walk,Run", "--blend", "Walk,Run");
  assert.equal(pair(0).status, 0, pair(0).stdout);
  assert.match(pair(0.125).stdout, /Walk to Run: blend: .* lands 0\.1[23] of a loop/);
});

// What an engine would write down while it plays the file: 60 rows a second, slightly uneven.
function shown(path, { place = (spot) => spot, twist = (way) => way, every = 1 / 60 } = {}) {
  const file = readGlb(path);
  const noted = (spot, way) => [...place(spot), ...(twist ? twist(way) : [])];
  const row = (pose) => Object.fromEntries(worldOf(file, pose).slice(1, ORDER.length)
    .map(({ spot, turn: way }, index) => [ORDER[index + 1], noted(spot, way)]));
  const rows = [{ rest: true, bones: row(poseAt(file)) }];
  for (let index = 0; index * every <= 1; index += 1) {
    const time = Math.min(index * every + (index % 3) * 0.001, 1);
    rows.push({ clip: "Walk", time, bones: row(poseAt(file, file.clips[0], time)) });
  }
  const target = join(HERE, "frames.json");
  writeFileSync(target, JSON.stringify(rows));
  return target;
}

// Toes, because an engine writes down bones and no mesh
const TOES = [...BONES, ...["Left", "Right"].map((side) => [`${side}ToeBase`,
  ORDER.indexOf(`${side}Foot`), [0, -0.05, -0.18]])];

test("frames of an engine get the same checks, in the axes of Unity and Unreal too", () => {
  ORDER.push("LeftToeBase", "RightToeBase");
  const map = Object.fromEntries(ORDER.slice(3).map((name) => [
    name[0].toLowerCase() + name.slice(1).replace("ToeBase", "Toes"), name]));
  const target = join(HERE, "toes.json");
  writeFileSync(target, JSON.stringify({ ...map, hips: "LowerTorso", head: "Head" }));
  const make = (clip) => build({ Walk: clip }, { bones: TOES });
  const good = make(tracks(walk()));
  const played = (clip, options, ...more) => run(good, ...LOOP, "--bones", target, "--engine",
    shown(make(clip), options), ...more);
  const engines = { "y-up": {},
    unity: { place: ([x, y, z]) => [-x, y, z], twist: ([x, y, z, w]) => [x, -y, -z, w] },
    unreal: { place: ([x, y, z]) => [-z, x, y], twist: ([x, y, z, w]) => [z, -x, -y, w] } };
  for (const [axes, options] of Object.entries(engines)) {
    const fine = played(tracks(walk()), options, "--axes", axes);
    assert.equal(fine.status, 0, `${axes}: ${fine.stdout}`);
    for (const [check, clip] of Object.entries(FAULTS)) {
      const { stdout } = played(clip, options, "--axes", axes);
      assert.match(stdout, new RegExp(`Walk in the engine: ${check}: `), `${axes}: ${stdout}`);
    }
  }
  const few = played(tracks(walk()), { every: 1 / 20 });
  assert.equal(few.status, 2, few.stdout);
  assert.match(few.stdout, /at least 50 a second/);
  const places = played(tracks(walk()), { twist: null });
  assert.equal(places.status, 2, places.stdout);
  assert.match(places.stdout, /needs the turns of the bones/);
  assert.match(played(FAULTS.jumps, { twist: null }).stdout, /engine: jumps: /);
  assert.match(played(tracks(walk()), {}, "--axes", "sideways").first, /^NOT RUN/);
});

test("a figure that never stands is measured for depth only", () => {
  const high = along(31, () => [0, 1, 0]);
  const film = { loop: false, step: 1 / 30, count: 30, size: 1, travels: false,
    soles: { leftFoot: [high], rightFoot: [high] } };
  assert.deepEqual(footProblems(film).problems, []);
  assert.deepEqual(footProblems(film).landings, {});
  film.soles.leftFoot = [along(31, () => [0, -2 * LIMITS.sink, 0])];
  assert.match(footProblems(film).problems[0], /into the ground/);
});
