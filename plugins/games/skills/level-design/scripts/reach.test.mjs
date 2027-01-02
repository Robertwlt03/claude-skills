// Checks the jump arithmetic and every finding of reach.mjs, each with a case that passes and one
// that fails.
//
// Start:  node --test reach.test.mjs
// Needs:  Node 22 or later. Writes one file into the system's temp folder and removes it.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import process from "node:process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { checkLevel, gapBetween, lateReach, lineAtGoal, movementOf, reach } from "./reach.mjs";
import { box, pair } from "./test-levels.mjs";

const kinds = (level) => checkLevel(level).open.map((f) => f.kind);

const BLOCKED = ["impossible", "unreachable"]; // what a broken link on the only way reports

// The same arc stepped in tiny time slices: an independent answer to compare the formula with.
function simulate(move, rise) {
  const dt = 1e-5;
  let [x, y, v] = [0, 0, move.jumpSpeed];
  while (v > 0 || y > rise) {
    const g = v > 0 ? move.gravity : move.fallGravity;
    y += v * dt - 0.5 * g * dt * dt;
    v = Math.max(v - g * dt, -move.maxFall);
    x += move.speed * dt;
  }
  return x;
}

test("the formula agrees with a stepped jump", () => {
  const moves = [
    { engine: "roblox" }, { engine: "godot" }, { engine: "godot2d" },
    { engine: "roblox", movement: { jumpHeight: 7.2 } },
    { engine: "godot", movement: { fallGravity: 24, maxFall: 5 } },
  ].map(movementOf);
  for (const move of moves) {
    for (const share of [0.8, 0, -1, -4]) {
      const [exact, stepped] = [reach(move, share * move.apex), simulate(move, share * move.apex)];
      assert.ok(Math.abs(exact / stepped - 1) < 0.002, `${exact} against ${stepped}`);
    }
  }
});

test("known numbers: Roblox defaults and both jump modes", () => {
  assert.equal(movementOf({ engine: "roblox" }).apex.toFixed(2), "6.37");
  const height = movementOf({ engine: "roblox", movement: { jumpHeight: 7.2 } });
  assert.equal(height.apex.toFixed(2), "7.20");
  assert.equal(reach(height, 0).toFixed(1), "8.7");
  assert.equal(reach(height, 7.3), null);
  assert.ok(!height.assumed.includes("jumpSpeed") && height.assumed.includes("speed"));
});

test("missing or doubled movement values are refused, never guessed", () => {
  assert.throws(() => movementOf({ engine: "unity" }), /movement.speed is missing/);
  assert.throws(() => movementOf({ engine: "browser" }), /missing/);
  assert.throws(() => movementOf({ engine: "roblox", movement: { jumpHeight: 7, jumpSpeed: 50 } }));
});

test("coyote time adds reach, a low ceiling takes it away", () => {
  const move = movementOf({ engine: "roblox", movement: { coyote: 0.1 } });
  assert.ok(lateReach(move, 0) > reach(move, 0) + 1);
  assert.ok(lateReach(move, 0) < reach(move, 0) + 1.6);
  assert.ok(reach(move, 0, 7) < reach(move, 0));
  assert.equal(reach(move, 0, 4), null);
});

test("gaps between turned platforms", () => {
  const at = (x, z, yaw) => ({ at: [x, 0, z], size: [4, 1, 4], yaw });
  assert.equal(gapBetween(at(0, 0, 0), at(10, 0, 0)), 6);
  assert.equal(gapBetween(at(0, 0, 0), at(7, 8, 0)).toFixed(2), "5.00");
  assert.equal(gapBetween(at(0, 0, 0), at(10, 0, 45)).toFixed(2), (8 - Math.sqrt(8)).toFixed(2));
  assert.equal(gapBetween(at(0, 0, 0), at(3, 3, 30)), 0);
});

