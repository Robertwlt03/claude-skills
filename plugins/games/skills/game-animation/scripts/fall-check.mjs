// Checks the recorded trace of a body that falls: does it hold together, does it come to rest, does
// it stay above the floor, does it get up without a jump, and is everything put back.
//
// Start:  node fall-check.mjs <fall.json> [options]
//         --limit speed=150     another limit, once per name; the names stand in LIMITS below
//         --allow settle        accept a check, give the reason in your report
//         --json <file> [--force]
// Needs:  Node 22 or newer, glb.mjs and report.mjs beside it, no packages. Reads the trace and
//         writes only the report. Exit 0 pass, 1 fail, 2 not run or incomplete.
// The trace comes from FallTrace.luau, or from your own engine in the same shape, Y up:
//   { "kind": "death" | "knock-down" | "stumble", "unit": "studs" | "meters", "hips": "LowerTorso",
//     "events": { "fall": 0.5, "rise": 2.4, "up": 4 }, "pushed": true,
//     "parts": [{ "name": "Head", "size": [1, 1, 1], "mass": 1 }],
//     "joints": [{ "above": "UpperTorso", "below": "Head", "c0": [0, 0.8, 0],
//                  "c1": [0, -0.5, 0] }],
//     "before": { "Head collides": true }, "after": { "Head collides": true },
//     "frames": [{ "t": 0, "floor": 0, "places": [[x, y, z, qx, qy, qz, qw]] }] }
// `places` has the order of `parts`. Leave out the invisible root: it may jump to stand upright.

import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { parseArgs } from "node:util";
import { angle, minus, rotated, size } from "./glb.mjs";
import {
  allowed, clearReport, finish, isMain, list, pairs, positive, start, Tally,
} from "./report.mjs";

const TOOL = "fall-check";
const LIMITS = { // starting values, in studs, seconds and degrees
  apart: 0.25, // between the two ends of a joint
  speed: 120, // of any part, a second
  still: 1.5, // hips slower than this, a second, count as at rest
  settle: 4, // until the hips stay at rest
  drop: 0.5, // the hips lie at least this much nearer to the floor than they stood
  sink: 0.3, // lowest corner under the floor
  step: 0.4, // a part may move in a 60th of a second while the body gets up
  turn: 20, // and turn
  carry: 0.25, // share of the speed along the ground that may get lost at the switch
  gap: 0.05, // longest time between two frames
};
const LENGTHS = ["apart", "speed", "still", "drop", "sink", "step"];
const STUDS = { studs: 1, meters: 0.28 }; // one stud is 0.28 m
const CHECKS = ["trace", "apart", "speed", "settle", "floor", "carry", "jump", "restored"];
const WINDOW = 0.25; // seconds over which the hips are measured, so that one late frame is no rest
const TICK = 1 / 60;
const AFTER = 0.5; // seconds a trace has to go on after its last moment
const show = (value) => String(Number(value.toFixed(2)));
const spot = (place) => place.slice(0, 3);
const turn = (place) => place.slice(3);

// ---- Reading ------------------------------------------------------------------------------

const isList = (value, length) => Array.isArray(value) && value.length === length
  && value.every(Number.isFinite);

function readTrace(path) {
  const trace = JSON.parse(readFileSync(path, "utf8"));
  if (!["death", "knock-down", "stumble"].includes(trace?.kind)) {
    throw new Error(`${basename(path)} needs a kind: death, knock-down or stumble`);
  }
  if (!Object.hasOwn(STUDS, trace.unit ?? "studs")) {
    throw new Error(`unknown unit ${trace.unit}, wanted studs or meters`);
  }
  for (const key of ["parts", "joints", "frames"]) {
    if (!Array.isArray(trace[key]) || trace[key].length === 0) throw new Error(`no ${key}`);
  }
  if (!Number.isFinite(trace.events?.fall)) throw new Error("no moment of the fall in events");
  const names = trace.parts.map(({ name }) => name);
  for (const { name, size: box } of trace.parts) {
    if (!isList(box, 3)) throw new Error(`part ${name} has no size`);
  }
  for (const { above, below, c0, c1 } of trace.joints) {
    if (!names.includes(above) || !names.includes(below) || !isList(c0, 3) || !isList(c1, 3)) {
      throw new Error(`the joint of ${below} names an unknown part or has no c0 and c1`);
    }
  }
  const wanted = [trace.hips, "LowerTorso", "Torso", "Hips", "pelvis"];
  const hips = wanted.find((name) => names.includes(name));
  if (!hips || (trace.hips && trace.hips !== hips)) throw new Error("name the hips: \"hips\"");
  return { ...trace, names, hips: names.indexOf(hips) };
}

