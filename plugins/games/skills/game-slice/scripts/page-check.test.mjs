// Checks page-check.mjs in a real browser: a sound small page passes, and each flaw put into it is
// found under its own name. Also plays the sample game and turns the numbers in its tuning panel.
// The tests that need Chrome or Edge are skipped, visibly, where neither is installed.
//
// Start:  node --test page-check.test.mjs
// Needs:  Node 22 or later. Writes one folder into the system's temp folder and removes it.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync,
  writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

import { findChrome, keyEvent, openChrome } from "./chrome.mjs";
import { checkPage, judgeTexts, pageSpecOf } from "./page-check.mjs";

const SAMPLE = fileURLToPath(new URL("../references/sample/", import.meta.url));
const SCRIPT = fileURLToPath(new URL("./page-check.mjs", import.meta.url));
const program = findChrome();
const skip = !program && "no Chrome or Edge on this computer";
const home = mkdtempSync(join(tmpdir(), "my slice \u00fc-"));
const chrome = program && await openChrome(program);
after(async () => {
  await chrome?.close();
  rmSync(home, { recursive: true, force: true, maxRetries: 5 });
});

// Ten seconds of keeping clear of a wall that comes from the left; "hop" is a tap. Each part can
// be replaced by a broken one.
const page = (broken = {}) => {
  const part = {
    meta: '<meta name="viewport" content="width=device-width, initial-scale=1">',
    size: 'width="400" height="600"', 
    style: "canvas { display: block; width: 100vw; height: 100dvh; object-fit: contain; }",
    top: "", down: "down.add(event.code);", hop: 'if (event.code === "KeyH") hop = true;',
    blur: "down.clear();", pace: "(now - last) / 1000", next: "requestAnimationFrame(frame);",
    read: "const state = game.state;", color: '"#ffffff"', restart: "game.restart();",
    title: 'pen.fillText("Keep away from the wall", 200, 200);', figure: "state.x", each: "",
    font: "24px sans-serif", end: 'pen.fillText("You have " + state.phase, 200, 200);',
    go: 'game.input("go", true);', touch: "side = where < 0.5 ? -1 : 1;",
    ...broken,
  };
  return `<!doctype html><html lang="en"><meta charset="utf-8">${part.meta}
<style>body { margin: 0; } ${part.style}</style><canvas id="view" ${part.size}></canvas>
<script id="rules">
function createGame() {
  const game = {};
  let rest, move, hop, go;
  game.restart = () => {
    rest = 0; move = 0; hop = go = false;
    game.state = { phase: "ready", time: 0, x: 200, wall: 0 };
  };
  const tick = (state) => {
    if (state.phase === "ready" && go) state.phase = "play";
    go = false;
    if (state.phase !== "play") return;
    state.time += 1 / 60;
    state.wall += 0.5;
    state.x = Math.min(390, Math.max(10, state.x + move * 2 + (hop ? 20 : 0)));
    hop = false;
    if (state.x < state.wall) state.phase = "lost";
    else if (state.time >= 10) state.phase = "won";
  };
  game.step = (seconds) => {
    rest += Math.min(seconds, 0.25);
    while (rest >= 1 / 60) { rest -= 1 / 60; tick(game.state); }
  };
  game.input = (name, value) => {
    if (name === "go") go ||= value;
    else if (name === "hop") hop ||= value;
    else move = value;
  };
  game.restart();
  return game;
}
</script><script>
${part.top}
const game = window.game = createGame();
const pen = document.getElementById("view").getContext("2d");
const down = new Set();
let last = 0, side = 0, hop = false;
${part.read.startsWith("once") ? "const state = game.state;" : ""}
function begin() {
  if (["won", "lost"].includes(game.state.phase)) { ${part.restart} }
  ${part.go}
}
addEventListener("keydown", (event) => {
  ${part.down}
  ${part.hop}
  if (event.code === "Space") begin();
});
addEventListener("keyup", (event) => down.delete(event.code));
addEventListener("blur", () => { ${part.blur} });
addEventListener("pointerdown", (event) => {
  const where = event.clientX / innerWidth;
  ${part.touch}
  if (game.state.phase !== "play") begin();
});
addEventListener("pointerup", () => { side = 0; });
function frame(now) {
  const seconds = ${part.pace};
  last = now;
  game.input("move", side || down.has("ArrowRight") - down.has("ArrowLeft"));
  if (hop) game.input("hop", true);
  hop = false;
  game.step(seconds);
  ${part.read.startsWith("once") ? "" : part.read}
  pen.fillStyle = "#101820";
  pen.fillRect(0, 0, 400, 600);
  pen.fillStyle = ${part.color};
  pen.fillRect(0, 300, state.wall, 300);
  pen.fillRect(${part.figure} - 10, 400, 20, 20);
  pen.font = "${part.font}";
  pen.textAlign = "center";
  if (state.phase === "ready") { ${part.title} }
  else if (state.phase !== "play") { ${part.end} }
  ${part.each}
  ${part.next}
}
requestAnimationFrame(frame);
</script></html>`;
};
const players = {
  inputs: { move: [0, -1, 1], hop: [false, true] }, start: { go: true }, taps: ["hop"], seconds: 15,
  play: () => ({ move: 1 }),
  page: {
    keys: { go: { true: "Space" }, move: { "-1": "ArrowLeft", 1: "ArrowRight" },
      hop: { true: "KeyH" } },
    touch: { go: { true: [0.9, 0.5] }, move: { "-1": [0.1, 0.5], 1: [0.9, 0.5] } },
  },
};
const withPage = (extra) => ({ ...players, page: { ...players.page, ...extra } });