test("jumps: fine, impossible, tight, easy", () => {
  assert.deepEqual(kinds(pair({ kind: "jump" }, { gap: 5 })), []);
  assert.deepEqual(kinds(pair({ kind: "jump" }, { gap: 9 })), BLOCKED);
  assert.deepEqual(kinds(pair({ kind: "jump" }, { gap: 1, rise: 7 })), BLOCKED);
  assert.deepEqual(kinds(pair({ kind: "jump" }, { gap: 7.8 })), ["tight"]);
  assert.deepEqual(kinds(pair({ kind: "jump" }, { gap: 1 })), ["easy"]);
});

test("a jump that needs coyote time is tight", () => {
  const level = pair({ kind: "jump" }, { gap: 9, movement: { coyote: 0.1 } });
  assert.match(checkLevel(level).open[0].text, /only with coyote time/);
});

test("a landing narrower than half a body", () => {
  const level = pair({ kind: "jump" }, { gap: 5 });
  level.nodes[1] = { id: "b", at: [9.5, 0, 0], size: [1, 1, 8] };
  assert.deepEqual(kinds(level), ["landing"]);
});

test("walkways: a hole and a ledge", () => {
  assert.deepEqual(kinds(pair({ kind: "walk" })), []);
  assert.deepEqual(kinds(pair({ kind: "walk" }, { gap: 1 })), BLOCKED);
  assert.deepEqual(kinds(pair({ kind: "walk" }, { rise: 2 })), BLOCKED);
});

test("doors: width by traffic, and height", () => {
  const door = (extra) => kinds(pair({ kind: "door", width: 8, height: 10, ...extra }));
  assert.deepEqual(door({}), []);
  assert.deepEqual(door({ width: 5 }), ["width"]);
  assert.deepEqual(door({ width: 5, traffic: "single" }), []);
  assert.deepEqual(door({ width: 4, traffic: "single" }), ["width"]);
  assert.deepEqual(door({ height: 6 }), ["height"]);
  assert.throws(() => door({ width: undefined }), /needs "width"/);
});

test("ramps: comfortable, steep, too steep", () => {
  const ramp = (run, engine) => kinds({
    ...pair({ kind: "ramp", run }, { rise: 5, gap: run }), engine });
  assert.deepEqual(ramp(10, "roblox"), []);
  assert.deepEqual(ramp(6, "roblox"), ["steep"]);
  assert.deepEqual(ramp(4, "godot"), BLOCKED);
});

test("drops: down is fine, up is not, and a limit counts", () => {
  assert.deepEqual(kinds(pair({ kind: "drop" }, { rise: -20, gap: 1 })), []);
  assert.deepEqual(kinds(pair({ kind: "drop" }, { rise: 3 })), BLOCKED);
  assert.deepEqual(kinds(pair({ kind: "drop" }, { rise: -5, gap: 9 })), BLOCKED);
  assert.deepEqual(kinds(pair({ kind: "drop" }, { rise: -20, limits: { maxDrop: 15 } })), ["drop"]);
});

test("a key behind its own lock, and a key nobody gives", () => {
  const level = pair({ kind: "walk", needs: ["key"] });
  level.nodes[1].gives = ["key"];
  assert.deepEqual(kinds(level), ["unreachable"]);
  level.nodes[0].gives = ["key"];
  assert.deepEqual(kinds(level), []);
  level.links[0].needs = ["other"];
  assert.match(checkLevel(level).open[0].text, /which no node gives/);
});

test("a pit without a way out is a trap, with a ladder it is not", () => {
  const level = pair({ kind: "walk" });
  level.nodes.push(box("pit", -8, -10));
  level.links.push({ from: "a", to: "pit", kind: "drop" });
  assert.deepEqual(kinds(level), ["trap"]);
  level.links.push({ from: "pit", to: "a", kind: "other", seconds: 2 });
  assert.deepEqual(kinds(level), []);
});

test("a side room nobody can enter", () => {
  const level = pair({ kind: "walk" });
  level.nodes.push(box("attic", 0, 30));
  assert.deepEqual(kinds(level), ["unreachable"]);
});

test("travel time without anything on the way", () => {
  const long = (seconds, has) => {
    const level = pair({ kind: "walk", seconds });
    level.nodes[1].has = has;
    return kinds(level);
  };
  assert.deepEqual(long(10), []);
  assert.deepEqual(long(20), ["empty"]);
});