// What is wrong with the frames themselves. A place that is no number ends the measuring.
function frameProblems({ frames, names, events }, limits) {
  const broken = frames.flatMap(({ t, places }) => names.filter((_, index) => !Number.isFinite(t)
    || !isList(places?.[index], 7)).map((name) => `${name} has no place at ${t} s`));
  if (broken.length > 0) return broken.slice(0, 3);
  const problems = [];
  const late = frames.findIndex(({ t }, index) => index > 0 && !(t > frames[index - 1].t));
  if (late > 0) problems.push(`time does not go on at frame ${late + 1}`);
  const gap = Math.max(...frames.slice(1).map(({ t }, index) => t - frames[index].t));
  if (!(gap <= limits.gap)) problems.push(`${show(gap)} s without a frame, a jump can hide there`);
  if (frames[0].t > events.fall) problems.push("the trace starts after the fall");
  const moments = ["fall", "rise", "up"].map((name) => events[name]).filter(Number.isFinite);
  if (moments.some((moment, index) => index > 0 && !(moment > moments[index - 1]))) {
    problems.push("fall, rise and up are out of order");
  }
  if (frames.at(-1).t < Math.max(...moments) + AFTER) {
    problems.push(`the trace ends less than ${AFTER} s after its last moment`);
  }
  return problems;
}

// ---- Measuring ----------------------------------------------------------------------------

const between = ({ frames }, from, to) => frames.filter(({ t }) => t >= from && t <= to);

// Largest of a list of { value, name, t }.
const worst = (rows) => rows.reduce((best, row) => (row.value > best.value ? row : best),
  { value: 0, name: "nothing", t: 0 });

const inWorld = (place, point) => rotated(turn(place), point).map((value, axis) =>
  value + place[axis]);

function apartRows({ joints, names }, frames) {
  return joints.flatMap(({ above, below, c0, c1 }) => frames.map(({ t, places }) => ({
    name: `${above} and ${below}`, t, value: size(minus(
      inWorld(places[names.indexOf(above)], c0), inWorld(places[names.indexOf(below)], c1))) })));
}

const pairsOf = (frames) => frames.slice(1).map((now, index) => [frames[index], now]);

function speedRows({ names }, frames) {
  return pairsOf(frames).flatMap(([old, now]) => names.map((name, index) => ({ name, t: now.t,
    value: size(minus(spot(now.places[index]), spot(old.places[index]))) / (now.t - old.t) })));
}

// The moment from which the hips stay at rest, or null.
function restFrom({ hips }, frames, still) {
  let rest = null;
  for (const [index, { t, places }] of frames.entries()) {
    const old = frames.slice(0, index + 1).findLast((frame) => t - frame.t >= WINDOW - TICK / 2);
    if (!old) continue;
    const pace = size(minus(spot(places[hips]), spot(old.places[hips]))) / (t - old.t);
    if (pace > still) rest = null;
    else rest ??= old.t;
  }
  return rest;
}

const CORNERS = [-0.5, 0.5].flatMap((x) => [-0.5, 0.5].flatMap((y) => [-0.5, 0.5].map((z) =>
  [x, y, z])));

function sinkRows({ parts }, frames) {
  return frames.filter(({ floor }) => Number.isFinite(floor)).flatMap(({ t, floor, places }) =>
    parts.map(({ name, size: box }, index) => ({ name, t, value: floor - Math.min(
      ...CORNERS.map((corner) => inWorld(places[index],
        corner.map((share, axis) => share * box[axis]))[1])) })));
}

