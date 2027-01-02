// Tests sprite-check.mjs and png.mjs: each check passes a clean set and finds a planted fault.
//
// Start:  node --test sprite-check.test.mjs
// Needs:  Node 22.2 or newer. Writes only into a temporary folder that it deletes.

import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync }
  from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";
import { readPng, writePng } from "./png.mjs";

const SCRIPT = fileURLToPath(new URL("./sprite-check.mjs", import.meta.url));
const HERE = mkdtempSync(join(tmpdir(), "spr\u00fcche und bilder "));
after(() => rmSync(HERE, { recursive: true, force: true }));
let count = 0;

// A figure of 6x10 pixels whose feet stand at `foot`, with an arm that reaches `arm` far.
function figure({ arm = 0, foot = 27, left = 12, width = 32, height = 32, empty = false } = {}) {
  const pixels = Buffer.alloc(width * height * 4);
  const dot = (x, y) => pixels.set([200, 60, 40, 255], (y * width + x) * 4);
  if (!empty) {
    for (let y = foot - 9; y <= foot; y += 1) for (let x = left; x < left + 6; x += 1) dot(x, y);
    for (let x = 0; x < arm; x += 1) dot(left + 6 + x, foot - 6);
  }
  return { width, height, pixels };
}

const CLEAN = {
  idle: [{}, { arm: 1 }, { arm: 2 }, { arm: 1 }],
  attack: [{ arm: 1 }, { arm: 4 }, { arm: 7 }, { arm: 9 }, { arm: 5 }, { arm: 2 }],
};
const ATTACK = ["--ms", "attack=100,50,50,50,100,50", "--hit", "attack=4", "--control", "attack=5"];
const ALL = ["--fps", "8", "--clips", "idle,attack", "--loops", "idle", "--planted", "idle,attack",
  ...ATTACK];

function folder(clips) {
  count += 1;
  const path = join(HERE, `satz ${count}`);
  mkdirSync(path);
  for (const [name, frames] of Object.entries(clips)) {
    frames.forEach((frame, index) => writeFileSync(
      join(path, `${name}_${index + 1}.png`), writePng(figure(frame))));
  }
  return path;
}

function run(...args) {
  const { stdout, status } = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8" });
  return { stdout, status, first: stdout.split("\n")[0] };
}

const changed = (clip, index, frame) => ({ ...CLEAN,
  [clip]: CLEAN[clip].map((old, at) => (at === index ? { ...old, ...frame } : old)) });

test("a clean set passes and prints the moments", () => {
  const { stdout, status, first } = run(folder(CLEAN), ...ALL);
  assert.equal(status, 0, stdout);
  assert.match(first, /^PASS {2}sprite-check {2}(\d+)\/\1$/);
  assert.match(stdout, /attack: 6 pictures, 400 ms, contact after 200 ms, control back after 25/);
});

test("every planted fault is found by its own check", () => {
  const faults = {
    canvas: [changed("attack", 2, { width: 34 })],
    empty: [changed("attack", 2, { empty: true })],
    "foot-line": [changed("attack", 2, { foot: 24 })],
    planted: [changed("attack", 2, { left: 15 })],
    moves: [{ ...CLEAN, attack: CLEAN.attack.map(() => ({ arm: 3 })) }],
    loop: [{ ...CLEAN, idle: [...CLEAN.idle, {}] }],
    answer: [changed("attack", 0, { arm: 0 })],
    pictures: [CLEAN, "--loops", "idle,run"],
    hit: [CLEAN, "--hit", "attack=9", "--control", "attack=5"],
    control: [CLEAN, "--control", "attack=3"],
    times: [CLEAN, "--ms", "idle=100,100,5,100"],
  };
  for (const [check, [clips, ...options]] of Object.entries(faults)) {
    const path = folder(clips);
    const { stdout, status } = run(path, ...ALL, ...options);
    assert.equal(status, 1, `${check}: ${stdout}`);
    assert.match(stdout, new RegExp(`^[^\\n]*: ${check}: `, "m"), check);
    if (check !== "pictures") {
      assert.equal(run(path, ...ALL, ...options, "--allow", `${check},control`).status, 0,
        `${check} finds more than its own fault`);
    }
  }
});

test("a picture missing from a folder is found", () => {
  const path = folder(CLEAN);
  rmSync(join(path, "idle_3.png"));
  const { stdout, status } = run(path, ...ALL);
  assert.equal(status, 1, stdout);
  assert.match(stdout, /idle: numbers: picture 4 follows 2/);
});