test("a chain of jumps needs a rest", () => {
  const chain = (restAt) => {
    const nodes = Array.from({ length: 9 },
      (_, i) => box(`n${i}`, i * 13, 0, { rest: i === restAt }));
    const links = nodes.slice(1).map((node, i) => ({ from: `n${i}`, to: node.id, kind: "jump" }));
    return kinds({ engine: "roblox", start: "n0", goal: "n8", nodes, links });
  };
  assert.deepEqual(chain(4), []);
  assert.deepEqual(chain(-1), ["chain"]);
});

test("a landmark: visible, hidden, too small", () => {
  const view = (height, blocks) => kinds({ ...pair({ kind: "other", seconds: 5 }), blocks,
    views: [{ from: "a", look: "b", height }] });
  assert.deepEqual(view(20, []), []);
  assert.deepEqual(view(20, [{ at: [5, 30, 0], size: [1, 40, 40] }]), ["sight"]);
  assert.deepEqual(view(0.2, []), ["sight"]);
});

test("what an obstacle hides behind it", () => {
  assert.equal(lineAtGoal(10, 14, 40, 200), 30); // a wall: hidden up to here
  assert.deepEqual([lineAtGoal(10, 13, 50, 250), lineAtGoal(10, 16, 50, 250)], [25, 40]); // a beam
  assert.equal(lineAtGoal(10, 6, 40, 100), 0); // lower than the eye: the foot is just in view
  const text = (blocks) => checkLevel({ engine: "roblox", start: "a", goal: "b",
    nodes: [box("a", 0, 0), box("b", 200, 0)], links: [{ from: "a", to: "b", kind: "other" }],
    limits: { landmarkDegrees: 90 }, blocks,
    views: [{ from: "a", look: "b", height: 60, eye: [0, 10, 0] }] }).open[0].text;
  const wall = { at: [40.5, 14, 0], size: [1, 14, 20] };
  const beam = { at: [100.5, 34, 0], size: [1, 9, 20] };
  assert.match(text([wall]), /^50 % visible.*blocks\[0] hides it from 0 to 30 of 60$/);
  assert.match(text([wall, beam]), /blocks\[1] hides it from 39.\d+ to 58 of 60/);
  assert.match(text([wall, beam]), /^19.\d+ % visible/); // 9.85 between them, 2 above the beam
  const low = { at: [80.5, 12, 0], size: [1, 12, 20] }; // behind the wall, hides less
  assert.match(text([wall, low]), /^50 % visible/);
  const flat = { at: [40.5, 7.9504, 0], size: [1, 1, 20] }; // hides 0.002 of the foot
  assert.doesNotMatch(text([flat]), /hides/);
  const deep = { at: [30, 9.8, 0], size: [20, 0.3, 20] }; // a deep slab just under the eye
  assert.match(text([deep]), /hides it from 5 to 9 of 60/);
  assert.match(text([{ ...wall, at: [40.5, 14, 30] }]), /^100 % visible/);
});

test("an accepted finding stays visible, but an impossible one cannot be accepted", () => {
  const accept = { tight: "last stage, meant to be hard", impossible: "no" };
  const tight = checkLevel(pair({ kind: "jump", accept }, { gap: 7.8 }));
  assert.deepEqual([tight.open.length, tight.accepted[0].kind], [0, "tight"]);
  assert.deepEqual(kinds(pair({ kind: "jump", accept }, { gap: 20 })), BLOCKED);
});

test("something on the landing edge blocks the jump, beside it does not", () => {
  const landing = (z, depth) => kinds(pair({ kind: "jump" },
    { gap: 5, blocks: [{ at: [10, 10, z], size: [2, 10, depth] }] }));
  assert.deepEqual(landing(0, 8), BLOCKED); // the free floor behind it is out of reach
  assert.deepEqual(landing(2, 4), []); // half of the edge is free
});

test("a place that gives a key is something on the way", () => {
  const level = pair({ kind: "walk", seconds: 10 });
  level.nodes.push(box("c", 16, 0));
  level.links.push({ from: "b", to: "c", seconds: 10 });
  level.goal = "c";
  assert.deepEqual(kinds(level), ["empty"]);
  level.nodes[1].gives = ["key"];
  assert.deepEqual(kinds(level), []);
});

