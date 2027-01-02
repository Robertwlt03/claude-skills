// Checks play-check.mjs: a sound small game passes, and each flaw put into it is found. Also runs
// the sample game, its page included, against a page made of stand-ins.
//
// Start:  node --test play-check.test.mjs
// Needs:  Node 22 or later. Writes one folder into the system's temp folder and removes it.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync,
  writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import process from "node:process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

import { checkGame, gameFromSource, growing, inspect, loadGame, playOnce, randomFrom, specOf,
  summarize } from "./play-check.mjs";

const SAMPLE = fileURLToPath(new URL("../references/sample/", import.meta.url));
const SCRIPT = fileURLToPath(new URL("./play-check.mjs", import.meta.url));
const TICK = 1 / 60;

// Stay out of the marked lane for 20 seconds; "dash" is a quick step that is a tap.
// `flaw` switches one mistake on.
function dodge(flaw = "") {
  let shared = 0; // lives outside every game, as a forgotten global would
  return ({ seed = 1 } = {}) => {
    const game = {};
    let random, rest, held, tapped;
    const reset = (s) => {
      random = flaw === "random" ? Math.random : randomFrom(s);
      if (flaw !== "restart-rest") rest = 0;
      if (flaw !== "restart-key") held = 0;
      tapped = false;
      game.state = { phase: "ready", time: 0, x: 50, best: 0, trail: [],
        lane: { x: random() * 100, left: flaw === "sudden" ? 0.5 : 1.5 } };
    };
    const tick = (dt) => {
      const { state } = game;
      if (state.phase !== "play") return;
      state.time += dt;
      const pace = flaw === "frame-rate" ? 1 : dt * 60;
      if (flaw !== "dead-input") state.x += held * pace * 1.2;
      if (tapped) state.x += 8;
      tapped = false;
      state.x = Math.min(100, Math.max(0, state.x));
      if (flaw === "nan" && state.time > 3) state.x = Math.sqrt(-1);
      if (flaw === "growth") state.trail.push({ x: state.x });
      state.lane.left -= dt;
      if (state.lane.left <= 0) {
        const near = Math.abs(state.x - state.lane.x) < 22;
        const hit = { "no-loss": false, sudden: true, flat: random() < 0.2,
          "no-threat": near && state.x !== 50 }[flaw] ?? near;
        if (hit) state.phase = "lost";
        state.lane = { x: random() * 100, left: 1.5 };
      }
      if (state.time >= 20 && flaw !== "no-win") state.phase = "won";
      if (flaw === "itself" && state.time >= 1) state.phase = "won";
      if (flaw === "crash") document.title = "running";
    };
    game.step = (seconds) => {
      if (flaw === "frame-rate") { tick(seconds); return; }
      rest += flaw === "hitch" ? seconds : Math.min(seconds, 0.25);
      while (rest >= TICK) { rest -= TICK; tick(TICK); }
    };
    game.input = (name, value) => {
      if (name === "go" && value && flaw !== "no-start" && game.state.phase === "ready") {
        game.state.phase = "play";
      }
      if (name === "move") held = value;
      if (name === "dash") tapped = flaw === "lost-tap" ? value : tapped || value;
    };
    game.restart = ({ seed: next = seed } = {}) => {
      const { best, time } = game.state;
      reset(next);
      game.state.best = Math.max(best, time);
      if (flaw === "restart-state") game.state.x = 60;
    };
    rest = 0;
    held = 0;
    reset(seed);
    if (flaw === "shared") { shared += 1; game.state.x += shared; }
    if (flaw === "function") game.state.hit = () => {};
    if (flaw === "phase") game.state.phase = "menu";
    if (flaw === "no-time") delete game.state.time;
    if (flaw === "no-step") delete game.step;
    return game;
  };
}

const players = {
  inputs: { move: [0, -1, 1], dash: [false, true] }, start: { go: true }, taps: ["dash"],
  keep: ["best"], seconds: 30,
  play: ({ x, lane }) => {
    if (Math.abs(x - lane.x) > 30) return {};
    const right = lane.x < 50 ? 1 : -1;
    return { move: right };
  },
};
const kinds = (flaw, extra = {}) => [...new Set(
  checkGame(dodge(flaw), { ...players, ...extra }, 10).open.map((f) => f.kind))];

