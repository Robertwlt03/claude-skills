// Reads style.json, refuses what it does not know, and measures files against its groups.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

import { frameFlaws } from "./frames.mjs";
import { NUMBERS as TILES, SCHEMES, badJoins, blame, padded, partOf } from "./joins.mjs";
import { alphaShares, coarsePartOf, foreignColors, labOf, lightnessGap, lightnessOf, offPalette,
  outlineOf, overlapOf, pixelSizeOf, rgbOf, seamOf, shapeOf } from "./pictures.mjs";
import { readPng } from "./png.mjs";
import { filesBelow, matches, readText, sameName } from "./shared.mjs";
import { flatTops, loudnessOf, offsetOf, readWav, seamOfLoop, silenceOf, truePeakOf }
  from "./sounds.mjs";

const KNOWN = {
  style: ["about", "version", "folder", "approved", "palette", "names", "pictures", "sounds",
    "skip"],
  pictures: ["match", "sizes", "multipleOf", "alpha", "colors", "pixelSize", "outline", "ground",
    "minLightnessGap", "tiles", "maxSeam", "joins", "maxJoin", "maxShapeOverlap", "question"],
  sounds: ["match", "rate", "channels", "maxPeak", "loudness", "loudest", "maxLead", "maxSeconds",
    "loop", "maxGap", "question"],
  skip: ["match", "reason"],
  outline: ["color", "width", "tolerance", "maxGaps"],
  colors: ["maxDistance", "maxShare"],
  loudness: ["target", "tolerance"],
  loudest: ["target", "tolerance"],
};
const WORDS = { alpha: ["hard", "soft", "none"], tiles: ["x", "y", "both"], loop: [true, false],
  joins: Object.keys(SCHEMES) };
const NUMBERS = ["multipleOf", "pixelSize", "minLightnessGap", "maxSeam", "maxJoin",
  "maxShapeOverlap", "rate", "channels", "maxPeak", "maxLead", "maxSeconds", "maxGap", "width",
  "tolerance", "maxGaps", "maxDistance", "maxShare", "target"];
const NEEDS = { minLightnessGap: "ground", maxSeam: "tiles", maxJoin: "joins", maxGap: "loop" };
const PICTURE = /\.(png|jpe?g|webp|gif|svg|tga|bmp|psd|exr|hdr|ktx2|dds)$/i;
const SOUND = /\.(wav|ogg|oga|opus|mp3|flac|m4a|aiff?)$/i;
const SHORT = 3; // seconds; below this one average loudness says little
const num = (value, digits = 1) => Number(value.toFixed(digits));

/** A misspelled limit would silently switch a check off, so unknown names stop the run. */
function refuseUnknown(entry, kind) {
  const strange = Object.keys(entry).filter((key) => !KNOWN[kind].includes(key));
  if (strange.length) {
    throw new Error(`style.json, ${kind}: unknown "${strange.join('", "')}". `
      + `Known: ${KNOWN[kind].join(", ")}`);
  }
}

/** A wrong value does the same harm as a wrong name: the comparison would never fail. */
function refuseBadValues(group, palette) {
  const stop = (message) => {
    throw new Error(`style.json, ${group.match}: ${message}`);
  };
  const numbers = (entry) => {
    for (const name of NUMBERS) {
      if (name in entry && !Number.isFinite(entry[name])) stop(`"${name}" is no number`);
    }
  };
  numbers(group);
  for (const [name, words] of Object.entries(WORDS)) {
    if (!(name in group) || words.includes(group[name])) continue;
    stop(`"${name}" must be one of ${words.join(", ")}`);
  }
  for (const [name, other] of Object.entries(NEEDS)) {
    if (name in group && !group[other]) stop(`"${name}" does nothing without "${other}"`);
  }
  for (const [name, needed] of [["outline", ["color", "width"]], ["loudness", ["target"]],
    ["loudest", ["target"]], ["colors", []]]) {
    if (!(name in group) || (name === "colors" && group.colors === "exact")) continue;
    const inner = group[name];
    if (inner === null || typeof inner !== "object") stop(`"${name}" has no such form`);
    refuseUnknown(inner, name);
    numbers(inner);
    for (const part of needed) if (!(part in inner)) stop(`"${name}" lacks "${part}"`);
  }
  if (group.colors && !palette.length) stop('"colors" needs a palette');
}

