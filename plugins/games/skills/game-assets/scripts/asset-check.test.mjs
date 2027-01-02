// Plants wrong pictures and sounds between good ones and checks that the check names exactly them.
//
// Start:  node --test asset-check.test.mjs
// Needs:  Node 22 or later. Writes one folder into the system's temp folder and removes it.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import process from "node:process";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

import { matches, verdictOf } from "./shared.mjs";
import { loadStyle } from "./style.mjs";
import { draw, put, sine, wavOf } from "./test-files.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = mkdtempSync(join(tmpdir(), "spiel grafik \u00fc "));
after(() => rmSync(ROOT, { recursive: true, force: true }));

const PALETTE = ["#16130f", "#2b3a67", "#ffcc00", "#f4f1de"];
/** A 16 by 16 figure: dark outline, one fill, `legs` changes its shape. */
const figure = ({ fill = "#ffcc00", line = "#16130f", legs = 2, size = 16 } = {}) =>
  draw(size, size, (x, y) => {
    const u = Math.floor(x * 16 / size);
    const v = Math.floor(y * 16 / size);
    if (v > 11) return v < 15 && u > 2 && u < 13 && (u - 3) % 5 < legs ? line : null;
    const edge = Math.min(u - 2, v - 1, 13 - u, 11 - v);
    if (edge < 0) return null;
    return edge < 1 ? line : (u === 5 || u === 9) && v === 5 ? "#f4f1de" : fill;
  });
const hum = (options = {}) => wavOf({ seconds: 4, channels: 2, wave: sine(440, 0.1), ...options });
const blip = (options = {}) => wavOf({ seconds: 0.3, wave: sine(660, 0.3), ...options });

const STYLE = {
  folder: "export", approved: ["sprites/hero.png"], palette: PALETTE, names: "^[a-z0-9_]+\\.\\w+$",
  pictures: [
    { match: "sprites/**", sizes: [[16, 16]], alpha: "hard", colors: "exact", pixelSize: 1,
      outline: { color: "#16130f", width: 1 }, ground: "ground/floor.png", minLightnessGap: 25 },
    { match: "ground/*", sizes: [[16, 16]], alpha: "none", tiles: "both" },
  ],
  sounds: [
    { match: "sfx/*", rate: 48000, channels: 1, loudest: { target: -15, tolerance: 3 } },
    { match: "music/*", channels: 2, loudness: { target: -20, tolerance: 1 }, loop: true },
  ],
};
const GOOD = {
  "sprites/hero.png": figure(), "sprites/bat.png": figure({ legs: 1 }),
  "sprites/crab.png": figure({ legs: 3 }), "sprites/imp.png": figure({ legs: 4 }),
  "ground/floor.png": draw(16, 16, (x, y) => ((x + y) % 4 ? "#2b3a67" : "#16130f")),
  "sfx/hit.wav": blip(), "sfx/step.wav": blip({ seconds: 0.2 }), "music/calm.wav": hum(),
};

let count = 0;
function project(extra = {}, style = STYLE) {
  const folder = join(ROOT, `projekt ${count += 1}`);
  for (const [name, content] of Object.entries({ ...GOOD, ...extra })) {
    if (content) put(join(folder, "export"), name, content);
  }
  put(folder, "style.json", style);
  return folder;
}
function check(folder, ...more) {
  const ran = spawnSync(process.execPath, [join(HERE, "asset-check.mjs"), "style.json", ...more],
    { cwd: folder, encoding: "utf8" });
  const file = join(folder, "checks", "assets", "check-result.json");
  return { ...ran, result: existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null };
}

test("a sound set passes, in a folder with a space and an umlaut", () => {
  const { status, stdout } = check(project());
  assert.equal(status, 0, stdout);
  assert.match(stdout, /^PASS {2}pictures and sounds {2}8\/8\n/);
  assert.match(stdout.trimEnd().split("\n").at(-1), /^log: .*check\.log$/);
});