test("a sound game passes, and players of more skill do better", () => {
  const { open, curve } = checkGame(dodge(), players, 10);
  assert.deepEqual(open, []);
  const won = Object.fromEntries(curve.map((row) => [row.name, row.won]));
  assert.ok(won.good > won.random, JSON.stringify(won));
});

const FLAWS = [["no-step", "contract"], ["phase", "contract"], ["no-time", "contract"],
  ["no-start", "contract"], ["function", "contract"], ["crash", "crash"], ["nan", "broken-number"],
  ["random", "random"], ["shared", "restart"], ["frame-rate", "frame-rate"], ["hitch", "hitch"],
  ["growth", "growth"], ["dead-input", "dead-input"], ["lost-tap", "lost-tap"],
  ["no-win", "no-win"], ["no-loss", "no-loss"], ["no-threat", "no-threat"],
  ["itself", "plays-itself"], ["flat", "skill-flat"], ["sudden", "sudden-loss"],
  ["restart-state", "restart"], ["restart-key", "restart"], ["restart-rest", "restart"]];
for (const [flaw, kind] of FLAWS) {
  test(`flaw "${flaw}" is reported as ${kind}`, () => {
    const found = kinds(flaw);
    assert.ok(found.includes(kind), `found only: ${found.join(", ") || "nothing"}`);
  });
}

test("a finding can be accepted with a reason, a hard one cannot", () => {
  assert.ok(!kinds("no-threat", { accept: { "no-threat": "a calm game" } }).includes("no-threat"));
  assert.ok(kinds("restart-state", { accept: { restart: "never mind" } }).includes("restart"));
});

test("a value that is kept on purpose must be named", () => {
  assert.ok(kinds("", { keep: [] }).includes("restart"));
});

test("a list may breathe, only steady growth counts", () => {
  const run = (size) => Array.from({ length: 80 }, (_, i) => new Map([["state.shots", size(i)]]));
  assert.equal(growing(run((i) => i)).length, 1);
  assert.deepEqual(growing(run((i) => 40 + (i % 20))), []);
  assert.deepEqual(growing(run((i) => Math.floor(i / 8))), []); // grows, but stays small
});

test("small helpers", () => {
  const seen = inspect({ a: [1, { b: [NaN] }], cable: { length: 9 }, best: Infinity });
  assert.deepEqual([...seen.sizes], [["state.a", 2], ["state.a[].b", 1]]);
  assert.equal(seen.broken, "state.a[1].b[0] is NaN"); // Infinity is a value, NaN never is
  const loop = {};
  loop.self = loop;
  assert.throws(() => inspect(loop), /points to itself/);
  const row = summarize([4, 1, 3, 2, 5]
    .map((seconds) => ({ player: "x", phase: "lost", seconds })));
  assert.deepEqual([row.low, row.median, row.high, row.first.seconds], [2, 3, 4, 1]);
  assert.throws(() => specOf({ inputs: {} }), /no function play/);
  assert.throws(() => specOf({ inputs: { a: true }, play() {} }), /needs inputs/);
  const failing = { ...players, play() { throw new Error("oops"); } };
  assert.match(checkGame(dodge(), failing, 5).open[0].text, /players file failed: oops/);
});

test("the rules run alone: no page, no missing function", () => {
  assert.throws(() => gameFromSource("const a = 1;"), /no function createGame/);
  assert.throws(() => gameFromSource("document.title = 'x';"),
    /document is not defined.*move that line into the page/);
});

// ---- One rock, three places in the code where a flaw can be put ------------------------------

