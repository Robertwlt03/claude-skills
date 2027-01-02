// Tests the pictures, the core, the checker and the page of this skill. Every check of the checker
// passes the five examples and fails once for a fault planted into one of them.
//
// Start:  node --test effects.test.mjs
// Needs:  Node 22.2 or newer. Writes only into a temporary folder that it deletes.

import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync }
  from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { after, test } from "node:test";
import { deflateSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { EffectStage } from "./effect-canvas.mjs";
import { FlashGate, endOf, layersFor, spritesAt } from "./effect-core.mjs";
import { judge, measure, swings } from "./effect-rules.mjs";
import { block, fromPng, toPng } from "./png.mjs";
import { SHAPES, drawTexture } from "./shapes.mjs";
import { sheetProblems } from "./sheet.mjs";

const here = (name) => fileURLToPath(new URL(name, import.meta.url));
const EXAMPLES = here("../examples");
const HERE = mkdtempSync(join(tmpdir(), "effects with an \u00fcmlaut "));
after(() => rmSync(HERE, { recursive: true, force: true }));

const example = (name) => JSON.parse(readFileSync(join(EXAMPLES, `${name}.json`), "utf8"));
const layer = (effect, name) => effect.layers.find((one) => one.name === name);
function run(script, ...args) {
  const { stdout, status } = spawnSync(process.execPath, [here(script), ...args],
    { encoding: "utf8" });
  return { stdout, status, first: stdout.split("\n")[0] };
}
function saved(name, effect) {
  const path = join(HERE, name);
  writeFileSync(path, typeof effect === "string" ? effect : JSON.stringify(effect));
  return path;
}

// ---- Pictures -----------------------------------------------------------------------------

const drawn = Object.fromEntries(Object.keys(SHAPES).map((name) => [name, drawTexture(name)]));

test("every shape makes a clean picture", () => {
  for (const [name, picture] of Object.entries(drawn)) {
    assert.deepEqual(sheetProblems(picture, SHAPES[name].grid), [], name);
  }
});

test("the noted cover is what the pictures really cover", () => {
  for (const [name, { width, height, pixels }] of Object.entries(drawn)) {
    let sum = 0;
    for (let at = 3; at < pixels.length; at += 4) sum += pixels[at];
    const cover = sum / 255 / (width * height);
    assert.ok(Math.abs(cover - SHAPES[name].cover) < 0.02, `${name} covers ${cover}`);
  }
});

test("the same seed gives the same bytes, another seed another puff", () => {
  const small = (seed) => drawTexture("smoke", { seed, cell: 64 }).pixels;
  assert.ok(small(3).equals(small(3)));
  assert.ok(!small(3).equals(small(4)));
});

test("the smoke grows first and is then eaten up", () => {
  const { width, pixels } = drawn.smoke;
  const cell = width / 4;
  const filled = Array.from({ length: 16 }, (_, frame) => {
    let sum = 0;
    for (let at = 0; at < cell * cell; at += 1) {
      const y = Math.floor(frame / 4) * cell + Math.floor(at / cell);
      sum += pixels[(y * width + (frame % 4) * cell + (at % cell)) * 4 + 3];
    }
    return sum;
  });
  const top = filled.indexOf(Math.max(...filled));
  assert.ok(top >= 3 && top <= 7, `largest picture ${top + 1}`);
  assert.ok(filled[15] < filled[top] * 0.1);
});

test("a PNG comes back as it was written", () => {
  const { width, height, pixels } = fromPng(toPng(drawn.spark));
  assert.deepEqual([width, height], [256, 256]);
  assert.ok(pixels.equals(drawn.spark.pixels));
  assert.throws(() => fromPng(toPng(drawn.spark).subarray(0, 900)), /cut off/);
  assert.throws(() => fromPng(Buffer.from("no picture at all")), /no PNG/);
});

test("a PNG of another program is read, whatever it did to the rows", () => {
  // Two pixels a row. Each row stores the same picture row, 10 20 30 255 and 50 90 70 200, in
  // another of the five ways the format knows; the differences were worked out by hand.
  const rows = [[0, 10, 20, 30, 255, 50, 90, 70, 200], [1, 10, 20, 30, 255, 40, 70, 40, 201],
    [2, 0, 0, 0, 0, 0, 0, 0, 0], [3, 5, 10, 15, 128, 20, 35, 20, 229],
    [4, 0, 0, 0, 0, 0, 0, 0, 0]];
  const head = Buffer.from([0, 0, 0, 2, 0, 0, 0, 5, 8, 6, 0, 0, 0]);
  const file = Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), block("IHDR", head),
    block("IDAT", deflateSync(Buffer.from(rows.flat()))), block("IEND", Buffer.alloc(0))]);
  const row = [10, 20, 30, 255, 50, 90, 70, 200];
  assert.deepEqual([...fromPng(file).pixels], [row, row, row, row, row].flat());
});

