// Repairs a generated or enlarged picture so that it fits a group of the style sheet: takes away an
// even background color and its fringe, finds the true pixels of fake pixel art, maps them to the
// palette, cuts a sheet into single pictures and sets all of them on one ground line. It cannot
// repair a wrong shape. The original is only read.
//
// Start:  node clean-picture.mjs <style.json> <picture.png> --as <sprites/name.png>
//           [--key auto|none|#00ff00] [--pitch 10.8] [--cells 4x1] [--keep-height]
//           [--ffmpeg <program>] [--force] [--out <folder>]
// Needs:  Node 22 or later, no packages, no network.
//         --as           where the result goes, counted from the folder of the style sheet; the
//                        group with that path decides which steps run
//         --key          the background color; auto takes it from the border of the picture
//         --pitch        width of one drawn pixel, when the script finds none or a wrong one
//         --cells        columns x rows of a sheet; gives name_1.png, name_2.png and so on
//         --keep-height  a sheet of a jump: pictures keep their height above the ground
//         --ffmpeg       an installed ffmpeg that reads JPG or WebP
// Writes: the new pictures, never over a file without --force; check-result.json and check.log into
//         --out (default: checks/clean). Exit 0 fits the style, 1 a finding is left, 2 not run.
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { gridOf } from "./grid.mjs";
import { colorDistance, hexOf, labOf, median, rgbOf } from "./pictures.mjs";
import { blank, paletteOf } from "./pixel-maps.mjs";
import { readPng } from "./png.mjs";
import { clearResult, matches, parseArguments, report, sameName, startIf } from "./shared.mjs";
import { decoded, inspect, loadStyle } from "./style.mjs";
import { encodePng } from "./write.mjs";

const NEAR_KEY = 14; // color distance up to which a pixel belongs to the background
const STRONG_KEY = 50; // a key this colorful is nowhere part of a figure, so holes go too
const NEXT = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const AROUND = [...NEXT, [1, 1], [1, -1], [-1, 1], [-1, -1]];

const rgbAt = ({ rgba }, i) => rgba.subarray(i * 4, i * 4 + 3);
const copyOf = ({ width, height, rgba }) => ({ width, height, rgba: Uint8Array.from(rgba) });

/** Color distance to one color; equal pixels are calculated once. */
function distanceTo(rgb) {
  const [lab, known] = [labOf(...rgb), new Map()];
  return ([r, g, b]) => {
    const key = (r << 16) | (g << 8) | b;
    if (!known.has(key)) known.set(key, colorDistance(labOf(r, g, b), lab));
    return known.get(key);
  };
}

/** The even color along the border, or an error that says what to do. */
function borderColor(picture) {
  const { width, height } = picture;
  const border = [];
  for (let i = 0; i < width * height; i += 1) {
    const [x, y] = [i % width, Math.floor(i / width)];
    if (x < 2 || y < 2 || x >= width - 2 || y >= height - 2) border.push(rgbAt(picture, i));
  }
  const key = [0, 1, 2].map((c) => median(border.map((rgb) => rgb[c])));
  const away = distanceTo(key);
  const share = border.filter((rgb) => away(rgb) <= NEAR_KEY).length / border.length;
  if (share < 0.6) throw new Error("the border has no even color: name it with --key, or none");
  return key;
}

/** Goes from the border inward over everything `open` allows. */
function flood({ width, height }, open) {
  const seen = new Uint8Array(width * height);
  const visit = (x, y) => {
    const i = y * width + x;
    if (x < 0 || y < 0 || x >= width || y >= height || seen[i] || !open(i)) return;
    seen[i] = 1;
    queue.push(i);
  };
  const queue = [];
  for (let x = 0; x < width; x += 1) [0, height - 1].forEach((y) => visit(x, y));
  for (let y = 0; y < height; y += 1) [0, width - 1].forEach((x) => visit(x, y));
  while (queue.length) {
    const i = queue.pop();
    for (const [dx, dy] of NEXT) visit((i % width) + dx, Math.floor(i / width) + dy);
  }
  return seen;
}

