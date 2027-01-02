// Turns jumps recorded in the running game into the "measured" entry of a level file.
//
// Start:  node jump-log.mjs <log.txt> <level.json>
// Needs:  Node 22 or later. Reads only the two files, writes nothing. The log holds one line per
//         physics step, JUMPLOG <seconds> <x> <up> <z> <1 on the ground, 0 in the air>, with any
//         text before it; references/proof.md has the recipe. Exit 0 with a measurement, 1 when
//         the game moves differently than the level file says, 2 when nothing could be measured.

import { existsSync, readFileSync, realpathSync } from "node:fs";
import process from "node:process";
import { fileURLToPath } from "node:url";

import { fail, n } from "./level-fields.mjs";
import { movementOf, reach } from "./movement.mjs";

const SLOWEST_STEP = 1 / 29; // seconds: a coarser log misses the top of the jump
const TRIES = 3; // judgment, as the next three
const SPREAD = 0.1; // how much the longest jump may differ from the shortest
const SAME_SPEED = 0.03;
const LEVEL = 0.02; // of the jump's height: landing this far off is still level
const RUN_UP = 0.2; // seconds before the take-off in which the speed is read

const across = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function readLog(text) {
  const rows = text.split(/\r?\n/).filter((line) => line.includes("JUMPLOG"));
  return rows.map((line, i) => {
    const values = line.slice(line.indexOf("JUMPLOG") + 7).trim().split(/[\s,;]+/).map(Number);
    if (values.length !== 5 || !values.every(Number.isFinite) || ![0, 1].includes(values[4])) {
      fail(`JUMPLOG line ${i + 1} needs seconds, x, up, z and 1 or 0: "${line.trim()}"`);
    }
    const [time, x, up, z, ground] = values;
    return { time, x, up, z, ground: ground === 1 };
  });
}

function checkSteps(samples) {
  const steps = samples.slice(1).map((sample, i) => sample.time - samples[i].time);
  if (!steps.length) fail("the log has no JUMPLOG lines");
  if (steps.some((step) => step <= 0)) fail("the seconds do not grow from line to line");
  const slow = Math.max(...steps);
  if (slow > SLOWEST_STEP) fail(`two samples lie ${n(slow)} s apart: record every physics step`);
}

// Every time in the air that has a floor before and after it.
function flights(samples) {
  const found = [];
  let off = null;
  samples.forEach((sample, i) => {
    if (i && !sample.ground && samples[i - 1].ground) off = i - 1;
    if (!sample.ground || off === null || i === off) return;
    found.push({ off, land: i });
    off = null;
  });
  return found;
}

function measure(samples, { off, land }) {
  const start = samples[off];
  const air = samples.slice(off, land).filter(({ up }) => up >= start.up);
  const before = samples.slice(0, off).filter((s) => start.time - s.time <= RUN_UP * 1.01);
  const covered = before.length && start.time - before[0].time >= 0.8 * RUN_UP;
  const run = covered && before.every(({ ground }) => ground)
    ? across(before[0], start) / (start.time - before[0].time) : 0;
  return { height: Math.max(...air.map(({ up }) => up)) - start.up, run,
    distance: across(air.at(-1), start), // the last place not below the take-off: never too far
    sunk: samples[land].up - start.up };
}

const shortest = (jumps, key) => Math.min(...jumps.map((jump) => jump[key]));

/** The measured entry, and a sentence for every way in which the game differs from the file. */
export function measureJumps(samples, movement, move) {
  checkSteps(samples);
  const jumps = flights(samples).map((flight) => measure(samples, flight))
    .filter(({ height }) => height > 0.1 * move.apex); // a step down from an edge is no jump
  const level = jumps.filter(({ height, sunk }) => Math.abs(sunk) <= LEVEL * height);
  const top = Math.max(0, ...level.map(({ run }) => run));
  const full = level.filter(({ run }) => run > 0 && run >= (1 - SAME_SPEED) * top);
  if (full.length < TRIES) {
    fail(`${jumps.length} jumps found, ${level.length} of them landed level, ${full.length} at `
      + `full speed: ${TRIES} such jumps are needed`);
  }
  for (const key of ["height", "distance"]) {
    const [low, high] = [shortest(full, key), Math.max(...full.map((jump) => jump[key]))];
    if (high > low * (1 + SPREAD)) {
      fail(`the ${key} differs from ${n(low)} to ${n(high)}: hold the button and the direction`);
    }
  }
  const { speed = move.speed, gravity = move.gravity, jumpHeight } = movement;
  const jump = jumpHeight === undefined ? { jumpSpeed: move.jumpSpeed } : { jumpHeight };
  const measured = { jumpHeight: Number(n(shortest(full, "height"))),
    jumpDistance: Number(n(shortest(full, "distance"))),
    with: { speed, gravity: Math.abs(gravity), ...jump },
    source: `shortest of ${full.length} jumps recorded in play` };
  const faults = Math.abs(top / speed - 1) <= SAME_SPEED ? [] : [
    `it runs ${n(top)} per second, the level file says ${n(speed)}: find what changes the speed`];
  return { measured, faults };
}

function main([logFile, levelFile]) {
  if (!logFile || !levelFile) {
    console.error("usage: node jump-log.mjs <log.txt> <level.json>");
    return 2;
  }
  try {
    const level = JSON.parse(readFileSync(levelFile, "utf8").replace(/^\uFEFF/, ""));
    const { measured: old, ...movement } = { ...level.movement }; // an older one has no say here
    const move = movementOf({ ...level, movement });
    const samples = readLog(readFileSync(logFile, "utf8"));
    const { measured, faults } = measureJumps(samples, movement, move);
    console.log(`${faults.length ? "FAIL" : "PASS"}  jump measured: ${measured.jumpHeight} high, `
      + `${measured.jumpDistance} far; the formula says ${n(move.apex)} and ${n(reach(move, 0))}`);
    for (const fault of faults) console.log(fault);
    const entry = `put into "movement":\n"measured": ${JSON.stringify(measured)}`;
    if (!faults.length) console.log(entry);
    return faults.length ? 1 : 0;
  } catch (error) {
    console.log(`NOT RUN  jump not measured: ${error.message}`);
    return 2;
  }
}

const started = process.argv[1];
if (started && existsSync(started)
  && realpathSync(started) === realpathSync(fileURLToPath(import.meta.url))) {
  process.exitCode = main(process.argv.slice(2));
}