export function loadStyle(file) {
  const style = JSON.parse(readText(file));
  refuseUnknown(style, "style");
  for (const kind of ["pictures", "sounds", "skip"]) {
    for (const group of style[kind] ??= []) {
      refuseUnknown(group, kind);
      if (!group.match) throw new Error(`style.json, ${kind}: a group without "match"`);
    }
  }
  style.palette ??= [];
  style.approved ??= [];
  for (const hex of style.palette) rgbOf(hex);
  for (const group of [...style.pictures, ...style.sounds]) refuseBadValues(group, style.palette);
  return { ...style, root: resolve(dirname(file), style.folder ?? ".") };
}

// Each part below gets a picture and its group, adds what it measured to `values` and what breaks
// the style to `wrong`.
function checkFrame(picture, group, { wrong, values }) {
  const { width, height } = picture;
  const size = `${width}x${height}`;
  const { soft, clear } = alphaShares(picture);
  Object.assign(values, { size, softEdge: num(soft, 3) });
  if (group.sizes && !group.sizes.some(([w, h]) => w === width && h === height)) {
    wrong.push(`size ${size}, allowed ${group.sizes.map((s) => s.join("x")).join(", ")}`);
  }
  if (group.multipleOf && (width % group.multipleOf || height % group.multipleOf)) {
    wrong.push(`size ${size} is no multiple of ${group.multipleOf}`);
  }
  if (group.alpha === "hard" && soft > 0) {
    wrong.push(`${num(soft * 100, 2)} % half-transparent pixels, none allowed`);
  }
  if (group.alpha === "none" && soft + clear > 0) {
    wrong.push("has transparent pixels, none allowed");
  }
  if (["hard", "soft"].includes(group.alpha) && clear === 0) wrong.push("has no clear background");
  if (clear === 1) wrong.push("is empty");
  return clear < 1;
}

function checkColors(picture, group, { wrong, values }, palette) {
  if (group.colors === "exact") {
    const foreign = foreignColors(picture, palette);
    values.foreignColors = foreign.length;
    if (!foreign.length) return;
    const names = foreign.slice(0, 3).map(({ hex, count }) => `${hex} (${count} px)`);
    wrong.push(`${foreign.length} colors outside the palette: ${names.join(", ")}`);
  } else if (palette.length) {
    const { maxDistance = 10, maxShare = 1 } = group.colors ?? {};
    const { share, worst, worstHex } = offPalette(picture, palette, maxDistance);
    Object.assign(values, { offPalette: num(share, 3), farthestColor: num(worst) });
    if (share <= maxShare) return;
    wrong.push(`${num(share * 100)} % of the area is off the palette, allowed `
      + `${num(maxShare * 100)} %; farthest ${worstHex}, distance ${num(worst)}`);
  }
}

function checkEdges(picture, group, { wrong, values }) {
  if (group.pixelSize) {
    values.pixelSize = pixelSizeOf(picture);
    if (values.pixelSize && values.pixelSize !== group.pixelSize) {
      wrong.push(`pixels are ${values.pixelSize} wide, the style asks for ${group.pixelSize}`);
    }
    const coarse = coarsePartOf(picture, group.pixelSize);
    if (coarse && coarse.size !== values.pixelSize) {
      wrong.push(`mixed pixel sizes: around x ${coarse.x}, y ${coarse.y} they are ${coarse.size} `
        + `wide, the style asks for ${group.pixelSize}`);
    }
  }
  if (!group.outline) return;
  const { color, width: wanted, tolerance = 0.25, maxGaps = 0.1 } = group.outline;
  const { width: found, gaps } = outlineOf(picture, color);
  Object.assign(values, { outline: num(found, 2), outlineGaps: num(gaps, 2) });
  if (Number.isNaN(found)) {
    wrong.push(`no outline in ${color}`);
    return;
  }
  if (Math.abs(found - wanted) > wanted * tolerance) {
    wrong.push(`outline ${num(found)} px wide, the style asks for ${wanted}`);
  }
  if (gaps > maxGaps) wrong.push(`${Math.round(gaps * 100)} % of the edge has no outline`);
}

