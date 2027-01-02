// Judges the camera of a recorded cutscene: is the subject in the picture, does nothing jump
// unannounced, is the camera calm, and does every way out leave the game in the same state?
//
// Start:  not started alone; feel-check.mjs imports it. references/proof.md has the format.
// Needs:  nothing. Reads and writes nothing.

import { flashBurst } from "./feel-flashes.mjs";

/** The ways out a scene is recorded with, unless its header names fewer. */
export const EXITS = ["finished", "skipped", "died", "left", "failed"];

/** Starting values to tune. Lengths count in body heights, so they fit studs and meters. */
export const SCENE_LIMITS = {
  speed: 12, // body heights a second
  turn: 90, // degrees a second
  zoom: 30, // degrees of the field of view a second
};
const JUMP = { move: 0.5, turn: 20, zoom: 8 }; // more than this in one frame, and too fast
const SAME = { move: 0.1, turn: 3, zoom: 2 }; // a cut that changes less shows nothing new
const STILL = { move: 0.02, turn: 1, zoom: 0.5 }; // a picture that stands, over its whole shot
const EDGE = 0.9; // from the middle (0) to the edge (1) of the picture
const MOST_LOST = 0.1; // share of a shot's frames
const TINY = 1e-6;

const isPositive = (value) => Number.isFinite(value) && value > 0;
const isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
const isSimple = (value) => ["string", "number", "boolean"].includes(typeof value);
const isPoint = (value) =>
  Array.isArray(value) && value.length === 3 && value.every(Number.isFinite);

const FIELDS = {
  height: [isPositive, "the height of a figure in the units of the game, such as 5 or 1.8"],
  aspect: [(value) => [value].flat().length > 0 && [value].flat().every(isPositive),
    "width divided by height of the picture, one number or a list"],
  up: [(value) => value === "y" || value === "z", "\"y\" or \"z\""],
  end: [(value) => isObject(value) && Object.keys(value).length > 0
    && Object.values(value).every(isSimple), "the wanted end state, such as {\"door\":\"open\"}"],
  exits: [(value) => Array.isArray(value) && value.length > 0
    && value.every((name) => EXITS.includes(name)), `a list out of ${EXITS.join(", ")}`],
  limits: [(value) => isObject(value) && Object.entries(value).every(([key, limit]) =>
    Object.hasOwn(SCENE_LIMITS, key) && isPositive(limit)),
  `numbers above 0 for ${Object.keys(SCENE_LIMITS).join(", ")}`],
};

/** The checked "scene" of a header with every missing value filled in. Throws on a wrong one. */
export function sceneOf(scene, where) {
  if (!isObject(scene)) throw new Error(`${where} "scene" must be an object`);
  for (const [key, value] of Object.entries(scene)) {
    if (!Object.hasOwn(FIELDS, key)) {
      const known = Object.keys(FIELDS).join(", ");
      throw new Error(`${where} unknown field "${key}" in "scene"; known are ${known}`);
    }
    const [fits, wanted] = FIELDS[key];
    if (!fits(value)) {
      throw new Error(`${where} "scene.${key}" is ${JSON.stringify(value)}, it must be ${wanted}`);
    }
  }
  if (!scene.height) throw new Error(`${where} "scene.height" is missing: ${FIELDS.height[1]}`);
  return { up: "y", exits: EXITS, ...scene, aspect: [scene.aspect ?? 16 / 9].flat(),
    limits: { ...SCENE_LIMITS, ...scene.limits } };
}

/** One line for everything that lets more pass than the skill's own limits do. */
export function looserScene({ limits, exits }) {
  const left = EXITS.filter((name) => !exits.includes(name));
  return [
    ...Object.entries(limits).filter(([key, limit]) => limit > SCENE_LIMITS[key]).map(
      ([key, limit]) => `looser limit: the header sets scene.limits.${key} to ${limit}, `
        + `the skill's own is ${SCENE_LIMITS[key]}`),
    ...(left.length ? [`looser: the scene is not checked for the exits ${left.join(", ")}`] : []),
  ];
}

const fail = (frame, message) => ({ file: frame.where, message });
const rounded = (value) => Math.round(value * 10) / 10;
const minus = (a, b) => a.map((value, axis) => value - b[axis]);
const dot = (a, b) => a.reduce((sum, value, axis) => sum + value * b[axis], 0);
const size = (a) => Math.hypot(...a);
const scaled = (a, factor) => a.map((value) => value * factor);
const cross = ([a, b, c], [x, y, z]) => [b * z - c * y, c * x - a * z, a * y - b * x];
const degrees = (radians) => (radians * 180) / Math.PI;
const angle = (a, b) => degrees(Math.atan2(size(cross(a, b)), dot(a, b)));

// Why the camera cannot be judged in this run, or "" when it can.
function cameraGap(run) {
  const bad = run.frames.find((f) => !isPoint(f.cam) || !isPoint(f.look) || size(f.look) < TINY
    || !(f.lens > 0 && f.lens < 180));
  return bad ? `${bad.where} needs "cam" and "look" as [x,y,z] and "lens" in degrees` : "";
}