// Steps between two frames, as shares of what the limits allow in that time.
function stepRows({ names }, frames, limits) {
  return pairsOf(frames).flatMap(([old, now]) => names.map((name, index) => {
    const ticks = Math.max((now.t - old.t) / TICK, 1);
    const moved = size(minus(spot(now.places[index]), spot(old.places[index])));
    const turned = angle(turn(old.places[index]), turn(now.places[index]));
    return { name, t: now.t, moved, turned,
      value: Math.max(moved / limits.step, turned / limits.turn) / ticks };
  }));
}

// Speed of the whole body along the ground; gravity works on the height.
function groundSpeed({ parts }, frames) {
  const [first, last] = [frames[0], frames.at(-1)];
  const mass = parts.reduce((sum, part) => sum + (part.mass ?? 1), 0);
  return [0, 2].map((axis) => parts.reduce((sum, part, index) => sum + (part.mass ?? 1)
    * (last.places[index][axis] - first.places[index][axis]), 0) / mass / (last.t - first.t));
}

// ---- The checks ---------------------------------------------------------------------------

function checkFall(tally, trace, limits, end) {
  const { kind, events } = trace;
  const falling = between(trace, events.fall, end);
  const gap = worst(apartRows(trace, falling));
  tally.check("apart", kind, gap.value <= limits.apart ? []
    : [`${gap.name} are ${show(gap.value)} apart at ${show(gap.t)} s`]);
  const fast = worst(speedRows(trace, between(trace, events.fall, Infinity)));
  tally.check("speed", kind, fast.value <= limits.speed ? []
    : [`${fast.name} flies at ${show(fast.value)} a second at ${show(fast.t)} s`]);
  tally.note(`largest gap ${show(gap.value)}, top speed ${show(fast.value)} (${fast.name})`);
}

function checkRest(tally, trace, limits, end) {
  const { kind, events } = trace;
  const falling = between(trace, events.fall, end);
  const rest = restFrom(trace, falling, limits.still);
  const problems = [];
  if (rest === null) problems.push(`the hips still move at ${show(falling.at(-1).t)} s`);
  else if (rest - events.fall > limits.settle) {
    problems.push(`at rest only after ${show(rest - events.fall)} s`);
  }
  // A body whose joints never let go stands still and would pass everything else.
  const height = ({ floor, places }) => places[trace.hips][1] - (floor ?? 0);
  const standing = trace.frames.findLast(({ t }) => t <= events.fall);
  const drop = height(standing) - height(falling.at(-1));
  if (drop < limits.drop) {
    problems.push(`the hips came down by ${show(drop)} only: did the body go limp?`);
  }
  tally.check("settle", kind, problems);
  if (rest !== null) tally.note(`at rest ${show(rest - events.fall)} s after the fall`);
}

function checkFloor(tally, trace, limits) {
  const rows = sinkRows(trace, between(trace, trace.events.fall, Infinity));
  if (rows.length === 0) {
    tally.skip("floor: no frame knows the height of the floor");
    return;
  }
  const low = rows.reduce((best, row) => (row.value > best.value ? row : best));
  tally.check("floor", trace.kind, low.value <= limits.sink ? []
    : [`${low.name} is ${show(low.value)} under the floor at ${show(low.t)} s`]);
  tally.note(`lowest point ${show(-low.value)} over the floor (${low.name})`);
}

function checkCarry(tally, trace, limits) {
  const { events, kind, pushed } = trace;
  const before = between(trace, events.fall - 0.1, events.fall);
  const after = between(trace, events.fall + 0.05, events.fall + 0.15);
  const reason = pushed ? "the hit pushed it"
    : before.length < 2 || after.length < 2 ? "too few frames around the fall" : null;
  const was = reason ? [0, 0] : groundSpeed(trace, before);
  if (reason || size(was) < 4 * limits.scale) {
    tally.note(`not applicable: carry, ${reason ?? "the body stood"}`);
    return;
  }
  const lost = size(minus(was, groundSpeed(trace, after))) / size(was);
  tally.check("carry", kind, lost <= limits.carry ? []
    : [`the speed along the ground changes by ${Math.round(lost * 100)} % at the switch`]);
  tally.note(`speed at the switch: ${Math.round(lost * 100)} % off`);
}

