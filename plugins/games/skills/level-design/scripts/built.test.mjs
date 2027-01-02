// Checks the comparison of plan and built level, and the output of reach.mjs on the command line,
// each with a planted fault that has to fail.
//
// Start:  node --test built.test.mjs
// Needs:  Node 22 or later. Writes into the system's temp folder and removes it again.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

import { applyBuilt } from "./built.mjs";

const PLAN = {
  engine: "roblox", start: "a", goal: "b",
  nodes: [{ id: "a", at: [0, 0, 0], size: [8, 1, 8] },
    { id: "b", at: [13, 0, 0], size: [8, 1, 8] }],
  links: [{ from: "a", to: "b", kind: "jump" }],
  blocks: [{ at: [0, 20, 30], size: [4, 20, 4] }],
};
const exact = () => ({ engine: "roblox",
  boxes: [...PLAN.nodes, { id: "block0", ...PLAN.blocks[0] }].map((box) => structuredClone(box)) });
const found = (built) => applyBuilt(PLAN, built, 0.04).findings.map((f) => f.kind);

const folder = mkdtempSync(join(tmpdir(), "gebaute r\u00e4ume "));
after(() => rmSync(folder, { recursive: true }));
const script = fileURLToPath(new URL("reach.mjs", import.meta.url));

function save(name, content) {
  const file = join(folder, name);
  writeFileSync(file, typeof content === "string" ? content : JSON.stringify(content));
  return file;
}

function run(plan, built, ...rest) {
  const flags = built ? ["--built", save("built.json", built)] : [];
  const line = [script, "check", save("level.json", plan), ...flags, ...rest];
  return spawnSync(process.execPath, line, { encoding: "utf8" });
}

test("a level built as planned passes", () => {
  assert.deepEqual(found(exact()), []);
  const { status, stdout } = run(PLAN, exact());
  assert.equal(status, 0);
  assert.match(stdout, /^PASS {2}level plan {2}7\/7\n/);
});

test("missing, doubled and leaning pieces", () => {
  const built = exact();
  built.boxes[1].tilted = true;
  assert.deepEqual(found(built), ["tilted"]);
  built.boxes.push(built.boxes[0]);
  assert.deepEqual(found(built), ["twice", "tilted"]);
  built.boxes = built.boxes.slice(0, 2);
  assert.deepEqual(found(built), ["tilted", "missing"]);
});

test("a platform built too far away fails, although the plan is fine", () => {
  const built = exact();
  built.boxes[1].at = [20, 0, 0];
  const { status, stdout } = run(PLAN, built);
  assert.equal(status, 1);
  assert.match(stdout, /built.json IMPOSSIBLE {2}links\[0] a -> b: gap 12/);
  assert.match(stdout, /moved b: planned at 13,0,0/);
});

test("a turn by a full circle is no change, a small one is", () => {
  const notes = (yaw) => {
    const built = exact();
    built.boxes[0].yaw = yaw;
    return applyBuilt(PLAN, built, 0.04).notes.filter((note) => note.startsWith("moved")).length;
  };
  assert.deepEqual([notes(360), notes(-0.1), notes(5), notes(-355)], [0, 0, 1, 1]);
});

test("an extra piece counts as a ceiling, one that leans is named as not checked", () => {
  const built = exact();
  built.boxes.push({ id: "roof", at: [0, 7, 0], size: [20, 1, 20] },
    { id: "ramp", at: [40, 3, 0], size: [8, 1, 8], tilted: true });
  built.unread = ["Statue"];
  const { status, stdout } = run(PLAN, built);
  assert.equal(status, 1);
  assert.match(stdout, /under a ceiling 6/);
  assert.match(stdout, /NOT CHECKED, leaning piece outside the plan: ramp/);
  assert.match(stdout, /NOT MEASURED: Statue/);
});

test("a wide floor split into tiles is named as not checked, a row of rooms is not", () => {
  const tile = (x, z) => ({ id: `t${x}${z}`, at: [x * 200, 0, z * 200], size: [200, 1, 200] });
  const floor = (nodes) => ({ engine: "roblox", start: "t00", goal: "t00", nodes,
    links: nodes.slice(1).map(({ id }) => ({ from: "t00", to: id, kind: "other" })) });
  assert.match(run(floor([tile(0, 0), tile(0, 1), tile(1, 0), tile(1, 1)])).stdout,
    /NOT CHECKED as an open area, because it is split into 4 nodes: t00/);
  assert.doesNotMatch(run(floor([tile(0, 0), tile(1, 0), tile(2, 0)])).stdout, /open area/);
});

