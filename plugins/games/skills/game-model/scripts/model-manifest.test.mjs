// Plants one fault after the other in small models and expects the check to name it.
//
// Start:  node --test model-manifest.test.mjs
// Needs:  Node 22 or later. Writes one folder into the system's temp folder and removes it.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import process from "node:process";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

import { pictureSize } from "./glb.mjs";
import { compare, inspect } from "./model-manifest.mjs";
import { box, pngHead, writeGlb } from "./test-models.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = mkdtempSync(join(tmpdir(), "modell pr\u00fcfung \u00fc "));
after(() => rmSync(ROOT, { recursive: true, force: true }));

let count = 0;
const save = (model) => writeGlb(join(ROOT, `Kiste ${count += 1}.glb`), model);
const crate = (options) => box([-1, 0, -1], [1, 1, 1], options);
const part = (name, mesh = crate(), more = {}) => ({ name, mesh, ...more });
const textOf = (found) => found.failures.flatMap(({ name, findings }) =>
  findings.map((finding) => `${name}: ${finding}`)).join("\n");
const look = (model, options) => inspect(save(model), { engine: "web", ...options });
const failsWith = (model, options, pattern) => {
  const { found } = look(model, options);
  assert.equal(found.verdict, "FAIL", textOf(found));
  assert.match(textOf(found), pattern);
};
const passes = (model, options) => {
  const { found, manifest } = look(model, options);
  assert.equal(found.verdict, "PASS", `${textOf(found)} ${found.notRun}`);
  return manifest;
};

test("the manifest holds what the file holds", () => {
  const manifest = passes({ parts: [part("Crate", crate(),
    { node: { extras: { surface: "wood" } } })] });
  assert.deepEqual(manifest.size, [2, 1, 2]);
  assert.deepEqual(manifest.low, [-1, 0, -1]);
  assert.deepEqual([manifest.triangles, manifest.vertices, manifest.uvSets], [12, 24, 0]);
  assert.deepEqual(manifest.materials, ["Paint"]);
  assert.deepEqual(manifest.parts[0].properties, { surface: "wood" });
});

test("moved, turned and scaled nodes are measured where they stand", () => {
  const half = Math.SQRT1_2;
  const manifest = passes({ parts: [part("Plank", box([0, 0, 0], [3, 1, 1]),
    { node: { rotation: [0, 0, half, half], translation: [5, 0, 0], scale: [2, 1, 1] } })] });
  assert.deepEqual(manifest.size, [1, 6, 1]);
  assert.deepEqual(manifest.low, [4, 0, 0]);
});

const withHull = (hull, name = "UCX_Crate_01") => ({ parts: [part("Crate"), part(name, hull)] });

test("collision parts must be closed, convex, inside and named for a part", () => {
  const unreal = { engine: "unreal", collision: 1 };
  const manifest = passes(withHull(crate()), unreal);
  assert.equal(manifest.triangles, 12); // the hull is no visible triangle
  assert.deepEqual(manifest.collision, [{ name: "UCX_Crate_01", for: "Crate", triangles: 12 }]);
  passes(withHull(crate(), "Crate01-convcolonly"), { engine: "godot", collision: 1 });
  failsWith(withHull(crate({ skip: [4] })), unreal, /not closed/);
  failsWith(withHull(box([-1, 0, -1], [1, 2, 1])), unreal, /reaches out/);
  failsWith(withHull(crate(), "UCX_Kiste_01"), unreal, /no visible part called Kiste/);
  failsWith({ parts: [part("Crate")] }, unreal, /0 collision parts, wanted 1/);
  failsWith({ parts: [part("Lid"), ...withHull(crate()).parts] }, unreal, /only for the first/);
  const dented = crate();
  dented.points = dented.points.map(([x, y, z]) => [x, y === 1 && x === 1 && z === 1 ? 0.3 : y, z]);
  failsWith(withHull(dented), unreal, /not convex/);
  const sheet = { ...crate(), triangles: [[0, 1, 2], [0, 2, 1]] }; // two sides, nothing between
  failsWith(withHull(sheet), unreal, /encloses no space/);
});

test("a Godot part that is its own collision counts as one", () => {
  const model = { parts: [part("Crate-convcol")] };
  assert.equal(passes(model, { engine: "godot", collision: 1 }).collision.length, 1);
  failsWith(model, { engine: "godot", collision: 2 }, /1 collision parts, wanted 2/);
});