function checkJump(tally, trace, limits, from) {
  const until = (trace.events.up ?? Infinity) + 0.2;
  // One frame earlier, or the jump at the very first moment of the get-up is missed.
  const first = trace.frames.findLastIndex(({ t }) => t < from);
  const frames = trace.frames.slice(Math.max(first, 0)).filter(({ t }) => t <= until);
  const step = worst(stepRows(trace, frames, limits));
  tally.check("jump", trace.kind, step.value <= 1 ? []
    : [`${step.name} jumps by ${show(step.moved)} and ${Math.round(step.turned)}° in one frame `
      + `at ${show(step.t)} s`]);
  tally.note(`largest step while getting up: ${Math.round(step.value * 100)} % of the limit `
    + `(${step.name})`);
}

function checkRestored(tally, { before, after, kind }) {
  if (!before || !after || Object.keys(before).length === 0) {
    tally.skip("restored: the trace has no state before and after");
    return;
  }
  const names = [...new Set([...Object.keys(before), ...Object.keys(after)])];
  const changed = names.filter((name) => before[name] !== after[name]);
  tally.check("restored", kind, changed.map((name) =>
    `${name} was ${before[name] ?? "not there"}, is ${after[name] ?? "gone"}`));
}

function checkAll(tally, trace, limits) {
  const { kind, events } = trace;
  const problems = frameProblems(trace, limits);
  tally.check("trace", kind, problems);
  if (problems.some((text) => /no place|does not go on|starts after|ends less|order/.test(text))) {
    tally.skip("all other checks: the trace cannot be measured");
    return;
  }
  const loose = trace.names.filter((name) => !trace.joints.some(({ above, below }) =>
    name === above || name === below));
  if (loose.length > 0) tally.note(`no joint in the trace, gaps not measured: ${loose.join(", ")}`);
  const gotUp = Number.isFinite(events.rise);
  const end = gotUp ? events.rise - TICK / 2 : Infinity; // that frame belongs to the get-up
  checkFall(tally, trace, limits, end);
  checkFloor(tally, trace, limits);
  checkCarry(tally, trace, limits);
  if (kind !== "stumble") checkRest(tally, trace, limits, end);
  if (kind === "death") return;
  if (kind === "knock-down" && !(gotUp && Number.isFinite(events.up))) {
    tally.skip("jump, restored: the trace ends before the body stands");
    return;
  }
  checkJump(tally, trace, limits, kind === "stumble" ? events.fall : events.rise);
  checkRestored(tally, trace);
}

// ---- Start --------------------------------------------------------------------------------

function readLimits(given, unit = "studs") {
  const scale = STUDS[unit];
  const limits = { ...LIMITS, scale };
  for (const name of LENGTHS) limits[name] *= scale;
  for (const [name, value] of pairs(given, positive)) {
    if (!Object.hasOwn(LIMITS, name)) {
      throw new Error(`unknown limit ${name}; known: ${Object.keys(LIMITS).join(", ")}`);
    }
    limits[name] = value;
  }
  return limits;
}

function main(args) {
  const { values, positionals } = parseArgs({ args, allowPositionals: true, options: {
    limit: { type: "string", multiple: true }, allow: { type: "string" },
    json: { type: "string" }, force: { type: "boolean" } } });
  if (positionals.length !== 1) throw new Error("name one trace, a .json file");
  const allow = list(values.allow);
  const unknown = allow.find((name) => !CHECKS.includes(name));
  if (unknown) throw new Error(`unknown check ${unknown}; known: ${CHECKS.join(", ")}`);
  clearReport(values.json, TOOL, values.force);
  const trace = readTrace(positionals[0]);
  const tally = new Tally(TOOL);
  checkAll(tally, trace, readLimits(values.limit, trace.unit));
  allowed(tally, allow);
  return finish(tally, values.json);
}

if (isMain(import.meta.url)) start(TOOL, main);
