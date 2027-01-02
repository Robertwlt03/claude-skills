// Makes the first set in all three starter styles and checks that it fits them, comes out the same
// twice, replaces nothing and approves nothing.
//
// Start:  node --test make-starter.test.mjs
// Needs:  Node 22 or later. Writes one folder into the system's temp folder and removes it.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync }
  from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import process from "node:process";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

import { readCsv } from "./csv.mjs";
import { joiningTiles } from "./grounds.mjs";
import { placeFor } from "./make-starter.mjs";
import { drawMap, paletteOf, rowsOf } from "./pixel-maps.mjs";
import { filesBelow } from "./shared.mjs";
import { flatTops, loudnessOf, readWav, seamOfLoop } from "./sounds.mjs";
import { effectSound, finish, musicLoop } from "./synth.mjs";
import { put } from "./test-files.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = mkdtempSync(join(tmpdir(), "erster satz \u00fc "));
after(() => rmSync(ROOT, { recursive: true, force: true }));

let count = 0;
function project(style) {
  const folder = join(ROOT, `projekt ${count += 1}`);
  mkdirSync(join(folder, "art"), { recursive: true });
  if (typeof style === "string") {
    copyFileSync(join(HERE, "..", "starter", `${style}.json`), join(folder, "art/style.json"));
  } else put(folder, "art/style.json", style);
  return folder;
}
const run = (folder, script, ...more) => spawnSync(process.execPath, [join(HERE, script),
  "art/style.json", ...more], { cwd: folder, encoding: "utf8" });
const make = (folder, ...more) => run(folder, "make-starter.mjs", ...more);
const contents = (folder) => new Map(filesBelow(join(folder, "art/export")).map((file) =>
  [file, readFileSync(join(folder, "art/export", file)).toString("base64")]));

for (const [name, total] of [["pixel-2d", 39], ["stylized-3d", 24], ["realistic-3d", 20]]) {
  test(`the set for ${name} passes the whole check, and the same seed gives the same files`, () => {
    const folder = project(name);
    const { status, stdout, stderr } = make(folder, "--list", "art/licenses.csv");
    assert.equal(status, 0, stdout + stderr);
    assert.match(stdout, new RegExp(`^PASS {2}first set {2}${total}/${total}\\n`));
    assert.equal(run(folder, "asset-check.mjs").status, 0);
    const again = project(name);
    make(again);
    assert.deepEqual(contents(again), contents(folder));
    const rows = readCsv(readFileSync(join(folder, "art/licenses.csv"), "utf8"));
    assert.equal(rows.length, total);
    assert.ok(rows.every(({ ok, sha256 }) => !ok && !sha256), "nothing approves itself");
  });
}

const PALETTE = ["#16130f", "#5d6a7d", "#eceadf", "#ffc53d", "#d8a25e", "#6aa84f", "#9a6240"];
const SMALL = { folder: "export", palette: PALETTE, pictures: [{ match: "icons/*.png",
  sizes: [[16, 16]], alpha: "hard", colors: "exact", pixelSize: 1,
  outline: { color: "#16130f", width: 1 } }], sounds: [{ match: "sfx/*", channels: 1 }] };

test("another seed changes the sounds", () => {
  const [one, two] = [project(SMALL), project(SMALL)];
  make(one, "--only", "hit");
  make(two, "--only", "hit", "--seed", "2");
  assert.equal(contents(one).size, 3);
  assert.notEqual(contents(one).get("sfx/hit_1.wav"), contents(two).get("sfx/hit_1.wav"));
  assert.notEqual(contents(one).get("sfx/hit_1.wav"), contents(one).get("sfx/hit_2.wav"));
});

test("replaces nothing without --force, and nothing approved with it", () => {
  const folder = project({ ...SMALL, approved: ["icons/coin.png"] });
  put(folder, "art/export/icons/coin.png", "mine");
  put(folder, "art/export/icons/key.png", "mine");
  const refused = make(folder, "--only", "key");
  assert.equal(refused.status, 2);
  assert.match(refused.stderr, /exist already, such as icons\/key\.png/);
  const held = make(folder, "--force");
  assert.match(held.stderr, /icons\/coin\.png is approved and stays/);
  assert.equal(contents(folder).size, 2);
  assert.equal(make(folder, "--only", "key", "--force").status, 0);
});

test("what the set cannot make is named and is no pass", () => {
  const folder = project({ ...SMALL, pictures: [...SMALL.pictures, { match: "maps/*" }] });
  const { status, stdout } = make(folder);
  assert.equal(status, 2);
  assert.match(stdout, /^NOT RUN[\s\S]*maps\/\*: no recipe for this kind of file/);
  assert.match(make(project(SMALL), "--only", "dragon").stderr, /dragon: no such thing/);
});

