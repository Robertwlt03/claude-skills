// Checks the measured jump, off-limits places, the camera in doors and the pacing warnings, each
// with a planted fault that triggers its own rule and a good case that stays clean.
//
// Start:  node --test extras.test.mjs
// Needs:  Node 22 or later. Reads and writes no files.

import assert from "node:assert/strict";
import { test } from "node:test";

import { kept } from "./camera.mjs";
import { leapReach } from "./movement.mjs";
import { checkLevel, lateReach, movementOf, reach } from "./reach.mjs";
import { box, pair } from "./test-levels.mjs";

const kinds = (level) => checkLevel(level).open.map((finding) => finding.kind);
const textOf = (level, kind) => checkLevel(level).open.find((f) => f.kind === kind)?.text;

// ---- Measured movement

const measured = (values, movement = {}) => ({ movement: { ...movement, measured: values } });

test("a measurement overrides the formula, in both directions", () => {
  const jump = (gap, extra = {}, rise = 0) => kinds(pair({ kind: "jump" }, { gap, rise, ...extra }));
  assert.deepEqual(jump(7), []);
  assert.deepEqual(jump(7, measured({ jumpDistance: 6 })), ["impossible", "unreachable"]);
  assert.deepEqual(jump(9), ["impossible", "unreachable"]);
  assert.deepEqual(jump(9, measured({ jumpDistance: 11 })), []);
  assert.deepEqual(jump(3, {}, 5.5), []);
  assert.deepEqual(jump(3, measured({ jumpHeight: 5 }), 5.5), ["impossible", "unreachable"]);
});

test("the measured arc goes through both measured points and keeps the formula beside it", () => {
  const move = movementOf({ engine: "godot",
    ...measured({ jumpHeight: 1.2, jumpDistance: 4 }, { fallGravity: 20 }) });
  assert.equal(reach(move, 0).toFixed(6), "4.000000");
  assert.equal(move.apex, 1.2);
  assert.equal(reach(move, 1.21), null);
  assert.equal(move.formula.height.toFixed(3), "1.033");
});

test("a measurement made with other values is refused, and so is an empty one", () => {
  const level = (speed) => ({ engine: "roblox", ...measured({ jumpDistance: 7,
    with: { speed: 16, jumpSpeed: 50, gravity: 196.2 } }, { speed }) });
  assert.equal(reach(movementOf(level(16)), 0).toFixed(3), "7.000");
  assert.throws(() => movementOf(level(20)), /measured with speed 16, now it is 20: measure again/);
  assert.throws(() => movementOf({ engine: "roblox", ...measured({}) }), /needs jumpHeight or/);
  const wrong = { engine: "roblox", ...measured({ jumpFar: 3 }) };
  assert.throws(() => movementOf(wrong), /unknown entry/);
});

test("a shorter measured jump shortens the way off an edge as well", () => {
  const drop = (extra) => kinds(pair({ kind: "drop" }, { gap: 3, rise: -5, ...extra }));
  assert.deepEqual(drop(), []);
  assert.deepEqual(drop(measured({ jumpDistance: 5 })), ["impossible", "unreachable"]);
});

test("the source of every value", () => {
  const of = (sources) =>
    movementOf({ engine: "roblox", movement: { speed: 20, sources } }).assumed;
  assert.ok(!of({ speed: "config" }).includes("speed"));
  assert.ok(of({ speed: "assumed" }).includes("speed"));
  assert.throws(() => of({ speed: "guess" }), /config, measured or assumed/);
  assert.throws(() => of({ gravity: "config" }), /names "gravity", which has no value/);
});

// ---- Off-limits places

// A yard, and behind a wall of the given height the vault nobody should get into. The wall runs on
// beyond the floors: a wall that ends with them can be jumped around.
const vault = (height, { wide = 100, ...extra } = {}) => ({ engine: "roblox", start: "yard",
  goal: "yard", nodes: [box("yard", 0, 0, { size: [40, 1, 60] }),
    box("vault", 25, 0, { size: [10, 1, 60], offLimits: true })],
  blocks: [{ id: "wall", at: [20, height, 0], size: [2, height, wide] }], ...extra });

test("a wall just too low leaks, one just high enough does not", () => {
  assert.match(textOf(vault(6.3), "leak"), /within reach: yard -> (wall -> )?vault$/);
  assert.match(textOf(vault(7), "leak"), /only by catching an edge/); // 6.37 and a step of 1
  assert.deepEqual(kinds(vault(7.5)), []);
});