test("detail levels get smaller, are complete and keep their size", () => {
  const unity = { engine: "unity" };
  const less = crate({ skip: [1] });
  const least = crate({ skip: [1, 4] });
  const levels = (...meshes) => ({ parts: meshes.map((mesh, i) => part(`Crate_LOD${i}`, mesh)) });
  assert.deepEqual(passes(levels(crate(), less, least), unity).detailLevels,
    [{ level: 1, triangles: 10, vertices: 20 }, { level: 2, triangles: 8, vertices: 16 }]);
  failsWith(levels(crate(), crate()), unity, /12 triangles, the one before 12/);
  failsWith(levels(crate(), box([-1, 0, -1], [1, 0.5, 1], { skip: [1] })), unity, /another size/);
  passes(levels(crate(), less), { engine: "web" });
  const lower = (height, skip) => box([-1, 0, -1], [1, height, 1], { skip });
  failsWith(levels(lower(1), lower(0.88, [1])), unity, /another size/);
  passes(levels(lower(1), lower(0.92, [1]), lower(0.84, [1, 4])), unity);
  failsWith({ parts: [part("Crate_LOD0"), part("Crate_LOD2", less)] }, unity, /LOD1 is missing/);
  failsWith({ parts: [part("Crate"), part("Crate_LOD1", less)] }, unity, /LOD0 is missing/);
});

test("vertices are counted after the export", () => {
  passes({ parts: [part("Crate")] }, { vertices: 24 });
  failsWith({ parts: [part("Crate")] }, { vertices: 23 }, /24 after export/);
});

/** Six squares in two rows, `gap` of the width between them; each side is `side` wide. */
const unwrap = (gap, side = 0.25) => (face, a, b) =>
  [0.05 + (face % 3) * (side + gap) + a * side,
    0.05 + Math.floor(face / 3) * (side + gap) + b * side];
const PICTURE = { name: "Wood", pbrMetallicRoughness: { baseColorTexture: { index: 0 } } };
const BAKED = { ...PICTURE, normalTexture: { index: 0 } };
const cube = (options) => box([0, 0, 0], [1, 1, 1], options);
const painted = (mesh, { material = BAKED, side = 1024 } = {}) =>
  ({ parts: [part("Crate", mesh)], materials: [material], pictures: [pngHead(side, side)] });

test("the size of a JPEG is found behind other blocks", () => {
  const head = [0xff, 0xd8, 0xff, 0xe0, 0, 4, 1, 2, 0xff, 0xc0, 0, 11, 8, 2, 0, 4, 0, 3];
  assert.deepEqual(pictureSize(Buffer.from([...head, 0, 0, 0])), [1024, 512]);
  assert.equal(pictureSize(Buffer.from("RIFF....WEBP")), null);
});

test("pixels per unit are measured, and a palette has none", () => {
  const model = painted(cube({ uvOf: unwrap(0.02) }));
  const { density } = passes(model, { density: 256 }); // 1,024 pixels * 0.25 on one unit
  assert.ok(Math.abs(density[0].pixelsPerUnit - 256) < 0.1);
  failsWith(model, { density: 512 }, /256 pixels per unit, wanted 512/);
  const stretched = unwrap(0.02);
  failsWith(painted(cube({ uvOf: (side, a, b) => stretched(side, side ? a : a / 9, b) })),
    { density: 240 }, /17 % of the surface/);
  const palette = look(painted(cube({ uvOf: unwrap(0.02) }), { side: 16 }), { density: 256 });
  assert.equal(palette.found.verdict, "NOT RUN");
  assert.equal(look({ parts: [part("Crate")] }, { density: 256 }).found.verdict, "NOT RUN");
  failsWith(painted(box([0, 0, 0], [1, 0, 0], { uvOf: unwrap(0.02) })), { density: 256 },
    /NaN pixels per unit/);
});

