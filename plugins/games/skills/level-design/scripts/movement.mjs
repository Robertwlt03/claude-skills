// The movement of a character and how far and high it jumps, from the project's values or, where
// the level file has them, from a jump measured in play.
//
// Start:  not started alone; reach.mjs, leaks.mjs, jump-log.mjs and starter.mjs import it.
// Needs:  nothing. Reads and writes no files.

import { checkFields, fail, n } from "./level-fields.mjs";

const CLOSE = 1e-6; // relative: a ledge exactly as high as the jump must not fail by rounding
// Engine defaults, read from the official docs in December 2026. Unity and browser games have no
// movement defaults: their own code sets speed, jump and gravity. Unreal has some, but its docs do
// not name them, so they are asked for. `zUp`: the file holds x, y, z as the engine shows them.
export const ENGINES = {
  roblox: { speed: 16, gravity: 196.2, jumpSpeed: 50, bodyWidth: 4, bodyHeight: 5, maxSlope: 89,
    step: 1, doorHeight: 8, minWalkway: 5 },
  godot: { speed: 5, gravity: 9.8, jumpSpeed: 4.5, bodyWidth: 1, bodyHeight: 2, maxSlope: 45,
    step: 0 },
  godot2d: { speed: 300, gravity: 980, jumpSpeed: 400, bodyWidth: 20, bodyHeight: 30,
    maxSlope: 45, step: 0, yDown: true },
  unity: { gravity: 9.81, bodyWidth: 1, bodyHeight: 2, maxSlope: 45, step: 0.3 },
  unreal: { maxSlope: 45, step: 0, zUp: true },
  browser: { maxSlope: 45, step: 0 },
};
const NEEDED = ["speed", "gravity", "bodyWidth", "bodyHeight"];
const AXES = new Set(["yDown", "zUp"]); // not movement values, so never reported as assumed
export function movementOf(level) {
  if (!Object.hasOwn(ENGINES, level?.engine ?? "")) {
    fail(`"engine" must be one of ${Object.keys(ENGINES).join(", ")}`);
  }
  const defaults = ENGINES[level.engine];
  const given = { ...level.movement };
  checkFields(level.movement ?? {}, "movement", "movement");
  if (given.jumpHeight !== undefined && given.jumpSpeed !== undefined) {
    fail("give jumpHeight or jumpSpeed, only the one the project uses");
  }
  for (const key of ["gravity", "jumpSpeed", "fallGravity"]) { // engines differ in the sign
    if (given[key] !== undefined) given[key] = Math.abs(given[key]);
  }
  const jumpGiven = given.jumpHeight !== undefined || given.jumpSpeed !== undefined;
  const move = { fallGravity: given.gravity ?? defaults.gravity, coyote: 0, maxFall: Infinity,
    ...defaults, ...given };
  if (jumpGiven && given.jumpSpeed === undefined) {
    move.jumpSpeed = Math.sqrt(2 * move.gravity * given.jumpHeight);
  }
  for (const key of [...NEEDED, "jumpSpeed"]) {
    if (move[key] === undefined) fail(`movement.${key} is missing: read it from the project`);
  }
  move.apex = move.jumpSpeed ** 2 / (2 * move.gravity);
  move.airShare = 1;
  move.assumed = Object.keys(defaults)
    .filter((key) => given[key] === undefined && !AXES.has(key)
      && !(key === "jumpSpeed" && jumpGiven));
  readSources(move, given);
  return given.measured ? useMeasured(move, given.measured) : move;
}

// Where each value comes from. What the file calls assumed is listed like an engine default.
function readSources(move, given) {
  const sources = given.sources ?? {};
  checkFields(sources, "sources", "movement sources");
  for (const [key, origin] of Object.entries(sources).filter(([name]) => name !== "note")) {
    if (given[key] === undefined) fail(`movement sources names "${key}", which has no value`);
    if (origin === "assumed") move.assumed.push(key);
  }
}

// A measurement belongs to the values it was made with: after a change it proves nothing.
function checkStale(move, made = {}) {
  checkFields(made, "measured with", "movement measured with");
  const now = { speed: move.speed, gravity: move.gravity, jumpSpeed: move.jumpSpeed,
    jumpHeight: move.apex };
  for (const [key, value] of Object.entries(made).filter(([name]) => name !== "note")) {
    if (Math.abs(Math.abs(Number(value)) / now[key] - 1) < 0.01) continue;
    fail(`the jump was measured with ${key} ${n(value)}, now it is ${n(now[key])}: measure again`);
  }
}

