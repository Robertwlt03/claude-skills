// Checks the PNG and WAV readers and every measure against values known in advance.
//
// Start:  node --test measures.test.mjs
// Needs:  Node 22 or later. Writes nothing.
import assert from "node:assert/strict";
import { test } from "node:test";

import { coarsePartOf, colorDistance, lightnessGap, outlineOf, overlapOf, pixelSizeOf, seamOf,
  shapeOf } from "./pictures.mjs";
import { readPng } from "./png.mjs";
import { flatTops, loudnessOf, readWav, seamOfLoop, silenceOf, truePeakOf, weighting }
  from "./sounds.mjs";
import { draw, pngOf, sine, wavOf } from "./test-files.mjs";

const near = (value, wanted, slack) => assert.ok(Math.abs(value - wanted) <= slack,
  `${value} is not ${wanted} +/- ${slack}`);
const heard = (options) => readWav(wavOf(options));

test("reads all five row filters", () => {
  // The same row 10 20 30 | 40 50 60 each time, written once with every filter.
  const plain = [10, 20, 30, 40, 50, 60];
  const rows = [[0, ...plain], [1, 10, 20, 30, 30, 30, 30], [2, 0, 0, 0, 0, 0, 0],
    [3, 5, 10, 15, 15, 15, 15], [4, 0, 0, 0, 0, 0, 0]];
  const { rgba } = readPng(pngOf({ width: 2, height: 5, type: 2, rows }));
  for (let y = 0; y < 5; y += 1) {
    assert.deepEqual([...rgba.subarray(y * 8, y * 8 + 8)], [10, 20, 30, 255, 40, 50, 60, 255]);
  }
});

test("reads palettes with a clear color, few bits and sixteen bits", () => {
  const indexed = readPng(pngOf({ width: 3, height: 1, bits: 2, type: 3, rows: [[0, 0b00011000]],
    extra: [["PLTE", [1, 2, 3, 4, 5, 6, 7, 8, 9]], ["tRNS", [0]]] }));
  assert.deepEqual([...indexed.rgba], [1, 2, 3, 0, 4, 5, 6, 255, 7, 8, 9, 255]);
  const gray = readPng(pngOf({ width: 2, height: 1, bits: 1, type: 0, rows: [[0, 0b01000000]] }));
  assert.deepEqual([...gray.rgba], [0, 0, 0, 255, 255, 255, 255, 255]);
  const deep = readPng(pngOf({ width: 1, height: 1, bits: 16, type: 4,
    rows: [[0, 200, 9, 100, 9]] }));
  assert.deepEqual([...deep.rgba], [200, 200, 200, 100]);
});

test("refuses what it would misread", () => {
  assert.throws(() => readPng(Buffer.from("GIF89a, not a PNG")), /not a PNG/);
  assert.throws(() => readPng(pngOf({ width: 1, height: 1, rows: [[0]], interlaced: 1 })),
    /interlaced/);
  assert.throws(() => readPng(pngOf({ width: 2, height: 9, rows: [[0, 1]] })), /too little/);
  assert.throws(() => readPng(pngOf({ width: 2e4, height: 2e4, rows: [[0]] })), /too large/);
  assert.throws(() => readWav(Buffer.from("OggS, not a WAV at all")), /not a WAV/);
});

test("color distance matches the published test pairs", () => {
  for (const [one, two, wanted] of [
    [[50, 2.6772, -79.7751], [50, 0, -82.7485], 2.0425],
    [[50, 2.5, 0], [73, 25, -18], 27.1492],
    [[50, 2.49, -0.001], [50, -2.49, 0.0009], 7.1792],
    [[60.2574, -34.0099, 36.2677], [60.4626, -34.1751, 39.4387], 1.2644],
    [[2.0776, 0.0795, -1.135], [0.9033, -0.0636, -0.5514], 0.9082],
  ]) near(colorDistance(one, two), wanted, 0.0001);
});

test("outline width is right on straight, round and broken edges", () => {
  const square = (line) => readPng(draw(40, 40, (x, y) => {
    const edge = Math.min(x - 4, y - 4, 35 - x, 35 - y);
    if (edge < 0) return null;
    return edge < line ? "#16130f" : "#ffcc00";
  }));
  assert.equal(outlineOf(square(1), "#16130f").width, 1);
  assert.equal(outlineOf(square(3), "#16130f").width, 3);
  const disc = readPng(draw(96, 96, (x, y) => {
    const far = Math.hypot(x - 47.5, y - 47.5);
    if (far > 40) return null;
    return far > 36 ? "#16130f" : "#ffcc00";
  }));
  near(outlineOf(disc, "#16130f").width, 4, 0.5);
  const broken = readPng(draw(40, 40, (x, y) => (x < 4 || x > 35 || y < 4 || y > 35 ? null
    : x === 4 ? "#16130f" : "#ffcc00")));
  assert.ok(outlineOf(broken, "#16130f").gaps > 0.6);
});

test("finds enlarged pixels, and says nothing about a flat tile", () => {
  const noise = (x, y) => ["#102030", "#a0b0c0", "#ff8800"][(x * 7 + y * 5 + x * y) % 3];
  assert.equal(pixelSizeOf(readPng(draw(16, 16, noise))), 1);
  assert.equal(pixelSizeOf(readPng(draw(32, 32, (x, y) => noise(x >> 1, y >> 1)))), 2);
  assert.equal(pixelSizeOf(readPng(draw(16, 16, () => "#102030"))), 0);
});

