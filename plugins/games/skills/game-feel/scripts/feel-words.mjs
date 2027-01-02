// Reads game code by whole words and by what is done with them, so that requestAnimationFrame is
// no animation, Object.freeze no hit stop and flashlight no flash. feel-scan.mjs imports it.
//
// Start:  not started alone; import { codeOnly, effectsIn, wordsOf } from "./feel-words.mjs".
// Needs:  nothing. Reads and writes nothing.

// Strings first, so that a comment sign inside a string starts no comment.
const QUOTED = "\"(?:\\\\.|[^\"\\\\\\n])*\"|'(?:\\\\.|[^'\\\\\\n])*'";
const TICKED = "|`(?:\\\\.|[^`\\\\])*`";
const COMMENTS = {
  luau: new RegExp(`${QUOTED}${TICKED}|(--\\[(=*)\\[[\\s\\S]*?]\\2]|--[^\\n]*)`, "g"),
  gd: new RegExp(`${QUOTED}|(#[^\\n]*)`, "g"),
  other: new RegExp(`${QUOTED}${TICKED}|(//[^\\n]*|/\\*[\\s\\S]*?\\*/)`, "g"),
};
const blank = (text) => text.replace(/[^\n]/g, " ");

/** The code without comments, and once more with empty strings; every sign keeps its place. */
export function codeOnly(text, language) {
  const pattern = COMMENTS[language] ?? COMMENTS.other;
  const spoken = text.replace(pattern, (all, comment) => (comment ? blank(all) : all));
  const plain = spoken.replace(pattern, (all) => all[0] + blank(all.slice(1, -1)) + all.at(-1));
  return { spoken, plain };
}

/** `playHitSFX_2` becomes ["play", "hit", "sfx", "2"]. */
export const wordsOf = (name) => name.replace(/([a-z\d])([A-Z])/g, "$1 $2")
  .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2").replace(/([A-Za-z])(\d)/g, "$1 $2")
  .replace(/level.?up/i, "levelup").replace(/pick.?up/i, "pickup")
  .toLowerCase().split(/[^a-z\d]+/).filter(Boolean);

const TIME_SCALE = /\btime ?scale$/;
// Each pattern reads the words of a whole call or assignment: `$HitSound.play` is "hit sound play".
const CALLED = {
  sound: /\b(?:sounds?|sfx|audio|play one shot|(?:hit|jump|play)sounds?|play varied)\b/,
  motion: new RegExp("\\b(?:tweens?|squash|stretch|anims?|animate[ds]?|animations?|animator|recoil"
    + "|knockback|set trigger|cross fade|track play|set scale|scale set)\\b"),
  particles: /\b(?:particles?|bursts?(?! (?:fire|shot))|dust|sparks?|vfx|confetti|emitter emit)\b/,
  flash: /\b(?:flash|flashed|flash gated|highlight|blink)\b/,
  camera: new RegExp("\\b(?:(?<!hand )shake|(?:screen|camera)shake|trauma|camera offset"
    + "|field of view|fov|generate impulse)\\b"),
  freeze: new RegExp("\\bhit ?(?:stop|pause|freeze)\\b"
    + "|\\bfreeze ?(?:frame|game|time|hit|fighters?)\\b"
    + "|^(?:start )?freeze$|\\b(?:feel|game|effects?|fx|juice) freeze$"),
  rumble: /\b(?:rumble|haptics?|haptic effect|vibrat(?:e|ion)|set motor speeds)\b/,
};
const ASSIGNED = {
  sound: /\bsounds? playing$/,
  motion: new RegExp("\\b(?:squash|stretch|recoil|knockback|anim|animation)\\b"
    + "|(?:^| )(?:local )?scale(?: [xyz])?$"),
  particles: /\bemitting$|\b(?:particles?|emitter|sparks?|dust) enabled$/,
  flash: /\b(?:flash|highlight|blink|modulate)\b/,
  camera: CALLED.camera,
  freeze: TIME_SCALE,
};
// What these do with a sound or a shake is no feedback: they ask, prepare or end it.
const NO_EFFECT = new RegExp("^(?:get|is|has|can|should|was|load|preload|stop|pause|disable|mute"
  + "|unmute|cancel|clear|remove|destroy|dispose|init|setup|register|configure|connect|update"
  + "|for|filter|map|find|splice|pop|log)\\b");
// `soundVolume`, `new AudioContext()`, `flashColor`: about the effect, not the effect.
const ABOUT = new RegExp("\\b(?:ids?|size|counts?|config|settings?|options?"
  + "|context|listener|buffer|url|path|src|loaded|texture|group|gap|cooldown|gate|switch"
  + "|enabled|allowed|speed(?!s))\\b");
