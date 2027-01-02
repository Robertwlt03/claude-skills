// Checks the clips of a GLB before an engine gets them, and compares what the engine then shows.
//
// Start:  node glb-check.mjs <file.glb> [options]
//         --clips Idle,Run,Cut   clips that must be there, by these exact names
//         --loops Idle,Run       clips that repeat: first and last pose must meet. A clip that is
//                                not named but clearly runs on through its seam is taken as a loop
//         --once Cut,Jump        clips that play once, whatever their ends look like
//         --travel Lunge         clips that carry the character along; all others stay in place
//         --length Cut=1.33      seconds a clip must last
//         --feet LeftFoot,RightFoot  foot bones, to measure the speed of the ground
//         --speed Run=4.5        speed a clip was made for, in the file's units a second
//         --bones auto           names of the bones: auto tries R15, Mixamo and Unreal; or a JSON
//                                file {"hips": "Root_M", "leftFoot": ...}; or none, no figure
//         --strike Cut=0.43      moment of contact: trunk and arms may whip around it
//         --blend Walk,Run       loops that fade into each other, in this order
//         --engine frames.json   every frame as the engine showed it, for the same checks:
//                                [{"rest": true, "bones": {...}},
//                                 {"clip": "Cut", "time": 0.5, "bones": {"Hips": [x, y, z,
//                                  qx, qy, qz, qw]}}]
//         --axes unity           axes of that list: y-up (default), unity or unreal
//         --compare engine.json  places of bones as the engine shows them:
//                                [{"clip": "Cut", "time": 0.5, "bones": {"Hips": [x, y, z]}}]
//         --json <file> [--force]
// Needs:  Node 22 or newer and the modules beside it, no packages. Reads the files and writes only
//         the report. Exit 0 pass, 1 fail, 2 not run or incomplete: a figure whose bones have
//         unknown names is incomplete until --bones names them.
// --compare uses distances between bones, so axes, units and place do not matter. For the same
// reason it does not see a figure that is mirrored or turned: look at that.

import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { parseArgs } from "node:util";
import { engineFilms, fileFigure, fileFilm } from "./films.mjs";
import {
  angle, endOf, inverse, minus, poseAt, product, readGlb, size, startOf, worldOf,
} from "./glb.mjs";
import { footProblems, hingeProblems, landingProblems, popProblems } from "./motion.mjs";
import { clearReport, finish, isMain, list, pairs, positive, start, Tally } from "./report.mjs";

const TOOL = "glb-check";
const RATE = 60;
const LIMITS = { // starting values
  turn: 1, // degrees between first and last pose of a loop
  place: 0.01, // of the figure's size, for the seam and for staying in place
  length: 0.04, // seconds
  late: 0.02, // seconds before the first key
  scale: 0.001,
  speed: 0.1, // share
  compare: 0.02, // of the figure's size
  seam: 30, // degrees a second that a joint still turns at both ends of a clip that is a loop
  stand: 0.02, // of the figure's size above the lowest point of the foot
};
const plain = (name) => name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
const round = (value) => Number(value.toFixed(3));
const level = ([x, , z]) => [x, z];

// ---- The skeleton -------------------------------------------------------------------------

function rootsOf({ nodes, joints }) {
  const known = new Set(joints);
  const above = (index) => {
    for (let at = nodes[index].parent; at !== null; at = nodes[at].parent) {
      if (known.has(at)) return true;
    }
    return false;
  };
  return joints.filter((index) => !above(index));
}

function figureSize(file) {
  const spots = worldOf(file, poseAt(file)).filter((_, index) => file.joints.includes(index));
  return size([0, 1, 2].map((axis) => {
    const values = spots.map(({ spot }) => spot[axis]);
    return Math.max(...values) - Math.min(...values);
  }));
}