const withCamera = (check) => (run) => {
  const gap = cameraGap(run);
  return gap ? { missing: gap } : check(run);
};

// The frames that belong to the scene: until the cleanup has run.
function shownIn(run) {
  const end = run.frames.findIndex((frame) => frame.ended);
  return end < 0 ? run.frames : run.frames.slice(0, end);
}

// How much the picture changes between two frames; lengths in body heights.
function change(run, a, b) {
  return { move: size(minus(b.cam, a.cam)) / run.header.scene.height, turn: angle(a.look, b.look),
    zoom: Math.abs(b.lens - a.lens) };
}

const pairs = (frames) => frames.slice(1).map((frame, index) => [frames[index], frame]);

// One list of frames per shot; frames before the first announced cut belong to the game.
function shotsOf(run) {
  const shots = [];
  for (const frame of shownIn(run)) {
    if (frame.cut || !shots.length) shots.push([]);
    shots.at(-1).push(frame);
  }
  return shownIn(run)[0]?.cut || shots.length < 2 ? shots : shots.slice(1);
}

// Whether the point lies inside the picture, for every shape of screen the header names.
function inPicture(run, frame) {
  const { up, aspect } = run.header.scene;
  const ahead = scaled(frame.look, 1 / size(frame.look));
  const right = cross(ahead, frame.top ?? (up === "y" ? [0, 1, 0] : [0, 0, 1]));
  const to = minus(frame.subject, frame.cam);
  const depth = dot(to, ahead);
  const width = size(right);
  if (depth <= 0 || width < TINY) return false;
  const side = scaled(right, 1 / width);
  const half = depth * Math.tan((frame.lens * Math.PI) / 360) * EDGE;
  return Math.abs(dot(to, cross(side, ahead))) <= half
    && aspect.every((shape) => Math.abs(dot(to, side)) <= half * shape);
}

// Why a subject cannot be judged, or "".
function subjectGap(run) {
  for (const shot of shotsOf(run)) {
    const bad = shot.find((f) => f.subject !== false && !isPoint(f.subject));
    if (bad) return `${bad.where} needs "subject" as [x,y,z], or false when there is none`;
    if (shot.every((f) => f.subject === false)) return `${shot[0].where} this shot has no subject`;
    const down = shot.find((f) => f.subject && !isPoint(f.top)
      && size(cross(f.look, run.header.scene.up === "y" ? [0, 1, 0] : [0, 0, 1]))
        < 0.01 * size(f.look));
    if (down) return `${down.where} looks straight up or down: record the camera's "top" as well`;
  }
  return shotsOf(run).length ? "" : "no frame of the scene in the recording";
}

// A scene that was left before its first picture shows no subject; the other runs have to.
const LEFT_EARLY = { missing: "the scene was left before its first picture", otherRun: true };
const leftEarly = (run) => run.frames.some((f) => f.ended && f.ended !== "finished")
  && shownIn(run).every((frame) => !frame.cut && frame.subject === false);

// Fails for each shot in which too many of its frames with a subject are bad.
function shotFailures(run, isBad, text) {
  return shotsOf(run).flatMap((shot) => {
    const aimed = shot.filter((frame) => frame.subject);
    const bad = aimed.filter(isBad);
    return bad.length > aimed.length * MOST_LOST
      ? [fail(bad[0], `${text} in ${bad.length} of ${aimed.length} frames of this shot`)] : [];
  });
}

const checkSubject = withCamera((run) => {
  if (leftEarly(run)) return LEFT_EARLY;
  const gap = subjectGap(run);
  return gap ? { missing: gap } : { failures: shotFailures(run,
    (frame) => !inPicture(run, frame), "the subject is outside the picture") };
});

function checkHidden(run, runs) {
  const aimed = shotsOf(run).flat().filter((frame) => frame.subject);
  if (runs.every((one) => one.frames.every((frame) => frame.hidden === undefined))) {
    return { missing: "the recording does not say whether something hides the subject",
      absent: true };
  }
  if (leftEarly(run)) return LEFT_EARLY;
  const bad = aimed.find((frame) => typeof frame.hidden !== "boolean");
  if (bad || !aimed.length) {
    return { missing: bad ? `${bad.where} needs "hidden" as true or false` : "no subject" };
  }
  return { failures: shotFailures(run, (frame) => frame.hidden, "something hides the subject") };
}

// The ways in which two frames differ more than `most` allows in one frame, and too fast as well.
function jumpsIn(run, [a, b]) {
  const { limits } = run.header.scene;
  const moved = change(run, a, b);
  const rates = { move: limits.speed, turn: limits.turn, zoom: limits.zoom };
  return Object.keys(JUMP).filter((key) =>
    moved[key] > JUMP[key] && moved[key] / (b.t - a.t) > rates[key]);
}