const nextTurn = () => new Promise((done) => { setTimeout(done, 20); });
const write = (name, text) => {
  const file = join(home, name);
  writeFileSync(file, text);
  return file;
};
const check = (broken, given = players, ...only) =>
  checkPage(chrome, write("game.html", page(broken)), given,
    { ...(only.length && { only }) });
const lines = ({ open }) => open.map(({ kind, text }) => `${kind}: ${text}`).join("\n");

test("a sound page passes, and what the players file leaves out is named", { skip }, async () => {
  const result = await check();
  assert.equal(lines(result), "");
  assert.deepEqual([...result.skipped], [["dead-touch", "touch for hop = true: not in the file"]]);
});

const GROUND = 'pen.fillStyle = "#101820";';
const FLAWS = [
  ["no handle", { top: "const window = {};" }, /^load: the page offers no window\.game/],
  ["an error on load", { top: "nowhere.to = 1;" }, /page-error: line \d+: ReferenceError: nowhere/],
  ["an error in play", { each: "if (state.time > 0.3) state.no.way = 1;" }, /page-error: .*'way'/],
  ["a missing file", { top: 'new Image().src = "gone.png";' }, /page-error: .*gone\.png/],
  ["an endless loop", { each: "while (state.time > 0.3) {}" }, /page-error: .*endless loop/],
  ["a file from the internet", { top: 'new Image().src = "https://example.com/a.png";' },
    /^network: .*example\.com/],
  ["a start key that does nothing", { go: "" }, /^start-key: /],
  ["a page that stands still",
    { next: 'if (state.phase === "ready") requestAnimationFrame(frame);' }, /^stands-still: /],
  ["a fixed step per frame", { pace: "1 / 60" }, /^frame-rate: at 30 frames .* counts as 0\.25 s/],
  ["an empty canvas", { color: '"#101820"' }, /^blank: the picture "ready" shows a single color/],
  ["a dead key", { down: 'if (event.code !== "ArrowLeft") down.add(event.code);' },
    /^dead-key: ArrowLeft \(move = -1\) changes nothing/],
  ["a lost tap", { hop: "", each: 'game.input("hop", down.has("KeyH"));' }, /^lost-tap: KeyH/],
  ["an answer nobody sees", { figure: "200" }, /^unseen: ArrowLeft changes the state/],
  ["a key that stays down", { blur: "" }, /^stuck-key: ArrowLeft stays down/],
  ["a dead finger", { touch: "side = where > 0.5 ? 1 : 0;" },
    /^dead-touch: a finger at 0\.1, 0\.5 \(move = -1\)/],
  ["a page wider than the phone", { style: "canvas { display: block; width: 700px; }" },
    /^outside: \d+ px lie outside/m],
  ["a restart that needs a reload", { restart: "return;" },
    /^restart: Space after "lost" starts no/],
  ["ends without a word", { end: "" },
    /^unseen-end: after "lost" the page looks as if the round still ran[^]*after "won" the page/],
  ["one end without a word",
    { end: 'if (state.phase === "won") pen.fillText("Home!", 200, 200);' },
    /^unseen-end: after "lost" the page looks as if/],
  ["an end in the color of the ground",
    { end: `${GROUND} pen.fillText("You have " + state.phase, 200, 200);` },
    /^unseen-end: after "lost" the text "You have lost" cannot be read/],
  ["an end in the color of the ground, across a line",
    { end: `pen.fillRect(198, 0, 4, 400); ${GROUND} pen.fillText("You have " + state.phase, 200, `
      + "200);" }, /^unseen-end: after "lost" the text "You have lost" cannot be read/],
  ["an end that is all but transparent", { end: "pen.fillRect(198, 0, 4, 400); pen.globalAlpha = "
    + '0.01; pen.fillText("You have " + state.phase, 200, 200); pen.globalAlpha = 1;' },
    /^unseen-end: after "lost" the text "You have lost" cannot be read/],
  ["an end that something covers", { end: 'pen.fillText("You have " + state.phase, 200, 200); '
    + 'pen.fillRect(50, 150, 300, 100);' },
    /^unseen-end: after "lost" the text "You have lost" cannot be read/],
  ["an element in the color of the ground", { top: 'const sign = document.createElement("p");',
    end: "document.body.append(sign); sign.textContent = state.phase; "
      + 'sign.style = "position: fixed; top: 9px; color: white";' },
    /^unseen-end: after "lost" the text "lost" cannot be read/],
  ["the title and a score instead of an end",
    { title: "", each: 'pen.fillText("Time " + state.time.toFixed(1), 200, 60);', end: "" },
    /^unseen-end: after "lost" the page looks as if/],
  ["the same words for win and loss", { end: 'pen.fillText("Once more?", 200, 200);' },
    /^unseen-end: a win and a loss show the same words: "Once more\?"/],
  ["a picture of the old round", { read: "once" },
    /^restart: the picture of "lost" and that of the new/],
  ["text too small to read", { font: "6px sans-serif" }, /^tiny-text: picture "ready": "Keep away/],
  ["text over text", { each: 'pen.fillText("Wind from the left", 200, 205);' },
    /^text-overlap: picture "ready": "Keep away .*" lies on "Wind/],
  ["text over the edge", { each: 'pen.fillText("How long can you last?", 380, 60);' },
    /^text-cut: .*"How long can you last\?" runs over the edge/],
];
for (const [name, broken, expected] of FLAWS) {
  test(`found: ${name}`, { skip }, async () => {
    const [, kind] = /^\/\^?([a-z-]+): /.exec(expected);
    // Errors show up in any check, texts in the pictures of the first one.
    assert.match(lines(await check(broken, players, "blank", kind)), expected);
  });
}

test("found: an end that the page never reaches", { skip }, async () => {
  const result = await check({}, { ...players, play: () => ({ move: -1 }), seconds: 4,
    inputs: { move: [0, -1], hop: [false, true] } }, "no-end");
  assert.match(lines(result), /^no-end: 21 rounds through the page, and none was "won"$/m);
});

test("an end that only a picture shows is no pass and no finding", { skip }, async () => {
  const tint = { end: 'pen.fillStyle = "#803030"; pen.fillRect(100, 100, 200, 100);' };
  const card = { top: 'const card = document.createElement("div");', end: "document.body.append("
    + 'card); card.style = "position: fixed; inset: 40%; background: red";' };
  for (const broken of [tint, card]) {
    const result = await check(broken, players, "no-end");
    assert.equal(lines(result), "");
    assert.match(result.skipped.get("unseen-end") ?? "",
      /no new text after "\w+": look at the picture/);
  }
});

test("a readable end passes: drawn once, as an element, with an outline, in gray", { skip },
  async () => {
    const stops = { next: 'if (!["won", "lost"].includes(state.phase)) '
      + "requestAnimationFrame(frame); else stopped = true;", top: "let stopped = false;",
    restart: "game.restart(); if (stopped) requestAnimationFrame(frame); stopped = false;" };
    const sign = { top: 'const sign = document.createElement("p");', end: "document.body.append("
      + 'sign); sign.style = "position: fixed; top: 0; color: red";'
      + 'sign.textContent = "You have " + state.phase;',
    restart: "sign.remove(); game.restart();" };
    const outlined = { end: 'pen.strokeStyle = "#ffffff"; pen.lineWidth = 5; '
      + `pen.strokeText("You have " + state.phase, 200, 200); ${GROUND}`
      + 'pen.fillText("You have " + state.phase, 200, 200);' };
    const gray = { end: 'pen.fillRect(198, 0, 4, 400); pen.fillStyle = "#8a8f94"; '
      + 'pen.fillText("You have " + state.phase, 200, 200);' };
    for (const sound of [stops, sign, outlined, gray]) {
      const result = await check(sound, players, "no-end");
      assert.equal(lines(result), "");
      assert.ok(!result.skipped.has("unseen-end"), result.skipped.get("unseen-end"));
    }
  });

test("a finding can be accepted with a reason, and stays in the report", { skip }, async () => {
  const given = withPage({ accept: { unseen: "the change is heard, not seen" } });
  const result = await check({ figure: "200" }, given, "unseen");
  assert.equal(lines(result), "");
  assert.deepEqual(result.accepted.map(({ kind }) => kind), ["unseen", "unseen"]);
});

test("a game without keys is played with a finger", { skip }, async () => {
  const result = await check({}, { ...withPage({ keys: undefined }), taps: [],
    inputs: { move: [0, -1, 1] } });
  assert.equal(lines(result), "");
  assert.ok(result.skipped.has("dead-key"));
});

test("texts are judged by size, edge and overlap, a shadow is none", () => {
  const room = { left: 0, top: 0, right: 100, bottom: 100 };
  const text = { text: "a", size: 12, left: 10, right: 30, top: 10, bottom: 20, room };
  const kinds = (...texts) => judgeTexts(texts, 12).map(([kind]) => kind);
  assert.deepEqual(kinds(text, { ...text, left: 11 }), []);
  assert.deepEqual(kinds(text, { ...text, text: "b", left: 11 }), ["text-overlap"]);
  assert.deepEqual(kinds({ ...text, size: 11 }), ["tiny-text"]);
  assert.deepEqual(kinds({ ...text, right: 120 }), ["text-cut"]);
});

test("the players file is checked before a browser starts", () => {
  assert.equal(pageSpecOf(players).page, players.page);
  assert.throws(() => pageSpecOf({ ...players, page: undefined }), /exports no page with keys/);
  const wrong = [[{ keys: { jmup: { true: "KeyH" } } }, /names "jmup"/],
    [{ keys: {} }, /nothing for the start input go = true/],
    [{ keys: { go: { true: "space" } } }, /unknown key code "space"/],
    [{ restart: "Backquote" }, /unknown key code "Backquote"/],
    [{ accept: { blanc: "a dark night" } }, /is no finding/],
    [{ accept: { blank: "a dark night" } }, /has no excuse/],
    [{ accept: { unseen: "ok" } }, /a reason in words/]];
  for (const [extra, expected] of wrong) assert.throws(() => pageSpecOf(withPage(extra)), expected);
  assert.deepEqual(keyEvent("KeyA"), { code: "KeyA", key: "a", windowsVirtualKeyCode: 65,
    text: "a" });
  assert.equal(keyEvent("ShiftLeft").key, "Shift");
});

const run = (folder, ...options) => spawnSync(process.execPath, [SCRIPT,
  join(folder, "index.html"), join(folder, "players.mjs"), ...options], { encoding: "utf8" });

test("what could not be checked is no pass", () => {
  const lost = run(home);
  assert.deepEqual([lost.status, lost.stdout], [2, "NOT RUN  page-check  0/19\n"]);
  assert.match(lost.stderr, /no such file/);
  const crashed = run(SAMPLE, "--out", join(home, "none"), "--chrome", process.execPath);
  assert.equal(crashed.status, 2, crashed.stdout);
  assert.match(crashed.stdout, /^NOT RUN/);
});

test("the sample passes from the command line, through a linked folder", { skip }, () => {
  const linked = join(home, "linked");
  symlinkSync(SAMPLE, linked, "junction");
  const out = join(home, "pictures");
  mkdirSync(out);
  writeFileSync(join(out, "won.png"), "old");
  const { status, stdout } = run(linked, "--out", out);
  assert.equal(status, 0, stdout);
  assert.match(stdout, /^PASS {2}page-check {2}18\/18\n/);
  assert.match(stdout, /\nnot run {3}lost-tap \(no taps in the players file\)\n/);
  assert.deepEqual(readdirSync(out).filter((name) => name.endsWith(".png")), ["lost.png",
    "phone-play.png", "phone-ready.png", "play.png", "ready.png", "won.png"]);
  assert.ok(readFileSync(join(out, "won.png")).length > 1000);
  const saved = JSON.parse(readFileSync(join(out, "check-result.json"), "utf8"));
  assert.deepEqual([saved.verdict, saved.notRun], ["PASS", ["lost-tap"]]);
  assert.ok(!existsSync(join(SAMPLE, "page-check")));
});

test("the sample's sliders change the table, and a restart keeps it", { skip }, async () => {
  const tab = await chrome.tab({ width: 1280, height: 720 });
  await tab.go(pathToFileURL(join(SAMPLE, "index.html")).href);
  while (!await tab.run("Boolean(window.game)")) await nextTurn();
  await tab.key("KeyT", true);
  const turned = await tab.run(`(() => {
    const [slider] = document.querySelectorAll("#tuning input");
    slider.value = 120;
    slider.dispatchEvent(new Event("input"));
    game.restart({ seed: 5 });
    return [game.tuning.walkSpeed, game.state.phase, slider.parentElement.textContent,
      document.querySelector("#tuning textarea").value];
  })()`);
  assert.deepEqual(turned, [126, "ready", "walkSpeed 126: px per second with empty hands",
    "walkSpeed: 126, // was 105"]);
  await tab.key("KeyT", true);
  assert.equal(await tab.run('document.getElementById("tuning")'), null);
  assert.deepEqual(tab.problems, []);
  await tab.close();
});
