// Checks the plan picture, the jump log and the starter level on the command line.
//
// Start:  node --test tools.test.mjs
// Needs:  Node 22 or later. Writes into the system's temp folder and removes it again.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

import { checkLevel } from "./reach.mjs";
import { starterLevel } from "./starter.mjs";
import { pair } from "./test-levels.mjs";

const folder = mkdtempSync(join(tmpdir(), "pl\u00e4ne und spr\u00fcnge "));
after(() => rmSync(folder, { recursive: true }));

function save(name, content) {
  const file = join(folder, name);
  writeFileSync(file, typeof content === "string" ? content : JSON.stringify(content));
  return file;
}

function run(script, ...words) {
  const file = fileURLToPath(new URL(script, import.meta.url));
  return spawnSync(process.execPath, [file, ...words], { encoding: "utf8" });
}

// ---- The picture

const out = join(folder, "plan.svg");
function picture(level, ...rest) {
  const result = run("plan.mjs", save("level.json", level), "--out", out, ...rest);
  return { ...result, svg: existsSync(out) ? readFileSync(out, "utf8") : null };
}

const attribute = (tag, name) => new RegExp(` ${name}="([^"]*)"`).exec(tag)?.[1];
const tags = (svg, start) => svg.split("\n").filter((line) => line.startsWith(start));

// The corners of a node, turned back from pixels into the units of the level.
function unitsOf(svg, name, panel) {
  const head = tags(svg, "<svg")[0];
  const get = (key) => Number(attribute(head, `data-${key}`));
  const polygon = tags(svg, "<polygon")
    .filter((tag) => attribute(tag, "data-node") === name)[panel];
  return attribute(polygon, "points").split(" ").map((point) => {
    const [x, y] = point.split(",").map(Number);
    const along = (x - get("left")) / get("scale") + get("fromacross");
    return panel ? [along, get("fromup") - (y - get("side")) / get("scale")]
      : [along, (y - get("top")) / get("scale") + get("fromdown")];
  });
}

const sameSpots = (found, wanted) => {
  const sorted = (spots) => spots.map((spot) => spot.map((v) => v.toFixed(1).replace("-0.0", "0.0"))
    .join()).sort();
  assert.deepEqual(sorted(found), sorted(wanted));
};

test("the picture has every corner where the level file has it", () => {
  const level = pair({ kind: "jump" }, { gap: 5, rise: 2 });
  level.nodes[1] = { id: "b", at: [13, 2, 6], size: [8, 1, 4] };
  const { status, svg, stdout } = picture(level);
  assert.equal(status, 0, stdout);
  sameSpots(unitsOf(svg, "a", 0), [[-4, -4], [4, -4], [4, 4], [-4, 4]]);
  sameSpots(unitsOf(svg, "b", 0), [[9, 4], [17, 4], [17, 8], [9, 8]]);
  sameSpots(unitsOf(svg, "b", 1), [[9, 2], [17, 2], [17, 1], [9, 1]]);
  assert.equal(tags(svg, "<circle class=\"badge\"").length, 0);
  assert.ok(!/class="[^"]*broken/.test(svg));
  assert.match(svg, /class="link route"/);
});

test("a level along z, and a turned node", () => {
  const level = pair({ kind: "other" });
  level.nodes[1] = { id: "b", at: [0, 0, 60], size: [Math.SQRT2 * 4, 1, Math.SQRT2 * 4], yaw: 45 };
  sameSpots(unitsOf(picture(level).svg, "b", 0), [[56, 0], [64, 0], [60, -4], [60, 4]]);
});

test("a broken route is marked on its link, in both views, and named in the list", () => {
  const { status, svg, stdout } = picture(pair({ kind: "jump" }, { gap: 30 }));
  assert.equal(status, 1);
  assert.match(stdout, /^FAIL {2}level plan, drawn with 2 open findings, 2 of them marked/);
  const broken = tags(svg, "<line").filter((tag) => attribute(tag, "class").includes("broken"));
  const links = broken.map((tag) => attribute(tag, "data-link"));
  assert.deepEqual(links, Array(2).fill("links[0] a -&gt; b"));
  const badges = tags(svg, "<circle class=\"badge\"").map((tag) => attribute(tag, "data-finding"));
  assert.deepEqual(badges, ["1", "2", "1", "2"]);
  assert.match(svg, />1 {2}IMPOSSIBLE {2}links\[0] a -&gt; b: gap 30/);
});

test("2D levels have one view, with y pointing down in the file", () => {
  const level = { engine: "godot2d", start: "a", goal: "b",
    nodes: [{ id: "a", at: [0, 0], size: [200, 20] }, { id: "b", at: [300, -40], size: [200, 20] }],
    links: [{ from: "a", to: "b", kind: "jump" }] };
  const { svg } = picture(level);
  assert.equal(tags(svg, "<polygon").length, 2);
  assert.ok(!svg.includes("From above"));
  const [a, b] = tags(svg, "<polygon").map((tag) => attribute(tag, "points").split(",")[1]);
  assert.ok(Number(b.split(" ")[0]) < Number(a.split(" ")[0])); // b is higher on the page
});

test("off-limits places, signs in names, and unchecked points", () => {
  const level = pair({ kind: "door", width: 10, height: 10 });
  level.nodes.push({ id: "<vault>", at: [200, 0, 0], size: [8, 1, 8], offLimits: true });
  const { status, svg, stdout } = picture(level);
  assert.equal(status, 2); // a door, but no camera values
  assert.match(stdout, /^NOT RUN .*1 points not checked/);
  assert.match(svg, /class="node closed" data-node="&lt;vault&gt;"/);
  assert.match(svg, />NOT RUN {2}camera at 1 doors/);
});

