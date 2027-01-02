// Checks drawn animation, picture by picture: equal canvas, feet on one line, loops that close,
// times per picture, and the pictures of the hit and of the moment the player has control again.
//
// Start:  node sprite-check.mjs <folder | sheet.json | sheet.png> [options]
//         folder       pictures named <clip>_<number>.png
//         sheet.json   Aseprite's data file (array or hash) beside its sheet; tags are the clips
//         sheet.png    with --grid 32x32 and --tags idle=1-4 --tags attack=5-10
//         --clips idle,run      clips that must be there
//         --loops idle,run      clips that repeat
//         --planted idle,attack clips whose feet also stay in place sideways
//         --air jump            clips that leave the ground
//         --ms attack=100,50,50 time per picture, once per clip; --fps 10 for the others
//         --hit attack=4        picture of the contact, counted from 1
//         --control attack=6    first picture in which the player has control again
//         --offsets-read        the importer reads the offsets of trimmed pictures
//         --allow foot-line     accept a check, give the reason in your report
//         --json <file> [--force]
// Needs:  Node 22.2 or newer, png.mjs and report.mjs beside it, no packages. Reads the pictures
//         and writes only the report. Exit 0 pass, 1 fail, 2 not run or incomplete.

import { Buffer } from "node:buffer";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, extname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { readPng } from "./png.mjs";
import {
  allowed, clearReport, finish, isMain, list, pairs, positive, start, Tally,
} from "./report.mjs";

const TOOL = "sprite-check";
const SOLID = 128; // alpha from which a pixel counts as drawn
const LIMITS = { // starting values
  foot: 1, // pixels the lowest drawn row may move
  sole: 3, // lowest rows whose middle is the place of the feet
  seam: 2, // times the largest step inside the loop
  shortest: 1000 / 60, // milliseconds; anything less can fall between two refreshes at 60 Hz
};
const CHECKS = ["pictures", "numbers", "canvas", "trim", "empty", "foot-line", "planted", "moves",
  "loop", "times", "hit", "answer", "control"];

// ---- Reading ------------------------------------------------------------------------------

function cut(sheet, { x, y, w, h }, canvas, offset, name) {
  if (x < 0 || y < 0 || x + w > sheet.width || y + h > sheet.height) {
    throw new Error(`${name} lies outside the sheet`);
  }
  if (offset.x < 0 || offset.y < 0 || offset.x + w > canvas.w || offset.y + h > canvas.h) {
    throw new Error(`${name} does not fit into its own canvas`);
  }
  const pixels = Buffer.alloc(canvas.w * canvas.h * 4);
  for (let row = 0; row < h; row += 1) {
    const from = ((y + row) * sheet.width + x) * 4;
    sheet.pixels.copy(pixels, ((offset.y + row) * canvas.w + offset.x) * 4, from, from + w * 4);
  }
  return { name, width: canvas.w, height: canvas.h, pixels };
}

function fromFolder(folder) {
  const clips = new Map();
  const files = readdirSync(folder).filter((name) => extname(name).toLowerCase() === ".png");
  for (const name of files) {
    const [, clip, number] = /^(.*?)[ _.-]*(\d+)\.png$/i.exec(name)
      ?? [null, basename(name, extname(name)), "0"];
    const frame = { name, ...readPng(readFileSync(join(folder, name))), number: Number(number) };
    clips.set(clip, [...(clips.get(clip) ?? []), frame]);
  }
  for (const frames of clips.values()) frames.sort((one, two) => one.number - two.number);
  return clips;
}

// Pictures in the order they are shown; back and forth shows both ends once.
function played(frames, direction = "forward") {
  const back = frames.toReversed();
  if (direction === "reverse") return back;
  if (direction === "pingpong") return [...frames, ...back.slice(1, -1)];
  if (direction === "pingpong_reverse") return [...back, ...frames.slice(1, -1)];
  if (direction !== "forward") throw new Error(`unknown direction ${direction} of a tag`);
  return frames;
}

