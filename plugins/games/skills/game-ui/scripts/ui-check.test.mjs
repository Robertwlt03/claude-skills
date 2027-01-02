// Tests ui-check.mjs with the cases it shares with UiCheck.luau, and ui-dump.js with a small
// stand-in for a page.
//
// Start:  node --test ui-check.test.mjs
// Needs:  Node 22 or later. Writes into the system's temporary folder and deletes it again.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";
import { check, contrast, problems } from "./ui-check.mjs";

const here = (name) => fileURLToPath(new URL(name, import.meta.url));
const cases = JSON.parse(readFileSync(here("ui-cases.json"), "utf8"));

const lines = (list) => list.map(({ rule, where, text }) => `${rule} ${where}: ${text}`);
for (const { name, screen, items, want, warn, notes } of cases) {
  test(name, () => {
    const report = check({ screen, items });
    assert.deepEqual(lines(report.findings), want);
    if (warn) assert.deepEqual(lines(report.warnings), warn);
    assert.deepEqual(report.notes, notes);
  });
}

test("every shared case is a list the command line would take", () => {
  assert.deepEqual(cases.flatMap(problems), []);
});

test("a value that is wrong or missing is a problem, not a clean result", () => {
  const area = { x: 0, y: 0, w: 48, h: 48 };
  const button = { name: "b", ...area, button: true, named: true, focusable: true };
  const black = { r: 0, g: 0, b: 0 };
  const text = { name: "t", ...area, text: "x", textSize: 14, color: black };
  const screen = { name: "s", w: 667, h: 375 };
  const of = (...items) => problems({ screen, items }).join("; ");
  assert.equal(of(button, text), "");
  const wrong = [
    [{ ...button, w: undefined }, /lacks w/],
    [{ ...button, w: 0 }, /w must be a number above 0/],
    [{ ...button, x: "10" }, /x must be a number/],
    [{ ...button, button: "yes" }, /button must be true or false/],
    [{ ...button, focusable: undefined }, /lacks focusable/],
    [{ ...button, named: undefined }, /lacks named/],
    [{ ...button, skip: ["overlaps"] }, /skip must be a list of rules/],
    [{ ...button, order: 1 }, /lacks group/],
    [{ ...button, tetx: "x" }, /does not know "tetx"/],
    [{ ...button, parent: 9 }, /names a parent 9/],
    [{ ...text, textSize: "14px" }, /textSize must be/],
    [{ ...text, textSize: undefined }, /lacks textSize/],
    [{ ...text, color: undefined }, /lacks color/],
    [{ ...text, color: "#fff" }, /color must be/],
    [{ ...text, backs: [{ r: 0, g: 0 }] }, /backs must be/],
    [{ ...text, backs: [{ ...black, a: 50 }] }, /backs must be/],
    [{ ...text, text: undefined }, /is no button, text or panel/],
    [null, /is no object/],
  ];
  for (const [item, message] of wrong) assert.match(of(item), message);
  assert.match(of({ ...button, id: 1 }, { ...text, id: 1 }), /shares its id 1/);
  assert.equal(of({ ...text, textSize: undefined, unlimited: true }), "");
  const at = (extra) => problems({ screen: { ...screen, ...extra }, items: [button] }).join("; ");
  assert.match(at({ w: "667" }), /screen w must be/);
  assert.match(at({ name: undefined }), /screen lacks name/);
  assert.match(at({ safe: {} }), /safe must be/);
  assert.match(at({ zones: [{ name: "stick" }] }), /zones must be/);
});

test("every rule has a case that finds it", () => {
  const found = new Set(cases.flatMap(({ want }) => want.map((line) => line.split(" ")[0])));
  assert.equal(found.size, 10);
  const warned = new Set(cases.flatMap(({ warn = [] }) => warn.map((line) => line.split(" ")[0])));
  assert.equal(warned.size, 5);
});