test("the lock is seen before its key", () => {
  const level = { engine: "roblox", start: "a", goal: "d",
    nodes: [box("a", 0, 0), box("b", 8, 0, { gives: ["key"] }), box("c", 16, 0), box("d", 24, 0)],
    links: [{ from: "a", to: "b" }, { from: "b", to: "c" },
      { from: "c", to: "d", needs: ["key"] }] };
  assert.deepEqual(kinds(level), ["order"]);
  const seen = { ...level, views: [{ from: "a", look: "c", height: 20 }] };
  assert.deepEqual(kinds(seen), []);
  const late = { ...level, views: [{ from: "c", look: "d", height: 20 }] };
  assert.deepEqual(kinds(late), ["order"]);
  level.links[2].needs = [];
  assert.deepEqual(kinds(level), []);
});

// A field 1,000 wide: 62 seconds to cross at walking speed.
const meadow = (extra) => kinds({ engine: "roblox", start: "field", goal: "hut",
  nodes: [{ id: "field", at: [0, 0, 0], size: [1000, 1, 1000] }, box("hut", 504, 0)],
  links: [{ from: "field", to: "hut", seconds: 5 }], ...extra });
const spread = [-400, -200, 0, 200, 400].flatMap((x) => [-400, -200, 0, 200, 400]
  .map((z) => ({ what: "find", at: [x, 0, z] })));

test("an open area with nothing in it, and one with places", () => {
  const views = [{ from: "field", look: "hut", height: 100 }];
  assert.deepEqual(meadow({ views }), ["void"]);
  assert.deepEqual(meadow({ views, places: spread }), []);
  assert.deepEqual(meadow({ views, places: spread.slice(5) }), ["void"]); // one side is bare
});

test("an open area without a landmark, or with one that is hidden", () => {
  assert.deepEqual(meadow({ places: spread }), ["lost"]);
  const views = [{ from: "field", look: "hut", height: 100 }];
  const ridge = [{ at: [100, 120, 0], size: [10, 120, 950] }]; // hides it from the western half
  assert.deepEqual(meadow({ places: spread, views, blocks: ridge }), ["sight", "lost"]);
  assert.deepEqual(kinds(pair({ kind: "walk" })), []); // a small room needs no landmark
});

test("Unreal: z points up, y is depth, and nothing is assumed about speed", () => {
  const movement = { speed: 500, gravity: -980, jumpSpeed: 500, bodyWidth: 84, bodyHeight: 192 };
  const level = (x, z) => ({ engine: "unreal", movement, start: "a", goal: "b",
    nodes: [{ id: "a", at: [0, 0, 0], size: [800, 400, 50] },
      { id: "b", at: [x, 0, z], size: [800, 400, 50] }],
    links: [{ from: "a", to: "b", kind: "jump" }] });
  assert.deepEqual(kinds(level(1100, 0)), []);
  assert.deepEqual(kinds(level(1100, 100)), []);
  assert.deepEqual(kinds(level(1100, 140)), BLOCKED); // 127.6 is the top
  assert.deepEqual(kinds(level(1400, 0)), BLOCKED);
  assert.throws(() => movementOf({ engine: "unreal" }), /movement.speed is missing/);
  const turned = checkLevel({ ...level(1100, 0), nodes: [{ ...level(0, 0).nodes[0], yaw: 30 },
    level(1100, 0).nodes[1]] }).level.nodes.get("a");
  assert.deepEqual([turned.size, turned.yaw], [[800, 50, 400], -30]);
});

test("a canvas level counts y downward only when it says so", () => {
  const movement = { speed: 300, gravity: 980, jumpSpeed: 400, bodyWidth: 20, bodyHeight: 30 };
  const level = { engine: "browser", movement, start: "a", goal: "b",
    nodes: [{ id: "a", at: [0, 0], size: [200, 20] }, { id: "b", at: [300, -90], size: [200, 20] }],
    links: [{ from: "a", to: "b", kind: "jump" }] };
  assert.deepEqual(kinds({ ...level, yDown: true }), BLOCKED);
  assert.deepEqual(kinds(level), []);
  assert.throws(() => checkLevel({ ...level, engine: "godot2d", yDown: false }), /for browser/);
});