function checkSkeleton(tally, file) {
  const { nodes, joints } = file;
  const roots = rootsOf(file);
  const names = (indices) => indices.map((index) => nodes[index].name).join(", ");
  tally.check("root", "skeleton", roots.length === 1 ? []
    : [`${roots.length} root bones: ${names(roots)}; engines want one, with all others below it`]);
  const placed = worldOf(file, poseAt(file));
  const odd = joints.filter((index) => placed[index].scale.some(
    (value) => Math.abs(value - 1) > LIMITS.scale));
  tally.check("scale", "skeleton", odd.length === 0 ? []
    : [`${odd.length} bones are scaled, ${nodes[odd[0]].name} by `
      + `${placed[odd[0]].scale.map(round).join(" ")}; apply the scale and export again`]);
  const seen = new Map();
  for (const index of joints) {
    const key = plain(nodes[index].name);
    seen.set(key, [...(seen.get(key) ?? []), nodes[index].name]);
  }
  tally.check("names", "skeleton", [...seen.values()].filter((same) => same.length > 1)
    .map((same) => `${same.join(" and ")} become one name where an engine drops dots and spaces`));
  const [first] = roots;
  const off = placed[first].spot;
  tally.note(`root bone ${nodes[first].name}${size(off) < LIMITS.place * figureSize(file) ? ""
    : `, ${off.map(round).join(" ")} away from the origin: fine in place, but motion that comes `
      + "from the clip needs a bone on the ground"}`);
}

// ---- The clips ----------------------------------------------------------------------------

function dataProblems({ tracks }, { nodes, joints }) {
  const found = [];
  for (const { node, path, way, times, values } of tracks) {
    const where = `${nodes[node].name} ${path}`;
    const keys = way === "CUBICSPLINE" ? values.filter((_, index) => index % 3 === 1) : values;
    if (times.length === 0 || keys.length !== times.length) found.push(`${where}: keys missing`);
    else if (![...times, ...values.flat()].every(Number.isFinite)) {
      found.push(`${where}: a value is no number`);
    } else if (times.some((time, index) => index > 0 && time <= times[index - 1])) {
      found.push(`${where}: the times do not rise`);
    } else if (path === "rotation" && keys.some((turn) => Math.abs(size(turn) - 1) > 0.01)) {
      found.push(`${where}: a turn does not have length 1`);
    } else if (path === "scale" && joints.includes(node)
      && keys.flat().some((value) => Math.abs(value - 1) > LIMITS.scale)) {
      found.push(`${where}: a bone is scaled, which retargeting drops`);
    }
  }
  return found;
}

const moves = ({ tracks }) => tracks.some(({ values, way }) => {
  const keys = way === "CUBICSPLINE" ? values.filter((_, index) => index % 3 === 1) : values;
  return keys.some((key) => size(minus(key, keys[0])) > 1e-4);
});

function seamProblems(file, clip, root, unit, travels) {
  const poses = [startOf(clip), endOf(clip)].map((time) => poseAt(file, clip, time));
  const gaps = file.joints.map((index) => [
    angle(poses[0][index].rotation, poses[1][index].rotation), file.nodes[index].name]);
  const [widest, name] = gaps.reduce((best, gap) => (gap[0] > best[0] ? gap : best));
  const found = widest > LIMITS.turn
    ? [`${name} jumps ${widest.toFixed(1)} degrees from the last pose to the first`] : [];
  const way = minus(...poses.map((pose) => worldOf(file, pose)[root].spot));
  const gap = (travels ? Math.abs(way[1]) : size(way)) / unit;
  if (gap > LIMITS.place) {
    found.push(`the root jumps ${(gap * 100).toFixed(1)} % of the figure's size at the seam`);
  }
  return found;
}

// A gait runs on through its seam, a blow starts and ends at rest. So a clip whose ends meet while
// its joints are turning repeats, even when nobody said so.
function runsOn(file, clip, { unit, root }) {
  const [from, to] = [startOf(clip), endOf(clip)];
  const step = 1 / 30;
  if (to - from < 4 * step || seamProblems(file, clip, root, unit, false).length > 0) return false;
  const [first, second, late, last] = [from, from + step, to - step, to]
    .map((time) => poseAt(file, clip, time));
  return file.joints.some((index) => {
    const turns = [[first, second], [late, last]].map(([one, two]) => product(
      inverse(one[index].rotation), two[index].rotation));
    const slowest = Math.min(...turns.map((turn) => angle(turn, [0, 0, 0, 1])));
    return slowest / step > LIMITS.seam && angle(...turns) < slowest / 2; // and the same way
  });
}