test("the strongest character gets over a wall that holds the normal one", () => {
  assert.deepEqual(kinds(vault(8, { strongest: { jumpSpeed: 60 } })), ["leak"]); // 9.17 high
  assert.deepEqual(kinds(vault(12, { strongest: { jumpSpeed: 60 } })), []);
  assert.deepEqual(kinds(vault(12, { strongest: { extraJumps: 1 } })), ["leak"]); // 12.74 high
  assert.deepEqual(kinds(vault(14, { strongest: { extraJumps: 1 } })), []);
  assert.throws(() => kinds(vault(8, { strongest: { speed: 10 } })), /jumps less high or far/);
});

test("a detour: over a crate, and around the end of the wall", () => {
  const crate = { id: "crate", at: [12, 5, 0], size: [6, 5, 6] };
  const level = vault(11);
  level.blocks.push(crate);
  assert.match(textOf(level, "leak"), /yard -> crate -> .*vault/);
  level.blocks[1] = { ...crate, at: [12, 3, 0] }; // 3 and 6.37 and a step are less than 11
  assert.deepEqual(kinds(level), []);
  assert.deepEqual(kinds(vault(20, { wide: 50 })), ["leak"]); // five studs free at each end
  assert.deepEqual(kinds(vault(20, { wide: 60 })), ["leak"]); // around the end, over the void
  assert.deepEqual(kinds(vault(20)), []);
});

test("a wall with a hole, and a floor that runs on behind the wall", () => {
  const half = (z) => ({ at: [20, 20, z], size: [2, 20, 60] });
  const level = (hole) => vault(20, { blocks: [half(-30 - hole / 2), half(30 + hole / 2)] });
  assert.deepEqual(kinds(level(4)), ["leak"]);
  assert.deepEqual(kinds(level(1)), []); // narrower than half a body
  const floor = vault(20);
  floor.nodes[0].size = [50, 1, 60]; // the yard itself goes on beyond the wall
  assert.deepEqual(kinds(floor), []);
});

test("a roofed room holds a character with extra jumps", () => {
  const room = vault(12, { strongest: { extraJumps: 2 }, camera: { distance: 0 } });
  assert.deepEqual(kinds(room), ["leak"]);
  room.blocks.push({ id: "roof", at: [0, 13, 0], size: [60, 1, 100] });
  assert.deepEqual(kinds(room), []);
});

test("a ramp or lift into the closed part, and a reason that accepts it", () => {
  const level = vault(20, { links: [{ from: "yard", to: "vault", kind: "other" }] });
  assert.deepEqual(kinds(level), ["leak"]);
  level.nodes[1].accept = { leak: "the last key opens it" };
  assert.deepEqual(kinds(level), []);
  assert.equal(checkLevel(level).accepted[0].kind, "leak");
});

test("2D: nobody walks around a wall, and start or goal cannot be off limits", () => {
  const level = (height) => ({ engine: "godot2d", start: "a", goal: "a",
    nodes: [{ id: "a", at: [0, 0], size: [400, 20] },
      { id: "secret", at: [300, 0], size: [200, 20], offLimits: true }],
    blocks: [{ at: [205, -height], size: [10, height] }] });
  assert.deepEqual(kinds(level(80)), ["leak"]); // the jump is 81.6 high
  assert.deepEqual(kinds(level(85)), []);
  const closed = level(85);
  closed.nodes[0].offLimits = true;
  assert.throws(() => kinds(closed), /start cannot be off limits/);
});

test("extra jumps reach as far as the best of many timings", () => {
  const move = { ...movementOf({ engine: "roblox" }), extraJumps: 1 };
  const fall = (depth) => Math.sqrt((2 * depth) / move.gravity);
  for (const rise of [-10, 0, 4, 10]) {
    let best = 0; // the second jump pressed at every height that still gets there
    for (let at = rise - move.apex; at <= move.apex; at += 0.001) {
      const time = 2 * (move.jumpSpeed / move.gravity) + fall(move.apex - at)
        + fall(at + move.apex - rise);
      best = Math.max(best, time * move.speed);
    }
    assert.ok(Math.abs(leapReach(move, rise) / best - 1) < 1e-4, `rise ${rise}`);
  }
  assert.equal(leapReach({ ...move, extraJumps: 0 }, 2), lateReach(move, 2));
});

test("a large level is searched in seconds, a huge one is refused", () => {
  const field = (count) => ({ engine: "roblox", start: "n0", goal: "n0", links: [],
    nodes: [...Array.from({ length: count }, (_, i) => box(`n${i}`, (i % 12) * 13, 0,
      { at: [(i % 12) * 13, 0, Math.floor(i / 12) * 13], accept: {} })),
    box("island", -60, 0, { offLimits: true })] });
  const started = performance.now();
  const { open, notRun } = checkLevel(field(120));
  assert.ok(performance.now() - started < 15000);
  assert.deepEqual([open.some((f) => f.kind === "leak"), notRun], [false, []]);
  assert.match(checkLevel(field(900)).notRun[0], /check a part of the level/);
});

