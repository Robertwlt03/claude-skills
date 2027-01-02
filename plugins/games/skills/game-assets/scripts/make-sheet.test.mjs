// Joins frames into a sheet, then plants one fault after the other into the frame data and checks
// that each one is named.
//
// Start:  node --test make-sheet.test.mjs
// Needs:  Node 22 or later. Writes one folder into the system's temp folder and removes it.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import process from "node:process";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

import { frameFlaws } from "./frames.mjs";
import { sheetOf } from "./make-sheet.mjs";
import { hexAt } from "./pixel-maps.mjs";
import { readPng } from "./png.mjs";
import { draw, put } from "./test-files.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = mkdtempSync(join(tmpdir(), "bogen \u00e4 "));
after(() => rmSync(ROOT, { recursive: true, force: true }));
const COLORS = ["#102030", "#a0b0c0", "#ff8800", "#208040", "#802060"];
const STYLE = { folder: "export", palette: COLORS,
  pictures: [{ match: "sprites/**", multipleOf: 8, alpha: "hard", colors: "exact" }] };
/** A frame of 8 by 8 with a clear rim, in one color. */
const frame = (i, size = 8) => draw(size, 8, (x, y) =>
  (x > 0 && y > 0 && x < 7 && y < 7 ? COLORS[i] : null));

let count = 0;
function run(more = [], { frames = COLORS.length, style = STYLE, files = {} } = {}) {
  const folder = join(ROOT, `projekt ${count += 1}`);
  put(folder, "style.json", style);
  const names = Array.from({ length: frames }, (_, i) => `frames/hero_${i + 1}.png`);
  names.forEach((name, i) => put(folder, name, frame(i % COLORS.length)));
  for (const [name, content] of Object.entries(files)) put(folder, name, content);
  const all = more.some((word) => word.endsWith("_1.png")) ? [] : names;
  const script = (name, ...args) => spawnSync(process.execPath, [join(HERE, name), "style.json",
    ...args], { cwd: folder, encoding: "utf8" });
  return { ...script("make-sheet.mjs", ...all, "--as", "sprites/hero_walk.png", ...more), folder,
    check: () => script("asset-check.mjs") };
}
const dataIn = (folder) =>
  JSON.parse(readFileSync(join(folder, "export/sprites/hero_walk.json"), "utf8"));

test("frames become one sheet with place, duration and order", () => {
  const { status, stdout, stderr, folder, check } = run(["--ms", "80,80,160,80,80",
    "--columns", "3"]);
  assert.equal(status, 0, stdout + stderr);
  const sheet = readPng(readFileSync(join(folder, "export/sprites/hero_walk.png")));
  assert.deepEqual([sheet.width, sheet.height], [24, 16]);
  const { frames, animations, meta } = dataIn(folder);
  Object.values(frames).forEach(({ frame: { x, y } }, i) =>
    assert.equal(hexAt(sheet, x + 3, y + 3), COLORS[i]));
  assert.deepEqual(frames["hero_5.png"].frame, { x: 8, y: 8, w: 8, h: 8 });
  assert.deepEqual(Object.values(frames).map(({ duration }) => duration), [80, 80, 160, 80, 80]);
  assert.deepEqual(animations, { walk: COLORS.map((_, i) => `hero_${i + 1}.png`) });
  assert.deepEqual(meta, { image: "hero_walk.png", size: { w: 24, h: 16 }, scale: "1" });
  assert.equal(check().status, 0, check().stdout);
});

test("a frame named twice is stored once and played twice", () => {
  const { folder, status } = run(["frames/hero_1.png", "frames/hero_2.png", "frames/hero_3.png",
    "frames/hero_2.png", "--name", "idle"]);
  assert.equal(status, 0);
  const { frames, animations } = dataIn(folder);
  assert.equal(Object.keys(frames).length, 3);
  assert.deepEqual(animations.idle.map((name) => name.at(5)), ["1", "2", "3", "2"]);
});

test("ten frames in the order of the alphabet stop the run", () => {
  const names = [1, 10, 2].map((n) => `frames/hero_${n}.png`);
  assert.match(run(names, { frames: 10 }).stderr, /order of the alphabet, with 10 before 2/);
  assert.equal(run([1, 2, 10].map((n) => `frames/hero_${n}.png`), { frames: 10 }).status, 0);
});