const describe = ({ move, turn, zoom }) =>
  `${rounded(move)} body heights, ${rounded(turn)}\u00b0, ${rounded(zoom)}\u00b0 of view`;

// Counts to the last frame, so that the way back to the game's own camera is judged as well.
const checkJumps = withCamera((run) => ({ failures: pairs(run.frames)
  .filter(([a, b]) => !b.cut && jumpsIn(run, [a, b]).length)
  .map(([a, b]) => fail(b, `the camera jumps without "cut": ${describe(change(run, a, b))}`)) }));

const checkCuts = withCamera((run) => {
  const cuts = pairs(run.frames).filter(([, b]) => b.cut);
  if (!cuts.length) return { missing: "no cut after the first frame", absent: true };
  return { failures: cuts.filter(([a, b]) => {
    const moved = change(run, a, b);
    return Object.keys(SAME).every((key) => moved[key] < SAME[key]);
  }).map(([, b]) => fail(b, "this cut shows almost the same picture again")) };
});

const checkSpeed = withCamera((run) => {
  const { limits } = run.header.scene;
  const calm = pairs(shownIn(run)).filter(([a, b]) => !b.cut && !jumpsIn(run, [a, b]).length);
  const worst = (key, limit, unit) => {
    const fast = calm.map(([a, b]) => ({ b, rate: change(run, a, b)[key] / (b.t - a.t) }))
      .filter(({ rate }) => rate > limit + TINY).toSorted((one, two) => two.rate - one.rate)[0];
    return fast ? [fail(fast.b, `the camera does ${rounded(fast.rate)} ${unit} a second, `
      + `the limit is ${limit}`)] : [];
  };
  return { failures: [...worst("move", limits.speed, "body heights"),
    ...worst("turn", limits.turn, "degrees of turning"),
    ...worst("zoom", limits.zoom, "degrees of zoom")] };
});

const checkReduced = (run) => {
  if (run.header.reducedMotion !== true) {
    return { missing: "no recording of the scene with reduced motion", otherRun: true };
  }
  const gap = cameraGap(run);
  if (gap) return { missing: gap };
  return { failures: shotsOf(run).flatMap((shot) => {
    const moving = shot.find((frame) => {
      const moved = change(run, shot[0], frame);
      return Object.keys(STILL).some((key) => moved[key] > STILL[key]);
    });
    return moving ? [fail(moving, "the camera moves within a shot although reduced motion is on")]
      : [];
  }) };
};

function checkFlashes(run) {
  if (run.absent.has("flash") && run.absent.has("lights")) {
    return { missing: "the header says that the scene has no flash and no lamps", absent: true };
  }
  const isLight = (value) => Number.isFinite(value) && value >= 0;
  const noFlash = !run.absent.has("flash") && run.frames.find((f) => !isLight(f.flash));
  const noLamp = !run.absent.has("lights") && run.frames.find((f) =>
    !Array.isArray(f.lights) || f.lights.length === 0 || !f.lights.every(isLight));
  const bad = noFlash || noLamp;
  const burst = flashBurst(run.frames);
  if (burst) return { failures: [fail(burst, "more than three flashes start within one second")] };
  return bad ? { missing: `${bad.where} needs "${noFlash ? "flash" : "lights"}", `
    + "or the header names it in \"without\"" } : { failures: [] };
}

function checkEnd(run) {
  const ends = run.frames.filter((frame) => frame.ended);
  const { end } = run.header.scene;
  const last = run.frames.at(-1);
  if (ends.length > 1) return { failures: [fail(ends[1], "the cleanup ran a second time")] };
  if (!ends.length) return { missing: "no frame with \"ended\": record until after the scene" };
  if (!end) return { missing: `${run.name} the header names no "end"` };
  if (!isObject(last.state)) return { missing: `${last.where} the last frame has no "state"` };
  const wrong = Object.keys(end).filter((key) => last.state[key] !== end[key]);
  const shown = (value) => JSON.stringify(value) ?? "not recorded";
  return { failures: wrong.map((key) => fail(last, `after "${ends[0].ended}" the state "${key}" `
    + `is ${shown(last.state[key])}, it should be ${shown(end[key])}`)) };
}

// Looks at all runs together: one recording for each way out.
const checkExits = (run, runs) => {
  const judged = runs.filter((one) => checkEnd(one).failures);
  const seen = new Set(judged.flatMap((one) => one.frames.map((frame) => frame.ended)));
  const open = run.header.scene.exits.filter((name) => !seen.has(name));
  return open.length ? { missing: `no recording with its end state for: ${open.join(", ")}` }
    : { failures: [] };
};

/** Each rule gets one run and the list of all runs with a scene. */
export const SCENE_RULES = {
  "scene-subject": checkSubject,
  "scene-hidden": checkHidden,
  "scene-jumps": checkJumps,
  "scene-cuts": checkCuts,
  "scene-speed": checkSpeed,
  "scene-reduced": checkReduced,
  "scene-flashes": checkFlashes,
  "scene-end": checkEnd,
  "scene-exits": checkExits,
};