// A measured jump replaces the calculated one. The arc keeps its shape: it is stretched until its
// top and its length on the level are the measured ones.
function useMeasured(move, measured) {
  checkFields(measured, "measured", "movement measured");
  const { jumpHeight, jumpDistance } = measured;
  if (!jumpHeight && !jumpDistance) fail("movement measured needs jumpHeight or jumpDistance");
  checkStale(move, measured.with);
  const formula = { height: move.apex, distance: reach(move, 0) };
  const apex = jumpHeight ?? move.apex;
  const lifted = { ...move, apex, jumpSpeed: Math.sqrt(2 * move.gravity * apex) };
  const airShare = jumpDistance ? jumpDistance / reach(lifted, 0) : 1;
  return { ...lifted, airShare, formula, measured };
}

/** The strongest character: the normal one with the changes named under "strongest". */
export function strongestOf(level, normal) {
  const { extraJumps = 0, ...changes } = level.strongest ?? {};
  checkFields(level.strongest ?? {}, "strongest", "strongest");
  const { sources, ...movement } = { ...level.movement };
  if (changes.jumpSpeed !== undefined) delete movement.jumpHeight;
  if (changes.jumpHeight !== undefined) delete movement.jumpSpeed;
  if (Object.keys(changes).length) delete movement.measured;
  const move = movementOf({ engine: level.engine, movement: { ...movement, ...changes } });
  if (!move.measured && normal.measured) { // where the normal one beats its formula, so may this
    move.apex *= Math.max(1, normal.apex / normal.formula.height);
    move.jumpSpeed = Math.sqrt(2 * move.gravity * move.apex);
    move.airShare = Math.max(1, normal.airShare);
  }
  const strong = { ...move, extraJumps };
  const less = 1 - 1e-3;
  if (leapHeight(strong) < less * normal.apex || leapReach(strong, 0) < less * reach(normal, 0)) {
    fail('"strongest" jumps less high or far than "movement": give the values with all upgrades');
  }
  return strong;
}

export function fallTime(move, depth) {
  const { fallGravity: g, maxFall: cap } = move;
  const capDepth = cap ** 2 / (2 * g); // how deep a fall is when it hits its top speed
  return depth <= capDepth ? Math.sqrt((2 * depth) / g) : cap / g + (depth - capDepth) / cap;
}

// How high the feet get under a ceiling `headroom` above the take-off.
export const apexUnder = (move, headroom = Infinity) =>
  Math.min(move.apex, headroom - move.bodyHeight);

// Widest gap for a landing `rise` above (+) or below (-) the take-off, edge to edge, with the
// body's middle on both edges. `headroom` is the clear height over the take-off. Null: too high.
export function reach(move, rise, headroom) {
  const apex = apexUnder(move, headroom);
  if (apex <= 0 || rise > apex + CLOSE * move.apex) return null;
  const left = Math.max(0, move.jumpSpeed ** 2 - 2 * move.gravity * apex); // speed squared up there
  const up = (move.jumpSpeed - Math.sqrt(left)) / move.gravity;
  const wide = move.speed * move.airShare * (up + fallTime(move, Math.max(0, apex - rise)));
  return Number.isFinite(wide) ? wide : fail(`no usable reach at rise ${rise}: check the values`);
}

// The same jump pressed at the last moment of coyote time: further out, but already falling.
export function lateReach(move, rise, headroom = Infinity) {
  const sunk = 0.5 * move.fallGravity * move.coyote ** 2;
  const rest = reach(move, rise + sunk, headroom + sunk);
  const early = reach(move, rise, headroom);
  if (early === null) return null;
  return Math.max(early, rest === null ? 0 : rest + move.speed * move.coyote);
}

/** How high a character with extra jumps in the air gets its feet. */
export const leapHeight = (move, headroom = Infinity) =>
  Math.min((1 + move.extraJumps) * move.apex, headroom - move.bodyHeight);

// The widest gap with extra jumps. The time in the air is longest when every jump falls equally
// deep, so each of them covers the same share of the rise. A roof counts for every jump.
export function leapReach(move, rise, headroom) {
  const jumps = 1 + move.extraJumps;
  const each = reach(move, rise / jumps, headroom);
  return each === null ? null : (jumps - 1) * each + lateReach(move, rise / jumps, headroom);
}