function checkPlace(picture, group, { wrong, values }, grounds) {
  if (group.ground) {
    const { low, high, gap } = lightnessGap(picture, grounds(group.ground));
    const wanted = group.minLightnessGap ?? 25;
    values.lightnessGap = num(gap);
    if (Number.isNaN(gap)) wrong.push("figure or ground has no solid pixel to compare");
    else if (gap < wanted) {
      wrong.push(`lost in gray: two thirds lie within ${num(gap)} of the ground's lightness `
        + `(${num(low)} to ${num(high)}), wanted ${wanted}`);
    }
  }
  for (const way of { x: "x", y: "y", both: "xy" }[group.tiles] ?? "") {
    const { seam, inside } = seamOf(picture, way);
    values[`seam${way.toUpperCase()}`] = num(seam / Math.max(inside, 0.1), 2);
    if (seam > 2 && seam > inside * (group.maxSeam ?? 1.2)) {
      wrong.push(`seam in ${way}: a step of ${num(seam)} in lightness, `
        + `inside at most ${num(inside)}`);
    }
  }
}

function checkPicture(picture, group, style, grounds) {
  const found = { wrong: [], values: {}, notes: [], notRun: [] };
  if (checkFrame(picture, group, found)) {
    checkColors(picture, group, found, style.palette);
    checkEdges(picture, group, found);
    checkPlace(picture, group, found, grounds);
  }
  return found;
}

function checkLevel(sound, group, { wrong, values, notes, notRun }) {
  if (sound.channels > 2) {
    (group.loudness || group.loudest ? notRun : notes)
      .push("loudness is not measured with more than two channels");
    return;
  }
  const { integrated, loudest } = loudnessOf(sound);
  Object.assign(values, { integrated: num(integrated), loudest: num(loudest) });
  const compare = (name, value, { target, tolerance = 1 }) => {
    if (Math.abs(value - target) > tolerance) {
      wrong.push(`${name} ${num(value)} LUFS, wanted ${target} +/- ${tolerance}`);
    }
  };
  if (group.loudest) compare("loudest 400 ms", loudest, group.loudest);
  if (!group.loudness) return;
  if (sound.seconds < SHORT) wrong.push(`under ${SHORT} s: use "loudest" for its group`);
  else compare("loudness", integrated, group.loudness);
}

function checkEnds(sound, group, quiet, { wrong, values }) {
  if (group.loop) {
    const { jump, kink } = seamOfLoop(sound);
    const gap = quiet.start + quiet.end;
    Object.assign(values, { seamJump: num(jump, 2), seamKink: num(kink, 2), seamGap: num(gap) });
    if (jump > 1.5 || kink > 2) {
      wrong.push(`loop seam clicks: jump ${num(jump)}, kink ${num(kink)} times the usual step`);
    }
    if (gap > (group.maxGap ?? 30)) {
      wrong.push(`loop has ${Math.round(gap)} ms of silence at the seam`);
    }
  } else if (quiet.start > (group.maxLead ?? 20)) {
    wrong.push(`${Math.round(quiet.start)} ms of silence before the sound begins`);
  }
}

function checkSound(sound, group) {
  const { rate, channels, seconds } = sound;
  const quiet = silenceOf(sound);
  const found = { wrong: [], notes: [], notRun: [],
    values: { rate, channels, seconds: num(seconds, 2), lead: num(quiet.start) } };
  const { wrong, notes } = found;
  if (quiet.start >= seconds * 1000) {
    wrong.push("is silent");
    return found;
  }
  const [peak, flat, offset] = [truePeakOf(sound), flatTops(sound), offsetOf(sound)];
  found.values.peak = num(peak);
  if (group.rate && rate !== group.rate) wrong.push(`${rate} Hz, the style asks for ${group.rate}`);
  if (group.channels && channels !== group.channels) {
    wrong.push(`${channels} channels, the style asks for ${group.channels}`);
  }
  if (group.maxSeconds && seconds > group.maxSeconds) {
    wrong.push(`${num(seconds, 2)} s long, allowed ${group.maxSeconds}`);
  }
  const maxPeak = group.maxPeak ?? -1;
  if (peak > maxPeak) wrong.push(`peak ${num(peak)} dBTP, allowed ${maxPeak}`);
  if (flat.runs && flat.atFullScale) wrong.push(`clipped in ${flat.runs} places`);
  else if (flat.runs > 2) {
    notes.push(`${flat.runs} flat tops below full scale: clipped earlier, or a square wave`);
  }
  if (offset > 0.01) wrong.push(`the wave sits ${num(offset, 3)} off center (DC offset)`);
  checkLevel(sound, group, found);
  checkEnds(sound, group, quiet, found);
  return found;
}