test("three wrong pictures among the good ones are named, and only those", () => {
  const { status, result } = check(project({
    "sprites/big.png": figure({ size: 32 }),
    "sprites/pink.png": figure({ fill: "#ff66cc" }),
    "sprites/dark.png": figure({ fill: "#2b3a67" }),
  }));
  assert.equal(status, 1);
  assert.deepEqual([...new Set(result.failures.map(({ file }) => file))].sort(),
    ["sprites/big.png", "sprites/dark.png", "sprites/pink.png"]);
  const said = result.failures.map(({ file, message }) => `${file} ${message}`).join("\n");
  assert.match(said, /big\.png size 32x32/);
  assert.match(said, /big\.png pixels are 2 wide/);
  assert.match(said, /pink\.png 1 colors outside the palette: #ff66cc/);
  assert.match(said, /dark\.png lost in gray/);
});

// Each planted fault and the words that must name it.
const FAULTS = [
  ["sprites/glow.png", draw(16, 16, (x, y) => (x + y < 9 ? [255, 204, 0, 120] : null)),
    /transparent/],
  ["sprites/bare.png", figure({ line: "#ffcc00" }), /no outline/],
  ["sprites/empty.png", draw(16, 16, () => null), /is empty/],
  ["sprites/broken.png", Buffer.from("no picture"), /cannot be measured: not a PNG/],
  ["sprites/Hero Neu.png", figure(), /name breaks/],
  ["ground/ramp.png", draw(16, 16, (x) => [x * 16, x * 16, x * 16, 255]), /seam in x/],
  ["sprites/mixed.png", draw(48, 48, (x, y) => {
    const [u, v] = x < 24 ? [x, y] : [x >> 1, y >> 1];
    return PALETTE[(u * 7 + v * 5 + u * v) % 4];
  }), /mixed pixel sizes: around x \d+, y \d+ they are 2 wide/],
  ["lost/thing.png", figure(), /fits no group/],
  ["sfx/late.wav", blip({ wave: (t) => (t < 0.1 ? 0 : sine(660, 0.3)(t)) }), /100 ms of silence/],
  ["sfx/loud.wav", blip({ wave: sine(660, 1.4) }), /clipped in/],
  ["sfx/faint.wav", blip({ wave: sine(660, 0.02) }), /loudest 400 ms/],
  ["sfx/wide.wav", blip({ channels: 2 }), /2 channels/],
  ["sfx/off.wav", blip({ wave: (t) => 0.1 + sine(660, 0.3)(t) }), /off center/],
  ["sfx/mute.wav", blip({ wave: () => 0 }), /is silent/],
  ["sfx/slow.wav", blip({ rate: 22050 }), /22050 Hz/],
  ["music/loud.wav", hum({ wave: sine(440, 0.3) }), /loudness -1\d\.\d LUFS, wanted -20/],
  ["music/click.wav", hum({ seconds: 4.0006 }), /loop seam clicks/],
  ["music/gap.wav", hum({ wave: (t) => (t > 3.9 ? 0 : sine(440, 0.1)(t)) }), /silence at the seam/],
  ["music/short.wav", hum({ seconds: 1 }), /use "loudest"/],
];
for (const [name, content, words] of FAULTS) {
  test(`finds the fault in ${name}`, () => {
    const { status, result } = check(project({ [name]: content }));
    assert.equal(status, 1);
    assert.ok(result.failures.every(({ file }) => file === name), JSON.stringify(result.failures));
    assert.match(result.failures.map(({ message }) => message).join("\n"), words);
  });
}

test("two figures with one silhouette are found when the style asks for it", () => {
  const style = structuredClone(STYLE);
  style.pictures[0].maxShapeOverlap = 0.97;
  assert.equal(check(project({}, style)).status, 0);
  const { result } = check(project({ "sprites/twin.png": figure({ fill: "#f4f1de" }) }, style));
  assert.match(result.failures[0].message, /same silhouette as sprites\/hero\.png: 100 %/);
});

test("painted art may leave the palette by a share, not by more", () => {
  const style = structuredClone(STYLE);
  Object.assign(style.pictures[0], { colors: { maxDistance: 10, maxShare: 5 / 100 } });
  const shade = { "sprites/shade.png": figure({ fill: "#fccb08" }) };
  assert.equal(check(project(shade, style)).status, 0);
  const pink = check(project({ "sprites/pink.png": figure({ fill: "#ff66cc" }) }, style));
  assert.match(pink.result.failures[0].message, /% of the area is off the palette/);
});

test("a limit that an approved file breaks is called a doubtful limit", () => {
  const style = structuredClone(STYLE);
  style.pictures[0].outline.width = 3;
  assert.match(check(project({}, style)).stdout, /hero\.png outline 1 px.*limit may be wrong/);
});

test("what was not measured is never a pass", () => {
  const ogg = check(project({ "music/theme.ogg": Buffer.from("OggS") }));
  assert.equal(ogg.status, 2);
  assert.match(ogg.stdout, /^NOT RUN[\s\S]*theme\.ogg: only PNG and WAV/);
  const skipped = { ...STYLE, skip: [{ match: "**/*.ogg", reason: "made from the WAV" }] };
  assert.equal(check(project({ "music/theme.ogg": Buffer.from("OggS") }, skipped)).status, 0);
  const none = check(project({ "music/calm.wav": null }));
  assert.match(none.stdout, /music\/\* matches no file/);
  assert.equal(verdictOf({ passed: 0, total: 0 }), "NOT RUN");
});

const FFMPEG = process.env.FFMPEG ?? "ffmpeg";
const hasFfmpeg = spawnSync(FFMPEG, ["-version"]).status === 0;
test("an installed ffmpeg reads other formats, and a broken file is a finding", (t) => {
  if (!hasFfmpeg) {
    t.skip("no ffmpeg here");
    return;
  }
  const folder = project();
  const from = (name) => join(folder, "export", name);
  const made = spawnSync(FFMPEG, ["-v", "error", "-i", from("music/calm.wav"), "-c:a", "flac",
    from("music/theme.flac")]);
  assert.equal(made.status, 0, String(made.stderr));
  assert.equal(check(folder).status, 2);
  const read = check(folder, "--ffmpeg", FFMPEG);
  assert.match(read.stdout, /^PASS {2}pictures and sounds {2}9\/9/);
  put(folder, "export/music/broken.ogg", "OggS");
  const broken = check(folder, "--ffmpeg", FFMPEG);
  assert.equal(broken.status, 1);
  assert.match(broken.stdout, /broken\.ogg cannot be measured: ffmpeg/);
});

test("a picture larger than Unity's import limit is found", () => {
  const meta = (size) => `TextureImporter:\n  maxTextureSize: 2048\n  platformSettings:\n`
    + `  - buildTarget: Android\n    maxTextureSize: ${size}\n`;
  assert.equal(check(project({ "sprites/hero.png.meta": meta(16) })).status, 0);
  const { status, stdout } = check(project({ "sprites/bat.png.meta": meta(8) }));
  assert.equal(status, 1);
  assert.match(stdout, /bat\.png Unity would shrink it: Max Size 8 in the \.meta file/);
});

test("a misspelled limit stops the run and removes the old result", () => {
  const folder = project();
  assert.equal(check(folder).status, 0);
  const style = structuredClone(STYLE);
  style.pictures[0].outlin = {};
  put(folder, "style.json", style);
  const { status, stderr, result } = check(folder);
  assert.equal(status, 2);
  assert.match(stderr, /unknown "outlin"/);
  assert.equal(result, null);
});

for (const [kind, change, words] of [
  ["pictures", { alpha: "Hard" }, /"alpha" must be one of hard, soft, none/],
  ["pictures", { joins: "wang" }, /"joins" must be one of corners, edges, blob/],
  ["pictures", { maxJoin: 0.2 }, /does nothing without "joins"/],
  ["pictures", { tiles: "xy" }, /"tiles" must be/],
  ["pictures", { colors: "Exact" }, /"colors" has no such form/],
  ["pictures", { colors: { maxshare: 0 } }, /unknown "maxshare"/],
  ["pictures", { outline: { color: "#16130f" } }, /"outline" lacks "width"/],
  ["pictures", { ground: undefined }, /does nothing without "ground"/],
  ["sounds", { loudest: { targt: -15 } }, /unknown "targt"/],
  ["sounds", { loudest: { target: "loud" } }, /"target" is no number/],
]) {
  test(`a wrong value stops the run: ${JSON.stringify(change)}`, () => {
    const style = structuredClone(STYLE);
    Object.assign(style[kind][0], change);
    const { status, stderr } = check(project({}, style));
    assert.equal(status, 2);
    assert.match(stderr, words);
  });
}

test("a distance limit without a palette stops the run", () => {
  const style = { folder: "export", pictures: [{ match: "**", colors: { maxDistance: 5 } }] };
  assert.match(check(project({}, style)).stderr, /needs a palette/);
});

test("a ground without a solid pixel is a finding, six channels are not a pass", () => {
  const clear = draw(16, 16, () => [255, 0, 0, 90]);
  assert.match(check(project({ "ground/floor.png": clear })).stdout, /no solid pixel to compare/);
  const style = structuredClone(STYLE);
  delete style.sounds[1].channels;
  const six = check(project({ "music/calm.wav": hum({ channels: 6 }) }, style));
  assert.equal(six.status, 2);
  assert.match(six.stdout, /calm\.wav: loudness is not measured/);
});

test("measures the approved files without judging", () => {
  const { status, stdout } = check(project(), "--measure");
  assert.equal(status, 0);
  assert.match(stdout, /hero\.png .*size=16x16 .*outline=1 .*lightnessGap=/);
  assert.match(stdout, /nothing judged/);
});

test("runs through a linked folder", (t) => {
  const link = join(ROOT, "verkn\u00fcpft");
  try {
    symlinkSync(HERE, link, "junction");
  } catch {
    t.skip("no links allowed here");
    return;
  }
  const ran = spawnSync(process.execPath, [join(link, "asset-check.mjs")], { encoding: "utf8" });
  assert.equal(ran.status, 2);
  assert.match(ran.stderr, /usage/);
});

test("patterns stay inside a folder unless told otherwise", () => {
  assert.ok(matches("a/*.png", "a/b.png") && !matches("a/*.png", "a/c/b.png"));
  assert.ok(matches("a/**", "a/c/b.png") && matches("**/*.png", "b.png"));
  assert.ok(!matches("a.b", "aXb"));
});

test("the three starter styles load", () => {
  for (const name of ["pixel-2d", "stylized-3d", "realistic-3d"]) {
    const style = loadStyle(join(HERE, "..", "starter", `${name}.json`));
    assert.ok(style.palette.length > 3 && style.pictures.length && style.sounds.length);
  }
});