test("faults in a sheet are found", () => {
  const found = (picture, grid, wanted) =>
    assert.match(sheetProblems(picture, grid).join("\n"), wanted);
  const changed = (change) => {
    const pixels = Buffer.from(drawn.smoke.pixels);
    change(pixels);
    return { ...drawn.smoke, pixels };
  };
  const fill = (frame, alpha) => changed((pixels) => {
    for (let y = 0; y < 256; y += 1) {
      for (let x = 0; x < 256; x += 1) {
        const row = Math.floor(frame / 4) * 256 + y;
        pixels[(row * 1024 + (frame % 4) * 256 + x) * 4 + 3] = alpha;
      }
    }
  });
  found(fill(2, 255), 4, /no empty rim of 8 pixels in picture 3/);
  found(fill(0, 0), 4, /first picture is nearly empty/);
  found(fill(5, 0), 4, /picture 6 is empty/);
  found(changed((pixels) => {
    for (let at = 0; at < pixels.length; at += 4) if (!pixels[at + 3]) pixels.fill(0, at, at + 3);
  }), 4, /invisible pixels are dark/);
  found(drawTexture("smoke", { cell: 128 }), 4, /sheet of 512/);
  found({ width: 1000, height: 1000, pixels: Buffer.alloc(4e6, 255) }, 8, /256, 512 or 1024/);
  found({ width: 1024, height: 512, pixels: Buffer.alloc(2 ** 21) }, 4, /cannot be cut/);
});

// ---- Core ---------------------------------------------------------------------------------

test("the core plays the cases the Luau module is tested with", () => {
  const cases = JSON.parse(readFileSync(here("effect-cases.json"), "utf8"));
  for (const { options, played, end } of cases.plays) {
    const layers = layersFor(cases, options);
    assert.deepEqual(layers.map(({ name, count }) => `${name} ${count}`), played);
    assert.ok(Math.abs(endOf(layers) - end) < 1e-9);
  }
  const gate = new FlashGate();
  assert.deepEqual(cases.gate.times.map((time) => gate.allow(time)), cases.gate.allowed);
});

test("an effect can be frozen: same time and seed, same picture", () => {
  const hit = example("hit");
  assert.deepEqual(spritesAt(hit, 0.1, { seed: 5 }), spritesAt(hit, 0.1, { seed: 5 }));
  assert.notDeepEqual(spritesAt(hit, 0.1, { seed: 5 }), spritesAt(hit, 0.1, { seed: 6 }));
  assert.equal(spritesAt(hit, 0.45).length, 0);
});

test("particles fly along the blow and drag halves their speed", () => {
  const hit = example("hit");
  Object.assign(layer(hit, "sparks"), { spread: 0, speed: [10, 10], drag: 4, gravity: 0 });
  const [spark] = spritesAt(hit, 0.25, { angle: Math.PI / 2 })
    .filter((one) => one.layer.name === "sparks");
  assert.ok(Math.abs(spark.x) < 1e-9 && spark.y > 1);
  assert.ok(Math.abs(Math.hypot(...spark.motion) - 5) < 1e-9);
  assert.ok(Math.abs(spark.y - 5 / (4 * Math.LN2)) < 1e-9); // the way to half the speed
  Object.assign(layer(hit, "sparks"), { direction: "back" });
  assert.ok(spritesAt(hit, 0.1).find((one) => one.layer.name === "sparks").x < -0.5);
});

