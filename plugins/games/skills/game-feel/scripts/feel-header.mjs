// Reads the header line of a recording: every value must have its right kind, and every value
// that is looser than the skill's own limit is named. feel-check.mjs imports it.
//
// Start:  not started alone; import { settingsOf, looserThan } from "./feel-header.mjs".
// Needs:  feel-scene.mjs beside it. Reads and writes nothing.

import { looserScene, sceneOf } from "./feel-scene.mjs";

/** The skill's own limits in seconds. At most three flashes a second is fixed in the checker. */
export const LIMITS = {
  answer: 0.1, // from the press to the first visible change
  settle: 1.5, // after the last effect until everything is back
  maxFreeze: 0.25, // one hit stop including every hit that made it longer
};

/** The values every frame carries: their value at rest and how far off still counts as rest. */
export const CHANNELS = {
  speed: { rest: 1, off: 0.01 }, shake: { rest: 0, off: 0.01 }, scale: { rest: 1, off: 0.01 },
  fov: { rest: 0, off: 0.05 }, flash: { rest: 0, off: 0.01 },
};

const isSwitch = (value) => typeof value === "boolean";
const isPositive = (value) => Number.isFinite(value) && value > 0;
const isName = (value) => typeof value === "string" && value !== "";
const isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
const isSize = (value) => [value].flat().length > 0 && [value].flat().every(isPositive);

const SWITCH = [isSwitch, "true or false, without quotes"];
const SECONDS = [isPositive, "a number of seconds above 0, without quotes"];
// What each field must be. Shake, field of view and flash are amounts added by an effect, so their
// rest is always 0 and cannot be set.
const FIELDS = {
  feel: [(value) => value === 1, "1"],
  reducedMotion: SWITCH, shake: SWITCH, flashes: SWITCH, hitStop: SWITCH, vr: SWITCH,
  settle: SECONDS, maxFreeze: SECONDS,
  limits: [(value) => isObject(value) && Object.values(value).every(isPositive),
    "numbers of seconds above 0 by action, such as {\"jump\":0.15}"],
  auto: [(value) => Array.isArray(value) && value.every(isName), "a list of actions"],
  without: [(value) => Array.isArray(value)
    && value.every((key) => key === "lights" || Object.hasOwn(CHANNELS, key)),
  `a list out of ${Object.keys(CHANNELS).join(", ")}, lights`],
  scene: [isObject, "an object; references/proof.md lists its fields"],
  rest: [(value) => isObject(value) && Object.entries(value).every(([key, size]) =>
    (key === "speed" && isPositive(size)) || (key === "scale" && isSize(size))),
  "numbers above 0 for speed or scale; the others rest at 0"],
};

/** The checked header with every missing value filled in. Throws when a value is wrong. */
export function settingsOf(header, where) {
  for (const [key, value] of Object.entries(header)) {
    if (!Object.hasOwn(FIELDS, key)) {
      const known = Object.keys(FIELDS).join(", ");
      throw new Error(`${where} unknown header field "${key}"; known are ${known}`);
    }
    const [fits, wanted] = FIELDS[key];
    if (!fits(value)) {
      throw new Error(`${where} "${key}" is ${JSON.stringify(value)}, it must be ${wanted}`);
    }
  }
  const { limits = {}, auto = [], without = [], rest = {}, scene } = header;
  const resting = Object.entries(CHANNELS)
    .map(([key, channel]) => [key, rest[key] ?? channel.rest]);
  return { settle: LIMITS.settle, maxFreeze: LIMITS.maxFreeze, ...header, auto, without,
    limits: Object.assign(Object.create(null), limits), rest: Object.fromEntries(resting),
    scene: scene && sceneOf(scene, where) };
}

/** One line for every value that lets more pass than the skill's own limits do. */
export function looserThan({ settle, maxFreeze, limits, auto, rest, scene }) {
  const times = [["maxFreeze", maxFreeze, LIMITS.maxFreeze], ["settle", settle, LIMITS.settle],
    ...Object.entries(limits).map(([action, limit]) => [`limits.${action}`, limit, LIMITS.answer])];
  const rests = Object.entries(rest)
    .filter(([key, value]) => [value].flat().some((size) => size !== CHANNELS[key].rest));
  return [
    ...times.filter(([, given, own]) => given > own).map(([name, given, own]) =>
      `looser limit: the header sets ${name} to ${given} s, the skill's own is ${own} s`),
    ...auto.map((action) =>
      `looser limit: "${action}" may repeat without a press, says the header`),
    ...rests.map(([key, value]) => `other resting value: ${key} ${JSON.stringify(value)}, `
      + `normal is ${CHANNELS[key].rest}`),
    ...(scene ? looserScene(scene) : []),
  ];
}