test("a seam that jumps is found, a clip in the air needs no ground", () => {
  const jump = { ...CLEAN, jump: [{ arm: 1 }, { foot: 20 }, { arm: 2, foot: 15 }, {}] };
  assert.equal(run(folder(jump), ...ALL).status, 1);
  assert.equal(run(folder(jump), ...ALL, "--air", "jump").status, 0);
  const seam = { idle: [2, 3, 4, 5, 6].map((left) => ({ left })) }; // walks off and jumps back
  const wide = run(folder(seam), "--fps", "8", "--loops", "idle");
  assert.match(wide.stdout, /idle: loop: the seam changes/);
});

function sheet(extra = {}, trimmed = false, row = {}) {
  count += 1;
  const path = join(HERE, `blatt ${count}`);
  mkdirSync(path);
  const frames = [figure(), figure({ arm: 2 }), figure({ arm: 4 })];
  const pixels = Buffer.alloc(96 * 32 * 4);
  frames.forEach((frame, index) => {
    for (let y = 0; y < 32; y += 1) {
      frame.pixels.copy(pixels, (y * 96 + index * 32) * 4, y * 32 * 4, (y + 1) * 32 * 4);
    }
  });
  writeFileSync(join(path, "hero.png"), writePng({ width: 96, height: 32, pixels }));
  const cells = frames.map((_, index) => ({
    filename: `hero ${index}`, rotated: false, duration: 100,
    frame: trimmed ? { x: index * 32 + 10, y: 16, w: 16, h: 14 }
      : { x: index * 32, y: 0, w: 32, h: 32 },
    spriteSourceSize: trimmed ? { x: 10, y: 16, w: 16, h: 14 } : { x: 0, y: 0, w: 32, h: 32 },
    sourceSize: { w: 32, h: 32 }, ...row }));
  writeFileSync(join(path, "hero.json"), JSON.stringify({ frames: cells,
    meta: { image: "hero.png", frameTags: [{ name: "idle", from: 0, to: 2, ...extra }] } }));
  return path;
}

test("an Aseprite sheet is read with its tags, times and offsets", () => {
  const plain = join(sheet({ direction: "pingpong" }), "hero.json");
  const { stdout, status } = run(plain, "--loops", "idle");
  assert.equal(status, 0, stdout);
  assert.match(stdout, /idle: 4 pictures, 400 ms/); // 1 2 3 2
  const trimmed = join(sheet({}, true), "hero.json");
  assert.match(run(trimmed).stdout, /idle: trim: /);
  assert.equal(run(trimmed, "--offsets-read").status, 0);
  assert.equal(run(join(sheet({ to: 7 }), "hero.json")).status, 2);
});

test("an offset the importer would leave out is found", () => {
  const options = ["--offsets-read"];
  const silent = run(join(sheet({}, true, { trimmed: false }), "hero.json"), ...options);
  assert.equal(silent.status, 1, silent.stdout);
  assert.match(silent.stdout, /idle: trim: picture 1 has an offset but says trimmed: false/);
  assert.equal(run(join(sheet({}, true, { trimmed: true }), "hero.json"), ...options).status, 0);
});

test("names Phaser cannot find are noted", () => {
  const path = join(sheet(), "hero.json");
  assert.match(run(path).stdout, /createFromAseprite finds none/);
  const data = JSON.parse(readFileSync(path, "utf8"));
  data.frames.forEach((row, index) => { row.filename = String(index); });
  writeFileSync(path, JSON.stringify(data));
  assert.doesNotMatch(run(path).stdout, /createFromAseprite/);
});

test("a plain sheet needs its grid and its tags", () => {
  const path = join(sheet(), "hero.png");
  const good = ["--grid", "32x32", "--tags", "idle=1-3", "--fps", "10"];
  assert.equal(run(path, ...good).status, 0);
  for (const options of [[], ["--grid", "32x32"], ["--grid", "30x32", "--tags", "idle=1-3"],
    ["--grid", "32x32", "--tags", "idle=1-9"]]) {
    const { first, status } = run(path, ...options);
    assert.equal(status, 2, options.join(" "));
    assert.match(first, /^NOT RUN {2}sprite-check {2}0\/0$/);
  }
});

test("missing times are no pass", () => {
  const { stdout, status, first } = run(folder(CLEAN));
  assert.equal(status, 2);
  assert.match(first, /^NOT RUN/);
  assert.match(stdout, /not run: idle: times/);
});