function fromData(path) {
  const data = JSON.parse(readFileSync(path, "utf8"));
  if (!data?.frames || !data.meta?.image) throw new Error(`${path} is no data file of a sheet`);
  const sheet = readPng(readFileSync(resolve(dirname(path), basename(
    data.meta.image.replaceAll("\\", "/")))));
  const rows = Array.isArray(data.frames) ? data.frames
    : Object.entries(data.frames).map(([filename, row]) => ({ filename, ...row }));
  const frames = rows.map((row, index) => {
    const name = row.filename ?? `picture ${index + 1}`;
    if (row.rotated) throw new Error(`${name} is stored rotated; export without rotation`);
    const canvas = row.sourceSize ?? { w: row.frame.w, h: row.frame.h };
    const offset = row.spriteSourceSize ?? { x: 0, y: 0 };
    const trimmed = row.frame.w !== canvas.w || row.frame.h !== canvas.h;
    return { ...cut(sheet, row.frame, canvas, offset, name), ms: row.duration, trimmed,
      unsaid: trimmed && row.trimmed === false, plainName: name === String(index) };
  });
  const tags = data.meta.frameTags ?? [];
  const named = tags.length > 0 ? tags
    : [{ name: basename(path, extname(path)), from: 0, to: frames.length - 1 }];
  if (new Set(named.map(({ name }) => name)).size < named.length) {
    throw new Error("two tags have the same name");
  }
  return new Map(named.map(({ name, from, to, direction }) => {
    if (!(from >= 0 && to >= from && to < frames.length)) {
      throw new Error(`the tag ${name} names pictures ${from} to ${to} of ${frames.length}`);
    }
    return [name, played(frames.slice(from, to + 1), direction)];
  }));
}

function fromGrid(path, grid, tags) {
  const [, w, h] = (/^(\d+)x(\d+)$/.exec(grid ?? "")
    ?? [null, null, null]).map((part) => part && Number(part));
  if (!w || !h) throw new Error("a sheet without data needs --grid, for example --grid 32x32");
  const sheet = readPng(readFileSync(path));
  if (sheet.width % w || sheet.height % h) {
    throw new Error(`cells of ${w}x${h} do not divide a sheet of ${sheet.width}x${sheet.height}`);
  }
  const wide = sheet.width / w;
  const count = wide * (sheet.height / h);
  const ranges = pairs(tags, (text, whole) => {
    const [, from, to] = /^(\d+)-(\d+)$/.exec(text) ?? [];
    if (!(Number(from) >= 1 && Number(to) >= Number(from) && Number(to) <= count)) {
      throw new Error(`--tags ${whole}: wanted <clip>=<first>-<last> within 1 to ${count}`);
    }
    return [Number(from), Number(to)];
  });
  if (ranges.size === 0) throw new Error("a sheet without data needs --tags, one per clip");
  return new Map([...ranges].map(([clip, [from, to]]) => [clip, Array.from(
    { length: to - from + 1 }, (_, step) => {
      const index = from - 1 + step;
      const spot = { x: (index % wide) * w, y: Math.floor(index / wide) * h, w, h };
      return cut(sheet, spot, { w, h }, { x: 0, y: 0 }, `picture ${index + 1}`);
    })]));
}

function readClips(source, options) {
  if (statSync(source).isDirectory()) return fromFolder(source);
  if (extname(source).toLowerCase() === ".json") return fromData(source);
  return fromGrid(source, options.grid, options.tags);
}

// ---- Measuring ----------------------------------------------------------------------------

const solid = ({ pixels, width }, x, y) => pixels[(y * width + x) * 4 + 3] >= SOLID;

// The lowest drawn row and the middle of what stands on it; null for an empty picture.
export function feet(frame) {
  for (let low = frame.height - 1; low >= 0; low -= 1) {
    const columns = [];
    for (let y = low; y > low - LIMITS.sole && y >= 0; y -= 1) {
      for (let x = 0; x < frame.width; x += 1) if (solid(frame, x, y)) columns.push(x);
    }
    if (columns.some((x) => solid(frame, x, low))) {
      return { row: low, middle: (Math.min(...columns) + Math.max(...columns)) / 2 };
    }
  }
  return null;
}