test("a baked picture needs seams at hard edges and room between its islands", () => {
  const baked = { baked: true };
  passes(painted(cube({ uvOf: unwrap(0.02) })), baked);
  failsWith(painted(cube({ uvOf: unwrap(0.004) })), baked, /padding: Wood: \d+ pairs/);
  failsWith(painted(cube({ uvOf: unwrap(-0.05) })), baked, /padding/);
  // Places on the picture follow from the point alone, so no edge is a seam.
  const seamless = cube();
  seamless.uvs = seamless.points.map(([x, y, z]) =>
    [0.2 + x * 0.3 + z * 0.1, 0.2 + y * 0.3 + z * 0.2]);
  failsWith(painted(seamless), baked, /12 hard edges without a UV seam/);
  const soft = { ...cube({ smooth: true }), uvs: seamless.uvs };
  assert.doesNotMatch(textOf(look(painted(soft), baked).found), /hard edges/);
  const beside = (side, a, b) => unwrap(-0.05)(side, a, b).map((value) => value + 1);
  failsWith(painted(cube({ uvOf: beside })), baked, /no UV island lies on the picture/);
  const pair = painted(cube({ uvOf: unwrap(0.02) }));
  pair.parts.push({ ...pair.parts[0], name: "Copy", node: { mesh: 0, translation: [5, 0, 0] } });
  passes(pair, baked); // two objects that share one mesh share its picture
  assert.equal(look({ parts: [part("Crate")] }, baked).found.verdict, "NOT RUN");
});

/** A box on two bones, and a clip of one second at 30 pictures. */
function rigged({ loose = false, pushed = 0 } = {}) {
  const mesh = { ...crate(), joints: Array(24).fill([1, 0, 0, 0]),
    weights: Array(24).fill([1, 0, 0, 0]) };
  const more = (add) => ({
    nodes: [{ name: "Root", ...(loose ? {} : { children: [2] }) },
      { name: "Lid", translation: [0, pushed, 0] }],
    skins: [{ joints: [1, 2] }],
    animations: [{ name: "Open", channels: [{ sampler: 0, target: { node: 2, path: "rotation" } }],
      samplers: [{ output: 0,
        input: add(Array.from({ length: 31 }, (_, i) => i / 30), "SCALAR") }] }],
  });
  return { parts: [part("Chest", mesh, { node: { skin: 0 } })], more };
}

test("bones, clips and the place of a skinned mesh are read", () => {
  const file = save(rigged({ loose: true, pushed: 3 }));
  const { manifest, found } = inspect(file, { engine: "web" });
  assert.match(textOf(found), /Lid, Root: give the rig one root/);
  assert.deepEqual(manifest.bones, ["Lid", "Root"]);
  assert.deepEqual(manifest.low, [-1, 3, -1]); // the bone carries the mesh
  assert.equal(manifest.clips[0].frameRate, 30);
  assert.ok(Math.abs(manifest.clips[0].seconds - 1) < 1e-6);
});

const MANIFEST = { format: 1, checks: "PASS", unit: "m", size: [2, 1, 4], low: [-1, 0, -2],
  triangles: 100, materials: ["Paint"], collision: [{ name: "UCX_Crate_01" }], detailLevels: [],
  bones: ["Root", "Lid"], clips: [{ name: "Open", seconds: 1 }] };
const IMPORTED = { engine: "unreal", unit: "cm", up: "Z", size: [200, 400, 100], bottom: 0,
  scale: [1, 1, 1], triangles: 100, materials: 1, collision: 1, detailLevels: 1, bones: 2,
  clips: [{ name: "Open", seconds: 1 }] };

test("an import that matches passes, in other units and with another upright axis", () => {
  const found = compare(MANIFEST, IMPORTED);
  assert.equal(found.verdict, "PASS", textOf(found));
  assert.equal(found.total, 9);
});

test("every difference after the import is named", () => {
  const faults = [
    [{ size: [2, 4, 1] }, /0.01 times as large/], [{ size: [400, 200, 100] }, /quarter/],
    [{ size: [200, 400, 120] }, /height 120 cm, exported 100/], [{ bottom: -50 }, /origin moved/],
    [{ scale: [100, 100, 100] }, /root is scaled/], [{ triangles: 98 }, /98 triangles/],
    [{ materials: 2 }, /2 materials/], [{ collision: 0 }, /0 collision parts, exported 1/],
    [{ detailLevels: 0 }, /no detail level/], [{ bones: 3 }, /3 bones/],
    [{ clips: [] }, /Open is missing/], [{ clips: [{ name: "Open", seconds: 0.5 }] }, /lasts 0.5/],
  ];
  for (const [change, pattern] of faults) {
    const found = compare(MANIFEST, { ...IMPORTED, ...change });
    assert.equal(found.verdict, "FAIL", String(pattern));
    assert.match(textOf(found), pattern);
  }
  const levels = { ...MANIFEST, detailLevels: [{ level: 1 }, { level: 2 }] };
  assert.match(textOf(compare(levels, IMPORTED)), /1 detail levels, exported 3/);
});

