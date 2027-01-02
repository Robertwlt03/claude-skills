// Checks that nothing stands unnoticed between two floors: walls, low ceilings, narrow gaps and
// floors cut in two, each beside a level where the way is free.
//
// Start:  node --test ways.test.mjs
// Needs:  Node 22 or later. Reads and writes no files.

import assert from "node:assert/strict";
import { test } from "node:test";

import { flies } from "./flight.mjs";
import { checkLevel, movementOf } from "./reach.mjs";

const BLOCKED = ["impossible", "unreachable"];
const kinds = (level) => checkLevel(level).open.map((finding) => finding.kind);

// Two floors of 20 x 20 one behind the other, `gap` apart, with one link and some blocks.
function floors(kind, blocks = [], { gap = 5, rise = 0, link = {}, ...rest } = {}) {
  return { engine: "roblox", camera: { distance: 0 }, start: "a", goal: "b",
    nodes: [{ id: "a", at: [0, 0, 0], size: [20, 1, 20] },
      { id: "b", at: [0, rise, -20 - gap], size: [20, 1, 20] }],
    links: [{ from: "a", to: "b", kind, ...link }], blocks, ...rest };
}
const jump = (blocks, more) => kinds(floors("jump", blocks, more));
const walk = (blocks, more) => kinds(floors("walk", blocks, { gap: 0, ...more }));
const wall = (top, z, size = [60, 60, 1]) => ({ at: [0, top, z], size });

test("a wall across the only way, for every kind of link", () => {
  assert.deepEqual(jump([wall(30, -12.5)]), BLOCKED);
  assert.deepEqual(walk([wall(30, -10)]), BLOCKED);
  assert.deepEqual(walk([wall(30, -6)]), ["unreachable"]); // it cuts the first floor in two
  const more = { gap: 2, rise: -6 };
  assert.deepEqual(kinds(floors("drop", [wall(30, -11)], more)), BLOCKED);
  assert.deepEqual(kinds(floors("drop", [], more)), []);
  const ramp = { gap: 10, rise: 4, link: { run: 10 } };
  assert.deepEqual(kinds(floors("ramp", [wall(30, -15)], ramp)), BLOCKED);
  assert.deepEqual(kinds(floors("stairs", [wall(30, -15)], ramp)), BLOCKED);
  assert.deepEqual(kinds(floors("ramp", [], ramp)), []);
  const long = { gap: 900, rise: 300, link: { run: 900, seconds: 5 }, limits: { comfortSlope: 89 } };
  assert.deepEqual(kinds(floors("ramp", [wall(600, -463, [60, 900, 0.1])], long)), BLOCKED);
  assert.deepEqual(kinds(floors("ramp", [], long)), []);
  const door = { gap: 0, link: { width: 10, height: 10 } };
  assert.deepEqual(kinds(floors("door", [wall(30, -10)], door)), BLOCKED);
});

test("a wall across the way in 2D", () => {
  const level = (kind, blocks, gap = 0) => kinds({ engine: "godot2d", start: "a", goal: "b",
    nodes: [["a", 0], ["b", 200 + gap]].map(([id, x]) => ({ id, at: [x, 0], size: [200, 20] })),
    links: [{ from: "a", to: "b", kind }], blocks });
  const tall = (x) => [{ at: [x, -400], size: [10, 800] }];
  assert.deepEqual(level("jump", tall(150), 100), BLOCKED);
  assert.deepEqual(level("walk", tall(100)), BLOCKED);
  assert.deepEqual(level("walk", tall(60)), ["unreachable"]);
  assert.deepEqual(level("jump", [], 100), []);
  assert.deepEqual(level("walk", []), []);
  assert.deepEqual(level("jump", [{ at: [150, -200], size: [10, 20] }], 100), []); // high above
});

test("floors that share a corner, half a body, and a whole one", () => {
  const beside = (x, link) => kinds({ ...floors("walk", [], { gap: 0, link }),
    nodes: [{ id: "a", at: [0, 0, 0], size: [20, 1, 20] },
      { id: "b", at: [x, 0, -20], size: [20, 1, 20] }] });
  assert.deepEqual(beside(20), BLOCKED);
  assert.deepEqual(beside(19), BLOCKED);
  assert.deepEqual(beside(17), ["width"]); // 3 of an edge for a body of 4
  assert.deepEqual(beside(17, { accept: { width: "a balance beam" } }), []);
  assert.deepEqual(beside(16), []);
  assert.deepEqual(beside(0), []);
});