function kindOf(file, clip, options) {
  const named = (list) => list.includes(clip.name);
  const guessed = !named([...options.loops, ...options.once, ...options.travel])
    && runsOn(file, clip, options);
  return { loop: named(options.loops) || guessed, guessed,
    declared: named([...options.loops, ...options.once, ...options.travel]) };
}

function checkClips(tally, file, options) {
  const found = file.clips.map(({ name }) => name);
  const wanted = new Set([...options.clips, ...options.loops, ...options.once, ...options.travel,
    ...options.blend, ...options.length.keys(), ...options.speed.keys(), ...options.strike.keys()]);
  tally.check("clips", "file", [
    ...(found.length === 0 ? ["the file holds no clip"] : []),
    ...[...wanted].filter((name) => !found.includes(name))
      .map((name) => `no clip ${name}; found ${found.join(", ") || "none"}`),
    ...found.filter((name, index) => found.indexOf(name) !== index)
      .map((name) => `two clips are called ${name}`),
    ...found.filter((name) => /\.\d{3}$/.test(name))
      .map((name) => `${name} is a copy that Blender renamed: an old motion is still in the file`),
  ]);
  const unit = figureSize(file);
  const [root] = rootsOf(file);
  for (const clip of file.clips) {
    const broken = clip.tracks.length === 0 ? ["no bone is moved"] : dataProblems(clip, file);
    tally.check("data", clip.name, broken.slice(0, 3));
    if (broken.length === 0) checkWhole(tally, file, clip, { ...options, unit, root });
    else tally.skip(`${clip.name}: loop, length and speed, the data is broken`);
  }
}

function checkWhole(tally, file, clip, options) {
  checkClip(tally, file, clip, options);
  const { name } = clip;
  const { loop, guessed, declared } = kindOf(file, clip, options);
  if (guessed) tally.note(`${name}: taken as a loop, its ends meet in full motion (--once if not)`);
  const film = fileFilm(file, clip, { figure: options.figure, size: options.unit,
    root: options.root, loop, declared, strike: options.strike.get(name),
    travels: options.travel.includes(name) });
  const landings = checkMotion(tally, name, film, options.figure);
  options.landings.set(name, landings);
}

// The same three checks for a clip of the file and for what an engine showed.
function checkMotion(tally, where, film, figure) {
  tally.check("jumps", where, popProblems(film));
  if (!figure) return null;
  const limbs = hingeProblems(film);
  if (limbs.reason) tally.skip(`${where}: knees and elbows: ${limbs.reason}`);
  else tally.check("knees and elbows", where, limbs.problems);
  const feet = footProblems(film);
  if (feet.reason) tally.skip(`${where}: feet: ${feet.reason}`);
  else tally.check("feet", where, feet.problems);
  return feet.landings ?? null;
}

function checkBlend(tally, names, landings) {
  for (const [index, name] of names.slice(1).entries()) {
    const pair = [names[index], name];
    const [one, two] = pair.map((clip) => landings.get(clip));
    const problems = one && two ? landingProblems(one, two, pair) : null;
    if (problems) tally.check("blend", pair.join(" to "), problems);
    else tally.skip(`${pair.join(" to ")}: blend, needs two feet that stand in both clips`);
  }
}