// Rules as text, as they stand in a page. Dodge a rock that falls every second, for 12 seconds.
const rockRules = ({ tick = "1/60", top = "", fresh = "rest = 0; pace = 1;", state = "",
  each = "", ready = "", ended = "", frame = "", move = "held = value;", from = "s",
  restart = "reset(s);" } = {}) => `
const TICK = ${tick};
${top}
function createGame({ seed = 1 } = {}) {
  let a, rest = 0, pace = 1, held = 0, go = false;
  const game = {};
  const random = () => (a = (a * 1664525 + 1013904223) >>> 0) / 4294967296;
  const reset = (s) => {
    a = ${from}; held = 0; go = false; ${fresh}
    game.state = { phase: "ready", time: 0, x: 50, rock: { x: random() * 100, left: 3 },
      ${state} };
  };
  const tick = (state) => {
    if (state.phase === "ready" && go) state.phase = "play";
    go = false;
    if (state.phase === "ready") { ${ready} }
    if (state.phase === "won" || state.phase === "lost") { ${ended} }
    if (state.phase !== "play") return;
    ${each}
    state.time += TICK;
    state.x = Math.min(100, Math.max(0, state.x + held * 70 * TICK));
    state.rock.left -= TICK;
    if (state.rock.left <= 0) {
      if (Math.abs(state.rock.x - state.x) < 25) state.phase = "lost";
      pace *= 0.97;
      state.rock = { x: random() * 100, left: 1.2 * pace };
    }
    if (state.time >= 12 && state.phase === "play") state.phase = "won";
  };
  game.step = (seconds) => {
    ${frame}
    rest += Math.min(seconds, 0.25);
    while (rest >= TICK) { rest -= TICK; tick(game.state); }
  };
  game.input = (name, value) => { if (name === "move") { ${move} } else if (value) go = true; };
  game.restart = ({ seed: s = seed } = {}) => { ${restart} };
  reset(seed);
  return game;
}`;
const rockPlayers = {
  inputs: { move: [0, -1, 1] }, start: { go: true }, seconds: 20,
  play: ({ x, rock }) => {
    if (Math.abs(x - rock.x) > 30) return {};
    return { move: rock.x < 30 || (rock.x <= 70 && x >= rock.x) ? 1 : -1 };
  },
};
const checkRock = (flaws, extra = {}, seeds = 8) => checkGame(
  gameFromSource(rockRules(flaws)), { ...rockPlayers, ...extra }, seeds).open;
const lines = (open) => open.map((f) => `${f.kind}: ${f.text}`).join("\n");

test("every fixed tick is fair, and it is measured, not guessed", () => {
  for (const tick of ["1/60", "1/120", "1/50", "1/30", "1/25"]) {
    assert.equal(lines(checkRock({ tick })), "", `tick ${tick}`);
  }
  assert.equal(lines(checkRock({ tick: "1/50" }, { tick: 1 / 50 })), "");
  assert.match(lines(checkRock({ tick: "1/50" }, { tick: 1 / 60 })),
    /contract: .*steps of 0\.02 s/);
});

test("a pace that survives the restart is found, although it shows seconds later", () => {
  assert.match(lines(checkRock({ fresh: "rest = 0;" })), /restart: 3\.\d* s into the round/);
});

test("a change that waits for a later round is found, after wins and losses too", () => {
  const faster = (from, count) => lines(checkRock({ ...count,
    each: `if (game.round >= ${from}) state.x = Math.min(100, state.x + 0.01);` }));
  const everyRestart = { restart: "game.round = (game.round ?? 0) + 1; reset(s);" };
  for (const from of [7, 25]) {
    assert.match(faster(from, everyRestart), /restart: the same game restarted \d+ times: /);
  }
  const afterEnd = (phase) => ({
    restart: `if (game.state.phase === "${phase}") game.round = (game.round ?? 0) + 1;
      reset(s);` });
  for (const phase of ["won", "lost"]) {
    assert.match(faster(7, afterEnd(phase)), /restart: the same game restarted \d+ times: /);
  }
});

test("a kept rest of a tick is found with every tick, without naming the tick", () => {
  for (const tick of ["1/60", "1/120", "1/50"]) {
    assert.match(lines(checkRock({ tick, fresh: "pace = 1;" })), /restart: /, `tick ${tick}`);
  }
});

test("a page that keeps the old state object is told so", () => {
  const stale = (options) => {
    const game = gameFromSource(rockRules())(options);
    const { state, step, input, restart } = game;
    return { state, step, input, restart };
  };
  assert.match(lines(checkGame(stale, rockPlayers, 8).open), /restart: .*game\.state must point/);
});