/** Makes the background clear. Gives the picture, the key, and how much of it stays inside. */
export function removeKey(picture, wanted = "auto") {
  const cut = copyOf(picture);
  const clear = cut.rgba.some((value, i) => i % 4 === 3 && value < 128);
  if (wanted === "none" || (wanted === "auto" && clear)) return { cut, key: null, left: 0 };
  const key = wanted === "auto" ? borderColor(picture) : rgbOf(wanted);
  const away = distanceTo(key);
  const isKey = (i) => away(rgbAt(picture, i)) <= NEAR_KEY;
  const [, a, b] = labOf(...key);
  const strong = Math.hypot(a, b) > STRONG_KEY;
  const outside = flood(picture, isKey);
  let left = 0;
  for (let i = 0; i < outside.length; i += 1) {
    if (outside[i] || (strong && isKey(i))) cut.rgba.fill(0, i * 4, i * 4 + 4);
    else if (isKey(i)) left += 1;
  }
  return { cut, key, left };
}

/** The mean color of solid pixels a little further inside, or null. */
function insideColor({ width, height, rgba }, x, y, isEdge) {
  const found = [];
  for (let i = 0; i < 49; i += 1) {
    const [nx, ny] = [x + (i % 7) - 3, y + Math.floor(i / 7) - 3];
    const at = ny * width + nx;
    const outside = nx < 0 || ny < 0 || nx >= width || ny >= height;
    if (outside || isEdge[at] || !rgba[at * 4 + 3]) continue;
    found.push([Math.hypot(nx - x, ny - y), at]);
  }
  const near = found.sort((one, two) => one[0] - two[0]).slice(0, 3);
  return near.length ? [0, 1, 2].map((c) =>
    near.reduce((sum, [, at]) => sum + rgba[at * 4 + c], 0) / near.length) : null;
}

/**
 * Takes the key color out of the rim: a pixel between key and figure gets the color of the figure
 * and becomes as clear as its share of the key.
 */
export function cleanFringe(picture, key) {
  const { width, height, rgba } = picture;
  const clear = (x, y) => x >= 0 && y >= 0 && x < width && y < height
    && !rgba[(y * width + x) * 4 + 3];
  const isEdge = Uint8Array.from({ length: width * height }, (_, i) => {
    const [x, y] = [i % width, Math.floor(i / width)];
    return Number(rgba[i * 4 + 3] > 0 && AROUND.some(([dx, dy]) =>
      clear(x + dx, y + dy) || clear(x + dx * 2, y + dy * 2)));
  });
  const done = copyOf(picture);
  isEdge.forEach((edge, i) => {
    const figure = edge && insideColor(picture, i % width, Math.floor(i / width), isEdge);
    if (!figure) return;
    const line = figure.map((value, c) => value - key[c]);
    const length = line.reduce((sum, value) => sum + value ** 2, 0);
    const along = line.reduce((sum, value, c) => sum + value * (rgba[i * 4 + c] - key[c]), 0);
    const share = Math.max(0, Math.min(1, along / Math.max(1, length)));
    if (share > 0.95) return;
    done.rgba.set([...figure.map(Math.round), Math.round(share * 255)], i * 4);
  });
  return done;
}

