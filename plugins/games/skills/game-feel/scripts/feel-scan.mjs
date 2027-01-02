// Lists the moments of a game (jump, attack, hit, pickup, button) with the feedback found near
// each, and places where feel usually breaks. Every line is a lead, no verdict: read the code.
//
// Start:  node feel-scan.mjs <project folder or one code file> [--all]
//         Lists the 40 first leads; --all lists every one and the moments that have feedback.
// Needs:  Node 22 or later. Reads .luau, .lua, .gd, .cs, .js, .ts, .html and .css files only;
//         writes nothing, sends nothing.
// Exit:   0 no lead, 1 leads listed, 2 wrong call, no moment recognized, or a moment nobody can
//         judge from the code

import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import { basename, extname, join, relative, sep } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

import { codeOnly, effectsIn, wordsOf } from "./feel-words.mjs";

const MAX_SHOWN = 40;
const LANGUAGES = { ".luau": "luau", ".lua": "luau", ".gd": "gd", ".cs": "cs", ".js": "js",
  ".mjs": "js", ".ts": "js", ".jsx": "js", ".tsx": "js", ".html": "page", ".css": "page" };
const SKIPPED = new RegExp("^(?:\\..*|node_modules|(?:Server|Dev)?Packages|Library|Temp|obj|bin"
  + "|addons|dist|build|vendor|tests?|__tests__)$");
const OWN = /(?:^|\/)(?:feel-(?:core|trace)\.m?js|Feel(?:Core|Trace)\.luau)$/;
const GENERATED = /[^\n]{2000}/;
const SKIPPED_FILE = /\.min\.js$|[._](?:test|spec)\.\w+$|\.d\.ts$/;

// What the project lacks or does, and why it matters.
export const RULES = {
  "no-feedback": "nothing the player sees, hears or feels was found here",
  "no-forgiveness": "a press just too late or too early is lost",
  "no-reduced-motion": "the camera moves, and no code asks for reduced motion",
  "flash-unlimited": "nothing seems to limit flashes to three a second",
  "shake-every-frame": "shake is added on every frame, so it never comes to rest",
  "random-shake": "a new random number per frame jitters; smooth noise shakes",
  "scaled-wait": "waits on the slowed clock: a freeze lasts far longer, or for ever",
  "speed-literal": "sets a fixed speed afterwards: two hits at once or a pause end wrong",
  "remembered-speed": "a second hit during the freeze remembers the slowed speed, and it stays",
  "fixed-smoothing": "a fixed share per frame: the camera is faster at a higher frame rate",
  "key-repeat": "a held key repeats keydown, so the action fires again and again",
  "endless-rumble": "nothing seems to stop the rumble",
  "server-feel": "the player sees it only after the trip to the server",
};