function checkClip(tally, file, clip, options) {
  const { name } = clip;
  const { unit, root } = options;
  const [from, to] = [startOf(clip), endOf(clip)];
  const travels = options.travel.includes(name);
  tally.check("moves", name, moves(clip) ? [] : ["nothing moves: the export lost the motion"]);
  tally.check("start", name, from <= LIMITS.late ? []
    : [`the first key is at ${round(from)} s, so the engine waits that long`]);
  const length = options.length.get(name);
  if (length !== undefined) {
    tally.check("length", name, Math.abs(to - length) <= LIMITS.length ? []
      : [`lasts ${round(to)} s, wanted ${length}`]);
  }
  const ends = [from, to].map((time) => worldOf(file, poseAt(file, clip, time))[root].spot);
  const way = size(minus(level(ends[1]), level(ends[0])));
  if (travels) {
    tally.check("travel", name, way > LIMITS.place * unit ? []
      : ["should carry the character along, but the root bone stays"]);
  } else {
    tally.check("in place", name, way <= LIMITS.place * unit ? []
      : [`the root bone ends ${round(way)} units away; name the clip in --travel if it should`]);
  }
  if (options.loops.includes(name)) {
    tally.check("loop", name, seamProblems(file, clip, root, unit, travels));
  }
  const ground = groundSpeed(file, clip, options);
  const wanted = options.speed.get(name);
  if (wanted !== undefined && ground === null) {
    tally.skip(`${name}: speed, name the foot bones with --feet`);
  } else if (wanted !== undefined) {
    tally.check("speed", name, Math.abs(ground / wanted - 1) <= LIMITS.speed ? []
      : [`its feet fit a ground of ${round(ground)} units a second, not ${wanted}`]);
  }
  tally.note(`${name}: ${round(to)} s${way > LIMITS.place * unit ? `, root travels ${round(way)}`
    : ""}${ground ? `, feet fit ${round(ground)} units/s` : ""}`);
}

// Middle speed of the foot that stands, against the body: what the ground has to do so that the
// feet do not slide. A foot stands while it is near its own lowest place. The way of a clip that
// carries the character along is taken out first.
function groundSpeed(file, clip, { feet, unit, root }) {
  if (feet.length === 0) return null;
  const [from, to] = [startOf(clip), endOf(clip)];
  const count = Math.max(2, Math.round((to - from) * RATE));
  const step = (to - from) / count;
  const shots = Array.from({ length: count + 1 },
    (_, index) => worldOf(file, poseAt(file, clip, from + index * step)));
  const way = minus(shots.at(-1)[root].spot, shots[0][root].spot);
  const speeds = feet.flatMap((name) => {
    const spots = shots.map((placed, index) => {
      const [x, y, z] = placed[boneNamed(file, name)].spot;
      return [x - (way[0] * index) / count, y, z - (way[2] * index) / count];
    });
    const low = Math.min(...spots.map(([, height]) => height)) + LIMITS.stand * unit;
    return spots.slice(1).flatMap((spot, index) => (spot[1] <= low && spots[index][1] <= low
      ? [size(minus(level(spot), level(spots[index]))) / step] : []));
  }).sort((one, two) => one - two);
  return speeds.length > 0 ? speeds[speeds.length >> 1] : null;
}

const footNames = ({ nodes }, figure) => ["leftFoot", "rightFoot"]
  .map((role) => figure.nodes[role]).filter((node) => node !== undefined)
  .map((node) => nodes[node].name);

function boneNamed({ nodes, joints }, name) {
  return joints.find((index) => nodes[index].name === name)
    ?? joints.find((index) => plain(nodes[index].name) === plain(name))
    ?? (() => { throw new Error(`no bone ${name}`); })();
}

// ---- What the engine shows ----------------------------------------------------------------

const distances = (spots) => spots.flatMap((one, index) => spots.slice(index + 1)
  .map((two) => size(minus(one, two))));

function compareProblems(file, clip, shots, unit) {
  const mine = [];
  const theirs = [];
  const labels = [];
  for (const { time, bones } of shots) {
    const placed = worldOf(file, poseAt(file, clip, time));
    const names = Object.keys(bones);
    mine.push(...distances(names.map((name) => placed[boneNamed(file, name)].spot)));
    theirs.push(...distances(Object.values(bones)));
    labels.push(...names.flatMap((one, index) => names.slice(index + 1)
      .map((two) => `${one} to ${two} at ${round(time)} s`)));
  }
  const sum = (values) => values.reduce((total, value) => total + value, 0);
  const scale = sum(theirs) / sum(mine); // one factor for the whole clip
  if (!(scale > 0)) return ["all bones lie in one place"];
  const gaps = mine.map((value, index) => Math.abs(theirs[index] / scale - value) / unit);
  const worst = gaps.indexOf(Math.max(...gaps));
  return gaps[worst] <= LIMITS.compare ? []
    : [`${labels[worst]} is off by ${(gaps[worst] * 100).toFixed(1)} % of the figure's size`];
}