/** One pixel per cell of the grid: what most of its middle shows, in colors of the palette. */
export function sampleGrid({ width, rgba }, { x: across, y: down }, colorOf) {
  const small = blank(across.length - 1, down.length - 1);
  const middle = (from, to) => {
    const rim = (to - from) * 0.22;
    const first = Math.round(from + rim);
    return [first, Math.max(first + 1, Math.round(to - rim))];
  };
  const vote = (cell) => {
    const [[x1, x2], [y1, y2]] = [middle(across[cell % small.width],
      across[(cell % small.width) + 1]), middle(down[Math.floor(cell / small.width)],
      down[Math.floor(cell / small.width) + 1])];
    const counts = new Map();
    for (let i = 0; i < (x2 - x1) * (y2 - y1); i += 1) {
      const at = ((y1 + Math.floor(i / (x2 - x1))) * width + x1 + (i % (x2 - x1))) * 4;
      const name = rgba[at + 3] < 128 ? "" : colorOf(hexOf(...rgba.subarray(at, at + 3)));
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    return [...counts].reduce((best, next) => (next[1] > best[1] ? next : best))[0];
  };
  for (let cell = 0; cell < small.width * small.height; cell += 1) {
    const hex = vote(cell);
    if (hex) small.rgba.set([...rgbOf(hex), 255], cell * 4);
  }
  return small;
}

/** Share of the picture that looks like its new pixels: a wrong grid cuts through the drawing. */
export function agreement({ width, height, rgba }, small, { x: across, y: down }, colorOf) {
  const cellOf = (lines, length) => {
    const cells = new Uint16Array(length);
    lines.slice(0, -1).forEach((line, n) => cells.fill(n, Math.round(line)));
    return cells;
  };
  const [columns, rows] = [cellOf(across, width), cellOf(down, height)];
  let same = 0;
  for (let i = 0; i < width * height; i += 1) {
    const cell = (rows[Math.floor(i / width)] * small.width + columns[i % width]) * 4;
    const [solid, wanted] = [rgba[i * 4 + 3] >= 128, small.rgba[cell + 3] > 0];
    if (solid !== wanted) continue;
    same += Number(!solid || colorOf(hexOf(...rgba.subarray(i * 4, i * 4 + 3)))
      === hexOf(...small.rgba.subarray(cell, cell + 3)));
  }
  return same / (width * height);
}

/** Clears single pixels that touch nothing; gives how many there were. */
export function dropSpecks({ width, height, rgba }) {
  const solid = (x, y) => x >= 0 && y >= 0 && x < width && y < height
    && rgba[(y * width + x) * 4 + 3] > 0;
  const lonely = [];
  for (let i = 0; i < width * height; i += 1) {
    const [x, y] = [i % width, Math.floor(i / width)];
    if (solid(x, y) && !AROUND.some(([dx, dy]) => solid(x + dx, y + dy))) lonely.push(i);
  }
  for (const i of lonely) rgba.fill(0, i * 4, i * 4 + 4);
  return lonely.length;
}

function crop({ width, rgba }, left, top, right, bottom) {
  const part = blank(right - left, bottom - top);
  for (let y = top; y < bottom; y += 1) {
    part.rgba.set(rgba.subarray((y * width + left) * 4, (y * width + right) * 4),
      (y - top) * part.width * 4);
  }
  return part;
}

/** The smallest box around everything visible, or null for an empty picture. */
export function boxOf({ width, height, rgba }) {
  let [left, top, right, bottom] = [width, height, 0, 0];
  for (let i = 0; i < width * height; i += 1) {
    if (rgba[i * 4 + 3] < 8) continue;
    const [x, y] = [i % width, Math.floor(i / width)];
    [left, right] = [Math.min(left, x), Math.max(right, x + 1)];
    [top, bottom] = [Math.min(top, y), Math.max(bottom, y + 1)];
  }
  return right ? { left, top, right, bottom } : null;
}

/** Cuts at the clear line nearest to each expected cut. A figure across the cut is an error. */
function cutsOf(picture, parts, way) {
  const long = way === "x" ? picture.width : picture.height;
  const other = way === "x" ? picture.height : picture.width;
  const isClear = (a) => Array.from({ length: other }, (_, c) => (way === "x"
    ? c * picture.width + a : a * picture.width + c)).every((i) => picture.rgba[i * 4 + 3] < 8);
  const inner = Array.from({ length: parts - 1 }, (_, i) => {
    const wanted = Math.round((long * (i + 1)) / parts);
    for (let off = 0; off <= long / parts / 4; off += 1) {
      if (isClear(wanted + off)) return wanted + off;
      if (isClear(wanted - off)) return wanted - off;
    }
    throw new Error(`a figure lies across the cut at ${wanted} of ${long} in ${way}: `
      + "check --cells, or leave more room between the figures");
  });
  return [0, ...inner, long];
}

/** The single pictures of a sheet, row by row, each cut to what is visible. */
export function slicesOf(picture, [columns, rows]) {
  const down = cutsOf(picture, rows, "y");
  return down.slice(1).flatMap((bottom, row) => {
    const strip = crop(picture, 0, down[row], picture.width, bottom);
    const ground = boxOf(strip)?.bottom ?? 0;
    const across = cutsOf(strip, columns, "x");
    return across.slice(1).map((right, column) => {
      const part = crop(strip, across[column], 0, right, strip.height);
      const box = boxOf(part);
      if (!box) throw new Error(`picture ${row * columns + column + 1} of the sheet is empty`);
      return { lift: ground - box.bottom,
        part: crop(part, box.left, box.top, box.right, box.bottom) };
    });
  });
}

/** Smaller by averaging, for painted pictures only; clear pixels give no color. */
function shrink({ width, height, rgba }, scale) {
  const small = blank(Math.max(1, Math.round(width * scale)), Math.max(1,
    Math.round(height * scale)));
  const mean = (x, y) => {
    const sum = [0, 0, 0, 0];
    const [x1, y1] = [Math.floor(x / scale), Math.floor(y / scale)];
    const [x2, y2] = [Math.min(width, Math.max(x1 + 1, Math.floor((x + 1) / scale))),
      Math.min(height, Math.max(y1 + 1, Math.floor((y + 1) / scale)))];
    const count = (x2 - x1) * (y2 - y1);
    for (let i = 0; i < count; i += 1) {
      const at = ((y1 + Math.floor(i / (x2 - x1))) * width + x1 + (i % (x2 - x1))) * 4;
      for (let c = 0; c < 3; c += 1) sum[c] += rgba[at + c] * rgba[at + 3];
      sum[3] += rgba[at + 3];
    }
    return [...sum.slice(0, 3).map((value) => value / (sum[3] || 1)), sum[3] / (count || 1)];
  };
  for (let i = 0; i < small.width * small.height; i += 1) {
    small.rgba.set(mean(i % small.width, Math.floor(i / small.width)).map(Math.round), i * 4);
  }
  return small;
}

/** The canvas of the group that holds the largest slice. */
function canvasFor(slices, group) {
  const wide = Math.max(...slices.map(({ part }) => part.width));
  const high = Math.max(...slices.map(({ part, lift }) => part.height + lift));
  const sizes = (group.sizes ?? []).toSorted((a, b) => a[0] * a[1] - b[0] * b[1]);
  const step = group.multipleOf ?? 1;
  const fitting = group.sizes ? sizes.find(([w, h]) => w >= wide && h >= high)
    : [Math.ceil(wide / step) * step, Math.ceil(high / step) * step];
  return { wide, high, largest: sizes.at(-1), fitting };
}

/** Every slice on an equal canvas, in the middle, its feet on the last line. */
function place({ part, lift }, [width, height]) {
  const canvas = blank(width, height);
  const [left, top] = [Math.floor((width - part.width) / 2), height - lift - part.height];
  for (let y = 0; y < part.height; y += 1) {
    canvas.rgba.set(part.rgba.subarray(y * part.width * 4, (y + 1) * part.width * 4),
      ((top + y) * width + left) * 4);
  }
  return canvas;
}

/** Runs the steps the group asks for and gives the finished pictures with what was done. */
export function cleanPicture(picture, group, palette, { key = "auto", pitch = null, cells = [1, 1],
  keepHeight = false } = {}) {
  const [said, doubts] = [[], []];
  const colorOf = paletteOf(palette);
  const { cut, key: used, left } = removeKey(picture, key);
  said.push(used ? `background ${hexOf(...used)} removed` : "no background color removed");
  if (left) {
    said.push(`${left} pixels of that color stay inside the figure: a hole or a highlight?`);
  }
  const box = boxOf(cut);
  if (!box) throw new Error("nothing is left after the background: check --key");
  let ready = cut;
  if (group.pixelSize) {
    const tight = crop(cut, box.left, box.top, box.right, box.bottom);
    const grid = gridOf(tight, pitch);
    ready = sampleGrid(tight, grid, group.colors === "exact" ? colorOf : (hex) => hex);
    said.push(`one drawn pixel was ${grid.pitch.toFixed(2)} wide, now `
      + `${ready.width}x${ready.height}`);
    const alike = agreement(tight, ready, grid, colorOf);
    said.push(`${Math.round(alike * 100)} % of the source shows the color of its new pixel`);
    if (!pitch && (grid.pitch < 5 || alike < 0.85)) {
      doubts.push("the pixel grid is uncertain: compare by eye, or name the width with --pitch");
    }
    const specks = dropSpecks(ready);
    if (specks) said.push(`${specks} single pixel(s) without a neighbor cleared`);
  } else if (used) ready = cleanFringe(cut, used);
  let slices = slicesOf(ready, cells).map(({ part, lift }) =>
    ({ part, lift: keepHeight ? lift : 0 }));
  let canvas = canvasFor(slices, group);
  if (!canvas.fitting && !group.pixelSize) {
    const scale = Math.min(canvas.largest[0] / canvas.wide, canvas.largest[1] / canvas.high);
    slices = slices.map(({ part, lift }) => ({ part: shrink(part, scale),
      lift: Math.floor(lift * scale) }));
    canvas = { ...canvas, fitting: canvas.largest };
    said.push(`made smaller to ${Math.round(scale * 100)} %`);
  }
  if (!canvas.fitting) {
    throw new Error(`the figure has ${canvas.wide}x${canvas.high} true pixels, the style allows `
      + `${canvas.largest.join("x")}: pixel art is not shrunk, redraw it or change the style`);
  }
  const pictures = slices.map((slice) => place(slice, canvas.fitting));
  for (const { rgba } of pictures) finishEdges(rgba, group, colorOf);
  return { pictures, said, doubts };
}

/** Hard edges and exact colors also for a painted source, where the group asks for them. */
function finishEdges(rgba, group, colorOf) {
  for (let at = 0; at < rgba.length; at += 4) {
    if (group.alpha === "hard") rgba[at + 3] = rgba[at + 3] < 128 ? 0 : 255;
    if (!rgba[at + 3]) rgba.fill(0, at, at + 4);
    else if (group.colors === "exact") {
      rgba.set(rgbOf(colorOf(hexOf(...rgba.subarray(at, at + 3)))), at);
    }
  }
}

function optionsFrom(flags) {
  const pitch = flags.pitch ? Number(flags.pitch[0]) : null;
  if (pitch !== null && !(pitch >= 1)) throw new Error("--pitch needs a number such as 10.8");
  const cells = /^([1-9]\d?)x([1-9]\d?)$/.exec(flags.cells?.[0] ?? "1x1");
  if (!cells) throw new Error("--cells needs columns x rows, such as 4x1");
  return { key: flags.key?.[0], pitch, cells: [Number(cells[1]), Number(cells[2])],
    keepHeight: flags["keep-height"] };
}

function main(args) {
  const { values, flags } = parseArguments(args, { withValue: ["as", "key", "pitch", "cells",
    "ffmpeg", "out"], plain: ["keep-height", "force"] });
  const [styleFile, source] = values;
  const target = flags.as?.[0];
  if (values.length !== 2 || !/\.png$/i.test(target ?? "")) {
    throw new Error("usage: node clean-picture.mjs <style.json> <picture.png> --as <name.png>"
      + " [--key auto|none|#00ff00] [--pitch 10.8] [--cells 4x1] [--keep-height]"
      + " [--ffmpeg <program>] [--force] [--out <folder>]");
  }
  const options = optionsFrom(flags);
  const style = loadStyle(styleFile);
  const group = style.pictures.find(({ match }) => matches(match, target));
  if (!group || target.split("/").includes("..")) {
    throw new Error(`${target} fits no picture group in ${styleFile}`);
  }
  const count = options.cells[0] * options.cells[1];
  const names = Array.from({ length: count }, (_, i) =>
    (count > 1 ? target.replace(/\.png$/i, `_${i + 1}.png`) : target));
  const there = names.filter((name) => existsSync(join(style.root, name)));
  if (there.some((name) => realpathSync(join(style.root, name)) === realpathSync(source))) {
    throw new Error("the result would replace the original: choose another name");
  }
  const approved = new Set(style.approved.map(sameName));
  const held = there.find((name) => approved.has(sameName(name)));
  if (held) throw new Error(`${held} is approved and stays: choose another name`);
  if (there.length && !flags.force) throw new Error(`${there[0]} exists already, see --force`);
  const out = flags.out?.[0] ?? "checks/clean";
  clearResult(out);
  const bytes = /\.png$/i.test(source) || !flags.ffmpeg ? readFileSync(source)
    : decoded(source, "pictures", flags.ffmpeg[0]);
  const { pictures, said, doubts } = cleanPicture(readPng(bytes), group, style.palette, options);
  pictures.forEach((picture, i) => {
    const file = join(style.root, names[i]);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, encodePng(picture));
  });
  const { entries, failures } = inspect(style, new Set(names));
  return report({ what: "cleaned picture", tool: "clean-picture", total: names.length,
    passed: entries.filter(({ wrong }) => !wrong.length).length,
    failures: failures.filter(({ file }) => names.includes(file)), notRun: doubts,
    notes: [...said, `original kept: ${source}; name it under made_from in the license list`,
      "look at it enlarged beside the original: colors and grid are repaired, no shape is"] }, out);
}

startIf(import.meta.url, "cleaned picture", main);