// Share of the drawn pixels that differ; color under full transparency does not count.
export function difference(one, two) {
  if (one.width !== two.width || one.height !== two.height) return 1;
  let drawn = 0;
  let other = 0;
  for (let at = 0; at < one.pixels.length; at += 4) {
    const clear = [one, two].map(({ pixels }) => pixels[at + 3] === 0);
    if (clear[0] && clear[1]) continue;
    drawn += 1;
    if (clear[0] !== clear[1]
      || one.pixels.compare(two.pixels, at, at + 4, at, at + 4) !== 0) other += 1;
  }
  return drawn ? other / drawn : 0;
}

function mostCommon(values) {
  const counts = new Map();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts].sort((one, two) => two[1] - one[1])[0]?.[0];
}

const numbered = (frames, problem) => frames.flatMap((frame, index) => {
  const text = problem(frame, index);
  return text ? [`picture ${index + 1} ${text}`] : [];
});

function loopProblems(frames) {
  if (frames.length < 2) return ["a loop of one picture"];
  const last = difference(frames.at(-1), frames[0]);
  if (last === 0) {
    return ["the last picture is the first one again, so it is shown twice as long; drop it"];
  }
  const steps = frames.slice(1).map((frame, index) => difference(frames[index], frame));
  return frames.length > 2 && last > LIMITS.seam * Math.max(...steps)
    ? [`the seam changes ${Math.round(last * 100)} % of the picture, the largest step inside `
      + `${Math.round(Math.max(...steps) * 100)} %`] : [];
}

// ---- Checking -----------------------------------------------------------------------------

function checkPictures(tally, clips, options) {
  const everything = [...clips.values()].flat();
  const [first] = everything;
  const ground = mostCommon([...clips].filter(([name]) => !options.air.includes(name))
    .flatMap(([, frames]) => frames.map((frame) => feet(frame)?.row))
    .filter((row) => row !== undefined));
  if (everything.some(({ plainName }) => plainName === false)) {
    tally.note("the pictures are not named 0, 1, 2 ...: Phaser's createFromAseprite finds none of "
      + "them; export with --filename-format {frame}");
  }
  for (const [name, frames] of clips) {
    const spots = frames.map(feet);
    if (frames.length > 1 && frames[0].number !== undefined) {
      tally.check("numbers", name, frames.slice(1).flatMap(({ number }, index) => (
        number === frames[index].number + 1 ? []
          : [`picture ${number} follows ${frames[index].number}: one is missing or doubled`])));
    }
    tally.check("canvas", name, numbered(frames, ({ width, height }) => (
      width !== first.width || height !== first.height)
      && `is ${width}x${height}, the others ${first.width}x${first.height}`));
    tally.check("trim", name, frames.some(({ trimmed }) => trimmed) && !options.offsetsRead
      ? ["pictures are trimmed: the figure jumps unless the importer reads the offsets; export "
        + "without --trim, or pass --offsets-read when it does"]
      : numbered(frames, ({ unsaid }) => unsaid && "has an offset but says trimmed: false, so an "
        + "importer may leave the offset out; write true"));
    tally.check("empty", name, numbered(frames, (_, index) => !spots[index] && "is empty"));
    if (!options.air.includes(name)) {
      tally.check("foot-line", name, numbered(frames, (_, index) => spots[index]
        && Math.abs(spots[index].row - ground) > LIMITS.foot
        && `ends at row ${spots[index].row}, the feet stand at row ${ground}`));
    }
    if (options.planted.includes(name)) {
      tally.check("planted", name, numbered(frames, (_, index) => spots[index] && spots[0]
        && Math.abs(spots[index].middle - spots[0].middle) > LIMITS.foot
        && `stands ${Math.abs(spots[index].middle - spots[0].middle)} pixels beside picture 1`));
    }
    if (frames.length > 1) {
      tally.check("moves", name, frames.every((frame) => difference(frame, frames[0]) === 0)
        ? ["all pictures are the same"] : []);
    }
    if (options.loops.includes(name)) tally.check("loop", name, loopProblems(frames));
  }
  if (first.width % 2 || first.height % 2) {
    tally.note(`canvas ${first.width}x${first.height} is odd: put the pivot on a whole pixel, a `
      + "centered one lies between two and can jitter");
  }
}

function timesOf(name, frames, options) {
  const given = options.ms.get(name);
  if (given && given.length !== frames.length) {
    throw new Error(`--ms ${name} has ${given.length} times for ${frames.length} pictures`);
  }
  return given ?? frames.map(({ ms }) => ms ?? (options.fps ? 1000 / options.fps : undefined));
}