test("what the engine's file leaves out is not run, and nonsense is refused", () => {
  const { collision, ...rest } = IMPORTED;
  assert.equal(compare(MANIFEST, rest).verdict, "NOT RUN");
  assert.match(compare(MANIFEST, rest).notRun.join(), /collision/);
  assert.equal(compare({ ...MANIFEST, collision: [] }, rest).verdict, "PASS"); // none to lose
  assert.equal(compare(MANIFEST, {}).verdict, "NOT RUN");
  assert.throws(() => compare(MANIFEST, { ...IMPORTED, unit: "stud" }), /cannot turn/);
  assert.throws(() => compare(MANIFEST, { ...IMPORTED, size: "big" }), /unusable/);
  assert.throws(() => compare({}, IMPORTED), /no model manifest/);
});

const run = (...args) => {
  const { status, stdout, stderr } = spawnSync(process.execPath, args,
    { cwd: ROOT, encoding: "utf8" });
  return { status, out: stdout + stderr };
};
const SCRIPT = join(HERE, "model-manifest.mjs");

test("the program writes its files, keeps old ones, and works through a link", () => {
  const file = writeGlb(join(ROOT, "Truhe.glb"), { parts: [part("Crate")] });
  const link = join(ROOT, "verkn\u00fcpft.mjs");
  let script = link;
  try {
    symlinkSync(SCRIPT, link);
  } catch {
    script = SCRIPT; // Windows allows links only with developer mode
  }
  const first = run(script, "write", file, "--engine", "godot");
  assert.equal(first.status, 0, first.out);
  assert.match(first.out, /^PASS {2}exported model Truhe {2}1\/1\n/);
  assert.match(first.out, /\nlog: .+check\.log\n$/);
  const manifest = join(ROOT, "Truhe.manifest.json");
  assert.equal(JSON.parse(readFileSync(manifest, "utf8")).name, "Truhe");
  writeFileSync(manifest, "mine");
  assert.equal(run(SCRIPT, "write", file, "--engine", "godot").status, 2);
  assert.equal(readFileSync(manifest, "utf8"), "mine");
  assert.ok(!existsSync(join(ROOT, "checks/model/Truhe/check-result.json")), "an old pass stays");
  assert.equal(run(SCRIPT, "write", file, "--engine", "godot", "--replace").status, 0);
  writeFileSync(join(ROOT, "engine.json"), JSON.stringify({ engine: "godot", unit: "m", up: "Y",
    size: [2, 1, 2], bottom: 0, scale: [1, 1, 1], triangles: 11, materials: 1, collision: 0,
    detailLevels: 1 }));
  const second = run(SCRIPT, "compare", manifest, join(ROOT, "engine.json"));
  assert.equal(second.status, 1, second.out);
  const saved = JSON.parse(readFileSync(
    join(ROOT, "checks/model/Truhe-imported/check-result.json"), "utf8"));
  assert.deepEqual([saved.verdict, saved.engine, saved.failures.length], ["FAIL", "godot", 1]);
});

test("files that are no model end with 2", () => {
  const whole = readFileSync(writeGlb(join(ROOT, "ganz.glb"), { parts: [part("Crate")] }));
  const broken = { "text.glb": "no model", "halb.glb": whole.subarray(0, whole.length / 2),
    "leer.glb": "", "fern.gltf": JSON.stringify({ scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }],
      meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }], buffers: [{ uri: "../x.bin" }],
      accessors: [{ bufferView: 0, componentType: 5126, count: 1, type: "VEC3" }],
      bufferViews: [{ buffer: 0, byteLength: 12 }] }) };
  for (const [name, content] of Object.entries(broken)) {
    writeFileSync(join(ROOT, name), content);
    const { status, out } = run(SCRIPT, "write", join(ROOT, name), "--engine", "web");
    assert.equal(status, 2, `${name}: ${out}`);
  }
  assert.match(run(SCRIPT, "write", join(ROOT, "fern.gltf"), "--engine", "web").out, /outside/);
  assert.equal(run(SCRIPT, "write", join(ROOT, "ganz.glb")).status, 2);
  assert.equal(run(SCRIPT, "write", join(ROOT, "ganz.glb"), "--engine", "web", "--colision", "1")
    .status, 2);
});