test("clock and Math.random in the rules are named, a given date is fine", () => {
  for (const each of ["state.x += Date.now() % 2;", "state.x += new Date().getTime() % 2;",
    "state.x += performance.now() % 2;", "Date();"]) {
    assert.match(lines(checkRock({ each })), /^clock: clock in the rules/, each);
  }
  assert.match(lines(checkRock({ each: "Math.random();" })), /^random: Math\.random in the rules/);
  assert.equal(lines(checkRock({ each: "new Date(0).getTime();" })), "");
  assert.throws(() => gameFromSource(rockRules({ top: "const t0 = Date.now();" })), /clock in the/);
  const [now, random] = [Date.now, Math.random];
  const own = () => { Date.now(); };
  assert.match(lines(checkGame(own, rockPlayers, 5).open), /^clock: /); // as from an .mjs file
  assert.deepEqual([Date.now, Math.random], [now, random]);
});

test("the state must be plain data", () => {
  for (const [state, name] of [["bag: new Map()", "Map"], ["bag: new Set([1])", "Set"],
    ["bag: new (class Bag {})()", "Bag"], ["bag: new Float32Array(2)", "Float32Array"]]) {
    assert.match(lines(checkRock({ state })), new RegExp(`contract: state\\.bag is a ${name}`));
  }
  assert.equal(lines(checkRock({ state: "best: Infinity, bag: Object.create(null)" })), "");
});

test("the time stands still outside play, and an end is final", () => {
  assert.match(lines(checkRock({ ready: "state.time += TICK;" })), /contract: .*"ready"/);
  assert.match(lines(checkRock({ ended: "state.time += TICK;" })), /contract: state\.time runs on/);
  assert.match(lines(checkRock({ ended: "state.phase = 'lost';" })),
    /contract: the phase changes to "lost" with nothing pressed after "won"/);
  assert.equal(lines(checkRock({ ended: "state.glow = 1;" })), ""); // drawing may go on
});

test("a phase that leaves the contract in mid-round is no open round", () => {
  const leave = (phase) => lines(checkRock({
    each: `if (state.time > 6 && state.x > 80) { state.phase = "${phase}"; return; }` }));
  assert.match(leave("gameover"), /^contract: the phase changes to "gameover".*seed \d+/);
  assert.match(leave("ready"), /^contract: the phase goes back to "ready"/);
});

test("a tap is checked under its right name, or named as not run", () => {
  assert.throws(() => checkRock({}, { taps: ["jmup"] }), /taps names "jmup"/);
  const { notRun } = checkGame(flap(true), flapPlayers, 5);
  assert.ok(!notRun.includes("lost-tap"));
});

test("things kept by name in a table count as growth too", () => {
  const each = "state.shots['s' + state.made] = 1; state.made += 1;";
  const found = lines(checkRock({ state: "shots: {}, made: 0", each }));
  assert.match(found, /growth: state\.shots grows/);
});

test("one dead direction is found, a wall is none", () => {
  assert.match(lines(checkRock({ move: "held = Math.max(0, value);" })),
    /dead-input: "move" with the value -1 changes nothing/);
  assert.doesNotMatch(lines(checkRock({ fresh: "rest = 0; pace = 1;",
    ready: "state.x = 0;" })), /dead-input/);
});

test("a restart in the middle of a round must work", () => {
  assert.match(lines(checkRock({ restart: "if (game.state.phase !== 'play') reset(s);" })),
    /restart: in the middle of a round, right after restart\(\): state\.phase is "play"/);
});

test("a frame rate flaw is found late in the round and at 240 frames per second", () => {
  const nudge = "game.state.x += 0.001;";
  assert.match(lines(checkRock({ frame: `if (game.state.time > 9 && seconds < 0.01) ${nudge}` })),
    /frame-rate: after 9\./);
  assert.match(lines(checkRock({ frame: `if (seconds < 0.005) ${nudge}` })),
    /frame-rate: .*240 frames per second/);
});

test("the players file is checked: unknown names, empty reasons, kept phase", () => {
  const odd = { play: () => ({ jmup: true }) };
  assert.match(lines(checkRock({}, odd)), /"jmup" is not among the inputs/);
  assert.match(lines(checkRock({}, { play: () => ({ move: undefined }) })), /pressed with undef/);
  assert.throws(() => checkRock({}, { accept: { "no-win": true } }), /needs a reason in words/);
  assert.throws(() => checkRock({}, { accept: { "nowin": "a calm game" } }), /is no finding/);
  assert.throws(() => checkRock({}, { keep: ["phase"] }), /keep must not hold/);
});