test("replaces nothing, and refuses what it cannot join", () => {
  const files = { "export/sprites/hero_walk.json": "{}" };
  assert.match(run([], { files }).stderr, /hero_walk\.json exists already/);
  assert.equal(run(["--force"], { files }).status, 0);
  assert.match(run(["--force"], { files: { "export/sprites/hero_walk.png": frame(0) },
    style: { ...STYLE, approved: ["sprites/hero_walk.png"] } }).stderr, /is approved and stays/);
  assert.match(run([], { files: { "frames/hero_2.png": frame(1, 16) } }).stderr,
    /hero_2\.png has 16x8, the first frame 8x8/);
  assert.match(run(["--ms", "80,90"]).stderr, /2 durations for 5 stored frames/);
  assert.match(run(["--ms", "0"]).stderr, /--ms needs/);
  assert.match(run(["--columns", "x"]).stderr, /--columns needs/);
  assert.match(run(["frames/hero_1.png", "other/hero_1.png"]).stderr, /two frames are called/);
});

const made = () => sheetOf([0, 1, 2].map((i) => [`f_${i}`, readPng(frame(i))]),
  { image: "hero.png", name: "walk" });
for (const [what, change, words] of [
  ["another picture", ({ meta }) => { meta.image = "bat.png"; }, /belongs to bat\.png/],
  ["an old sheet size", ({ meta }) => { meta.size.w = 32; }, /made for 32x8, the sheet has 24x8/],
  ["a frame past the side", ({ frames }) => { frames.f_2.frame.x = 20; }, /f_2 does not lie/],
  ["a frame without a place", ({ frames }) => { delete frames.f_2.frame; }, /f_2 does not lie/],
  ["a frame half off", ({ frames }) => { frames.f_1.frame.x = 12; }, /f_1 and f_2 overlap/],
  ["an odd size", ({ frames }) => { frames.f_1.sourceSize.w = 9; }, /f_1 has 9x8, the first/],
  ["no duration", ({ frames }) => { frames.f_1.duration = 0; }, /f_1 has no duration/],
  ["a lost step", ({ animations }) => animations.walk.push("f_9"), /walk plays f_9, which/],
  ["an empty animation", ({ animations }) => { animations.run = []; }, /run has no frames/],
  ["a forgotten frame", ({ animations }) => animations.walk.pop(), /no animation plays f_2/],
  ["a tag too long", ({ meta }) => { meta.frameTags = [{ name: "jump", from: 1, to: 3 }]; },
    /animation jump: its frames go past/],
]) {
  test(`names ${what}, and nothing else`, () => {
    const { sheet, data } = made();
    assert.deepEqual(frameFlaws(data, sheet, "hero.png"), []);
    change(data);
    const flaws = frameFlaws(data, sheet, "hero.png");
    assert.equal(flaws.length, 1, flaws.join("\n"));
    assert.match(flaws[0], words);
  });
}

test("an empty frame, no frames, and the form with a list", () => {
  const { sheet, data } = made();
  const list = { frames: Object.entries(data.frames).map(([filename, entry]) =>
    ({ ...entry, filename })), meta: data.meta };
  assert.deepEqual(frameFlaws(list, sheet, "hero.png"), []);
  for (let y = 0; y < 8; y += 1) sheet.rgba.fill(0, (y * 24 + 8) * 4, (y * 24 + 16) * 4);
  assert.deepEqual(frameFlaws(data, sheet, "hero.png"), ["frame f_1 is empty"]);
  assert.deepEqual(frameFlaws({ frames: {} }, sheet, "hero.png"),
    ["the frame data names no frame"]);
});

test("the style check reads the frame data beside a picture", () => {
  const { folder, check } = run();
  const data = dataIn(folder);
  data.animations.walk.pop();
  put(folder, "export/sprites/hero_walk.json", data);
  const { status, stdout } = check();
  assert.equal(status, 1);
  assert.match(stdout, /hero_walk\.png no animation plays hero_5\.png/);
  put(folder, "export/sprites/hero_walk.json", "{ broken");
  assert.match(check().stdout, /the JSON file beside it cannot be read/);
  put(folder, "export/sprites/hero_walk.json", "{\"note\": 1}");
  assert.equal(check().status, 0);
});