test("a thin outline that climbs in steps is closed, one with a hole is not", () => {
  // A diamond: its outline touches itself only at the corners, as pixel art is drawn.
  const diamond = (hole) => readPng(draw(20, 20, (x, y) => {
    const far = Math.abs(x - 10) + Math.abs(y - 10);
    if (far > 8) return null;
    return far === 8 && !(hole && y < 10) ? "#16130f" : "#ffcc00";
  }));
  assert.equal(outlineOf(diamond(false), "#16130f").gaps, 0);
  assert.ok(outlineOf(diamond(true), "#16130f").gaps > 0.3);
});

test("finds a part with larger pixels beside fine ones", () => {
  const noise = (x, y) => ["#102030", "#a0b0c0", "#ff8800"][(x * 7 + y * 5 + x * y) % 3];
  for (const size of [2, 3, 4]) {
    const mixed = readPng(draw(96, 64, (x, y) => (x < 48 ? noise(x, y)
      : noise(Math.floor(x / size), Math.floor(y / size)))));
    assert.equal(coarsePartOf(mixed)?.size, size);
    assert.ok(coarsePartOf(mixed).x >= 36, "the place is in the coarse half");
  }
  assert.equal(coarsePartOf(readPng(draw(96, 64, noise))), null);
  const even = readPng(draw(96, 64, (x, y) => noise(x >> 1, y >> 1)));
  assert.equal(coarsePartOf(even, 2), null);
});

test("a tile seam stands out from the steps inside", () => {
  const shade = (value) => [value, value, value, 255];
  const wave = (x) => Math.round(128 + 60 * Math.sin(x * Math.PI / 16));
  const round = readPng(draw(32, 8, (x) => shade(wave(x))));
  const ramp = readPng(draw(32, 8, (x) => shade(x * 8)));
  const { seam, inside } = seamOf(round, "x");
  assert.ok(seam <= inside * 1.2);
  assert.ok(seamOf(ramp, "x").seam > seamOf(ramp, "x").inside * 10);
});

test("shapes are compared without size and color", () => {
  const disc = (size, color) => shapeOf(readPng(draw(size, size, (x, y) =>
    (Math.hypot(x - size / 2 + 0.5, y - size / 2 + 0.5) < size / 2 ? color : null))));
  const bar = shapeOf(readPng(draw(32, 32, (x) => (x > 12 && x < 19 ? "#00ff00" : null))));
  assert.ok(overlapOf(disc(32, "#ff0000"), disc(64, "#0000ff")) > 0.9);
  assert.ok(overlapOf(disc(32, "#ff0000"), bar) < 0.5);
});

test("the weighting filters equal the standard's table at 48 kHz", () => {
  const [shelf, pass] = weighting(48000);
  for (const [found, table] of [
    [shelf.b, [1.53512485958697, -2.69169618940638, 1.19839281085285]],
    [shelf.a, [-1.69065929318241, 0.73248077421585]],
    [pass.a, [-1.99004745483398, 0.99007225036621]],
  ]) table.forEach((value, i) => near(found[i], value, 1e-6));
});

test("a full-scale sine of 997 Hz in one channel reads -3.01 LUFS at every rate", () => {
  for (const rate of [22050, 44100, 48000, 96000]) {
    near(loudnessOf(heard({ seconds: 3, rate, wave: sine(997, 1) })).integrated, -3.01, 0.1);
  }
  near(loudnessOf(heard({ seconds: 3, channels: 2, wave: sine(997, 0.1) })).integrated, -20, 0.1);
});

test("silence between sounds does not lower the loudness", () => {
  const gaps = heard({ seconds: 8, wave: (t) => (t % 4 < 2 ? sine(997, 0.1)(t) : 0) });
  near(loudnessOf(gaps).integrated, -23.01, 0.6);
  near(loudnessOf(heard({ seconds: 0.1, wave: sine(997, 1) })).loudest, -3.01 - 6.02, 0.2);
});

test("the true peak lies above the samples", () => {
  const between = heard({ seconds: 0.1, wave: (t) =>
    0.9 * Math.sin(2 * Math.PI * 12000 * t + Math.PI / 4) });
  near(Math.max(...between.tracks[0]), 0.636, 0.01);
  near(truePeakOf(between), 20 * Math.log10(0.9), 0.3);
});

test("clipping, silence and loop seams", () => {
  const clipped = flatTops(heard({ seconds: 0.2, wave: sine(440, 1.5) }));
  assert.ok(clipped.atFullScale && clipped.runs > 50);
  assert.equal(flatTops(heard({ seconds: 0.2, wave: sine(440, 0.5) })).runs, 0);
  for (const size of [0.1, 1]) {
    assert.equal(flatTops(heard({ seconds: 0.5, wave: sine(35, size) })).runs, 0);
  }
  const late = heard({ seconds: 0.5, wave: (t) => (t < 0.1 ? 0 : sine(440, 0.5)(t)) });
  near(silenceOf(late).start, 100, 1);
  const whole = seamOfLoop(heard({ seconds: 1, wave: sine(440, 0.5) }));
  assert.ok(whole.jump < 1.1 && whole.kink < 1.1);
  const cut = seamOfLoop(heard({ seconds: 1.0006, wave: sine(440, 0.5) }));
  assert.ok(cut.jump > 1.5);
  // Ends on zero, but the wave turns around there: no jump, still a tick.
  const turned = seamOfLoop(heard({ seconds: 1 + 1 / 880, wave: sine(440, 0.5) }));
  assert.ok(turned.jump < 1.5 && turned.kink > 2);
});

test("a bright key with a dark outline stands out, a dark one does not", () => {
  const key = (fill) => readPng(draw(8, 8, (x, y) => {
    if (x < 2 || x > 5) return null;
    return x === 2 || x === 5 || y === 0 || y === 7 ? "#16130f" : fill;
  }));
  const ground = [25, 25, 26];
  assert.ok(lightnessGap(key("#ffc53d"), ground).gap > 50);
  assert.ok(lightnessGap(key("#3b3a4f"), ground).gap < 25);
});
