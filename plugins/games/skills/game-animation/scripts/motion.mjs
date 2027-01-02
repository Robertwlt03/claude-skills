// Measures how a figure moves, 120 times a second: joints that jump, knees and elbows that bend the
// wrong way, feet that slide or sink. It does not care whether the poses come from a GLB or were
// written down by an engine while the game ran.
//
// Start:  imported by glb-check.mjs, not started itself
// Needs:  Node 22 or newer, no packages.
// A film is { where, loop, strike, step, size, rest, spots, turns, tracks, soles }: places and
// turns of the named bones at every moment. What a film lacks is named as not run, never passed.

import {
  angle, cross, dot, inverse, minus, product, rotated, size, towards, unit,
} from "./glb.mjs";

export const RATE = 120;
const PITCH = RATE / 30; // one frame at 30 a second: jumps are counted in these
export const LIMITS = { // degrees, and shares of the figure's size; starting values
  pop: 28, strikePop: 45, popRatio: 2, lonely: 3, spike: 15, spikeRatio: 1.7, bigSpike: 30,
  rootPop: 0.1, rootSpike: 0.04, bend: [-8, 150], sideways: 25, slide: 0.015, sink: 0.01,
  treads: 0.1, // of the figure's size a second: from there on the floor runs under the feet
  near: 0.01, shortest: 0.05, landing: 0.06, upright: 40,
  before: 0.25, after: 0.12, // seconds around contact
};

// ---- Which bone is what -------------------------------------------------------------------

const SIDES = ["left", "right"];
const LIMBS = { Leg: ["UpperLeg", "LowerLeg", "Foot"], Arm: ["UpperArm", "LowerArm", "Hand"] };
export const PARENTS = Object.fromEntries([["hips", null], ["head", "hips"],
  ...SIDES.flatMap((side) => Object.values(LIMBS).flatMap((row) => row.map((part, index) => [
    `${side}${part}`, index ? `${side}${row[index - 1]}` : "hips"]))),
  ...SIDES.map((side) => [`${side}Toes`, `${side}Foot`])]);
const ROLES = Object.keys(PARENTS);
const OPTIONAL = new Set(["leftToes", "rightToes"]);
const capital = (word) => word[0].toUpperCase() + word.slice(1);

const sided = (rows, name) => Object.fromEntries(SIDES.flatMap((side) => Object.entries(rows)
  .map(([part, bone]) => [`${side}${part}`, name(side, bone)])));
const KNOWN = {
  r15: { hips: "LowerTorso", head: "Head", ...sided(Object.fromEntries(Object.values(LIMBS).flat()
    .map((part) => [part, part])), (side, bone) => capital(side) + bone) },
  mixamo: { hips: "Hips", head: "Head", ...sided({ UpperLeg: "UpLeg", LowerLeg: "Leg",
    Foot: "Foot", Toes: "ToeBase", UpperArm: "Arm", LowerArm: "ForeArm", Hand: "Hand" },
  (side, bone) => capital(side) + bone) },
  unreal: { hips: "pelvis", head: "head", ...sided({ UpperLeg: "thigh", LowerLeg: "calf",
    Foot: "foot", Toes: "ball", UpperArm: "upperarm", LowerArm: "lowerarm", Hand: "hand" },
  (side, bone) => `${bone}_${side[0]}`) },
};

const plain = (name) => name.toLowerCase().replace(/^.*:/, "").replace(/^mixamorig\d*/, "")
  .replace(/[^\p{L}\p{N}]/gu, "");

// { role: name of a bone as the file spells it } for a map of wishes; missing ones are listed.
function matched(wishes, names) {
  const byPlain = new Map(names.map((name) => [plain(name), name]));
  const found = {};
  const missing = [];
  for (const [role, wish] of Object.entries(wishes)) {
    const name = wish === null ? null : names.find((own) => own === wish)
      ?? byPlain.get(plain(wish));
    if (name) found[role] = name;
    else if (wish !== null && !OPTIONAL.has(role)) missing.push(`${role} (${wish})`);
  }
  return { found, missing };
}