function readShots(path) {
  const shots = JSON.parse(readFileSync(path, "utf8"));
  const place = (spot) => Array.isArray(spot) && [3, 7].includes(spot.length)
    && spot.every(Number.isFinite);
  const named = (shot) => typeof shot.clip === "string" && Number.isFinite(shot.time);
  if (!Array.isArray(shots) || !shots.every((shot) => shot?.bones
    && Object.values(shot.bones).every(place) && (shot.rest === true || named(shot)))) {
    throw new Error(`${path}: wanted a list of {clip, time, bones: {name: [x, y, z]}}`);
  }
  return shots;
}

// Every frame that the engine showed, with its blending, layers and corrections of the feet.
function checkShown(tally, path, { map, axes, loops, once, strike, travel }) {
  const films = engineFilms(readShots(path), { map, axes, loops, once, travel, strikes: strike });
  if (films.length === 0) tally.skip(`${basename(path)} holds no frames`);
  for (const { name, film, reason } of films) {
    const where = `${name} in the engine`;
    if (reason) tally.skip(`${where}: ${reason}`);
    else checkMotion(tally, where, film, true);
  }
}

function checkEngine(tally, file, path) {
  const shots = readShots(path).filter((shot) => !shot.rest).map((shot) => ({ ...shot,
    bones: Object.fromEntries(Object.entries(shot.bones)
      .map(([name, spot]) => [name, spot.slice(0, 3)])) }));
  for (const name of new Set(shots.map(({ clip }) => clip))) {
    const clip = file.clips.find((one) => one.name === name);
    const own = shots.filter((shot) => shot.clip === name);
    if (!clip) tally.check("engine", name, ["the file has no clip of this name"]);
    else if (own.length < 3 || own.some(({ bones }) => Object.keys(bones).length < 5)) {
      tally.skip(`${name}: engine, needs 3 moments with 5 bones each`);
    } else tally.check("engine", name, compareProblems(file, clip, own, figureSize(file)));
  }
  for (const { name } of file.clips) {
    if (!shots.some(({ clip }) => clip === name)) tally.skip(`${name}: not in ${basename(path)}`);
  }
}

const SPEC = { ...Object.fromEntries(["clips", "loops", "once", "travel", "feet", "compare", "json",
  "bones", "blend", "engine", "axes"].map((name) => [name, { type: "string" }])),
...Object.fromEntries(["length", "speed", "strike"]
  .map((name) => [name, { type: "string", multiple: true }])),
force: { type: "boolean" } };
const AUTO = ["auto", "none"];

function main(args) {
  const { values, positionals } = parseArgs({ args, options: SPEC, allowPositionals: true });
  if (positionals.length !== 1) throw new Error("name one .glb or .gltf file");
  clearReport(values.json, TOOL, values.force);
  const bones = values.bones ?? "auto";
  const options = { ...Object.fromEntries(["clips", "loops", "once", "travel", "feet", "blend"]
    .map((name) => [name, list(values[name])])),
  ...Object.fromEntries(["length", "speed", "strike"]
    .map((name) => [name, pairs(values[name], positive)])),
  axes: values.axes ?? "y-up", landings: new Map(),
  map: AUTO.includes(bones) ? null : JSON.parse(readFileSync(bones, "utf8")) };
  const file = readGlb(positionals[0]);
  if (file.joints.length === 0) throw new Error("the file has no skeleton");
  const tally = new Tally(TOOL);
  options.figure = bones === "none" ? null : fileFigure(file, options.map, figureSize(file));
  if (options.figure) tally.note(`bones named as: ${options.figure.kind}`);
  else if (bones !== "none") {
    tally.skip("knees, elbows and feet: the bones have unknown names; write them into a file and "
      + "pass it with --bones, or --bones none for something without limbs");
  }
  if (options.figure && options.feet.length === 0) options.feet = footNames(file, options.figure);
  checkSkeleton(tally, file);
  checkClips(tally, file, options);
  checkBlend(tally, options.blend, options.landings);
  if (values.compare) checkEngine(tally, file, values.compare);
  if (values.engine) checkShown(tally, values.engine, options);
  return finish(tally, values.json);
}

if (isMain(import.meta.url)) start(TOOL, main);