test("a seed that changes nothing is said, and so is what the file leaves out", () => {
  const check = (flaws, extra) => checkGame(gameFromSource(rockRules(flaws)),
    { ...rockPlayers, ...extra }, 8);
  assert.match(check({ from: "7" }).notes.join(), /every seed plays the same round/);
  assert.deepEqual(check({}).notes,
    ["played 30 rounds in one game; what changes after more would not show"]);
  assert.deepEqual(check({}, { ends: ["won"] }).notRun, ["no-loss", "no-threat", "lost-tap"]);
});

test("structuredClone is there for the rules", () => {
  assert.equal(lines(checkRock({ each: "structuredClone(state);" })), "");
});

test("a field named length is no list", () => {
  assert.equal(lines(checkRock({ state: "rope: { length: 0 }", each: "state.rope.length += 1;" })),
    "");
});

test("a crash names player, seed and time", () => {
  assert.match(lines(checkRock({ each: "if (state.time > 5) state.no.way = 1;" })),
    /^crash: .*player \w+, seed \d+, after 5\.\d+ s of play/);
});

test("an endless loop ends with a clear message", () => {
  const started = performance.now();
  assert.match(lines(checkRock({ each: "while (state.time > 5) { state.x += 0; }" })),
    /^endless: one step\(\) never came back.*player \w+, seed \d+/);
  assert.ok(performance.now() - started < 30000);
  assert.throws(() => gameFromSource("while (true) {}"), /never finishes, an endless loop/);
});

test("a large state is checked in time, and too long a check says so", () => {
  const grid = { state: "grid: Array.from({ length: 100 }, () => Array.from({ length: 100 }, "
    + "() => ({ t: 0, h: 1 })))" };
  const started = performance.now();
  assert.equal(lines(checkRock(grid, {}, 5)), "");
  assert.ok(performance.now() - started < 20000, `${performance.now() - started} ms`);
  const cut = checkGame(gameFromSource(rockRules(grid)), rockPlayers, 100, 300).open;
  assert.match(lines(cut), /^endless: the check did not finish in time/);
});

// One button: a press gives lift. `edge` counts key-down only, as most pages write it.
const flap = (edge) => () => {
  let rest = 0, held = false, tapped = false;
  const game = {};
  const reset = () => {
    rest = 0;
    held = tapped = false;
    game.state = { phase: "ready", time: 0, y: 50, v: 0 };
  };
  const tick = (state) => {
    const lift = tapped;
    tapped = false;
    if (state.phase === "ready" && lift) state.phase = "play";
    else if (state.phase === "play") {
      state.time += TICK;
      state.v = (lift ? -40 : state.v) + 90 * TICK;
      state.y += state.v * TICK;
      if (state.y > 100 || state.y < 0) state.phase = "lost";
      else if (state.time >= 15) state.phase = "won";
    }
  };
  game.step = (seconds) => {
    rest += Math.min(seconds, 0.25);
    while (rest >= TICK) { rest -= TICK; tick(game.state); }
  };
  game.input = (name, value) => {
    if (value && !(edge && held)) tapped = true;
    held = value;
  };
  game.restart = reset;
  reset();
  return game;
};
const flapPlayers = { inputs: { jump: [false, true] }, start: { jump: true }, taps: ["jump"],
  seconds: 30, play: ({ y, v }) => ({ jump: y > 50 && v > 0 }) };

test("a one-button game can be won, whether it counts key-down or every call", () => {
  for (const edge of [true, false]) {
    const { open, curve } = checkGame(flap(edge), flapPlayers, 8);
    assert.equal(lines(open), "", `edge ${edge}`);
    assert.equal(curve.at(-1).won, 8);
  }
});

test("a comment that mentions the rules tag is not the tag", async () => {
  const folder = mkdtempSync(join(tmpdir(), "play-check-"));
  try {
    const page = join(folder, "a.html");
    writeFileSync(page, `<!-- see <script id="rules"> below -->\n<script id="rules">${
      rockRules()}</script>`);
    assert.equal(typeof await loadGame(page), "function");
  } finally {
    rmSync(folder, { recursive: true });
  }
});

test("only the tag with exactly that id holds the rules", async () => {
  const folder = mkdtempSync(join(tmpdir(), "play-check-"));
  try {
    const page = join(folder, "a.html");
    writeFileSync(page, '<script id="rules-note">const a = 1;</script>'
      + '<script data-id="rules">2</script>'
      + `<script id='rules'>${rockRules()}</script>`);
    assert.equal(typeof await loadGame(page), "function");
  } finally {
    rmSync(folder, { recursive: true });
  }
});