// `own` is a map somebody wrote, or null to try the usual names. A limb that is set to null is one
// the figure does not have.
export function bonesOf(names, own = null) {
  if (!own) {
    for (const [kind, wishes] of Object.entries(KNOWN)) {
      const { found, missing } = matched(wishes, names);
      if (missing.length === 0) return { kind, bones: found };
    }
    return null;
  }
  const odd = Object.keys(own).filter((role) => !ROLES.includes(role));
  if (odd.length > 0) throw new Error(`no role ${odd.join(", ")}; known: ${ROLES.join(", ")}`);
  const silent = ROLES.filter((role) => own[role] === undefined && !OPTIONAL.has(role));
  if (silent.length > 0) {
    throw new Error(`the map says nothing about ${silent.join(", ")}; null means there is none`);
  }
  const { found, missing } = matched(own, names);
  if (missing.length > 0) throw new Error(`bones not found: ${missing.join(", ")}`);
  return { kind: "own map", bones: found };
}

// ---- Jumps --------------------------------------------------------------------------------

const turning = (value) => value.length === 4;
const apart = (one, two) => {
  if (turning(one)) return angle(one, two);
  return size(minus(one, two));
};

// Reads a row at a place that may lie outside the clip: a loop goes on there, other clips do not.
function at(row, index, loop) {
  const last = row.length - 1;
  if (index >= 0 && index <= last) return row[index];
  return loop ? row[((index % last) + last) % last] : null;
}

function stepFrom(row, index, loop) {
  const [one, two] = [at(row, index, loop), at(row, index + PITCH, loop)];
  return one && two ? apart(one, two) : 0;
}

function off(row, before, index, after, loop) {
  const ends = [at(row, before, loop), at(row, after, loop)];
  if (!ends[0] || !ends[1]) return 0;
  const middle = towards(...ends, (index - before) / (after - before), turning(ends[0]));
  return apart(middle, at(row, index, loop));
}

// How far the moments between two others stand off, and how far those two do without them.
function jut(row, before, after, loop) {
  const inside = [];
  for (let index = before + PITCH; index < after; index += PITCH) {
    inside.push(off(row, before, index, after, loop));
  }
  return [Math.min(...inside), Math.max(off(row, before - PITCH, before, after, loop),
    off(row, before, after, after + PITCH, loop))];
}

// A root that carries the figure along does not come back to where the loop began.
const loopOf = (track, film) => film.loop && !(track.limits && film.travels);

// One step that stands out from those beside it, as [size, limit]. In a sprint a thigh does that as
// well, 36 degrees and 2.7 times its neighbors, so a step that is less lonely has to be larger.
function popAt(track, index, film) {
  const loop = loopOf(track, film);
  const steps = track.rows.map((row) => [stepFrom(row, index, loop),
    Math.max(stepFrom(row, index - PITCH, loop), stepFrom(row, index + PITCH, loop))]);
  const stands = (ratio) => steps.every(([step, beside]) => step > ratio * beside);
  const whips = track.whips && inBlow(film, index);
  const large = track.limits ? track.limits.pop * 1.5 : LIMITS.strikePop;
  const small = track.limits?.pop ?? (whips ? LIMITS.strikePop : LIMITS.pop);
  const step = stands(LIMITS.popRatio) ? Math.min(...steps.map(([own]) => own)) : 0;
  return [step, stands(LIMITS.lonely) ? small : large];
}

function spikeAt(track, index, film) {
  const limit = track.limits?.spike ?? LIMITS.spike;
  const big = track.limits ? Infinity : LIMITS.bigSpike;
  const loop = loopOf(track, film);
  let found = 0;
  for (const wide of [1, 2, 3]) {
    const after = index + (wide + 1) * PITCH;
    if (!loop && after >= film.count) break;
    const sizes = track.rows.map((row) => jut(row, index, after, loop));
    const least = Math.min(...sizes.map(([own]) => own));
    const alone = sizes.map(([own, around]) => own > LIMITS.spikeRatio * around);
    const slow = 1 + (wide - 1) / 4;
    const counts = least > limit * slow && alone.every(Boolean)
      || least > big * slow && alone.some(Boolean);
    if (counts) found = Math.max(found, least);
  }
  return found;
}