test("a wall one can get over, with its height and its thickness", () => {
  assert.deepEqual(jump([wall(3, -12.5)]), []);
  assert.deepEqual(jump([wall(6.3, -12.5)]), ["tight"]); // the jump is 6.37 high
  assert.deepEqual(jump([wall(6.5, -12.5)]), BLOCKED);
  assert.deepEqual(jump([wall(30, -12.5, [60, 60, 0.01])]), BLOCKED); // thin, but a wall
});

test("a low ceiling over the arc", () => {
  const roof = (under, gap) => jump([{ at: [0, under + 1, -10 - gap / 2], size: [60, 1, gap] }],
    { gap });
  assert.deepEqual(roof(12, 6), []);
  assert.deepEqual(roof(5.2, 6), BLOCKED); // the head hits it and the jump falls short
  assert.deepEqual(roof(4, 6), BLOCKED);
});

test("a wall one can walk or jump around", () => {
  const half = { at: [-6, 30, -12.5], size: [20, 60, 1] }; // free from x 4 on
  assert.deepEqual(jump([half]), []);
  assert.deepEqual(walk([{ ...half, at: [-6, 30, -10] }]), []);
  const both = [{ at: [-10, 30, -5], size: [20, 60, 1] }, { at: [10, 30, -15], size: [20, 60, 1] }];
  assert.deepEqual(walk(both), []); // a zigzag over both floors
  const post = { at: [0, 30, -12.5], size: [2, 60, 2] };
  assert.deepEqual(jump([post]), []);
});

test("a turned wall, a platform to jump through, and another floor as the wall", () => {
  const turned = { at: [0, 30, -12.5], size: [1, 60, 60], yaw: 90 };
  assert.deepEqual(jump([turned]), BLOCKED);
  assert.deepEqual(jump([{ ...turned, yaw: 0, size: [1, 60, 1] }]), []);
  const third = (more) => {
    const level = floors("jump");
    level.nodes.push({ id: "tower", ...wall(30, -12.5), offLimits: true, ...more });
    return kinds(level);
  };
  assert.deepEqual(third({}), BLOCKED);
  assert.deepEqual(third({ through: true }), []);
});

test("only a curve in the air gets around the wall: nobody has decided that", () => {
  const level = floors("jump", [wall(30, -11, [18, 60, 1])], { gap: 2 });
  const { open, notRun } = checkLevel(level);
  assert.deepEqual(open, []);
  assert.match(notRun[0], /only a curve in the air gets around it/);
});

test("the gap between two walls", () => {
  const gate = (wide, z) => [-1, 1].map((side) =>
    ({ at: [side * (30 + wide / 2), 30, z], size: [60, 60, 1] }));
  for (const [way, z] of [[walk, -10], [jump, -12.5], [walk, -5]]) {
    assert.deepEqual(way(gate(4, z)), [], `${z}: as wide as the body`);
    assert.deepEqual(way(gate(3, z)), ["width"], `${z}: wider than half a body`);
    assert.ok(way(gate(1.5, z)).includes("unreachable"), `${z}: too narrow`);
  }
  const shifted = gate(4, -10).map((block) => ({ ...block, at: [block.at[0] + 3.3, 30, -10] }));
  assert.deepEqual(walk(shifted), []);
});

test("a door that is as wide and high as the file says, and one that is not", () => {
  const door = (wide, high) => kinds(floors("door", [
    ...[-1, 1].map((side) => ({ at: [side * (30 + wide / 2), 12, -10], size: [60, 12, 1] })),
    { at: [0, 12, -10], size: [wide, 12 - high, 1] }],
  { gap: 0, link: { width: 10, height: 10 } }));
  assert.deepEqual(door(10, 10), []);
  assert.deepEqual(door(7, 10), ["width"]);
  assert.deepEqual(door(10, 8), ["width"]);
  assert.deepEqual(door(10, 4), BLOCKED); // lower than the body
});