// ---- The camera

test("how much of its distance the camera keeps, worked out by hand", () => {
  const camera = { height: 9, pivot: 5, radius: 1, shoulder: 0 };
  assert.equal(kept(camera, 10, 8), 1);
  assert.equal(kept(camera, 8, 8), 0.5); // (8 - 1 - 5) / (9 - 5)
  assert.equal(kept(camera, 5.5, 8), 0); // the head's own point is under the lintel
  assert.equal(kept({ ...camera, shoulder: -2 }, 10, 6), 1);
  assert.equal(kept({ ...camera, shoulder: -2 }, 10, 5.9), 0);
  assert.equal(kept({ ...camera, height: 3 }, 6, 8), 1); // a low camera: the pivot counts
});

const door = (height, width, camera) => pair({ kind: "door", width, height }, { camera });

test("doors against the camera", () => {
  const camera = { distance: 12, height: 9, pivot: 5, radius: 1 };
  assert.deepEqual(kinds(door(10, 8, camera)), []);
  assert.deepEqual(kinds(door(8, 8, camera)), ["camera"]);
  assert.match(textOf(door(8, 8, camera), "camera"), /keeps 6 of its 12 .* 10 high and 2 wide/);
  assert.deepEqual(kinds(door(10, 8, { ...camera, shoulder: 3.5 })), ["camera"]);
  assert.deepEqual(kinds(door(8, 8, { ...camera, distance: 0 })), []);
  assert.throws(() => kinds(door(8, 8, { distance: 12 })), /camera needs "height"/);
});

test("ceilings against the camera, but not a single beam", () => {
  const camera = { distance: 12, height: 9, pivot: 5, radius: 1 };
  const roof = (top, width) => pair({ kind: "walk" },
    { camera, blocks: [{ at: [0, top, 0], size: [width, 1, 40] }] });
  assert.deepEqual(kinds(roof(8, 8)), ["camera"]); // 7 of free height
  assert.deepEqual(kinds(roof(11, 8)), []);
  const hall = roof(8, 1);
  hall.nodes[0] = box("a", -26, 0, { size: [60, 1, 8] });
  assert.deepEqual(kinds(hall), []);
});

test("no camera values is not run, never a pass", () => {
  assert.match(checkLevel(door(10, 8)).notRun[0], /camera at 1 doors and 0 low ceilings/);
  assert.deepEqual(checkLevel(pair({ kind: "walk" })).notRun, []); // nothing to check it against
});

// ---- Pacing

const row = (...beats) => ({ engine: "roblox", start: "n0", goal: `n${beats.length - 1}`,
  nodes: beats.map((beat, i) => box(`n${i}`, i * 8, 0, beat)),
  links: beats.slice(1).map((_, i) => ({ from: `n${i}`, to: `n${i + 1}` })) });
const warnings = (level) => checkLevel(level).notes.filter((note) => note.startsWith("WARNING"));

test("a skill tested before it is taught", () => {
  const [teach, use] = [{ teaches: ["dash"] }, { tests: ["dash"] }];
  assert.deepEqual(warnings(row({}, teach, use)), []);
  assert.match(warnings(row({}, use, teach))[0], /n1 tests "dash", .* only later, at n2/);
  assert.match(warnings(row({}, use, use))[0], /taught nowhere/);
  assert.equal(warnings(row({}, use, use)).length, 1); // said once
  const level = row({}, use, {});
  level.nodes.push(box("side", 0, 0, { at: [0, 0, 8], ...teach }));
  level.links.push({ from: "n0", to: "side" });
  assert.match(warnings(level)[0], /only at side, beside the fastest route/);
});

test("a peak without a rest before it", () => {
  const [peak, calm, middle] = [5, 1, 3].map((intensity) => ({ intensity }));
  assert.deepEqual(warnings(row({}, peak, calm, peak)), []);
  assert.deepEqual(warnings(row({}, peak, { rest: true }, peak)), []);
  assert.match(warnings(row({}, peak, middle, peak))[0], /n3 is a peak \(5\) with no rest .* n1/);
});

test("pacing never becomes a finding, and says when it could not be read", () => {
  const level = row({}, { intensity: 5 }, { intensity: 5, tests: ["dash"] });
  assert.equal(warnings(level).length, 2);
  assert.deepEqual(kinds(level), []);
  level.links = [];
  assert.match(checkLevel(level).notes[0], /Pacing was NOT checked/);
});