test("a warning is shown and saved, but never a failure, and its limit can be moved", () => {
  const wide = cases.find(({ name }) => name === "a HUD just above its share");
  const loose = call([wide], "--limit", "hudShare=0.25");
  assert.doesNotMatch(loose.run().stdout, /hud-share/);
  loose.end();
  const made = call([wide]);
  const { status, stdout } = made.run();
  assert.equal(status, 0);
  assert.match(stdout, /^PASS[^]*\nwarning: .*hud-share {2}P2: the HUD covers 21\.0 %/);
  assert.equal(made.saved().warnings.length, 1);
  assert.doesNotMatch(stdout, /how much of the game/);
  made.end();
  const unmarked = call([sized(667, 375)]);
  assert.match(unmarked.run().stdout, /Not checked: how much of the game the HUD covers/);
  unmarked.end();
  const text = call([wide], "--limit", "text=5");
  assert.match(text.run().stderr, /--limit takes hudShare or hudMiddle/);
  text.end();
});

test("black on white is 21 : 1", () => {
  assert.equal(contrast({}, { r: 255, g: 255, b: 255 }), 21);
});

test("the command line: exit codes and sizes that are missing", () => {
  const folder = mkdtempSync(join(tmpdir(), "ui-check-"));
  const file = join(folder, "dump.json");
  const run = (content) => {
    writeFileSync(file, content);
    return spawnSync(process.execPath, [here("ui-check.mjs"), file], { encoding: "utf8" });
  };
  const good = { ...cases[0], screen: { ...cases[0].screen, w: 844, h: 390 } };
  const clean = run(JSON.stringify([good]));
  assert.equal(clean.status, 0, clean.stderr);
  assert.match(clean.stdout, /Not checked: 375x667, 667x375, 932x430/);
  assert.equal(run(JSON.stringify(cases[1])).status, 1);
  assert.equal(run(JSON.stringify({ ...good, items: [] })).status, 1);
  assert.equal(run("{}").status, 2);
  assert.equal(run("no json").status, 2);
  assert.equal(run("null").status, 2);
  assert.equal(run("[]").status, 2);
  assert.equal(run(`\uFEFF${JSON.stringify(good)}`).status, 0);
  const typo = run(JSON.stringify([good, { ...good, items: [null, { name: "a", x: 1 }] }]));
  assert.equal(typo.status, 2);
  assert.match(typo.stderr, /entry 2: item 1 is no object/);
  const link = join(folder, "link");
  symlinkSync(here("."), link, "junction"); // the kind Windows allows without extra rights
  assert.equal(spawnSync(process.execPath, [join(link, "ui-check.mjs")]).status, 2);
  assert.equal(spawnSync(process.execPath, [here("ui-check.mjs")]).status, 2);
  rmSync(folder, { recursive: true });
});

// Runs the command line on a list of dumps in a folder with a space and an umlaut in its name.
function call(dumps, ...args) {
  const outer = mkdtempSync(join(tmpdir(), "ui-check-"));
  const folder = join(outer, "Mein Men\u00fc");
  mkdirSync(folder);
  writeFileSync(join(folder, "dump.json"), JSON.stringify(dumps));
  const command = [here("ui-check.mjs"), join(folder, "dump.json"), ...args];
  const run = () => spawnSync(process.execPath, command, { encoding: "utf8", cwd: folder });
  const saved = () => JSON.parse(readFileSync(join(folder, "check-result.json"), "utf8"));
  return { folder, run, saved, end: () => rmSync(outer, { recursive: true }) };
}
const sized = (w, h, extra = {}) => ({ ...cases[0], screen: { name: "t", w, h, ...extra } });