test("an old picture never survives a failed run, a foreign file always does", () => {
  picture(pair({ kind: "walk" }));
  const failed = picture({ engine: "roblox" });
  assert.deepEqual([failed.status, failed.svg], [2, null]);
  writeFileSync(out, "<svg>drawn by hand</svg>");
  const kept = picture(pair({ kind: "walk" }));
  assert.deepEqual([kept.status, kept.svg], [2, "<svg>drawn by hand</svg>"]);
  rmSync(out);
  assert.equal(run("plan.mjs", "level.json").status, 2);
});

// ---- The jump log

const LEVEL = { engine: "roblox", movement: { speed: 16, jumpSpeed: 50, gravity: 196.2 } };

// Runs and jumps like a game with the given step; `change` may alter the jumps one by one.
function record({ jumps = 3, step = 1 / 60, change } = {}) {
  const lines = [];
  let [time, x] = [0, 0];
  const write = (up, ground, speed) => { // one step further
    [time, x] = [time + step, x + speed * step];
    const numbers = [time, x, up].map((value) => value.toFixed(4)).join(" ");
    lines.push(`12:00:01 Info JUMPLOG ${numbers} 0 ${ground}`);
  };
  for (let i = 0; i < jumps; i++) {
    const { speed = 16, lift = 50, floor = 0, run = 1 } = change?.(i) ?? {};
    for (let t = 0; t < run; t += step) write(0, 1, speed);
    let [up, rising] = [0, lift];
    do {
      up += rising * step - 98.1 * step * step;
      rising -= 196.2 * step;
      const landed = up <= floor && rising <= 0;
      write(landed ? floor : up, landed ? 1 : 0, speed);
    } while (up > floor || rising > 0);
  }
  return lines.join("\n");
}
const measure = (log, level = LEVEL) =>
  run("jump-log.mjs", save("log.txt", log), save("level.json", level));

test("recorded jumps become an entry the level file accepts", () => {
  const { status, stdout } = measure(record());
  assert.equal(status, 0, stdout);
  const entry = JSON.parse(stdout.split('"measured": ')[1]);
  assert.ok(Math.abs(entry.jumpHeight - 6.37) < 0.05, stdout);
  assert.ok(entry.jumpDistance <= 8.16 && entry.jumpDistance > 7.8, stdout);
  const level = pair({ kind: "jump" }, { gap: 7.7,
    movement: { ...LEVEL.movement, measured: entry } });
  assert.deepEqual(checkLevel(level).open.map((f) => f.kind), ["tight"]);
  level.movement.speed = 20;
  assert.throws(() => checkLevel(level), /measure again/);
});

test("a game that runs at another speed than the file", () => {
  const { status, stdout } = measure(record({ change: () => ({ speed: 20 }) }));
  assert.equal(status, 1);
  assert.match(stdout, /runs 20 per second, the level file says 16/);
  assert.ok(!stdout.includes('"measured"'));
});

test("logs that prove nothing are not run", () => {
  const cases = [
    [record({ jumps: 2 }), /2 at full speed: 3 such jumps/],
    [record({ step: 1 / 20 }), /0.05 s apart/],
    [record({ change: (i) => ({ speed: i ? 16 : 8 }) }), /2 at full speed/],
    [record({ change: () => ({ run: 0.1 }) }), /0 at full speed/],
    [record({ change: () => ({ floor: -3 }) }), /0 of them landed level/],
    [record({ change: (i) => ({ lift: i ? 50 : 30 }) }), /the height differs/],
    ["nothing here", /no JUMPLOG lines/],
    ["JUMPLOG 1 2 3", /line 1 needs seconds/],
    ["JUMPLOG 1 0 0 0 1\nJUMPLOG 1 0 0 0 1", /do not grow/],
  ];
  for (const [log, message] of cases) {
    const { status, stdout } = measure(log);
    assert.equal(status, 2, stdout);
    assert.match(stdout, message);
  }
  assert.equal(run("jump-log.mjs").status, 2);
});

// ---- The starter level

test("the starter level is clean in every engine, with the project's own values", () => {
  const body = { bodyWidth: 84, bodyHeight: 192 };
  const cases = [["roblox", {}], ["roblox", { jumpHeight: 4, speed: 30 }], ["godot", {}],
    ["godot2d", { speed: 180, jumpSpeed: -380, gravity: 1200 }],
    ["unity", { speed: 6, jumpSpeed: 5 }],
    ["unreal", { speed: 500, jumpSpeed: 500, gravity: -980, ...body }],
    ["browser", { speed: 200, jumpSpeed: 400, gravity: 900, bodyWidth: 20, bodyHeight: 30 }]];
  for (const [engine, movement] of cases) {
    const { open, route } = checkLevel(starterLevel(engine, movement));
    assert.deepEqual([open, route.length], [[], 3], engine);
  }
});

test("the starter never replaces a file and never guesses a speed", () => {
  const file = join(folder, "new.json");
  const unity = run("starter.mjs", "unity", file);
  assert.deepEqual([unity.status, existsSync(file)], [2, false]);
  assert.match(unity.stdout, /movement.speed is missing/);
  assert.equal(run("starter.mjs", "unity", file, "speed=6", "jumpSpeed=5").status, 0);
  const before = readFileSync(file, "utf8");
  assert.equal(run("starter.mjs", "roblox", file).status, 2);
  assert.equal(readFileSync(file, "utf8"), before);
  assert.equal(run("starter.mjs", "roblox", join(folder, "x.json"), "speed=fast").status, 2);
});