test("what was not measured is printed, however many pieces moved", () => {
  const blocks = Array.from({ length: 30 }, (_, i) => ({ id: `b${i}`, at: [i * 10, 20, 50],
    size: [4, 1, 4] }));
  const plan = { ...PLAN, blocks };
  const boxes = [...PLAN.nodes, ...blocks.map((b) => ({ ...b, at: [b.at[0], 21, 50] }))];
  const { status, stdout } = run(plan, { engine: "roblox", boxes, unread: ["Statue"] });
  assert.equal(status, 0);
  assert.match(stdout, /more lines/);
  assert.match(stdout, /NOT MEASURED: Statue/);
});

test("the movement of the built game wins", () => {
  const built = { ...exact(), movement: { speed: 8, jumpSpeed: 50, gravity: 196.2 } };
  const plan = { ...PLAN, movement: { speed: 16, jumpHeight: 7.2, gravity: 196.2 } };
  const { status, stdout } = run(plan, built);
  assert.equal(status, 1);
  assert.match(stdout, /movement speed: planned 16, built 8/);
});

test("a built file that does not belong is refused", () => {
  const cases = [
    [{ ...exact(), engine: "unity" }, /is for unity/],
    [{ ...exact(), boxs: [] }, /unknown entry "boxs"/],
    [{ engine: "roblox" }, /needs "boxes"/],
    [{ engine: "roblox", boxes: [{ id: "a", at: [1, null, 2], size: [1, 1, 1] }] }, /needs id/],
  ];
  for (const [built, message] of cases) assert.throws(() => found(built), message);
});

test("loosened limits and times given by hand are named in the output", () => {
  const links = [{ ...PLAN.links[0], seconds: 1 }];
  const { stdout } = run({ ...PLAN, links, limits: { tight: 3, maxDrop: 9 } });
  assert.match(stdout, /Limits set in the file: tight 0.9 -> 3, maxDrop by engine -> 9\./);
  assert.match(stdout, /Times given by hand, not calculated: links\[0]/);
  assert.doesNotMatch(run(PLAN).stdout, /Limits set|Times given/);
});

test("a level whose start is its goal says that the route was not judged", () => {
  const { stdout } = run({ ...PLAN, goal: "a" });
  assert.match(stdout, /pace, chains and order were NOT checked/);
});

test("--out saves the result, and an old pass never survives a broken run", () => {
  const out = join(folder, "pr\u00fcfung");
  const saved = () => JSON.parse(readFileSync(join(out, "check-result.json"), "utf8"));
  assert.equal(run(PLAN, null, "--out", out).status, 0);
  assert.deepEqual([saved().verdict, saved().passed, saved().total], ["PASS", 4, 4]);
  const far = structuredClone(PLAN);
  far.nodes[1].at = [60, 0, 0];
  assert.equal(run(far, null, "--out", out).status, 1);
  assert.deepEqual([saved().verdict, saved().failures.length], ["FAIL", 2]);
  const broken = spawnSync(process.execPath, [script, "check", save("x.json", "{"), "--out", out],
    { encoding: "utf8" });
  assert.equal(broken.status, 2);
  assert.match(broken.stdout, /^NOT RUN/);
  assert.equal(saved().verdict, "NOT RUN");
});

test("without --out nothing is written, and at most 20 lines are printed", () => {
  const many = Array.from({ length: 30 }, (_, i) => ({ id: `n${i}`, at: [i * 50, 0, 0],
    size: [8, 1, 8] }));
  const { status, stdout } = run({ ...PLAN, nodes: [...PLAN.nodes, ...many] });
  assert.equal(status, 1);
  assert.equal(stdout.trimEnd().split("\n").length, 20);
  assert.match(stdout, /more lines, add --out <folder>/);
  assert.ok(!existsSync(join(folder, "check-result.json")));
});

test("an unknown flag stops the script", () => {
  assert.equal(run(PLAN, null, "--bulit", "x").status, 2);
  assert.equal(run(PLAN, null, "--built").status, 2);
});
