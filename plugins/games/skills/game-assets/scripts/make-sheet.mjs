// Joins single frames into one sheet and writes the frame data beside it: place, size, duration
// and order, as a JSON file that PixiJS and Phaser read and other engines can be set up from.
//
// Start:  node make-sheet.mjs <style.json> <frame.png> <frame.png> ... --as <sprites/hero_walk.png>
//           [--name walk] [--ms 100 | --ms 80,80,160] [--columns 4] [--force] [--out <folder>]
//         The order on the command line is the order of play. A frame named twice is stored once.
// Needs:  Node 22 or later, no packages, no network. All frames are PNG files of one size.
//         --name     name of the animation (default: the word after the last _ of --as)
//         --ms       how long a frame stays, one number for all or one for each stored frame
//         --columns  frames in a row (default: one row, up to 2048 pixels wide)
// Writes: the sheet and its .json into the style's folder, check-result.json and check.log into
//         --out (default: checks/sheet). The frames stay as they are; nothing is replaced without
//         --force, an approved file never.
//         Exit 0 passed, 1 findings, 2 not run.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";

import { dataOf } from "./frames.mjs";
import { blank } from "./pixel-maps.mjs";
import { readPng } from "./png.mjs";
import { clearResult, matches, parseArguments, report, sameName, startIf } from "./shared.mjs";
import { inspect, loadStyle } from "./style.mjs";
import { encodePng } from "./write.mjs";

const WIDEST = 2048; // pixels; an own limit, phones and browsers take at least this

/** A shell lists _10 before _2, which would play the frames in the wrong order. */
function refuseAlphabet(files) {
  const numbers = files.map((file) => Number(/(\d+)\.png$/i.exec(file)?.[1]));
  const byName = files.every((file, i) => !i || files[i - 1] < file);
  if (byName && numbers.some((number, i) => number < numbers[i - 1])) {
    throw new Error("the frames stand in the order of the alphabet, with 10 before 2: "
      + "name them one by one in the order of play");
  }
}

/** Gives the sheet and its frame data. `frames` holds [name, picture] in the order of play. */
export function sheetOf(frames, { image, name, columns = null, ms = [100] }) {
  const stored = [...new Map(frames)];
  const [[, { width, height }]] = stored;
  const odd = stored.find(([, picture]) => picture.width !== width || picture.height !== height);
  if (odd) {
    throw new Error(`${odd[0]} has ${odd[1].width}x${odd[1].height}, the first frame `
      + `${width}x${height}`);
  }
  if (ms.length !== 1 && ms.length !== stored.length) {
    throw new Error(`--ms names ${ms.length} durations for ${stored.length} stored frames`);
  }
  const across = Math.min(stored.length, columns ?? Math.max(1, Math.floor(WIDEST / width)));
  const sheet = blank(across * width, Math.ceil(stored.length / across) * height);
  stored.forEach(([, { rgba }], i) => {
    const start = Math.floor(i / across) * height * sheet.width + (i % across) * width;
    for (let y = 0; y < height; y += 1) {
      sheet.rgba.set(rgba.subarray(y * width * 4, (y + 1) * width * 4),
        (start + y * sheet.width) * 4);
    }
  });
  return { sheet, data: dataOf({ image, name, names: stored.map(([frame]) => frame),
    steps: frames.map(([frame]) => frame), width, height, columns: across, ms }) };
}

function optionsFrom(flags, target) {
  const columns = flags.columns ? Number(flags.columns[0]) : null;
  if (columns !== null && !(Number.isInteger(columns) && columns > 0)) {
    throw new Error("--columns needs a whole number such as 4");
  }
  const ms = (flags.ms?.[0] ?? "100").split(",").map(Number);
  if (!ms.every((value) => value > 0 && Number.isFinite(value))) {
    throw new Error("--ms needs milliseconds such as 100 or 80,80,160");
  }
  const image = basename(target);
  return { image, columns, ms,
    name: flags.name?.[0] ?? image.replace(/\.png$/i, "").split("_").at(-1) };
}

/** Stops before the first byte is written when a file is in the way. */
function refuseToReplace(style, targets, force) {
  const there = targets.filter((name) => existsSync(join(style.root, name)));
  const approved = new Set(style.approved.map(sameName));
  const held = there.find((name) => approved.has(sameName(name)));
  if (held) throw new Error(`${held} is approved and stays: choose another name`);
  if (there.length && !force) throw new Error(`${there[0]} exists already, see --force`);
}

function main(args) {
  const { values, flags } = parseArguments(args, { withValue: ["as", "name", "ms", "columns",
    "out"], plain: ["force"] });
  const [styleFile, ...files] = values;
  const target = flags.as?.[0];
  if (files.length < 2 || !/\.png$/i.test(target ?? "")) {
    throw new Error("usage: node make-sheet.mjs <style.json> <frame.png> <frame.png> ..."
      + " --as <name.png> [--name walk] [--ms 100] [--columns 4] [--force] [--out <folder>]");
  }
  refuseAlphabet(files);
  const options = optionsFrom(flags, target);
  const style = loadStyle(styleFile);
  if (!style.pictures.some(({ match }) => matches(match, target))
    || target.split("/").includes("..")) {
    throw new Error(`${target} fits no picture group in ${styleFile}`);
  }
  const names = new Map(files.map((file) => [basename(file), file]));
  const twin = files.find((file) => names.get(basename(file)) !== file);
  if (twin) throw new Error(`two frames are called ${basename(twin)}`);
  const json = target.replace(/\.png$/i, ".json");
  refuseToReplace(style, [target, json], flags.force);
  const out = flags.out?.[0] ?? "checks/sheet";
  clearResult(out);
  const { sheet, data } = sheetOf(files.map((file) =>
    [basename(file), readPng(readFileSync(file))]), options);
  mkdirSync(dirname(join(style.root, target)), { recursive: true });
  writeFileSync(join(style.root, target), encodePng(sheet));
  writeFileSync(join(style.root, json), `${JSON.stringify(data, null, 2)}\n`);
  const { entries, failures } = inspect(style, new Set([target]));
  return report({ what: "sheet", tool: "make-sheet", total: 1,
    passed: entries.filter(({ wrong }) => !wrong.length).length,
    failures: failures.filter(({ file }) => file === target),
    notes: [`${names.size} frame(s) in ${sheet.width}x${sheet.height}, frame data in ${json}`,
      `plays ${options.name}: ${data.animations[options.name].join(", ")}`,
      "the sheet needs its own row in the license list, with the frames under made_from",
      "nobody has seen it move: play it in the engine"] }, out);
}

startIf(import.meta.url, "sheet", main);