const inBlow = (film, index) => {
  const time = index * film.step;
  return film.strike !== undefined && time > film.strike - LIMITS.before
    && time < film.strike + LIMITS.after;
};

export function popProblems(film) {
  const problems = [];
  for (const track of film.tracks) {
    let worst = null;
    const unitName = track.limits ? "of the figure's size" : "degrees";
    const show = (value) => (track.limits ? `${(value * 100).toFixed(0)} %` : value.toFixed(0));
    for (let index = 0; index < film.count; index += 1) {
      const [pop, limit] = popAt(track, index, film);
      const spike = spikeAt(track, index, film);
      const [value, text] = pop > limit ? [pop, "jumps"] : [spike, "jumps out and back"];
      if (value > (worst?.value ?? 0)) worst = { value, text, time: index * film.step };
    }
    if (worst) {
      problems.push([worst.value, `${track.name} ${worst.text} by ${show(worst.value)} ${unitName} `
        + `within a frame at ${worst.time.toFixed(2)} s`]);
    }
  }
  // A jump carries everything below it along: the largest says the most.
  return problems.sort(([one], [two]) => two - one).slice(0, 4).map(([, text]) => text);
}

// ---- Knees and elbows ---------------------------------------------------------------------

// Right, up and forward of the figure in its rest pose, or a reason why it cannot be told.
function stance({ rest }) {
  if (!rest?.turns) return { reason: "needs the turns of the bones and a rest pose" };
  const { spots } = rest;
  if (!spots.leftUpperLeg || !spots.rightUpperLeg) return { reason: "the map names no legs" };
  const right = unit(minus(spots.rightUpperLeg, spots.leftUpperLeg));
  const up = unit(minus(spots.head, spots.hips));
  const wide = (one, two) => (Math.acos(Math.max(-1, Math.min(1, dot(one, two)))) * 180) / Math.PI;
  const legs = SIDES.map((side) => unit(minus(spots[`${side}UpperLeg`], spots[`${side}Foot`])));
  if (wide(up, [0, 1, 0]) > LIMITS.upright || legs.some((leg) => wide(leg, up) > LIMITS.upright)) {
    return { reason: "the rest pose does not stand upright, so it does not tell front from back" };
  }
  const ahead = unit(cross(up, right));
  const backward = SIDES.some((side) => spots[`${side}Toes`]
    && dot(minus(spots[`${side}Toes`], spots[`${side}Foot`]), ahead) < 0);
  if (backward) return { reason: "toes point backward: are left and right swapped in the map?" };
  return { ahead };
}

// The hinge turns around a line that is fixed in the upper bone. The rest pose tells where it is:
// a knee folds backward from there, an elbow forward. Sideways counts from the rest pose, because
// the joints of many figures do not lie in one line.
function hinge({ rest }, ahead, names, way) {
  const [upper, lower, end] = names.map((name) => rest.spots[name]);
  const bone = unit(minus(end, lower));
  const line = cross(bone, ahead.map((value) => value * way));
  if (size(line) < 0.3) return null;
  const back = inverse(rest.turns[names[0]]);
  const joint = { bone: rotated(back, bone), line: rotated(back, unit(line)) };
  return { ...joint, own: -folded(joint, rotated(back, unit(minus(lower, upper)))) };
}

const folded = ({ bone, line }, now) => (Math.atan2(dot(cross(bone, now), line), dot(bone, now))
  * 180) / Math.PI;

function bendAt(film, joint, names, index) {
  const [, lower, end] = names.map((name) => film.spots[name][index]);
  const now = rotated(inverse(film.turns[names[0]][index]), unit(minus(end, lower)));
  const aside = Math.max(-1, Math.min(1, dot(now, joint.line)));
  return { bend: joint.own + folded(joint, now), sideways: (Math.asin(aside) * 180) / Math.PI };
}

