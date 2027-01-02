// Spoils clean pictures the way generators do (uneven enlargement, blur, noise, an even background)
// and checks that the repaired ones match the originals.
//
// Start:  node --test clean-picture.test.mjs
// Needs:  Node 22 or later. Writes one folder into the system's temp folder and removes it.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import process from "node:process";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

import { boxOf, cleanFringe, cleanPicture, removeKey, slicesOf } from "./clean-picture.mjs";
import { randomOf } from "./grounds.mjs";
import { MAPS, blank, drawMap, paletteOf, rowsOf } from "./pixel-maps.mjs";
import { readPng } from "./png.mjs";
import { readText } from "./shared.mjs";
import { SHAPES, drawShape } from "./shapes.mjs";
import { put } from "./test-files.mjs";
import { encodePng } from "./write.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = mkdtempSync(join(tmpdir(), "s\u00e4ubern "));
after(() => rmSync(ROOT, { recursive: true, force: true }));
const starter = (name) => JSON.parse(readText(join(HERE, "..", "starter", `${name}.json`)));
const PIXEL = starter("pixel-2d");
const [GROUP] = PIXEL.pictures;
const colorOf = paletteOf(PIXEL.palette);
const spriteOf = (name) => drawMap(rowsOf(MAPS[name]), [16, 16], colorOf, { line: 1 });
const GREEN = [0, 255, 0];

/** Several pictures side by side on a background, each enlarged, then blurred and with noise. */
function spoil(pictures, { sx, sy = sx, key = GREEN, noise = 12, gap = 24, lifts = [] }) {
  const random = randomOf(7);
  const [wide, high] = [Math.round(pictures[0].width * sx), Math.round(pictures[0].height * sy)];
  const big = blank((wide + gap) * pictures.length + gap, high + 3 * gap);
  const pixels = big.width * big.height;
  const raw = Array.from({ length: pixels }, (_, i) => {
    const [x, y] = [i % big.width - gap, Math.floor(i / big.width) - 2 * gap];
    const n = Math.floor(x / (wide + gap));
    const own = pictures[n];
    const u = Math.floor((x - n * (wide + gap)) / sx);
    const v = Math.floor((y + (lifts[n] ?? 0) * sy) / sy);
    const at = own && u >= 0 && u < own.width && v >= 0 && v < own.height
      ? (v * own.width + u) * 4 : -1;
    const solid = at < 0 ? 0 : own.rgba[at + 3] / 255;
    return key.map((value, c) => value * (1 - solid) + (solid ? own.rgba[at + c] * solid : 0));
  });
  const near = [0, 0, 1, -1, big.width, -big.width];
  for (let i = 0; i < pixels; i += 1) {
    const around = near.map((step) => raw[i + step] ?? raw[i]);
    big.rgba.set([0, 1, 2].map((c) => Math.max(0, Math.min(255, Math.round(
      around.reduce((sum, rgb) => sum + rgb[c], 0) / near.length + (random() * 2 - 1) * noise)))),
    i * 4);
    big.rgba[i * 4 + 3] = 255;
  }
  return big;
}

/** Share of equal pixels, both pictures set on the same ground line. */
function alike(one, two) {
  assert.deepEqual([one.width, one.height], [two.width, two.height]);
  const shift = (boxOf(two).bottom - boxOf(one).bottom) * one.width * 4;
  let same = 0;
  for (let at = 0; at < one.rgba.length; at += 4) {
    same += Number([0, 1, 2, 3].every((c) => one.rgba[at + c] === (two.rgba[at + shift + c] ?? 0)));
  }
  return same / (one.rgba.length / 4);
}

for (const [sx, sy] of [[10.8, 11.3], [6.4, 6.1], [17.3, 17.8], [8, 8]]) {
  test(`every sprite comes back from an enlargement of ${sx} by ${sy}`, () => {
    for (const name of Object.keys(MAPS)) {
      for (const key of [GREEN, [255, 0, 255]]) {
        const sprite = spriteOf(name);
        const { pictures: [found], doubts } = cleanPicture(spoil([sprite], { sx, sy, key }), GROUP,
          PIXEL.palette);
        assert.ok(alike(sprite, found) >= 0.98, `${name} on ${key}: ${alike(sprite, found)}`);
        assert.deepEqual(doubts, [], name);
      }
    }
  });
}

test("a grid too fine to trust is a doubt, and a smooth picture has none", () => {
  const fine = spoil([spriteOf("coin")], { sx: 3.2 });
  assert.match(cleanPicture(fine, GROUP, PIXEL.palette).doubts.join(), /grid is uncertain/);
  const smooth = blank(200, 200);
  for (let i = 0; i < 40000; i += 1) {
    const [x, y] = [i % 200, Math.floor(i / 200)];
    smooth.rgba.set(x > 20 && y > 20 && x < 180 && y < 180 ? [x, y, 90, 255] : [...GREEN, 255],
      i * 4);
  }
  assert.throws(() => cleanPicture(smooth, GROUP, PIXEL.palette), /no even pixel grid/);
});