test("a style that the set breaks is a finding", () => {
  const style = structuredClone(SMALL);
  style.pictures[0].names = undefined;
  const { status, stdout } = make(project({ ...style, names: "^[A-Z]" }), "--only", "coin");
  assert.equal(status, 1);
  assert.match(stdout, /^FAIL[\s\S]*icons\/coin\.png name breaks/);
});

test("own recipes join the set, wrong ones stop it before a file is written", () => {
  const folder = project(SMALL);
  const good = { pictures: { torch: [".yy.", "yyyy", ".tt.", ".tt."] },
    sounds: { laser: [{ wave: "square", from: 1400, to: 300, seconds: 0.2 }] } };
  put(folder, "art/recipes.json", good);
  const ran = make(folder, "--recipes", "art/recipes.json", "--only", "torch", "--only", "laser");
  assert.equal(ran.status, 0, ran.stdout + ran.stderr);
  assert.deepEqual([...contents(folder).keys()], ["icons/torch.png", "sfx/laser.wav"]);
  for (const [recipes, words] of [
    [{ pictures: { torch: ["yy", "y"] } }, /same number of letters/],
    [{ pictures: { torch: ["yQ"] } }, /"Q" is no color letter/],
    [{ sounds: { laser: [{ wave: "saw", from: 1, seconds: 1 }] } }, /wave "saw"/],
    [{ sounds: { laser: [{ wave: "sine", form: 1, seconds: 1 }] } }, /unknown "form"/],
    [{ sounds: { laser: [{ wave: "noise", seconds: 1 }] } }, /needs "cut"/],
  ]) {
    const other = project(SMALL);
    put(other, "art/recipes.json", recipes);
    const { status, stderr } = make(other, "--recipes", "art/recipes.json");
    assert.equal(status, 2);
    assert.match(stderr, words);
    assert.ok(!existsSync(join(other, "art/export")));
  }
});

test("adds rows to a list that exists and keeps what stands there", () => {
  const folder = project(SMALL);
  const head = readFileSync(join(HERE, "..", "starter/licenses.csv"), "utf8").trim();
  const row = 'art/export/icons/coin.png,own,"Kim, Mia",own work,,no,,,2026-12-01,yes,no,,,,';
  writeFileSync(join(folder, "art/licenses.csv"), `${head}\n${row}\n`);
  make(folder, "--only", "coin", "--only", "key", "--list", "art/licenses.csv");
  const rows = readCsv(readFileSync(join(folder, "art/licenses.csv"), "utf8"));
  assert.deepEqual(rows.map(({ file, author, ok }) => [file.split("/").at(-1), author, ok]),
    [["coin.png", "Kim, Mia", "yes"], ["key.png", "Robert Walter (Double Sniff)", ""]]);
});

test("a color the palette lacks is named", () => {
  const colorOf = paletteOf(["#16130f", "#eceadf"]);
  colorOf("r");
  assert.equal(colorOf.far.size, 1);
  assert.equal(colorOf("k"), "#16130f");
  assert.throws(() => drawMap(rowsOf("yyyy\nyyyy"), [4, 4], colorOf, { line: 1 }), /do not fit/);
});

test("finds a place for a name in every kind of pattern", () => {
  for (const [pattern, file] of [["sprites/**", "sprites/coin.png"], ["a/*", "a/coin.png"],
    ["a/**/*_base.png", "a/coin/coin_base.png"], ["**/*.png", "coin/coin.png"]]) {
    assert.equal(placeFor(pattern, "coin", "png"), file);
  }
});

test("a sound reaches its target, or stops at the allowed peak", () => {
  const voices = [{ wave: "sine", from: 440, seconds: 0.6, decay: 2 }];
  const loud = (target) => readWav(finish(effectSound("x", voices, 1),
    { measure: "loudest", target, maxPeak: -1 }));
  assert.ok(Math.abs(loudnessOf(loud(-18)).loudest + 18) < 0.1);
  const held = loud(0);
  assert.ok(Math.max(...held.tracks[0]) <= 10 ** (-1 / 20));
  assert.equal(flatTops(held).atFullScale, false);
});

test("the music loop has no seam for any seed and progression", () => {
  for (const seed of [1, 2, 3]) {
    const sound = readWav(finish(musicLoop(2, seed % 2 === 0, seed),
      { measure: "integrated", target: -20, maxPeak: -1 }));
    const { jump, kink } = seamOfLoop(sound);
    assert.ok(jump <= 1.1 && kink <= 1.1, `${seed}: ${jump} ${kink}`);
  }
});

test("there are 16 joining tiles in both schemes", () => {
  for (const scheme of ["corners", "edges"]) {
    const tiles = joiningTiles(scheme, 32, paletteOf(PALETTE), 1);
    assert.equal(new Set(tiles.map(({ rgba }) => rgba.join())).size, 16);
  }
});
