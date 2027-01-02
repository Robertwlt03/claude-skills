// The entries a level file may hold, and the check that refuses every other one by name.
//
// Start:  not started alone; movement.mjs and reach.mjs import it.
// Needs:  nothing. Reads and writes no files.

/** Findings that "accept" never waves through. */
export const HARD = new Set(["impossible", "unreachable", "trap", "missing", "twice", "tilted"]);

// What a level file may hold. A misspelled or wrongly typed entry stops the script: ignoring it
// would check a different level than the one meant.
const TYPES = {
  number: [Number.isFinite, "a number"],
  amount: [(v) => Number.isFinite(v) && v >= 0, "a number from 0 up"],
  size: [(v) => Number.isFinite(v) && v > 0, "a number above 0"],
  signed: [(v) => Number.isFinite(v) && v !== 0, "a number other than 0"],
  count: [(v) => Number.isInteger(v) && v >= 0, "a whole number from 0 up"],
  origin: [(v) => ["config", "measured", "assumed"].includes(v), "config, measured or assumed"],
  text: [(v) => typeof v === "string" && v !== "", "a text"],
  flag: [(v) => typeof v === "boolean", "true or false"],
  texts: [(v) => Array.isArray(v) && v.every((t) => typeof t === "string"), "a list of texts"],
  numbers: [(v) => Array.isArray(v) && v.every(Number.isFinite), "a list of numbers"],
  list: [Array.isArray, "a list"],
  object: [(v) => typeof v === "object" && v !== null && !Array.isArray(v), "an object"],
};
const MOVEMENT = { speed: "size", gravity: "signed", jumpSpeed: "signed", jumpHeight: "size",
  fallGravity: "signed", maxFall: "size", coyote: "amount", bodyWidth: "size",
  bodyHeight: "size", step: "amount", maxSlope: "amount", source: "text", measured: "object" };
const FIELDS = {
  level: { engine: "text", movement: "object", start: "text", goal: "text", nodes: "list",
    links: "list", blocks: "list", views: "list", places: "list", limits: "object",
    strongest: "object", camera: "object", yDown: "flag" },
  movement: { ...MOVEMENT, sources: "object" },
  strongest: { ...MOVEMENT, extraJumps: "count" },
  measured: { jumpHeight: "size", jumpDistance: "size", with: "object", source: "text" },
  "measured with": { speed: "size", gravity: "signed", jumpSpeed: "signed", jumpHeight: "size" },
  sources: Object.fromEntries(Object.keys(MOVEMENT)
    .filter((key) => !["source", "measured"].includes(key)).map((key) => [key, "origin"])),
  camera: { distance: "amount", height: "size", pivot: "size", shoulder: "number",
    radius: "size" },
  limits: { tight: "amount", easy: "amount", chain: "amount", emptySeconds: "amount",
    comfortSlope: "amount", landmarkDegrees: "amount", meet: "amount", single: "amount",
    doorHeight: "amount", maxDrop: "amount", cameraShare: "amount", peak: "amount",
    calm: "amount" },
  node: { id: "text", at: "numbers", size: "numbers", yaw: "number", has: "text", rest: "flag",
    gives: "texts", through: "flag", accept: "object", offLimits: "flag", intensity: "amount",
    teaches: "texts", tests: "texts" },
  place: { at: "numbers", what: "text" },
  block: { id: "text", at: "numbers", size: "numbers", yaw: "number" },
  link: { from: "text", to: "text", kind: "text", twoWay: "flag", seconds: "amount",
    needs: "texts", accept: "object", width: "size", height: "size", traffic: "text",
    run: "size", headroom: "amount" },
  view: { from: "text", look: "text", height: "size", eye: "numbers", accept: "object" },
  accept: Object.fromEntries(["tight", "easy", "landing", "width", "height", "steep", "drop",
    "chain", "empty", "sight", "order", "void", "lost", "leak", "camera", ...HARD]
    .map((kind) => [kind, "text"])),
};

/** A number for the output, with at most two decimals. */
export const n = (value) => String(Math.round(value * 100) / 100);
export const fail = (message) => { throw new Error(message); };

export function checkFields(raw, group, where) {
  if (!TYPES.object[0](raw)) fail(`${where} must be an object`);
  const known = { ...FIELDS[group], note: "text" };
  for (const [key, value] of Object.entries(raw).filter(([, v]) => v !== undefined)) {
    if (!Object.hasOwn(known, key)) {
      fail(`${where}: unknown entry "${key}"; known are ${Object.keys(known).join(", ")}`);
    }
    const [fits, meaning] = TYPES[known[key]];
    if (!fits(value)) fail(`${where}: "${key}" must be ${meaning}, not ${JSON.stringify(value)}`);
  }
  if (raw.accept) checkFields(raw.accept, "accept", `${where} accept`);
}