// Turning these on an effect object sets it up: `sound.volume = 0.5`, `highlight.Name = "x"`.
const SET_UP = /\b(?:volume|pitch|playback|src|name|color)\b/;
const NOT_MEANT = /\b(?:animation (?:frame|loop)|anims create|animations? add|sounds? add)\b/;
// Calls that name their effect in a string: play("hit_sound"), classList.add("shake").
const BY_STRING = new RegExp("(?:^| )(?:play|spawn|start|trigger|class list (?:add|toggle)"
  + "|set shader parameter|set float|set color)$");

const NAME = "[A-Za-z_]\\w*";
const USE = new RegExp(`(?<![\\w$])((?:[$%]"[^"\\n]*"|[$%]?${NAME})(?:(?:\\?\\.|[.:/])[$]?${NAME}`
  + `|\\[[^\\][\\n]*]|\\(\\s*\\))*)\\s*(\\(|\\+=|=(?![=>]))([^\\n]*)`, "g");
// `float shake =`, `function playSound(`: a word before the name makes it a declaration.
const BEFORE = /([\w>\]?]+)\s+$/;
const NO_TYPE = new RegExp("^(?:then|else|do|return|and|or|not|in|await|yield|new|throw|case|void"
  + "|typeof|StartCoroutine)$");

function isDeclared(before, op) {
  const word = BEFORE.exec(before)?.[1];
  if (!word || NO_TYPE.test(word)) return op !== "(" && word === "void";
  return true;
}

// Switching an effect off, letting it fade or putting a scale back is no feedback of its own.
function onlyEnds(words, last, value) {
  const scale = /\bscale\b/.test(words);
  const fitsScreen = /ratio|dpr|width|height|\bmin\(/i.test(value);
  if (scale && !TIME_SCALE.test(words) && fitsScreen) return true;
  if (scale) return /^(?:1(?:\.0*)?f?|Vector[23]\.(?:ONE|one))\s*(?:[;,)]|$)/.test(value);
  return /^(?:0(?:\.0*)?f?|false|nil|null|undefined)\s*(?:[;,)]|$)/.test(value)
    || new RegExp(`\\b${last}\\b\\s*[-*]`).test(value);
}

// One call or assignment: { words, last, op, value, spoken }, or null for a declaration.
function useAt(found, plain, spoken) {
  const { index, 1: chain, 2: op, 3: value } = found;
  const before = plain.slice(plain.lastIndexOf("\n", index - 1) + 1, index);
  if (isDeclared(before, op)) return null;
  const name = spoken.slice(index, index + chain.length);
  const last = new RegExp(`(${NAME})(?:\\[[^\\]]*]|\\(\\s*\\))*$`).exec(name)?.[1] ?? name;
  const end = index + found[0].length;
  return { name, last, op, words: wordsOf(name).join(" "), value: value.trim(),
    argument: /^\s*["']([^"'\n]*)["']/.exec(spoken.slice(end - value.length, end))?.[1] ?? "" };
}

// Where the value of one use ends, the next may start: a = f(b()) holds three.
function usesIn({ plain, spoken }) {
  const uses = [];
  USE.lastIndex = 0;
  for (let found = USE.exec(plain); found; found = USE.exec(plain)) {
    USE.lastIndex = found.index + found[0].length - found[3].length;
    const use = useAt(found, plain, spoken);
    if (use) uses.push({ ...use, index: found.index });
  }
  return uses;
}

function kindsOf({ words, last, op, value, argument }) {
  const lastWords = wordsOf(last).join(" ");
  const patterns = op === "(" ? CALLED : ASSIGNED;
  const kinds = Object.keys(patterns).filter((kind) => patterns[kind].test(words));
  const own = Object.keys(CALLED).some((kind) => CALLED[kind].test(lastWords));
  if (NO_EFFECT.test(lastWords) || NOT_MEANT.test(words)) return [];
  if (SET_UP.test(lastWords) || (own && ABOUT.test(lastWords))) return [];
  if (op !== "(") return onlyEnds(words, last, value) ? [] : kinds;
  const named = /\binstance new$/.test(words) ? ["flash"] : Object.keys(CALLED);
  const said = wordsOf(argument).join(" ");
  const spoken = BY_STRING.test(words) || named.length === 1;
  return spoken ? kinds.concat(named.filter((kind) => CALLED[kind].test(said))) : kinds;
}

/** The effects a piece of code really starts: [{ kind, name, last, index }]. */
export const effectsIn = (code) => usesIn(code).flatMap((use) =>
  kindsOf(use).map((kind) => ({ kind, name: use.name, last: use.last, index: use.index })));