function limbProblems(film, joint, names) {
  const [low, high] = LIMITS.bend;
  const rows = film.spots[names[0]].map((_, index) => ({ time: index * film.step,
    ...bendAt(film, joint, names, index) }));
  const most = (read) => rows.reduce((best, row) => (read(row) > read(best) ? row : best));
  const wrong = most(({ bend }) => Math.max(low - bend, bend - high));
  const aside = most(({ sideways }) => Math.abs(sideways));
  const problems = [];
  if (wrong.bend < low || wrong.bend > high) {
    problems.push(`${names[1]} bends ${wrong.bend.toFixed(0)} degrees at `
      + `${wrong.time.toFixed(2)} s, legal ${low} to ${high}`);
  }
  if (Math.abs(aside.sideways) > LIMITS.sideways) {
    problems.push(`${names[1]} bends ${Math.abs(aside.sideways).toFixed(0)} degrees sideways at `
      + `${aside.time.toFixed(2)} s`);
  }
  return problems;
}

// { problems } or { reason } why nothing was measured
export function hingeProblems(film) {
  const { ahead, reason } = stance(film);
  if (reason) return { reason };
  const problems = [];
  for (const side of SIDES) {
    for (const [limb, way] of [["Leg", -1], ["Arm", 1]]) {
      const names = LIMBS[limb].map((part) => `${side}${part}`);
      if (!names.every((name) => film.spots[name])) continue;
      const joint = hinge(film, ahead, names, way);
      if (!joint) return { reason: `${names[0]} points ahead at rest; no side to bend to` };
      problems.push(...limbProblems(film, joint, names));
    }
  }
  return { problems };
}

// ---- Feet ---------------------------------------------------------------------------------

const level = ([x, , z]) => [x, z];
const median = (values) => values.toSorted((one, two) => one - two)[values.length >> 1];

// Stretches in which a foot is down, as [first, last] moment; in a loop one may run over the seam.
export function stands(film, points) {
  const heights = points[0].map((_, index) => Math.min(...points.map((row) => row[index][1])));
  const down = heights.map((height) => height <= LIMITS.near * film.size);
  const found = [];
  const turns = film.loop && !down.every(Boolean) ? down.length - 1 : 0;
  const start = turns ? down.indexOf(false) : 0;
  let since = null;
  for (let index = start; index <= start + (turns || down.length); index += 1) {
    const holds = turns ? down[index % turns] : down[index];
    if (holds && since === null) since = index;
    if (!holds && since !== null) {
      found.push([since, index - 1]);
      since = null;
    }
  }
  return found.filter(([from, to]) => (to - from) * film.step >= LIMITS.shortest)
    .map((stretch) => ({ stretch, heights }));
}

// The middle half: at both ends a foot that lands or leaves is low as well, but moves.
function core([from, to]) {
  const edge = Math.round((to - from) / 4);
  return Array.from({ length: to - from - 2 * edge }, (_, index) => from + edge + index);
}

// How each point of the sole moves over the floor from one moment to the next, per second.
function ways(film, points, index) {
  const last = film.count;
  const [one, two] = [index % last, (index % last) + 1];
  return points.map((row) => minus(level(row[two]), level(row[one])).map((way) => way / film.step));
}

function slideOf(film, points, stretch, ground) {
  let slid = [0, 0];
  let farthest = 0;
  for (const index of core(stretch)) {
    const rest = ways(film, points, index).map((way) => minus(way, ground));
    const least = rest.reduce((best, way) => (size(way) < size(best) ? way : best));
    slid = slid.map((value, axis) => value + least[axis] * film.step);
    farthest = Math.max(farthest, size(slid));
  }
  return farthest / film.size;
}