test("ups and downs are counted, small ones are not", () => {
  const times = [0, 1, 2, 3, 4, 5, 6];
  assert.deepEqual(swings([0, 10, 0, 10, 0, 10, 0], times), [1, 3, 5]);
  assert.deepEqual(swings([0, 10, 9.5, 10, 5, 5.5, 0], times), [1]);
  assert.deepEqual(swings([0, 10, 9.5, 10.6, 5, 5.5, 0], times), [3]);
});

// ---- The stage ----------------------------------------------------------------------------

// A canvas that only notes which colored pictures are drawn, and how they are laid over the rest.
function standIn() {
  const [drawn, clear] = [[], []];
  const context = { drawImage: () => {
    drawn.push(context.globalCompositeOperation);
    clear.push(context.globalAlpha);
  } };
  for (const name of ["save", "restore", "translate", "scale", "rotate", "fillRect"]) {
    context[name] = () => {};
  }
  globalThis.document = { createElement: () => ({ getContext: () =>
    ({ drawImage: () => {}, fillRect: () => {} }) }) };
  return { context, drawn, clear };
}
const pictures = Object.fromEntries(Object.entries(SHAPES)
  .map(([name, { grid }]) => [name, { image: { width: 256 * grid }, grid }]));
// Plays and draws at 100 frames a second and gives the moments at which a flash begins. Only the
// flash of the explosion uses added light.
function flashStarts(stage, plays, seconds) {
  const { context, drawn } = standIn();
  const starts = [];
  let before = 0;
  for (let frame = 0; frame <= seconds * 100; frame += 1) {
    const now = frame / 100;
    for (const { effect } of plays.filter(({ at }) => at === frame)) {
      stage.play(effect, { x: 0, y: 0, now });
    }
    drawn.length = 0;
    stage.draw(context, now);
    const lit = drawn.filter((mode) => mode === "lighter").length;
    if (lit > before) starts.push(now);
    before = lit;
  }
  return starts;
}

test("overlapping effects flash three times a second at most, late flashes too", () => {
  const late = example("explosion");
  layer(late, "flash").at = 0.3;
  const now = example("explosion");
  const plays = Array.from({ length: 30 }, (_, index) =>
    ({ at: index * 10, effect: index % 3 === 0 ? late : now }));
  const starts = flashStarts(new EffectStage({ textures: pictures }), plays, 3);
  assert.ok(starts.length >= 6, `${starts}`);
  for (const start of starts) {
    const near = starts.filter((time) => time >= start && time < start + 1).length;
    assert.ok(near <= 3, `${near} from ${start}: ${starts}`);
  }
});

test("reduced motion and the switch drop the flash and keep the rest", () => {
  const plays = [{ at: 0, effect: example("explosion") }];
  const calm = new EffectStage({ textures: pictures, calm: true });
  const off = Object.assign(new EffectStage({ textures: pictures }), { flashes: false });
  assert.deepEqual(flashStarts(calm, plays, 0.2), []);
  assert.deepEqual(flashStarts(off, plays, 0.2), []);
  assert.equal(calm.running, 1);
  const fire = (options) => Math.max(...spritesAt(example("explosion"), 0.3, options)
    .filter((one) => one.layer.name === "debris").map(({ motion }) => Math.abs(motion[0])));
  assert.ok(Math.abs(fire({ calm: true }) - fire({}) / 2) < 1e-9);
});

test("the stage keeps to its number, ends by itself and names a missing picture", () => {
  const stage = new EffectStage({ textures: pictures, most: 3 });
  const plays = Array.from({ length: 5 }, () =>
    stage.play(example("hit"), { x: 0, y: 0, now: 0 }));
  assert.deepEqual(plays, [true, true, true, false, false]);
  const { context, clear } = standIn();
  stage.draw(context, 0.2);
  assert.ok(clear.length > 0 && Math.min(...clear) < 1);
  stage.draw(context, 1);
  assert.equal(stage.running, 0);
  assert.throws(() => new EffectStage({ textures: {} }).play(example("hit"),
    { x: 0, y: 0, now: 0 }), /no picture for the texture spark/);
});

// ---- The rules ----------------------------------------------------------------------------

const failing = (effect) => judge(effect, measure(effect))
  .filter(({ problems }) => problems.length > 0).map(({ check }) => check);

test("the five examples pass every rule", () => {
  const names = readdirSync(EXAMPLES);
  assert.equal(names.length, 5);
  for (const name of names) assert.deepEqual(failing(example(name.replace(".json", ""))), [], name);
});