test("2D with y pointing down", () => {
  const level = (y) => ({ engine: "godot2d", start: "a", goal: "b",
    nodes: [{ id: "a", at: [0, 0], size: [200, 20] }, { id: "b", at: [300, y], size: [200, 20] }],
    links: [{ from: "a", to: "b", kind: "jump" }] });
  assert.deepEqual(kinds(level(-60)), []);
  assert.deepEqual(kinds(level(-90)), BLOCKED);
  assert.deepEqual(kinds(level(90)), []);
});

test("no value of the movement gives anything but a number", () => {
  let seed = 7;
  const random = (low, high) => { // the same numbers in every run
    seed = (seed * 48271) % 2147483647;
    return low + (seed / 2147483647) * (high - low);
  };
  for (let i = 0; i < 20000; i++) {
    const movement = { speed: random(1, 400), gravity: random(1, 1500), coyote: random(0, 0.2),
      [i % 2 ? "jumpSpeed" : "jumpHeight"]: random(1, 100) };
    const move = movementOf({ engine: "roblox", movement });
    for (const rise of [move.apex, movement.jumpHeight ?? 0, random(-3, 1) * move.apex]) {
      const [plain, late] = [reach(move, rise), lateReach(move, rise)];
      assert.ok(plain > 0 && late >= plain, `${JSON.stringify(movement)} rise ${rise}: ${plain}`);
    }
  }
});

test("jumps that once came out as NaN", () => {
  for (const movement of [{ jumpSpeed: 40 }, { jumpHeight: 4 }, { jumpHeight: 16 }]) {
    assert.deepEqual(kinds(pair({ kind: "jump" }, { gap: 92, movement })), BLOCKED);
  }
  const huge = { speed: 1e308, jumpSpeed: 1e154, gravity: 1e-100 };
  assert.throws(() => checkLevel(pair({ kind: "jump" }, { gap: 5, movement: huge })), /no usable/);
});

test("a ledge exactly as high as the jump is tight, one a little higher impossible", () => {
  for (let height = 1; height <= 40; height += 0.1) {
    const movement = { jumpHeight: height };
    const at = (rise) => kinds(pair({ kind: "jump" }, { gap: 0.5, rise, movement }));
    assert.deepEqual([at(height), at(height + 0.01)], [["tight"], BLOCKED], `height ${height}`);
  }
});

test("a ramp has to cover the gap and to fit on the lower floor", () => {
  const ramp = (kind, run, gap) => kinds(pair({ kind, run }, { gap, rise: 6 }));
  for (const kind of ["ramp", "stairs"]) {
    assert.deepEqual(ramp(kind, 40, 40), []);
    assert.deepEqual(ramp(kind, 15, 40), BLOCKED);
    assert.deepEqual(ramp(kind, 10, 2), []);
    assert.deepEqual(ramp(kind, 100, 2), BLOCKED);
  }
});

test("a platform overhead blocks the jump, unless one can jump through it", () => {
  const under = (target) => {
    const level = pair({ kind: "jump" }, { movement: { jumpHeight: 7.2 } });
    level.nodes[1] = box("b", 0, 6, target);
    return kinds(level);
  };
  assert.deepEqual(under({}), BLOCKED);
  assert.deepEqual(under({ through: true }), []);
  assert.deepEqual(under({ size: [4, 1, 4] }), []); // room to stand beside it
});

test("a roof over the take-off lowers the jump, a roof elsewhere does not", () => {
  const roof = (x, width) => kinds(pair({ kind: "jump" },
    { gap: 7, blocks: [{ at: [x, 8, 0], size: [width, 1, 40] }] }));
  assert.deepEqual(roof(0, 8), BLOCKED);
  assert.deepEqual(roof(-3, 1), []);
  assert.deepEqual(roof(4, 1), BLOCKED); // a beam: the head is wider than the spot
});