test("the result: verdict first, log last, a file on request, no old file left", () => {
  const folder = join(mkdtempSync(join(tmpdir(), "play-check-")), "Spiel \u00fcber See");
  const out = join(folder, "check");
  const start = (page) => {
    const run = spawnSync(process.execPath, [SCRIPT, page, join(folder, "players.mjs"),
      "--seeds", "5", "--out", out], { encoding: "utf8" });
    return { ...run, lines: run.stdout.trim().split(/\r?\n/) };
  };
  const saved = () => JSON.parse(readFileSync(join(out, "check-result.json"), "utf8"));
  try {
    mkdirSync(folder);
    writeFileSync(join(folder, "players.mjs"), readFileSync(join(SAMPLE, "players.mjs")));
    const good = start(join(SAMPLE, "index.html"));
    assert.equal(good.status, 0, good.stderr);
    assert.equal(good.lines[0], "PASS  play-check  17/17");
    assert.equal(good.lines.at(-1), `log: ${join(out, "play-check.log")}`);
    assert.ok(good.lines.length <= 20);
    assert.equal(saved().verdict, "PASS");

    const page = join(folder, "index.html");
    writeFileSync(page, readFileSync(join(SAMPLE, "index.html"), "utf8")
      .replace("player.load += 1;", "player.load += 0;"));
    const bad = start(page);
    assert.equal(bad.status, 1);
    assert.match(bad.lines[0], /^FAIL {2}play-check {2}\d+\/17$/);
    assert.ok(saved().failures.length > 0);

    const none = start(join(folder, "missing.html"));
    assert.equal(none.status, 2);
    assert.match(none.lines[0], /^NOT RUN/);
    assert.ok(!existsSync(join(out, "check-result.json")), "an old result was left");
  } finally {
    rmSync(dirname(folder), { recursive: true });
  }
});

test("the command also works through a linked folder", () => {
  const folder = mkdtempSync(join(tmpdir(), "play-check-"));
  try {
    symlinkSync(dirname(SCRIPT), join(folder, "linked"), "junction");
    const { status, stderr } = spawnSync(process.execPath,
      [join(folder, "linked", "play-check.mjs")], { encoding: "utf8" });
    assert.equal(status, 2);
    assert.match(stderr, /usage:/);
  } finally {
    rmSync(folder, { recursive: true });
  }
});

test("the command: clean, with findings, with bad input", () => {
  const folder = mkdtempSync(join(tmpdir(), "play-check-"));
  const start = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8" });
  try {
    const [page, how] = [join(SAMPLE, "index.html"), join(SAMPLE, "players.mjs")];
    const clean = start(page, how, "--seeds", "10");
    assert.equal(clean.status, 0, clean.stdout + clean.stderr);
    assert.match(clean.stdout, /0 findings/);

    const html = readFileSync(page, "utf8");
    const bad = join(folder, "index.html");
    writeFileSync(bad, html.replace("player.load += 1;", "player.load += 0;"));
    const found = start(bad, how, "--seeds", "5");
    assert.equal(found.status, 1);
    assert.match(found.stdout, /FINDING\s+no-win/);

    writeFileSync(bad, html.replace('id="rules"', ""));
    assert.equal(start(bad, how).status, 2);
    assert.match(start(bad, how).stderr, /no script tag with id="rules"/);

    writeFileSync(join(folder, "rules.js"), html.split('<script id="rules">')[1].split("</")[0]);
    assert.equal(start(join(folder, "rules.js"), how, "--seeds", "5").status, 0);
    writeFileSync(bad, '<script id="rules" src="rules.js"></script>');
    assert.equal(start(bad, how, "--seeds", "5").status, 0);
    assert.equal(start(page).status, 2);
    assert.equal(start(page, how, "--seeds", "2").status, 2);
  } finally {
    rmSync(folder, { recursive: true });
  }
});