/** Two figures with the same black shape cannot be told apart at a distance. */
function twins(entries) {
  for (const [i, one] of entries.entries()) {
    for (const two of entries.slice(i + 1)) {
      if (one.group !== two.group || !one.group.maxShapeOverlap) continue;
      const overlap = overlapOf(one.shape, two.shape);
      if (overlap <= one.group.maxShapeOverlap) continue;
      two.wrong.push(`same silhouette as ${one.file}: ${Math.round(overlap * 100)} % overlap`);
    }
  }
}

function groundReader(root) {
  const known = new Map();
  return (ground) => {
    if (!known.has(ground)) {
      known.set(ground, ground.startsWith("#") ? [labOf(...rgbOf(ground))[0]]
        : lightnessOf(readPng(readFileSync(join(root, ground)))));
    }
    return known.get(ground);
  };
}

/** Lets an installed ffmpeg turn another format into PNG or WAV, in memory, nothing is saved. */
export function decoded(file, kind, program) {
  const to = kind === "sounds" ? ["-f", "wav"] : ["-frames:v", "1", "-f", "image2pipe", "-c:v",
    "png"];
  const ran = spawnSync(program, ["-hide_banner", "-loglevel", "error", "-nostdin", "-i", file,
    ...to, "-"], { maxBuffer: 2 ** 30 });
  if (ran.error) throw new Error(`${program} does not start: ${ran.error.message}`);
  if (ran.status !== 0) throw new Error(`ffmpeg: ${ran.stderr.toString().trim().split("\n")[0]}`);
  return ran.stdout;
}

/** Unity makes a picture smaller at import when its settings beside the file say so. */
function checkImport(file, { width, height }, wrong) {
  if (!existsSync(`${file}.meta`)) return;
  const limits = [...readText(`${file}.meta`).matchAll(/maxTextureSize: (\d+)/g)]
    .map(([, size]) => Number(size)).filter(Boolean);
  const least = Math.min(...limits);
  if (Math.max(width, height) <= least) return;
  wrong.push(`Unity would shrink it: Max Size ${least} in the .meta file, `
    + `the picture has ${width}x${height}`);
}

/** A JSON file beside a picture that lists frames has to fit the picture. */
function checkFrames(file, picture, wrong) {
  const beside = file.replace(/\.[a-z]+$/i, ".json");
  if (!existsSync(beside)) return;
  try {
    const data = JSON.parse(readText(beside));
    if (data?.frames) wrong.push(...frameFlaws(data, picture, file.replaceAll("\\", "/")));
  } catch (error) {
    wrong.push(`the JSON file beside it cannot be read: ${error.message}`);
  }
}

function measure(entry, style, grounds, ffmpeg) {
  const file = join(style.root, entry.file);
  const bytes = entry.foreign ? decoded(file, entry.kind, ffmpeg) : readFileSync(file);
  if (entry.kind === "sounds") return checkSound(readWav(bytes), entry.group);
  const picture = readPng(bytes);
  if (entry.group.maxShapeOverlap) entry.shape = shapeOf(picture);
  if (entry.group.joins) entry.picture = picture;
  const found = checkPicture(picture, entry.group, style, grounds);
  checkImport(file, picture, found.wrong);
  checkFrames(file, picture, found.wrong);
  return found;
}