test("nothing to check, bad input and an unknown option end with 2", () => {
  const path = folder(CLEAN);
  for (const args of [[folder({})], [join(HERE, "nirgends")], [], [path, "--fps", "0"],
    [path, "--ms", "idle=100"], [path, "--allow", "all"], [path, "--hit", "attack=x"],
    [path, "--bogus"]]) {
    assert.equal(run(...args).status, 2, args.join(" "));
  }
  writeFileSync(join(path, "idle_9.png"), "no picture");
  assert.equal(run(path, ...ALL).status, 2);
});

test("a report is written, an old one never survives a broken run", () => {
  const [path, report] = [folder(CLEAN), join(HERE, "check-result.json")];
  assert.equal(run(path, ...ALL, "--json", report).status, 0);
  const written = JSON.parse(readFileSync(report, "utf8"));
  assert.deepEqual([written.verdict, written.failures], ["PASS", []]);
  assert.equal(run(join(HERE, "nirgends"), "--json", report).status, 2);
  assert.equal(existsSync(report), false);
  writeFileSync(report, "mine");
  assert.equal(run(path, ...ALL, "--json", report).status, 2);
  assert.equal(readFileSync(report, "utf8"), "mine");
  assert.equal(run(path, ...ALL, "--json", report, "--force").status, 0);
});

test("many findings are cut to 18 lines", () => {
  const many = { walk: Array.from({ length: 40 }, (_, index) => ({ empty: index > 0 })) };
  const lines = run(folder(many), "--fps", "10").stdout.split("\n");
  assert.equal(lines.filter((line) => /^walk: empty|^\.\.\. and/.test(line)).length, 18);
});

test("a link to the script works", { skip: process.platform === "win32" }, () => {
  const link = join(HERE, "pr\u00fcfung.mjs");
  symlinkSync(SCRIPT, link);
  const { stdout, status } = spawnSync(process.execPath, [link, folder(CLEAN), ...ALL],
    { encoding: "utf8" });
  assert.equal(status, 0, stdout);
  assert.match(stdout, /^PASS/);
});

// Builds a PNG by hand, so that the reader is not only tested against its own writer.
function png(kind, depth, width, rows, extra = [], interlaced = 0) {
  const height = rows.length;
  const own = writePng({ width, height, pixels: Buffer.alloc(width * height * 4) });
  const chunk = (name, body) => {
    const size = Buffer.alloc(4);
    size.writeUInt32BE(body.length);
    return Buffer.concat([size, Buffer.from(name), body, Buffer.alloc(4)]);
  };
  const header = Buffer.from(own.subarray(16, 29));
  header.set([depth, kind, 0, 0, interlaced], 8);
  return Buffer.concat([own.subarray(0, 8), chunk("IHDR", header),
    ...extra.map(([name, body]) => chunk(name, Buffer.from(body))),
    chunk("IDAT", deflateSync(Buffer.from(rows.flat())))]);
}

test("palettes, gray, 16 bits and all row filters are read", () => {
  const palette = [["PLTE", [255, 0, 0, 0, 255, 0]], ["tRNS", [0]]];
  assert.deepEqual([...readPng(png(3, 1, 2, [[0, 0b01000000]], palette)).pixels],
    [255, 0, 0, 0, 0, 255, 0, 255]);
  assert.deepEqual([...readPng(png(0, 4, 2, [[0, 0x0f]])).pixels],
    [0, 0, 0, 255, 255, 255, 255, 255]);
  assert.deepEqual([...readPng(png(4, 16, 1, [[0, 255, 255, 0, 0]])).pixels], [255, 255, 255, 0]);
  const hidden = png(2, 8, 1, [[0, 1, 2, 3]], [["tRNS", [0, 1, 0, 2, 0, 3]]]);
  assert.deepEqual([...readPng(hidden).pixels], [1, 2, 3, 0]);
  const rows = [[1, 10, 5], [2, 1, 1], [3, 4, 4], [4, 1, 1]]; // sub, up, average, Paeth
  const gray = readPng(png(0, 8, 2, rows)).pixels.filter((_, index) => index % 4 === 0);
  assert.deepEqual([...gray], [10, 15, 11, 16, 9, 16, 10, 17]);
  assert.throws(() => readPng(png(0, 8, 2, rows, [], 1)), /interlac/);
  assert.throws(() => readPng(png(0, 8, 2, rows).subarray(0, 50)), /cut off|too little|unexpected/);
});