const FAULTS = {
  rate: ["dust", (effect) => { Object.assign(effect.layers[0], { count: 50, over: 0.1 }); }],
  life: ["explosion", (effect) => { layer(effect, "smoke").life = [1, 21]; }],
  emitters: ["hit", (effect) => {
    for (const name of ["a", "b", "c"]) effect.layers.push({ ...layer(effect, "sparks"), name });
  }],
  particles: ["hit", (effect) => { layer(effect, "sparks").count = 40; }],
  overdraw: ["hit", (effect) => { layer(effect, "shadow").size = [[0, 30], [1, 30]]; }],
  colors: ["pickup", (effect) => { effect.palette.spare = "#112233"; }],
  early: ["explosion", (effect) => { layer(effect, "fire").at = 1.3; }],
  main: ["pickup", (effect) => { layer(effect, "ring").at = 0.2; }],
  fade: ["slash", (effect) => { layer(effect, "wake").alpha = [[0, 1], [1, 1]]; }],
  cleanup: ["dust", (effect) => { effect.duration = 0.4; }],
  flat: ["explosion", (effect) => { layer(effect, "ring").texture = "slash"; }],
  flashes: ["explosion", (effect) => { delete layer(effect, "flash").flash; }],
  red: ["explosion", (effect) => {
    effect.palette.core = "#FF1010";
  }],
  "light-ground": ["slash", (effect) => { layer(effect, "wake").blend = "add"; }],
  low: ["slash", (effect) => { layer(effect, "blade").low = 0; }],
  allow: ["hit", (effect) => { effect.allow = { flashes: "the player likes it" }; }],
};

test("every rule has a planted fault", () => {
  const rules = judge(example("hit"), measure(example("hit"))).map(({ check }) => check);
  assert.deepEqual(rules.sort(), Object.keys(FAULTS).sort());
});

for (const [check, [name, plant]] of Object.entries(FAULTS)) {
  test(`the rule "${check}" finds its fault`, () => {
    const effect = example(name);
    plant(effect);
    assert.ok(failing(effect).includes(check), failing(effect).join(", "));
  });
}

test("flicker is found in every form", () => {
  const messages = (effect) => judge(effect, measure(effect))
    .find(({ check }) => check === "flashes").problems.join("\n");
  const strobe = example("explosion");
  layer(strobe, "flash").alpha = [[0, 1], [0.2, 0], [0.4, 1], [0.6, 0], [0.8, 1], [1, 0]];
  assert.match(messages(strobe), /flash flickers/);
  const second = example("explosion");
  second.layers.push({ ...layer(second, "flash"), name: "again", at: 0.2 });
  assert.match(messages(second), /different moments/);
  const often = example("hit");
  layer(often, "star").flash = true;
  assert.match(messages(often), /main shape and a flash/);
  const pulse = example("explosion");
  pulse.layers = [{ ...layer(pulse, "fire"), life: [1, 1], count: 1,
    alpha: Array.from({ length: 19 }, (_, index) => [index / 18, index % 2]) }];
  assert.match(messages(pulse), /up and down 8 times in a second/);
});

test("a large light that comes back more than three times a second counts as flashing", () => {
  const effect = example("dust");
  Object.assign(layer(effect, "puffs"), { size: [[0, 14], [1, 14]], life: [0.21, 0.21] });
  effect.repeat = 3;
  assert.ok(!failing(effect).includes("flashes"));
  effect.repeat = 4;
  assert.ok(failing(effect).includes("flashes"));
});

test("less obvious faults are found too", () => {
  const cases = [
    ["main", "hit", (effect) => { layer(effect, "star").alpha = [[0, 0], [1, 0]]; }],
    ["main", "hit", (effect) => { layer(effect, "star").size = [[0, 0.5], [1, 0]]; }],
    ["light-ground", "slash", (effect) => { layer(effect, "wake").low = 0; }],
    ["light-ground", "slash", (effect) => { layer(effect, "wake").size = [[0, 1], [1, 1]]; }],
    ["low", "explosion", (effect) => { for (const one of effect.layers) one.low = one.count; }],
    ["rate", "dust", ({ layers }) => {
      Object.assign(layers[0], { count: 60, low: 60, over: 0.5 });
    }],
  ];
  for (const [check, name, plant] of cases) {
    const effect = example(name);
    plant(effect);
    assert.ok(failing(effect).includes(check), `${check}: ${plant}`);
  }
});