// The speed of the floor under the figure that fits most of its steps. On the spot a walk pulls the
// floor back; standing still is tried as well, or one foot that slides would drag the floor along.
function groundOf(film, feet) {
  const lowest = ({ points, rows }) => rows.flatMap(({ stretch }) => core(stretch).map((index) => {
    const now = points.map((row) => row[index % film.count][1]);
    return ways(film, points, index)[now.indexOf(Math.min(...now))];
  }));
  const middle = (rows) => [0, 1].map((axis) => median(rows.map((way) => way[axis])));
  const each = feet.map(lowest).filter((rows) => rows.length > 0);
  const tries = [[0, 0], ...(film.travels ? [] : [...each, each.flat()].map(middle))];
  const cost = (ground) => feet.reduce((sum, { points, rows }) => sum + rows.reduce(
    (part, { stretch }) => part + slideOf(film, points, stretch, ground), 0), 0);
  return tries.reduce((best, ground) => (cost(ground) < cost(best) - 1e-4 ? ground : best));
}

// { problems, ground, landings } or { reason }
export function footProblems(film) {
  if (!film.soles) return { reason: film.noSoles };
  const feet = Object.entries(film.soles).map(([name, points]) => ({ name, points,
    rows: stands(film, points) }));
  const ground = groundOf(film, feet);
  const problems = [];
  const landings = {};
  for (const { name, points, rows } of feet) {
    const slides = rows.map(({ stretch }) => [slideOf(film, points, stretch, ground), stretch[0]]);
    const [slid, from] = slides.reduce((best, one) => (one[0] > best[0] ? one : best), [0, 0]);
    if (slid > LIMITS.slide) {
      problems.push(`${name} slides ${(slid * 100).toFixed(1)} % of the figure's size while it `
        + `stands, from ${((from % film.count) * film.step).toFixed(2)} s on`);
    }
    const heights = points[0].map((_, index) => Math.min(...points.map((row) => row[index][1])));
    const deepest = Math.min(...heights);
    if (deepest < -LIMITS.sink * film.size) {
      problems.push(`${name} goes ${((-deepest / film.size) * 100).toFixed(1)} % of the figure's `
        + `size into the ground at ${(heights.indexOf(deepest) * film.step).toFixed(2)} s`);
    }
    if (rows.length > 0) landings[name] = (rows.at(-1).stretch[0] % film.count) / film.count;
  }
  // Seen once, a walk on the spot is cut in the middle of a step, which looks like a slide.
  const slid = problems.some((problem) => problem.includes(" slides "));
  if (slid && !film.declared && !film.loop && size(ground) > LIMITS.treads * film.size) {
    return { reason: "the floor seems to run under it; name the clip in --loops if it repeats, or "
      + "in --once if it does not" };
  }
  return { problems, ground: size(ground), landings };
}

// Loops that fade into each other have to put the same foot down at the same share of the loop.
export function landingProblems(one, two, names) {
  const gaps = Object.keys(one).filter((foot) => foot in two)
    .map((foot) => [((two[foot] - one[foot] + 1.5) % 1) - 0.5, foot]);
  if (gaps.length < 2) return null;
  const [gap, foot] = gaps.reduce((best, row) => (
    Math.abs(row[0]) > Math.abs(best[0]) ? row : best));
  if (Math.abs(gap) <= LIMITS.landing) return [];
  return [`${foot} lands ${Math.abs(gap).toFixed(2)} of a loop `
    + `${gap > 0 ? "later" : "earlier"} in ${names[1]} than in ${names[0]}: start it shifted`];
}

// ---- Films --------------------------------------------------------------------------------

// Places and turns of named bones as tracks: each bone against the one above it and in the world.
export function tracksOf(spots, turns) {
  return Object.keys(spots).filter((role) => PARENTS[role]).map((role) => {
    const above = PARENTS[role];
    const whips = !/head|Leg|Foot|Toes/.test(role);
    if (!turns) {
      return { name: role, whips, rows: [spots[role].map((spot, index) => unit(
        minus(spot, spots[above][index])).map((value) => (value * 180) / Math.PI))] };
    }
    return { name: role, whips, rows: [turns[role], turns[role].map((turn, index) => product(
      inverse(turns[above][index]), turn))] };
  });
}

export const rootTrack = (name, spots, figure) => ({ name, limits: {
  pop: LIMITS.rootPop, spike: LIMITS.rootSpike },
rows: [spots.map((spot) => spot.map((value) => value / figure))] });