const MOMENTS = {
  jump: { words: /^(?:jump|jumped|leap|hop)$/,
    line: /(?:vel\w*|vy|\.y)\s*=\s*-?\w*jump|ChangeState\([^\n]*Jumping|AddForce\([^\n]*jump/i },
  land: { words: /^(?:land|landed|landing)$/ },
  attack: { words: /^(?:attack|shoot|shot|fire|swing|slash|strike|punch|throw|cast)$/ },
  hit: { words: /^(?:hit|damage|damaged|hurt|impact)$/,
    line: /\bTakeDamage\s*\(|\b(?:health|hp)\s*-=/i },
  death: { words: /^(?:die|dies|died|death|kill|killed|explode|defeat|defeated)$/ },
  collect: { words: /^(?:collect|collected|pickup|loot)$/,
    line: /\b(?:coins?|gems?|score|points)(?:\.Value)?\s*\+=/i },
  success: { words: /^(?:win|won|victory|levelup|unlock|unlocked)$/ },
  button: { header: new RegExp("Activated:Connect|MouseButton1Click|\\.pressed\\.connect"
    + "|onClick|[\"']click[\"']|_on_\\w*button\\w*_pressed", "i") },
};
// A function that only answers a question or prepares something is no moment.
const QUIET = new RegExp("^(?:is|has|can|get|play|show|spawn"
  + "|calc|calculate|compute|check|roll|load|find|should"
  + "|count|create|make|new|parse|validate|judge|set|reset|update|draw)$");

const PER_FRAME = new RegExp("Heartbeat|RenderStepped|Pre(?:Render|Simulation)|PostSimulation"
  + "|BindToRenderStep|requestAnimationFrame\\(");
const FRAME_NAME = new RegExp("^(?:_process|_physics_process|Update|LateUpdate|FixedUpdate|update"
  + "|tick|frame|loop|animate|draw|render)$");

// ---------------------------------------------------------------------------------------------
// Reading files and finding their functions

const NO_METHOD = /^(?:if|for|foreach|while|switch|catch|using|lock|return|else|new|function)$/;
const METHOD = /^\s*(?:[\w<>[\],.?]+\s+)*(\w+)\s*\([^;]*\)?\s*(?:\{.*)?$/;
const JS_NAMED = new RegExp("function\\s+(\\w+)|(?:const|let|var)\\s+(\\w+)\\s*=\\s*(?:async\\s*)?"
  + "(?:function|\\(?[^()]*\\)?\\s*=>)");
const HEADERS = {
  luau: (line) => (/\bfunction\b/.test(line)
    ? /function\s+[\w.:]*?(\w+)\s*\(|(\w+)\s*=\s*function/.exec(line)?.slice(1).find(Boolean) ?? ""
    : null),
  gd: (line) => (/\bfunc\b/.test(line) ? /func\s+(\w+)/.exec(line)?.[1] ?? "" : null),
  cs: (line) => methodName(line, /^\s*(?:[\w<>[\],.?]+\s+)+\w+\s*\(/),
  js: (line) => {
    const found = JS_NAMED.exec(line);
    if (found) return found[1] ?? found[2];
    return methodName(line, /\{\s*(?:.*})?\s*$/);
  },
};

// The name of a method's first line; "" for a function without a name, null for any other line.
function methodName(line, shape) {
  const name = METHOD.exec(line)?.[1];
  if (name && !NO_METHOD.test(name) && !/=>|=/.test(line) && shape.test(line)) return name;
  return /=>/.test(line) ? "" : null;
}

const indentOf = (line) => /^\s*/.exec(line)[0].replaceAll("\t", "    ").length;

// A function reaches from its first line to the next line that is not indented further.
function blockAt(lines, start) {
  const depth = indentOf(lines[start]);
  let end = start + 1;
  if (/^\s*\{\s*$/.test(lines[end] ?? "")) end += 1;
  while (end < lines.length && (!lines[end].trim() || indentOf(lines[end]) > depth)) end += 1;
  return end;
}

/** One file as { name, language, server, lines, plain, blocks }; a block is one function. `plain`
 *  holds the lines with empty strings. */
export function parseCode(name, text, language) {
  const { spoken, plain } = codeOnly(text.replaceAll("\r\n", "\n"), language);
  const lines = spoken.split("\n");
  const file = { name, language, server: /\.server\.luau?$/.test(name), lines,
    plain: plain.split("\n"), blocks: [] };
  if (!HEADERS[language]) return file;
  lines.forEach((line, start) => {
    const found = HEADERS[language](line);
    if (found === null) return;
    const end = blockAt(lines, start);
    file.blocks.push({ file, name: found, header: line, start, end,
      body: lines.slice(start, end).join("\n"),
      plain: file.plain.slice(start, end).join("\n") });
  });
  return file;
}

// ---------------------------------------------------------------------------------------------
// Moments and the feedback near them

// The event a function without a name listens to: `Remotes.SwordHit.OnClientEvent:Connect(`.
const eventOf = ({ header }) =>
  /(\w+)(?:\.On(?:Client|Server)Event)?\s*(?::Connect|\.connect|\+=)/.exec(header)?.[1]
  ?? /\b(?:on|addEventListener)\(\s*["'](\w+)["']/.exec(header)?.[1] ?? "";

const ownLines = (block) => block.file.lines.slice(block.start, block.end)
  .map((line, index) => ({ line, at: block.start + index }))
  .filter(({ at }) => !block.file.blocks.some((inner) =>
    inner !== block && inner.start > block.start && at >= inner.start && at < inner.end));

const ownCode = (block) => ({
  plain: ownLines(block).map(({ at }) => block.file.plain[at]).join("\n"),
  spoken: ownLines(block).map(({ line }) => line).join("\n"),
});

// The one moment a function stands for: by its name first, then by what its own lines do.
function momentOf(block) {
  const words = wordsOf(block.name || eventOf(block));
  const entries = Object.entries(MOMENTS);
  const pressed = entries.find(([, { header }]) => header?.test(block.header));
  if (pressed) return { kind: pressed[0], at: block.start };
  const effect = effectsIn({ plain: `${block.name}(`, spoken: `${block.name}(` }).length;
  const named = !QUIET.test(words[0] ?? "") && !effect
    && entries.find(([, moment]) => words.some((word) => moment.words?.test(word)));
  if (named) return { kind: named[0], at: block.start };
  for (const { line, at } of ownLines(block)) {
    const shown = entries.find(([, moment]) => moment.line?.test(line));
    if (shown) return { kind: shown[0], at };
  }
  return null;
}

const SENDS = new RegExp("(\\w+):(?:FireAllClients|FireClient|FireServer|Fire)\\(|(\\w+)\\.emit\\("
  + "|emit_signal\\(\\s*[\"'](\\w+)|(\\w+)\\?\\.Invoke\\(|\\.emit\\(\\s*[\"'](\\w+)", "g");
const LISTENS = /:Connect\(|\.connect\(|\+=|\bon\(|addEventListener\(|AddListener\(/;

// The names of functions that are handed to the engine to run on every frame.
const FRAME_LOOPS = new RegExp("(?:requestAnimationFrame|setAnimationLoop)\\(\\s*(\\w+)\\s*\\)"
  + `|(?:${PER_FRAME.source})\\s*:Connect\\(\\s*(\\w+)\\s*\\)`, "g");

function indexOf(files) {
  const byName = new Map();
  const blocks = files.flatMap((file) => file.blocks);
  const loops = new Set(files.flatMap((file) => [...file.plain.join("\n").matchAll(FRAME_LOOPS)])
    .map((found) => found[1] ?? found[2]));
  for (const block of blocks) {
    block.perFrame = FRAME_NAME.test(block.name) || PER_FRAME.test(block.header)
      || (block.name !== "" && loops.has(block.name));
    if (block.name) byName.set(block.name, [...(byName.get(block.name) ?? []), block]);
  }
  return { files, byName, blocks };
}

// Called, or handed on as a value: `jump()`, `connect(jump)`, `+= Jump;`.
const calledBy = (project, plain) =>
  [...new Set([...plain.matchAll(/(?<![\w$])(\w+)\s*\(|[(,=]\s*(\w+)\s*(?=[,);]|$)/gm)]
    .map((found) => found[1] ?? found[2]))].flatMap((name) => project.byName.get(name) ?? []);

// The functions that listen to an event, wherever the project connects it.
function listenersOf(project, event) {
  const mentions = new RegExp(`\\b${event}\\b`);
  return project.files.flatMap((file) => file.lines.flatMap((line, at) => {
    if (!LISTENS.test(line) || !mentions.test(line)) return [];
    return [...file.blocks.filter((block) => block.start === at),
      ...calledBy(project, file.plain[at])];
  }));
}

const sentBy = (code) =>
  [...code.matchAll(SENDS)].map((found) => found.slice(1).filter(Boolean).at(-1));

// The function itself, what it calls and who listens to what it sends, three steps far.
function reachOf(project, block, steps = 3, seen = new Set()) {
  if (seen.has(block) || steps < 0) return seen;
  seen.add(block);
  const next = [...calledBy(project, block.plain),
    ...sentBy(block.body).flatMap((event) => listenersOf(project, event))];
  // The frame loop runs anyway: what happens in it is no answer to this moment.
  const answers = next.filter((other) => !other.perFrame);
  for (const other of answers) reachOf(project, other, steps - 1, seen);
  return seen;
}

// A function with nothing in it: `playSound() {}` is a plan, no sound.
const HEAD = /^[^\n]*?(?:=>\s*\{?|\)[^\n{]*(?:\{|\n|$))/;
const isStub = ({ plain }) => !/\w/.test(plain.replace(HEAD, "")
  .replace(/\b(?:end|pass|return)\b/g, ""));

function feedbackIn(project, code, own = "") {
  const real = effectsIn(code).filter(({ last, name }) => {
    const known = project.byName.get(last) ?? [];
    return name !== own && !(known.length && known.every(isStub));
  });
  return real.map(({ kind }) => kind);
}

function describe(project, block) {
  const moment = momentOf(block);
  if (!moment) return null;
  const callers = project.blocks.filter((other) => block.name && other !== block
    && !other.perFrame && new RegExp(`\\b${block.name}\\s*\\(`).test(other.plain));
  const near = [...reachOf(project, block)].flatMap((other) =>
    feedbackIn(project, { plain: other.plain, spoken: other.body }, other.name))
    .concat(callers.flatMap((other) => feedbackIn(project, ownCode(other), other.name)));
  const unheard = sentBy(block.body)
    .filter((event) => !listenersOf(project, event).some((other) => other !== block));
  return { ...moment, file: block.file.name, name: block.name || eventOf(block) || "callback",
    feedback: [...new Set(near)], unheard };
}

// ---------------------------------------------------------------------------------------------
// Risks: each rule gets a project and returns places as { file, at, note }

const usesTime = /\bdt\b|\bdelta\b|delta_?time|\bexp\b|\*\*|\bpow\b|\^/i;

const linesWith = (files, pattern) => files.flatMap((file) => file.lines
  .map((line, at) => ({ file: file.name, at, line }))
  .filter(({ line }) => pattern.test(line)));
const inFrames = (project, wanted) => project.blocks.filter((b) => b.perFrame).flatMap((block) =>
  ownLines(block).filter(({ line }) => wanted(line, block))
    .map(({ at }) => ({ file: block.file.name, at })));
const mentions = (files, pattern) => files.some((file) =>
  file.plain.some((line) => pattern.test(line)));
const code = (project, ...languages) => project.files.filter((f) => languages.includes(f.language));
const games = (project) => code(project, "luau", "gd", "cs", "js");

// How often a name made of these words stands in the code. Once is only a declaration.
const timesNamed = (files, pattern) => files.flatMap((file) => file.plain)
  .flatMap((line) => line.match(/[A-Za-z_]\w*/g) ?? [])
  .filter((name) => pattern.test(wordsOf(name).join(" "))).length;
const isUsed = (files, pattern) => timesNamed(files, pattern) > 1;

// The lines that start an effect of this kind, as far as the name passes `wanted`.
const effectLines = (files, kind, wanted = /./) => files.flatMap((file) =>
  file.plain.flatMap((plain, at) => {
    const found = effectsIn({ plain, spoken: file.lines[at] })
      .some((effect) => effect.kind === kind && wanted.test(wordsOf(effect.name).join(" ")));
    return found ? [{ file: file.name, at }] : [];
  }));

// Inside no `if`: as far to the left as the function's own first line.
function unconditional(line, block) {
  const first = ownLines(block).find(({ line: own, at }) => at > block.start && /\w/.test(own));
  return first && indentOf(line) <= indentOf(first.line) && !/\bif\b|&&|\?/.test(line);
}

const SHAKES = new RegExp("\\b(?:add_?(?:trauma|shake)|start_?shake|(?:camera_?|screen_?)?shake"
  + "(?:[.:]add)?)\\s*\\(", "i");
const SLOWS = /(?:Engine\.time_scale|Time\.timeScale)\s*=(?!=)\s*([^;\n]+)/;
// Read somewhere, not only declared: `reducedMotion = false` alone changes nothing.
const REDUCED = new RegExp("(?:reduced?_?motion\\w*|motion_?reduced|reduce_animation|CameraMayMove)"
  + "(?!\\w|\\s*:?=(?!=)|\\s*:\\s*(?:bool|true|false))", "i");
const FLASH_LIMIT = new RegExp("\\b(?:flash (?!light)(?:\\w+ )?(?:gap|cooldown|gate)"
  + "|flash (?:gap|cooldown|gated?)|last flash|flashed at)\\b");
const ON_GROUND = /\b(?:on ?ground|grounded|on floor|floor material|freefall|can jump)\b/;
// Grace and buffer also belong to saving, networks and memory: only these neighbors mean a jump.
const TIMES = "time|timer|period|frames?|left|max|start|at|s|ms|seconds|remaining|until|window"
  + "|last";
const GRACE = new RegExp(`^(?:(?:jump|ground|ledge|air|${TIMES}) )*grace(?: (?:jump|${TIMES}))*$`);
const JUMP_BUFFER = new RegExp("\\bjump buffer|\\bbuffer(?:ed)? jump|\\b(?:wanted jump|jump wanted"
  + "|jump queued|queued jump|jump requested|jump pressed at|last jump press|wanted jump at)\\b");
const BUFFER = new RegExp(`^(?:(?:input|press|${TIMES}) )*buffer(?:ed)?(?: (?:${TIMES}))*$`);
const WAITS = /create_timer\(([^)]*)\)|WaitForSeconds\(/;

// What makes the player leave the ground: a call such as `jump(` or a new upward speed.
const LAUNCH = new RegExp("(?<![\\w$])(?:(?:do|start|try|perform)_?)?jump\\s*\\("
  + "|\\b(?:vy|vel(?:ocity)?\\.y|linearVelocity(?:\\.y)?|AssemblyLinearVelocity|Humanoid\\.Jump)"
  + "\\s*=(?!=)|\\bAddForce\\(", "i");
const IS_IF = /^\s*(?:}\s*)?(?:else\s+)?(?:if|elif|elseif)\b/;
const COMPARES = /[<>]=?|&&|\|\||\b(?:and|or|not)\b|!/;
const CONDITION_ENDS = { luau: /\bthen\b/, gd: /:\s*(?:\S.*)?$/ };
const count = (text, sign) => text.split(sign).length - 1;

// The names a text reads; a name with fields or an index, such as `buffer.length`, is no time.
const readsName = (text, fits) =>
  (text.match(/[A-Za-z_]\w*(?![\w.[])/g) ?? []).some((name) => fits(name));

// An `if` that may stand on several lines: its condition, and everything it decides about.
function ifAt(file, at) {
  const ended = CONDITION_ENDS[file.language] ?? /./;
  let last = at;
  let head = file.plain[at];
  while (last < at + 8 && last + 1 < file.plain.length
    && (count(head, "(") > count(head, ")") || !ended.test(head))) {
    last += 1;
    head += `\n${file.plain[last]}`;
  }
  return { head, body: file.plain.slice(last + 1, blockAt(file.plain, last)).join("\n") };
}

// Whether the jump itself asks for the name: `if (grace > 0) jump()`, or inside the jump
// `if (grace <= 0) return`. Leaving while time is left is a protection, no second chance.
function decidesJump(file, at, fits, inJump) {
  const { head, body } = ifAt(file, at);
  const comparison = head.split("\n").findLast((line) => readsName(line, fits));
  if (!comparison) return false;
  const name = comparison.match(/[A-Za-z_]\w*(?![\w.[])/g).findLast(fits);
  const then = `${head.slice(head.lastIndexOf(name) + name.length)}\n${body}`;
  if (LAUNCH.test(then)) return true;
  return inJump && /\breturn\b/.test(then) && !new RegExp(`${name}\\s*>=?\\s*0`).test(head);
}

// `canLeave = onGround || grace > 0`, `canJump() { return grace > 0 }` and `left = GRACE` pass the
// name on.
function carriersOf(files, fits) {
  const lines = files.flatMap((file) => file.plain.map((line, at) => ({ file, line, at })));
  return new Set(lines.filter(({ line }) => !IS_IF.test(line)).flatMap(({ file, line, at }) => {
    const found = /([A-Za-z_]\w*)\s*:?=(?![=>])(.*)|\breturn\b(.*)|=>(.*)/.exec(line);
    const value = found?.[2] ?? found?.[3] ?? found?.[4] ?? "";
    const isPassedOn = COMPARES.test(value) || /^\s*[\w.]+\s*;?\s*$/.test(value);
    if (!isPassedOn || !readsName(value, fits)) return [];
    const around = file.blocks.findLast((block) => block.start <= at && at < block.end);
    return [found[1] ?? around?.name].filter(Boolean);
  }));
}

function guardsJump(project, files, pattern) {
  const own = (name) => pattern.test(wordsOf(name).join(" "));
  const carriers = carriersOf(files, own);
  const fits = (name) => own(name) || carriers.has(name);
  const jumps = project.blocks.filter((block) => momentOf(block)?.kind === "jump");
  return files.some((file) => file.plain.some((line, at) => IS_IF.test(line)
    && decidesJump(file, at, fits, jumps.some((block) =>
      block.file === file && block.start <= at && at < block.end))));
}

function forgiveness(project) {
  const jump = project.moments.find(({ kind }) => kind === "jump");
  const files = games(project);
  const isHelped = mentions(files, /\bcreateJump\(|\bFeelCore\.Jump\(/);
  if (!jump || isHelped || !timesNamed(files, ON_GROUND)) return [];
  const coyote = isUsed(files, /coyote/) || guardsJump(project, files, GRACE);
  const buffer = isUsed(files, JUMP_BUFFER) || guardsJump(project, files, BUFFER);
  const lacks = [!coyote && "no coyote time found", !buffer && "no jump buffer found"];
  const note = lacks.filter(Boolean).join(", ");
  return note ? [{ ...jump, note }] : [];
}

// A style sheet counts only when the shake stands in it too.
const asksForLess = (project) => mentions(games(project), REDUCED)
  || linesWith(games(project), /["'`(]\(?prefers-reduced-motion/).length > 0
  || code(project, "page").some((file) => linesWith([file], /prefers-reduced-motion/).length
    && linesWith([file], /\bshake\b/i).length);

const limitsFlashes = (project) => isUsed(games(project), FLASH_LIMIT)
  || mentions(games(project), /\bcreateFlashGate\(|\bFeelCore\.FlashGate\(/);

// Functions that slow the whole game, with the lines that set its speed.
const slowing = (project) => project.blocks.filter((block) => SLOWS.test(block.body))
  .map((block) => ({ block, sets: ownLines(block).filter(({ line }) => SLOWS.test(line)) }))
  .filter(({ sets }) => sets.some(({ line }) => !/^1(?:\.0*)?f?$/.test(valueIn(line))));
const valueIn = (line) => SLOWS.exec(line)[1].trim();

function scaledWait({ block, sets }) {
  const wait = ownLines(block).find(({ line }) => WAITS.test(line));
  const own = wait && WAITS.exec(wait.line)[1]?.split(",").map((part) => part.trim());
  return sets.length && wait && own?.[3] !== "true" ? [{ file: block.file.name, at: wait.at }] : [];
}

function speedLiteral({ block, sets }) {
  const back = sets.find(({ line }) => /^1(?:\.0*)?f?$/.test(valueIn(line)));
  return back ? [{ file: block.file.name, at: back.at }] : [];
}

function rememberedSpeed({ block, sets }) {
  const kept = /(\w+)\s*:?=\s*(?:Engine\.time_scale|Time\.timeScale)\b/.exec(block.body)?.[1];
  const back = sets.find(({ line }) => valueIn(line) === kept);
  return back ? [{ file: block.file.name, at: back.at }] : [];
}

const fixedShare = (line) => !usesTime.test(line)
  && (/\blerp\w*\s*\([^\n]*,\s*\d*\.\d+f?\s*\)/i.test(line)
    || /\+=\s*\([^()]*-[^()]*\)\s*\*\s*\d*\.\d+/.test(line));

const keyHandlers = (project) => project.blocks.filter((block) =>
  /keydown/.test(block.header) && !/\.repeat\b(?!\s*\()/.test(block.plain)
  && ownLines(block).some(({ line }) => /\b(?:jump|attack|shoot|fire|strike)\w*\s*\(/i.test(line)));

function rumbles(project) {
  const stops = /ResetHaptics|PauseHaptics|SetMotorSpeeds\(\s*0|stop_joy_vibration/;
  if (mentions(project.files, stops)) return [];
  return [...linesWith(code(project, "cs"), /SetMotorSpeeds\(/),
    ...linesWith(code(project, "gd"), /start_joy_vibration\((?:[^,()]*,){2}[^,()]*\)/)];
}

const RISKS = {
  "no-forgiveness": forgiveness,
  "no-reduced-motion": (p) => (asksForLess(p) ? []
    : effectLines(games(p), "camera").slice(0, 1)),
  "flash-unlimited": (p) => (limitsFlashes(p) ? []
    : effectLines(games(p), "flash", /\bflash/).slice(0, 1)),
  "shake-every-frame": (p) => inFrames(p, (line, block) => SHAKES.test(line)
    && !/\bdt\b|delta/i.test(line) && unconditional(line, block)),
  "random-shake": (p) => linesWith(p.files, new RegExp("(?:Math\\.random|math\\.random|randf"
    + "|Random\\.(?:Range|value|insideUnit)|NextNumber).*(?<!hand)shake"
    + "|(?<!hand)shake.*(?:[Mm]ath\\.random|randf"
    + "|Random\\.(?:Range|value|insideUnit)|NextNumber)", "i")),
  "scaled-wait": (p) => slowing(p).flatMap(scaledWait),
  "speed-literal": (p) => slowing(p).flatMap(speedLiteral),
  "remembered-speed": (p) => slowing(p).flatMap(rememberedSpeed),
  "fixed-smoothing": (p) => inFrames(p, fixedShare),
  "key-repeat": (p) => keyHandlers(p).map((block) => ({ file: block.file.name, at: block.start })),
  "endless-rumble": rumbles,
  "server-feel": (p) => p.files.filter((file) => file.server).flatMap((file) =>
    linesWith([file], /CurrentCamera|(?<!hand)shake|Highlight|TweenService|:Emit\(/i).slice(0, 1)),
};

/** Returns { moments, leads }; a lead is { file, line, rule, text }. */
export function scan(given) {
  const files = given.filter(({ name }) => !OWN.test(name)); // a copied core proves no use of it
  const project = indexOf(files);
  project.moments = project.blocks.map((block) => describe(project, block)).filter(Boolean);
  const bare = project.moments.filter((m) => !m.feedback.length && !m.unheard.length)
    .map((m) => ({ ...m, rule: "no-feedback", note: `${m.kind} in ${m.name}` }));
  const risks = Object.entries(RISKS).flatMap(([rule, find]) =>
    find(project).map((place) => ({ ...place, rule })));
  const leads = [...bare, ...risks].map(({ file, at, rule, note }) =>
    ({ file, line: at + 1, rule, text: note ? `${note}: ${RULES[rule]}` : RULES[rule] }));
  return { moments: project.moments, leads };
}

// ---------------------------------------------------------------------------------------------
// Reading the project and printing

function filesIn(folder) {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) return SKIPPED.test(entry.name) ? [] : filesIn(path);
    const wanted = entry.isFile() && LANGUAGES[extname(entry.name)];
    return wanted && !SKIPPED_FILE.test(entry.name) ? [path] : [];
  }).sort();
}

function readProject(target) {
  const single = statSync(target).isFile();
  return (single ? [target] : filesIn(target)).map((path) => ({
    name: single ? basename(path) : relative(target, path).split(sep).join("/"),
    text: readFileSync(path, "utf8"), language: LANGUAGES[extname(path)],
  }));
}

const NOT_SEEN = "not seen: scenes, prefabs, animation and sound files, settings in the editor";

function print({ moments, leads }, count, all) {
  const open = moments.filter((moment) => !moment.feedback.length && moment.unheard.length);
  const verdict = leads.length ? "LEADS" : open.length ? "CANNOT TELL" : "NO LEADS";
  console.log(`${verdict}  game feel  ${leads.length} leads, `
    + `${moments.length} moments, ${count} files`);
  const shown = all ? leads : leads.slice(0, MAX_SHOWN);
  for (const { file, line, rule, text } of shown) console.log(`${file}:${line}  ${rule}: ${text}`);
  const hidden = leads.length - shown.length;
  if (hidden) console.log(`and ${hidden} more, see --all`);
  for (const { file, at, kind, unheard } of open) {
    console.log(`${file}:${at + 1}  cannot tell: ${kind} sends "${unheard[0]}", nobody was found `
      + "who listens");
  }
  for (const { file, at, kind, feedback } of all ? moments : []) {
    if (feedback.length) console.log(`${file}:${at + 1}  ${kind} has ${feedback.join(", ")}`);
  }
  console.log(NOT_SEEN);
  return { LEADS: 1, "CANNOT TELL": 2, "NO LEADS": 0 }[verdict];
}

function main(given) {
  const all = given.includes("--all");
  const [target, ...more] = given.filter((word) => word !== "--all");
  if (!target || more.length || !existsSync(target)) {
    console.error("usage: node feel-scan.mjs <project folder or one code file> [--all]");
    return 2;
  }
  const found = readProject(target);
  const files = found.filter(({ text }) => !GENERATED.test(text))
    .map(({ name, text, language }) => parseCode(name, text, language));
  const result = scan(files);
  if (!result.moments.length) {
    console.log(`NOT RUN  game feel  no moment recognized in ${files.length} files; `
      + "names in another language or a generated file are not understood");
    return 2;
  }
  const exit = print(result, files.length, all);
  if (found.length > files.length) {
    console.log(`left out: ${found.length - files.length} files with very long lines`);
  }
  return exit;
}

// Real paths on both sides, so that a start through a linked folder is noticed as well.
const started = process.argv[1];
if (started && existsSync(started)
  && realpathSync(started) === realpathSync(fileURLToPath(import.meta.url))) {
  process.exitCode = main(process.argv.slice(2));
}