test("a starting value can be allowed with a reason, and the report says so", () => {
  const effect = example("hit");
  layer(effect, "sparks").count = 20;
  effect.allow = { particles: "one boss only" };
  assert.deepEqual(failing(effect), []);
  const { stdout, status } = run("effect-check.mjs", saved("allowed.json", effect));
  assert.equal(status, 0);
  assert.match(stdout, /allowed, particles: .*one boss only/);
});

// ---- The scripts --------------------------------------------------------------------------

test("textures are written once, the same each time, and checked", () => {
  const folder = join(HERE, "bilder 1");
  const made = run("make-textures.mjs", folder);
  assert.equal(made.status, 0, made.stdout);
  const sums = () => readdirSync(folder).sort().map((name) =>
    createHash("sha256").update(readFileSync(join(folder, name))).digest("hex"));
  const first = sums();
  assert.equal(first.length, 6);
  const again = run("make-textures.mjs", folder);
  assert.equal(again.status, 2);
  assert.match(again.stdout, /--force/);
  assert.equal(run("make-textures.mjs", folder, "--force").status, 0);
  assert.deepEqual(sums(), first);
  const checked = run("effect-check.mjs", join(EXAMPLES, "explosion.json"), "--textures", folder);
  assert.match(checked.first, /^PASS {2}effect-check {2}20\/20$/);
  rmSync(join(folder, "smoke.png"));
  const missing = run("effect-check.mjs", join(EXAMPLES, "explosion.json"), "--textures", folder);
  assert.equal(missing.status, 1);
  assert.match(missing.stdout, /smoke\.png is not there/);
  assert.match(run("make-textures.mjs", folder, "--only", "fog").stdout, /no shape "fog"/);
});

test("a broken description stops the run and says where", () => {
  const broken = example("hit");
  delete layer(broken, "sparks").job;
  layer(broken, "star").colour = "core";
  broken.repaet = 2;
  const { stdout, status, first } = run("effect-check.mjs", saved("broken.json", broken));
  assert.equal(status, 2);
  assert.match(first, /^NOT RUN/);
  assert.match(stdout, /sparks: "job" needs/);
  assert.match(stdout, /star: nobody reads "colour"/);
  assert.match(stdout, /^nobody reads "repaet"/m);
  assert.equal(run("effect-check.mjs", saved("text.json", "{ no")).status, 2);
  assert.equal(run("effect-check.mjs").status, 2);
});

test("the report replaces its own old one and nothing else", () => {
  const report = join(HERE, "check-result.json");
  const dust = join(EXAMPLES, "dust.json");
  assert.equal(run("effect-check.mjs", dust, "--json", report).status, 0);
  assert.equal(JSON.parse(readFileSync(report, "utf8")).verdict, "PASS");
  assert.equal(run("effect-check.mjs", dust, "--json", report).status, 0);
  const other = saved("mine.json", { tool: "mine" });
  assert.equal(run("effect-check.mjs", dust, "--json", other).status, 2);
  assert.deepEqual(JSON.parse(readFileSync(other, "utf8")), { tool: "mine" });
});

test("the page holds everything it needs", () => {
  const out = join(HERE, "seite.html");
  const effect = example("dust");
  effect.role = "Dust. </script><b>";
  layer(effect, "puffs").grid = 4; // named, but the one the script draws
  const built = run("preview.mjs", saved("dust.json", effect), "--out", out);
  assert.equal(built.status, 0, built.stdout);
  const page = readFileSync(out, "utf8");
  assert.ok(!page.includes('"DATA"') && !page.includes("</script><b>"));
  assert.ok(!/from "\.\//.test(page));
  assert.equal(run("preview.mjs", saved("dust.json", effect), "--out", out).status, 2);
});

test("the scripts also start through a link", { skip: process.platform === "win32" }, () => {
  const link = join(HERE, "link.mjs");
  symlinkSync(here("effect-check.mjs"), link);
  const { stdout } = spawnSync(process.execPath, [link], { encoding: "utf8" });
  assert.ok(existsSync(link));
  assert.match(stdout, /^NOT RUN/);
});
