// Builds a small kit of blank walls, lays a ring with two floors, and breaks it in every way.
//
// Start:  node --test kit-check.test.mjs
// Needs:  Node 22 or later. Writes one folder into the system's temp folder and removes it.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import process from "node:process";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

import { checkKit } from "./kit-check.mjs";
import { box, writeGlb } from "./test-models.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = mkdtempSync(join(tmpdir(), "baukasten \u00fc "));
after(() => rmSync(ROOT, { recursive: true, force: true }));

/** Low and high corner as in Blender (X right, Y back, Z up), written as glTF has them. */
const block = ([x0, y0, z0], [x1, y1, z1]) => box([x0, z0, -y1], [x1, z1, -y0]);
const save = (name, ...meshes) => writeGlb(join(ROOT, `${name}.glb`),
  { parts: meshes.map((mesh, i) => ({ name: `${name}${i}`, mesh })) });

// A cell is 4 by 4 by 3. A wall stands in the middle of its cell, half a unit thick.
save("Wall", block([-2, -0.25, 0], [2, 0.25, 3]));
save("Corner", block([-2, -0.25, 0], [0.25, 0.25, 3]), block([-0.25, -2, 0], [0.25, 0.25, 3]));
save("Thick", block([-2, -0.3, 0], [2, 0.3, 3]));
save("Short", block([-2, -0.25, 0], [1.9, 0.25, 3]));
save("Wide", block([-2, -0.25, 0], [2, 2.5, 3]));
const CORNERS = (z) => [["Corner", 0, 0, z, 180], ["Corner", 2, 0, z, 270], ["Corner", 2, 2, z, 0],
  ["Corner", 0, 2, z, 90]];
const WALLS = (z) => [["Wall", 1, 0, z], ["Wall", 1, 2, z, 180], ["Wall", 0, 1, z, 90],
  ["Wall", 2, 1, z, 270]];
const LAYOUT = {
  grid: [4, 4, 3],
  pieces: { Wall: { file: "Wall.glb", ends: ["-X", "+X"] },
    Corner: { file: "Corner.glb", ends: ["-X", "-Y"] } },
  places: [...CORNERS(0), ...WALLS(0)], without: ["stack"],
};
const textOf = (found) => found.failures.flatMap(({ findings }) => findings).join("\n");
const withWall = (file, more = {}) => ({ ...LAYOUT, ...more,
  pieces: { ...LAYOUT.pieces, Wall: { ...LAYOUT.pieces.Wall, file: `${file}.glb` } } });
const failsWith = (layout, pattern) => {
  const found = checkKit(layout, ROOT);
  assert.equal(found.verdict, "FAIL");
  assert.match(textOf(found), pattern);
};

test("a ring of walls and corners closes", () => {
  const found = checkKit(LAYOUT, ROOT);
  assert.equal(found.verdict, "PASS", textOf(found));
});

test("two floors stack", () => {
  const upright = ["-Z", "+Z"];
  const cap = { file: "Cap.glb", ends: ["-Z"] };
  save("Cap", block([-2, -0.25, 0], [2, 0.25, 1]));
  const pieces = { Wall: { file: "Wall.glb", ends: ["+Z"] },
    Upper: { file: "Wall.glb", ends: upright }, Cap: cap };
  const places = [["Wall", 0, 0, 0], ["Upper", 0, 0, 1], ["Cap", 0, 0, 2]];
  const layout = { grid: [4, 4, 3], pieces, places, without: ["loop"] };
  const found = checkKit(layout, ROOT);
  assert.equal(found.verdict, "PASS", textOf(found));
  failsWith({ ...layout, pieces: { ...pieces, Cap: { ...cap, file: "Thick.glb" } } }, /apart/);
});

test("every fault of a kit is named", () => {
  failsWith(withWall("Thick"), /0\.050 apart/);
  failsWith(withWall("Short"), /end \+X does not reach the edge/);
  failsWith(withWall("Wide"), /Wall reaches 0\.500 over its footprint in Y/);
  failsWith({ ...LAYOUT, places: LAYOUT.places.slice(1) }, /meets no other end/);
  failsWith({ ...LAYOUT, places: [...LAYOUT.places, ["Wall", 1, 0, 0]] }, /overlap/);
  const pieces = { ...LAYOUT.pieces, Wall: { ...LAYOUT.pieces.Wall, origin: "corner" } };
  failsWith({ ...LAYOUT, pieces }, /over its footprint/);
});

test("a loop, a stack or a piece that was not tried is no pass", () => {
  const row = { ...LAYOUT, pieces: { Wall: { file: "Wall.glb" } }, places: [["Wall", 0, 0, 0]] };
  const found = checkKit(row, ROOT);
  assert.equal(found.verdict, "NOT RUN");
  assert.match(found.notRun.join(), /loop/);
  const noEnds = checkKit({ ...row, without: ["loop", "stack"] }, ROOT);
  assert.equal(noEnds.verdict, "NOT RUN");
  assert.match(noEnds.notRun.join(), /ends/);
  assert.equal(checkKit({ ...LAYOUT, without: [] }, ROOT).verdict, "NOT RUN");
  const idle = { ...LAYOUT, pieces: { ...LAYOUT.pieces, Door: { file: "Wall.glb" } } };
  assert.match(checkKit(idle, ROOT).notRun.join(), /never placed: Door/);
});

test("the program reads a layout beside the pieces and refuses a broken one", () => {
  const run = (layout) => {
    writeFileSync(join(ROOT, "layout.json"), JSON.stringify(layout));
    return spawnSync(process.execPath, [join(HERE, "kit-check.mjs"), join(ROOT, "layout.json")],
      { cwd: ROOT, encoding: "utf8" });
  };
  assert.equal(run(LAYOUT).status, 0);
  assert.equal(run(withWall("Thick")).status, 1);
  assert.equal(run({ ...LAYOUT, grid: [4, 0, 3] }).status, 2);
  assert.equal(run({ ...LAYOUT, places: [["Tower", 0, 0, 0]] }).status, 2);
  assert.equal(run({ ...LAYOUT, places: [["Wall", 0, 0, 0, 45]] }).status, 2);
});