test("the verdict comes first, and the result is saved beside the dump", () => {
  const good = call([sized(667, 375)]);
  assert.match(good.run().stdout, /^PASS {2}ui-check {2}1\/1\n/);
  assert.equal(good.saved().verdict, "PASS");
  writeFileSync(join(good.folder, "dump.json"), "no json");
  assert.equal(good.run().status, 2);
  assert.equal(good.saved().verdict, "NOT RUN", "the old pass is gone");
  good.end();
  const bad = call(cases.filter(({ want }) => want.length > 0));
  const { stdout, status } = bad.run();
  assert.equal(status, 1);
  const lines = stdout.trim().split("\n");
  assert.match(lines[0], /^FAIL {2}ui-check {2}0\//);
  assert.ok(lines.length <= 20, `${lines.length} lines`);
  assert.match(lines.at(-1), /^log: .*ui-check\.log$/);
  assert.ok(bad.saved().failures.length > 18);
  bad.end();
});

test("a size that is missing is not a pass once the devices are named", () => {
  const pc = [sized(1366, 768, { touch: false }), sized(1920, 1080, { touch: false })];
  const both = call(pc, "--devices", "pc");
  assert.equal(both.run().status, 1, "text of 14 is too small on a monitor");
  both.end();
  const buttons = pc.map((dump) => ({ ...dump, items: dump.items.slice(0, 2) }));
  const enough = call(buttons, "--devices", "pc");
  assert.equal(enough.run().status, 0);
  enough.end();
  const noTv = call(buttons, "--devices", "pc,tv");
  const { status, stdout } = noTv.run();
  assert.equal(status, 2);
  assert.match(stdout, /^NOT RUN.*\nNot checked: 1920x1080 tv/);
  noTv.end();
  const strange = call(buttons, "--devices", "fridge");
  assert.match(strange.run().stderr, /--devices takes upright, phone/);
  strange.end();
});

test("a size counts only for the device it was judged as", () => {
  const phones = [[667, 375], [844, 390], [932, 430]];
  const verdict = (dumps, device) => {
    const made = call(dumps.map((dump) => ({ ...dump, items: dump.items.slice(0, 2) })),
      "--devices", device);
    const { status, stdout } = made.run();
    made.end();
    return [status, stdout];
  };
  assert.equal(verdict(phones.map(([w, h]) => sized(w, h, { touch: true })), "phone")[0], 0);
  const mouse = verdict(phones.map(([w, h]) => sized(w, h, { touch: false })), "phone");
  assert.equal(mouse[0], 2);
  assert.match(mouse[1], /667x375 \(only there as pc\)/);
  const plain = verdict([sized(1366, 768), sized(1920, 1080)], "pc");
  assert.equal(plain[0], 2);
  assert.match(plain[1], /1366x768 pc \(only there as phone\)/);
});

test("a television without a way for the arrow keys is not a pass", () => {
  const view = { touch: false, view: "tv" };
  const items = sized(1, 1).items.slice(0, 1);
  const on = (focus, list = items) => {
    const made = call([{ ...sized(1920, 1080, { ...view, focus }), items: list }]);
    const { status, stdout } = made.run();
    made.end();
    return [status, stdout];
  };
  const unknown = on(undefined);
  assert.equal(unknown[0], 2);
  assert.match(unknown[1], /^NOT RUN[^]*Not checked: arrow keys on 1 television/);
  const none = on(null);
  assert.equal(none[0], 1);
  assert.match(none[1], /no-focus {2}B1: nothing on this screen has the focus/);
  assert.equal(on(1, [{ ...items[0], next: [] }])[0], 0);
  const text = { name: "t", x: 200, y: 200, w: 90, h: 40, text: "x", textSize: 30 };
  const white = { color: { r: 255, g: 255, b: 255 }, backs: [{ r: 0, g: 0, b: 0 }] };
  assert.equal(on(undefined, [{ ...text, ...white }])[0], 0, "no button, nothing to reach");
});

test("the result of the last run is not read as a dump", () => {
  const good = call([sized(667, 375)]);
  good.run();
  const result = join(good.folder, "check-result.json");
  const files = [here("ui-check.mjs"), result, join(good.folder, "dump.json")];
  assert.equal(spawnSync(process.execPath, files).status, 0);
  good.end();
});

test("a folder that cannot be written is exit 2, not a finding", () => {
  const good = call([sized(667, 375)]);
  const blocked = join(good.folder, "dump.json", "inside");
  const files = [here("ui-check.mjs"), join(good.folder, "dump.json"), "--out", blocked];
  assert.equal(spawnSync(process.execPath, files).status, 2);
  assert.ok(existsSync(join(good.folder, "dump.json")));
  good.end();
});

test("the height of the letters counts on a monitor, the font size on a phone", () => {
  const text = { ...cases[0].items[2], textSize: 18, textHeight: 15 };
  const found = (screen) => check({ screen: { name: "s", ...screen }, items: [text] });
  const pc = found({ w: 1920, h: 1080, touch: false });
  assert.match(pc.findings[0].text, /drawn at 15\.0 points, 18 is the least/);
  assert.deepEqual(pc.notes, []);
  assert.deepEqual(found({ w: 667, h: 375, touch: true }).findings, []);
});

test("the arrow keys must come to every button and back", () => {
  const at = (id, next, extra) => {
    const button = { button: true, named: true, focusable: true };
    return { id, name: `b${id}`, x: id * 60, y: 10, w: 48, h: 48, ...button, next, ...extra };
  };
  const screen = { name: "pause", w: 1920, h: 1080, touch: false, focus: 1 };
  const walk = (...items) => {
    assert.deepEqual(problems({ screen, items }), []);
    return check({ screen, items }).findings.map(({ rule, where, text }) => [rule, where, text]);
  };
  assert.deepEqual(walk(at(1, [2]), at(2, [3]), at(3, [1])), []);
  const never = [["no-way", "b3", "the arrow keys never come here"]];
  assert.deepEqual(walk(at(1, [2]), at(2, [1]), at(3, [1])), never);
  const trap = [["no-way", "b3", "the arrow keys do not lead back from here"]];
  assert.deepEqual(walk(at(1, [2, 3]), at(2, [1]), at(3, [])), trap);
  assert.deepEqual(walk(at(1, [2]), at(2, [1]), at(3, [], { disabled: true })), []);
  assert.deepEqual(walk(at(1, [2]), at(2, [1]), at(3, [], { skip: ["no-way"] })), []);
  const wrong = (change, ...items) =>
    problems({ screen: { ...screen, ...change }, items }).join("; ");
  assert.match(wrong({}, at(1, [7])), /leads to 7, not in the list/);
  assert.match(wrong({ focus: 9 }, at(1, [])), /focus 9 that is not in the list/);
  assert.match(wrong({ focus: undefined }, at(1, [])), /screen lacks focus/);
  assert.match(wrong({ view: "fridge" }, at(1, [])), /view must be phone, pc or tv/);
});

// A page as far as uiDump looks at it ------------------------------------------------------

const BUTTONS = new Set(["BUTTON", "INPUT"]);
const rect = (left, top, width, height) => {
  return { left, top, width, height, right: left + width, bottom: top + height };
};

function element(tagName, at, { style = {}, text = "", children = [], word, ...rest } = {}) {
  const self = {
    tagName,
    dataset: {},
    tabIndex: BUTTONS.has(tagName) ? 0 : -1,
    offsetWidth: at[2],
    scrollWidth: 0,
    clientWidth: 0,
    scrollHeight: 0,
    clientHeight: 0,
    textContent: text + children.map((child) => child.textContent).join(""),
    childNodes: text
      ? [{ nodeType: 3, data: text, getBoundingClientRect: () => rect(...(word ?? at)) }]
      : [],
    parentElement: null,
    look: {
      overflowX: "visible",
      overflowY: "visible",
      backgroundImage: "none",
      backgroundColor: "rgba(0, 0, 0, 0)",
      color: "rgb(255, 255, 255)",
      fontSize: "14px",
      fontWeight: "400",
      webkitTextStrokeWidth: "0px",
      ...style,
    },
    getBoundingClientRect: () => rect(...at),
    getAttribute: () => null,
    checkVisibility: () => true,
    closest: () => null,
    matches: (selector) => selector.startsWith("button") && BUTTONS.has(tagName),
    querySelector: () => null,
    querySelectorAll: () => children.flatMap((child) => [child, ...child.querySelectorAll("*")]),
    append: () => {},
    ...rest,
  };
  for (const child of children) child.parentElement = self;
  return self;
}

function dump(children, dialogs = [], style = {}, { pen, ...options } = {}) {
  const page = {
    title: "game",
    body: element("BODY", [0, 0, 667, 375], { children, style }),
    createRange: () => ({
      selectNodeContents(node) {
        this.getBoundingClientRect = node.getBoundingClientRect;
      },
    }),
    createElement: () => ({
      style: {},
      getBoundingClientRect: () => rect(0, 0, 667, 375),
      getContext: () => pen,
      remove: () => {},
    }),
    querySelectorAll(selector) {
      if (selector === "*") return [this.body, ...this.body.querySelectorAll("*")];
      return selector === "dialog" ? dialogs : [];
    },
    defaultView: {
      innerWidth: 667,
      innerHeight: 375,
      getComputedStyle: (node) => node.look,
      matchMedia: () => ({ matches: true }),
    },
  };
  const context = { options: { page, ...options } };
  const script = readFileSync(here("ui-dump.js"), "utf8");
  runInNewContext(`${script}; result = uiDump("HUD", options)`, context);
  return JSON.parse(JSON.stringify(context.result));
}

const rules = (...page) => check(dump(...page)).findings.map((f) => f.rule);

test("a dump of a clean page has no findings", () => {
  const plate = { backgroundColor: "rgb(28, 32, 44)" };
  const shop = element("BUTTON", [10, 10, 60, 48], { text: "Shop", style: plate });
  assert.deepEqual(rules([shop]), []);
  assert.equal(dump([shop]).screen.name, "HUD 667x375");
});

test("a dump carries what the rules need", () => {
  const zoomed = element("P", [10, 80, 50, 10], { text: "tiny", offsetWidth: 100 });
  assert.deepEqual(rules([zoomed]), ["contrast", "text-small"]);
  const icon = element("BUTTON", [10, 10, 30, 30], { tabIndex: -1 });
  assert.deepEqual(rules([icon]), ["no-focus", "no-name", "target-small"]);
  const dataset = { uiSkip: "target-small contrast" };
  const skipped = element("BUTTON", [10, 10, 30, 48], { text: "x", dataset });
  assert.deepEqual(rules([skipped]), []);
});

test("a dump measures the letters and carries the television", () => {
  const measure = () => ({ actualBoundingBoxAscent: 10, actualBoundingBoxDescent: 3 });
  const text = element("P", [10, 80, 50, 10], { text: "tiny", offsetWidth: 100 });
  const tv = dump([text], [], {}, { pen: { measureText: measure }, view: "tv" });
  assert.equal(tv.items[0].textHeight, 6.5);
  assert.equal(tv.screen.view, "tv");
  assert.deepEqual(problems(tv), []);
  assert.equal(dump([text]).items[0].textHeight, undefined);
});

test("a row that is scrolled out is counted, a cut one is found", () => {
  const plate = { backgroundColor: "rgb(28, 32, 44)" };
  const row = () => element("BUTTON", [10, 300, 60, 48], { text: "Row", style: plate });
  const list = (overflowY) =>
    element("DIV", [0, 0, 200, 320], { style: { overflowY }, children: [row()] });
  assert.equal(dump([list("auto")]).screen.hidden, 1);
  assert.deepEqual(rules([list("auto")]), []);
  assert.deepEqual(rules([list("hidden")]), ["cut-off"]);
});

test("a long word that sticks out of its button is found", () => {
  const plate = { backgroundColor: "rgb(28, 32, 44)" };
  const shop = (width) => element("BUTTON", [10, 10, 150, 48],
    { text: "Benachrichtigungen", style: plate, word: [0, 20, width, 16] });
  assert.deepEqual(rules([shop(150)]), []);
  assert.deepEqual(rules([shop(190)]), ["cut-off"]);
  const button = element("BUTTON", [10, 10, 150, 48], { style: plate });
  const inner = element("SPAN", [0, 20, 190, 16],
    { text: "Benachrichtigungen", style: plate, closest: () => button });
  assert.ok(rules([inner]).includes("cut-off"));
});

test("a page that does not scroll does not count as a box that cuts", () => {
  const low = element("BUTTON", [10, 350, 60, 48], { text: "x", dataset: { uiSkip: "contrast" } });
  const body = { overflowX: "hidden", overflowY: "hidden" };
  assert.deepEqual(rules([low], [], body), ["outside-safe"]);
});

test("a bar over a button is found by its layer, not by its place in the page", () => {
  const plate = { backgroundColor: "rgb(28, 32, 44)" };
  const fire = (style) =>
    element("BUTTON", [10, 10, 60, 48], { text: "x", style: { ...plate, ...style } });
  const bar = (style) => element("DIV", [0, 0, 300, 30], { style: { ...plate, ...style } });
  const above = { position: "absolute", zIndex: "2" };
  assert.deepEqual(rules([fire(), bar()]), ["overlap"]);
  assert.deepEqual(rules([bar(), fire()]), []);
  assert.deepEqual(rules([bar(above), fire()]), ["overlap"]);
  assert.deepEqual(rules([bar({ position: "absolute" }), fire()]), ["overlap"]);
  assert.deepEqual(rules([bar(above), fire({ position: "fixed", zIndex: "3" })]), []);
  assert.deepEqual(rules([fire(), bar({ backgroundColor: "rgba(0, 0, 0, 0.3)" })]), []);
  const filled = element("DIV", [0, 0, 300, 30], { style: plate, children: [bar()] });
  assert.deepEqual(rules([fire(), filled]), ["overlap"]);
  const list = element("DIV", [200, 0, 90, 50], {
    style: { overflowY: "auto" },
    children: [bar()],
  });
  assert.deepEqual(rules([fire(), list]), []);
  const around = element("DIV", [0, 0, 300, 90], { style: plate, children: [fire()] });
  assert.deepEqual(rules([around]), []);
  const picture = element("IMG", [0, 0, 300, 30]);
  assert.match(check(dump([fire(), picture])).notes[0], /under a picture/);
  assert.deepEqual(problems(dump([fire(), bar(above), picture])), []);
});

test("behind an open modal dialog nothing is judged", () => {
  const small = element("BUTTON", [10, 10, 20, 20], { text: "x" });
  const style = { backgroundColor: "rgb(0, 0, 0)" };
  const close = element("BUTTON", [300, 10, 48, 48], { text: "Close", style });
  const dialog = element("DIALOG", [200, 0, 300, 300], { children: [close], matches: () => true });
  assert.deepEqual(rules([small, dialog], [dialog]), []);
  assert.ok(rules([small, dialog]).includes("target-small"));
});

test("longer text: the same table and letters as in Luau", () => {
  const made = {};
  runInNewContext(`${readFileSync(here("ui-dump.js"), "utf8")}; longer = longerText`, made);
  for (const [text, want] of JSON.parse(readFileSync(here("stretch-cases.json"), "utf8"))) {
    assert.equal(made.longer(text), want);
  }
});

test("a dump carries the HUD mark, the job and the dialog's own plate", () => {
  const plate = { backgroundColor: "rgb(28, 32, 44)" };
  const shop = element("BUTTON", [10, 10, 60, 48],
    { text: "Shop", style: plate, dataset: { uiJob: "open" } });
  const hud = dump([shop], [], {}, { hud: true });
  assert.equal(hud.screen.hud, true);
  assert.equal(hud.items[0].job, "open");
  assert.deepEqual(problems(hud), []);
  const gold = { backgroundColor: "rgb(255, 203, 84)", color: "rgb(0, 0, 0)" };
  const button = (text, left) => element("BUTTON", [left, 10, 60, 48], { text, style: gold });
  const children = [button("Yes", 10), button("No", 78)];
  const matches = (selector) => selector === ":modal";
  const dialog = element("DIALOG", [0, 0, 300, 300], { children, style: plate, matches });
  const report = check(dump([dialog], [dialog]));
  assert.deepEqual(report.warnings.map(({ rule }) => rule), ["two-mains"]);
});