test("a wall across a floor cuts the way in from the way out", () => {
  const level = (blocks) => ({ ...floors("walk", blocks, { gap: 0 }), goal: "c",
    nodes: [-20, 0, 20].map((z, i) => ({ id: "abc"[i], at: [0, 0, z], size: [20, 1, 20] })),
    links: [{ from: "a", to: "b" }, { from: "b", to: "c" }] });
  assert.deepEqual(kinds(level([])), []);
  const { open } = checkLevel(level([{ id: "fence", at: [0, 12, 0], size: [20, 12, 1] }]));
  assert.ok(open.length && open.every(({ kind }) => kind === "unreachable"));
  assert.match(open[0].text, /fence/);
  assert.deepEqual(kinds(level([{ at: [0, 3, 0], size: [20, 3, 1] }])), []); // one hop
  assert.deepEqual(kinds(level([{ at: [0, 12, 0], size: [12, 12, 1] }])), []); // room beside it
  const gate = [-1, 1].map((side) => ({ at: [side * 6.5, 12, 0], size: [10, 12, 1] }));
  assert.deepEqual(kinds(level(gate)), ["width"]); // 3 wide
});

test("stairs made of blocks carry, a beam over the ramp blocks", () => {
  const steps = [1, 2, 3, 4].map((top) => ({ at: [0, top, -10 - 2 * top], size: [20, top, 2] }));
  const more = { gap: 10, rise: 4, link: { run: 10 } };
  assert.deepEqual(kinds(floors("stairs", steps, more)), []);
  const beam = (under) => [{ at: [0, under + 1, -15], size: [60, 1, 1] }];
  assert.deepEqual(kinds(floors("ramp", beam(8), more)), []);
  assert.deepEqual(kinds(floors("ramp", beam(5), more)), BLOCKED);
});

// An independent answer: the same flight in small steps of time, one cell or none per step.
function stepped(boxes, { end, rise, move, body }) {
  const dt = 1 / 480;
  const cell = move.speed * dt;
  const last = Math.round(end / cell);
  const hit = (s, feet) => boxes.find(({ span: [from, to], top, under }) =>
    s * cell > from && s * cell < to && top > feet && under < feet + body);
  const fall = (height, cells) => {
    let now = cells;
    for (let t = dt; now.size; t += dt) {
      const feet = height - 0.5 * move.gravity * t * t;
      if (feet < rise) return now.has(last);
      now = new Set([...now].flatMap((s) => [s, Math.min(s + 1, last)])
        .filter((s) => !hit(s, feet)));
    }
    return false;
  };
  let cells = new Set([0]);
  let feet = 0;
  for (let t = dt; t < move.jumpSpeed / move.gravity; t += dt) {
    const before = feet;
    feet = move.jumpSpeed * t - 0.5 * move.gravity * t * t;
    const bumped = [...cells].filter((s) => hit(s, feet));
    if (bumped.length && fall(before, new Set(bumped))) return true;
    cells = new Set([...cells].flatMap((s) => [s, Math.min(s + 1, last)])
      .filter((s) => !hit(s, feet)));
  }
  return fall(feet, cells);
}

test("the flight agrees with one stepped through time, for hundreds of random walls", () => {
  const move = movementOf({ engine: "roblox" });
  let seed = 11;
  const random = (low, high) => { // the same numbers in every run
    seed = (seed * 48271) % 2147483647;
    return low + (seed / 2147483647) * (high - low);
  };
  const seen = { yes: 0, no: 0 };
  for (let i = 0; i < 400; i++) {
    const [end, rise] = [random(3, 8), random(-4, 4)];
    const boxes = Array.from({ length: 1 + (i % 3) }, () => {
      const [from, top, tall] = [random(0.5, end - 1), random(0, 14), random(0.5, 10)];
      return { span: [from, from + random(0.1, 2)], top, under: top - tall };
    });
    const exact = (weaker, more) => flies([[0, 0], [end, 0]], { rise, height: 5 + more,
      move: { ...move, speed: move.speed * weaker },
      boxes: boxes.map(({ span: [from, to], top, under }) => ({ top: top + more, under,
        grown: { at: [(from + to) / 2, top, 0], size: [to - from, top - under, 9], yaw: 0 },
        box: { at: [999, 0, 0], size: [1, 1, 1], yaw: 0 } })) }); // no standing on top
    const slow = stepped(boxes, { end, rise, move, body: 5 });
    const input = JSON.stringify({ end, rise, boxes });
    if (slow) assert.ok(exact(1.03, -0.05), `missed a way: ${input}`);
    if (exact(0.97, 0.05)) assert.ok(slow, `no such way: ${input}`);
    seen[slow ? "yes" : "no"] += 1;
  }
  assert.ok(seen.yes > 50 && seen.no > 50, JSON.stringify(seen));
});