/** Compares every allowed pair of one set of tiles and blames the tile that does not join. */
function checkSet(name, list, { joins, maxJoin }) {
  const byNumber = new Map(list.map((entry) => [partOf(entry.file, joins).number, entry]));
  const gone = TILES[joins].filter((n) => !byNumber.has(n)).map((n) => padded(n, joins));
  if (gone.length) return [`${name}: the set lacks number ${gone.join(", ")}`];
  const [{ width, height }] = list.map(({ picture }) => picture);
  const odd = list.find(({ picture }) => picture.width !== width || picture.height !== height);
  if (odd) return [`${odd.file}: the tiles of one set need one size`];
  const pictures = new Map([...byNumber].map(([n, { picture }]) => [n, picture]));
  const { unclear, pairs, open } = badJoins(pictures, joins, maxJoin);
  if (unclear) {
    return [`${name}: the first and the last tile look the same, so joins cannot be compared`];
  }
  const sides = { right: "right", left: "left", above: "upper", below: "lower" };
  for (const { number, side, share, others } of blame(pairs)) {
    const names = others.map((n) => byNumber.get(n).file.split("/").at(-1));
    byNumber.get(number).wrong.push(`${sides[side]} side does not join ${names.join(", ")}: `
      + `${Math.round(share * 100)} % of the side differs`);
  }
  for (const { number, side, share } of open) {
    byNumber.get(number).wrong.push(`${sides[side]} side has no neighbor but shows the ground: `
      + `${Math.round(share * 100)} % of it differs from the other open sides`);
  }
  return [];
}
/** Gives what could not be compared; what does not join goes to the tiles themselves. */
function checkJoins(entries) {
  const sets = Map.groupBy(entries.filter(({ picture }) => picture), ({ file, group }) => {
    const part = partOf(file, group.joins);
    return part ? `${group.match} ${part.set}` : null;
  });
  for (const entry of sets.get(null) ?? []) {
    entry.wrong.push("a joining tile needs a number of its scheme at the end of its name, "
      + "such as _07 or, for blob, _007");
  }
  sets.delete(null);
  return [...sets.values()].flatMap((list) =>
    checkSet(partOf(list[0].file, list[0].group.joins).set, list, list[0].group));
}

/** Groups and approved files that point at nothing: a typing error would look like a pass. */
function pointsNowhere(style, files) {
  const empty = [...style.pictures, ...style.sounds]
    .filter(({ match }) => !files.some((file) => matches(match, file)))
    .map(({ match }) => ({ file: match, message: "matches no file" }));
  const there = new Set(files.map(sameName));
  return [...empty, ...style.approved.filter((file) => !there.has(sameName(file)))
    .map((file) => ({ file, message: "is approved but missing" }))];
}

/**
 * Measures every file below the style's folder, or only the names in the set `only`. Nothing is
 * left out without a word. `ffmpeg` names the program that reads what is neither PNG nor WAV.
 */
export function inspect(style, only = null, ffmpeg = null) {
  const grounds = groundReader(style.root);
  const files = filesBelow(style.root);
  const approved = new Set(style.approved.map(sameName));
  const names = style.names && new RegExp(style.names);
  const spelled = new Map();
  const [entries, notRun, notes] = [[], [], []];
  for (const file of files) {
    const kind = PICTURE.test(file) ? "pictures" : SOUND.test(file) ? "sounds" : null;
    if (!kind || (only && !only.has(file))) continue;
    const skip = style.skip.find(({ match }) => matches(match, file));
    if (skip) {
      notes.push(`${file} skipped: ${skip.reason ?? "no reason given"}`);
      continue;
    }
    const foreign = !/\.(png|wav)$/i.test(file);
    if (foreign && (!ffmpeg || /\.svg$/i.test(file))) {
      notRun.push(`${file}: only PNG and WAV are measured${ffmpeg ? "" : ", see --ffmpeg"}`);
      continue;
    }
    const entry = { file, kind, foreign, wrong: [], values: {},
      approved: approved.has(sameName(file)),
      group: style[kind].find(({ match }) => matches(match, file)) };
    const twin = spelled.get(file.toLowerCase());
    if (twin) entry.wrong.push(`differs from ${twin} only in capital letters`);
    spelled.set(file.toLowerCase(), file);
    if (names && !names.test(file.split("/").at(-1))) {
      entry.wrong.push(`name breaks ${style.names}`);
    }
    entries.push(entry);
    if (!entry.group) {
      entry.wrong.push("fits no group in style.json");
      continue;
    }
    try {
      const found = measure(entry, style, grounds, ffmpeg);
      entry.wrong.push(...found.wrong);
      entry.values = found.values;
      notes.push(...found.notes.map((note) => `${file}: ${note}`));
      notRun.push(...found.notRun.map((part) => `${file}: ${part}`));
    } catch (error) {
      entry.wrong.push(`cannot be measured: ${error.message}`);
    }
  }
  twins(entries.filter(({ shape }) => shape));
  notRun.push(...checkJoins(entries));
  const failures = entries.flatMap(({ file, wrong, approved: known }) => wrong.map((message) => ({
    file, message: known ? `${message} (approved file: the limit may be wrong)` : message })));
  return { entries, notRun, notes, failures: [...failures, ...pointsNowhere(style, files)] };
}