test("a hole goes with a strong key, and a white one is left for the eye", () => {
  const key = spriteOf("key");
  const green = cleanPicture(spoil([key], { sx: 10 }), GROUP, PIXEL.palette);
  assert.ok(!green.said.join().includes("stay inside"));
  const white = cleanPicture(spoil([key], { sx: 10, key: [255, 255, 255] }), GROUP, PIXEL.palette);
  assert.match(white.said.join(), /\d+ pixels of that color stay inside the figure/);
});

test("the key color leaves the rim of a painted picture", () => {
  const style = starter("stylized-3d");
  const big = spoil([drawShape(SHAPES.potion, [300, 300], paletteOf(style.palette), { line: 9 })],
    { sx: 1, noise: 5 });
  const greenish = ({ rgba }) => {
    let count = 0;
    for (let at = 0; at < rgba.length; at += 4) {
      count += Number(rgba[at + 3] > 0 && rgba[at + 1] > Math.max(rgba[at], rgba[at + 2]) + 25);
    }
    return count;
  };
  const { cut, key } = removeKey(big);
  assert.ok(greenish(cut) > 50, "the test picture has a fringe");
  assert.ok(greenish(cleanFringe(cut, key)) <= 2);
  const { pictures: [found] } = cleanPicture(big, style.pictures[0], style.palette);
  assert.deepEqual([found.width, found.height, greenish(found)], [256, 256, 0]);
});

test("a sheet becomes single pictures on one ground line", () => {
  const names = ["hero", "slime", "chest"];
  const sheet = spoil(names.map(spriteOf), { sx: 9.3, lifts: [0, 1, 2] });
  const { pictures } = cleanPicture(sheet, GROUP, PIXEL.palette, { cells: [3, 1] });
  pictures.forEach((picture, i) => {
    assert.equal(boxOf(picture).bottom, 16);
    assert.ok(alike(spriteOf(names[i]), picture) >= 0.98, names[i]);
  });
  const jump = { ...GROUP, multipleOf: undefined, sizes: [[24, 24]] };
  const kept = cleanPicture(sheet, jump, PIXEL.palette, { cells: [3, 1], keepHeight: true });
  // The chest itself ends one pixel above its cell, so two pixels of lift become three.
  assert.deepEqual(kept.pictures.map((picture) => 24 - boxOf(picture).bottom), [0, 1, 3]);
});

test("a cut through a figure and a figure too large for the style stop the run", () => {
  const sprite = spriteOf("chest");
  assert.throws(() => slicesOf(sprite, [2, 1]), /a figure lies across the cut/);
  const tight = { ...GROUP, multipleOf: undefined, sizes: [[8, 8]] };
  assert.throws(() => cleanPicture(spoil([sprite], { sx: 9 }), tight, PIXEL.palette),
    /16x\d+ true pixels, the style allows 8x8/);
});

let count = 0;
function run(more, { style = PIXEL, source = spoil([spriteOf("heart")], { sx: 9 }) } = {}) {
  const folder = join(ROOT, `projekt ${count += 1}`);
  put(folder, "style.json", style);
  put(folder, "raw/heart.png", encodePng(source));
  put(folder, "export/sprites/old.png", "old");
  const ran = spawnSync(process.execPath, [join(HERE, "clean-picture.mjs"), "style.json",
    "raw/heart.png", ...more], { cwd: folder, encoding: "utf8" });
  return { ...ran, folder };
}

test("writes the picture, keeps the original, and passes the style check", () => {
  const { status, stdout, stderr, folder } = run(["--as", "sprites/heart.png"]);
  assert.equal(status, 0, stdout + stderr);
  assert.match(stdout, /^PASS {2}cleaned picture {2}1\/1\n/);
  const found = readPng(readFileSync(join(folder, "export/sprites/heart.png")));
  assert.ok(alike(spriteOf("heart"), found) >= 0.98);
  assert.equal(readPng(readFileSync(join(folder, "raw/heart.png"))).width > 100, true);
});

test("a repaired picture that still breaks the style is a finding", () => {
  const plain = { ...spriteOf("heart") };
  for (let at = 0; at < plain.rgba.length; at += 4) {
    if (plain.rgba[at] === 0x16) plain.rgba.set([0xff, 0xc5, 0x3d], at);
  }
  const { status, stdout } = run(["--as", "sprites/heart.png"],
    { source: spoil([plain], { sx: 9 }) });
  assert.equal(status, 1);
  assert.match(stdout, /heart\.png no outline/);
});

test("replaces nothing, and refuses what it cannot do", () => {
  assert.match(run(["--as", "sprites/old.png"]).stderr, /exists already/);
  assert.match(run(["--as", "sprites/old.png", "--force"],
    { style: { ...PIXEL, approved: ["sprites/old.png"] } }).stderr, /is approved and stays/);
  assert.match(run(["--as", "other/heart.png"]).stderr, /fits no picture group/);
  assert.match(run(["--as", "../raw/heart.png"], { style: { ...PIXEL,
    pictures: [{ match: "**" }] } }).stderr, /fits no picture group/);
  assert.match(run(["--as", "raw/heart.png", "--force"], { style: { folder: ".",
    pictures: [{ match: "**" }] } }).stderr, /would replace the original/);
  assert.match(run(["--as", "sprites/a.png", "--cells", "0x3"]).stderr, /--cells needs/);
});