function checkTimes(tally, clips, options) {
  const idle = clips.get("idle")?.[0];
  for (const [name, frames] of clips) {
    const times = timesOf(name, frames, options);
    const known = times.every((time) => time !== undefined);
    if (known) {
      tally.check("times", name, numbered(frames, (_, index) => !(
        times[index] >= LIMITS.shortest - 0.5)
        && `lasts ${times[index]} ms, less than one refresh at 60 Hz`));
    } else tally.skip(`${name}: times, pass --ms ${name}=<list> or --fps`);
    const until = (picture) => Math.round(times.slice(0, picture - 1)
      .reduce((sum, time) => sum + time, 0));
    const total = known ? `${until(frames.length + 1)} ms` : "no times";
    const [hit, control] = [options.hit.get(name), options.control.get(name)];
    const marks = [];
    if (hit !== undefined) {
      tally.check("hit", name, hit <= frames.length ? []
        : [`contact in picture ${hit} of ${frames.length}`]);
      if (idle && frames !== clips.get("idle")) {
        tally.check("answer", name, difference(frames[0], idle) === 0
          ? ["picture 1 is the first one of idle, so the button is answered a picture late"] : []);
      }
      if (known) marks.push(`contact after ${until(hit)} ms`);
      if (known && frames.length > 2 && new Set(times).size === 1) {
        marks.push("every picture held equally long, so the blow has no weight yet");
      }
      if (control === undefined) marks.push("no --control: the player waits for the end");
    }
    if (control !== undefined) {
      tally.check("control", name, control > frames.length || control <= (hit ?? 0)
        ? [`control comes back in picture ${control}, wanted after the contact and by picture `
          + `${frames.length}`] : []);
      if (known) marks.push(`control back after ${until(control)} ms`);
    }
    tally.note(`${name}: ${[`${frames.length} pictures`, total, ...marks].join(", ")}`);
  }
}

const SPEC = { ...Object.fromEntries(["grid", "fps", "clips", "loops", "planted", "air", "allow",
  "json"].map((name) => [name, { type: "string" }])),
...Object.fromEntries(["tags", "ms", "hit", "control"].map((name) => [
  name, { type: "string", multiple: true }])),
"offsets-read": { type: "boolean" }, force: { type: "boolean" } };

function whole(text, from) {
  if (!/^[1-9]\d*$/.test(text)) throw new Error(`"${from}" needs the number of a picture, from 1`);
  return Number(text);
}

function readOptions(given) {
  const unknown = list(given.allow).find((name) => !CHECKS.includes(name));
  if (unknown) throw new Error(`unknown check ${unknown}; known: ${CHECKS.join(", ")}`);
  return { ...given, offsetsRead: given["offsets-read"], tags: given.tags ?? [],
    clips: list(given.clips), loops: list(given.loops), planted: list(given.planted),
    air: list(given.air), allow: list(given.allow), fps: given.fps && positive(given.fps),
    ms: pairs(given.ms, (text, from) => list(text).map((part) => positive(part, from))),
    hit: pairs(given.hit, whole), control: pairs(given.control, whole) };
}

function main(args) {
  const { values, positionals } = parseArgs({ args, options: SPEC, allowPositionals: true });
  if (positionals.length !== 1) throw new Error("name one folder, one .json or one .png");
  const options = readOptions(values);
  clearReport(options.json, TOOL, options.force);
  const clips = readClips(positionals[0], options);
  if (clips.size === 0) throw new Error(`no PNG pictures in ${positionals[0]}`);
  const tally = new Tally(TOOL);
  // A name that is not there would switch a check off without a word.
  const asked = new Set([...options.clips, ...options.loops, ...options.planted, ...options.air,
    ...options.ms.keys(), ...options.hit.keys(), ...options.control.keys()]);
  tally.check("pictures", basename(positionals[0]), [...asked].filter((name) => !clips.has(name))
    .map((name) => `no clip ${name}; found ${[...clips.keys()].join(", ")}`));
  checkPictures(tally, clips, options);
  checkTimes(tally, clips, options);
  allowed(tally, options.allow);
  return finish(tally, options.json);
}

if (isMain(import.meta.url)) start(TOOL, main);