test("rules in a module file load too", async () => {
  const folder = mkdtempSync(join(tmpdir(), "play-check-"));
  try {
    writeFileSync(join(folder, "a.mjs"), "export const createGame = () => 1;\n");
    writeFileSync(join(folder, "b.mjs"), "export const other = 1;\n");
    assert.equal((await loadGame(join(folder, "a.mjs")))(), 1);
    await assert.rejects(loadGame(join(folder, "b.mjs")), /exports no createGame/);
  } finally {
    rmSync(folder, { recursive: true });
  }
});

// ---- The sample's page, with stand-ins for the browser --------------------------------------

function openSample() {
  const html = readFileSync(join(SAMPLE, "index.html"), "utf8");
  const listeners = {};
  const listen = (name, handler) => { (listeners[name] ??= []).push(handler); };
  const drawn = { boxes: 0, texts: [], sounds: 0, audio: 0 };
  const ink = { setTransform() {}, fillRect(...at) { assert.ok(at.every(Number.isFinite)); },
    fillText(line) { drawn.texts.push(line); } };
  const node = { frequency: {}, gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
    connect: () => node, start() { drawn.sounds += 1; }, stop() {} };
  class AudioContext {
    constructor() { drawn.audio += 1; this.currentTime = 0; }
    resume() {}
    suspend() {}
    createOscillator() { return node; }
    createGain() { return node; }
  }
  const pads = [null];
  let next = null, now = 0;
  const page = { console, URLSearchParams, AudioContext, addEventListener: listen,
    location: { search: "?seed=3&walkSpeed=110&nonsense=1" },
    navigator: { getGamepads: () => pads },
    performance: { now: () => now }, requestAnimationFrame: (run) => { next = run; },
    document: { hidden: false, addEventListener: listen,
      getElementById: () => ({ getContext: () => ink, addEventListener: listen }) } };
  page.window = page;
  vm.createContext(page);
  for (const [, code] of html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)) {
    vm.runInContext(code, page);
  }
  return { page, drawn, pads,
    fire: (name, event = {}) => (listeners[name] ?? []).forEach((handler) =>
      handler({ preventDefault() {}, ...event })),
    run: (seconds) => {
      drawn.texts = [];
      for (let i = 0; i < seconds * 60; i += 1) { now += 1000 / 60; next(now); }
    } };
}

test("the sample page starts, pauses when hidden, ends and restarts with one key", () => {
  const { page, drawn, fire, run } = openSample();
  const { game } = page;
  run(0.5);
  assert.equal(game.state.phase, "ready");
  assert.equal(drawn.audio, 0, "no sound before the first input");
  assert.ok(drawn.texts.includes("Carry 10 shells to the boat"));

  fire("keydown", { code: "ArrowRight" });
  run(0.5);
  assert.equal(game.state.phase, "play");
  assert.ok(game.state.player.x > 150);
  assert.equal(drawn.audio, 1);

  page.document.hidden = true;
  fire("visibilitychange");
  const { time } = game.state;
  run(1);
  assert.equal(game.state.time, time);
  assert.ok(drawn.texts.includes("Paused. Press to go on."));
  page.document.hidden = false;
  fire("keydown", { code: "Space" });
  run(0.2);
  assert.ok(game.state.time > time);

  run(30); // nobody plays, so the sea comes
  assert.equal(game.state.phase, "lost");
  assert.ok(drawn.sounds > 0);
  fire("keydown", { code: "Space" });
  run(0.1);
  assert.equal(game.state.phase, "play");
  assert.ok(game.state.time < 0.2);
});

test("the sample page can be played by touch and by gamepad", () => {
  const touch = openSample();
  touch.fire("pointerdown", { clientX: 100, clientY: 100 });
  touch.fire("pointermove", { clientX: 60, clientY: 100 });
  touch.run(0.5);
  assert.ok(touch.page.game.state.player.x < 130);

  const stick = openSample();
  stick.pads[1] = { connected: true, axes: [0, 1], buttons: [{ pressed: true }] };
  stick.run(0.5);
  assert.equal(stick.page.game.state.phase, "play");
  assert.ok(stick.page.game.state.player.y > 100);
});

test("a run of the sample can be repeated", async () => {
  const createGame = await loadGame(join(SAMPLE, "index.html"));
  const spec = specOf(await import(new URL("../references/sample/players.mjs", import.meta.url)));
  const again = () => playOnce(createGame, spec, { name: "good", delay: 0.1, slip: 0 }, 4).seconds;
  assert.equal(again(), again());
});