test("a node with something right on top of it", () => {
  const cover = (y) => kinds(pair({ kind: "walk" },
    { blocks: [{ at: [8, y, 0], size: [8, 1, 8] }] }));
  assert.deepEqual(cover(4), ["impossible", ...BLOCKED]);
  assert.deepEqual(cover(9), []);
});

test("signs as the engines show them", () => {
  const godot = movementOf({ engine: "godot2d", movement: { jumpSpeed: -400, gravity: 980 } });
  assert.equal(godot.apex, movementOf({ engine: "godot2d" }).apex);
  const unity = { speed: 5, gravity: -9.81, jumpSpeed: 5 };
  assert.ok(reach(movementOf({ engine: "unity", movement: unity }), 0) > 5);
});

test("a wrong entry is refused by name, never ignored", () => {
  const cases = [
    [{ movement: { walkSpeed: 20 } }, /unknown entry "walkSpeed"/],
    [{ movement: { jumpPower: 40 } }, /unknown entry "jumpPower"/],
    [{ movement: { speed: "16" } }, /"speed" must be a number above 0, not "16"/],
    [{ movement: { jumpHeight: -4 } }, /"jumpHeight" must be a number above 0/],
    [{ movement: { gravity: 0 } }, /"gravity" must be/],
    [{ movement: { maxFall: 0 } }, /"maxFall" must be/],
    [{ limits: { tigth: 1 } }, /unknown entry "tigth"/],
    [{ goals: "b" }, /unknown entry "goals"/],
    [{ engine: "toString" }, /"engine" must be one of/],
    [{ nodes: [box("a", 0, 0, { gives: "key" }), box("b", 8, 0)] }, /"gives" must be a list/],
    [{ nodes: [box("a", 0, 0), { id: "b", at: [8, 0], size: [8, 1, 8] }] }, /need 3 numbers/],
    [{ views: [{ from: "a", look: "b", height: 9, eye: [1] }] }, /"eye" needs/],
  ];
  for (const [extra, message] of cases) {
    assert.throws(() => checkLevel(pair({ kind: "walk" }, extra)), message);
  }
  const links = [
    [{ seconds: -1, twoWay: true }, /"seconds" must be a number from 0 up/],
    [{ kind: "door", width: "10", height: 10 }, /"width" must be a number above 0/],
    [{ kind: "door", width: 5, height: 10, traffic: "Single" }, /traffic must be/],
    [{ needs: "key" }, /"needs" must be a list of texts/],
    [{ accept: { thight: "yes" } }, /unknown entry "thight"/],
    [{ accept: { empty: "" } }, /"empty" must be a text/],
  ];
  for (const [link, message] of links) assert.throws(() => checkLevel(pair(link)), message);
  assert.throws(() => checkLevel(null), /must be an object/);
});

test("exit codes on the command line", () => {
  const folder = mkdtempSync(join(tmpdir(), "reach-"));
  const script = fileURLToPath(new URL("reach.mjs", import.meta.url));
  const run = (level, { mark = "", start = script } = {}) => {
    const file = join(folder, "level.json");
    writeFileSync(file, mark + JSON.stringify(level));
    return spawnSync(process.execPath, [start, "check", file], { encoding: "utf8" });
  };
  try {
    const clean = run(pair({ kind: "jump" }, { gap: 5 }));
    assert.equal(clean.status, 0);
    assert.match(clean.stdout, /ASSUMED, not read from the project/);
    assert.equal(run(pair({ kind: "jump" }, { gap: 50 })).status, 1);
    assert.equal(run({ engine: "roblox" }).status, 2);
    assert.equal(run(pair({ kind: "jump" }, { gap: 5 }), { mark: "\uFEFF" }).status, 0);
    symlinkSync(dirname(script), join(folder, "linked"), "junction");
    const start = join(folder, "linked", "reach.mjs");
    const linked = run(pair({ kind: "jump" }, { gap: 50 }), { start });
    assert.equal(linked.status, 1);
    assert.match(linked.stdout, /IMPOSSIBLE/);
    assert.equal(run(pair({ kind: "teleport" })).status, 2);
  } finally {
    rmSync(folder, { recursive: true });
  }
});
