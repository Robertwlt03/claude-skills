// Runs audit-place.luau in Lune on small places with one planted fault per check.
//
// Start:  node --test audit-place.test.mjs
// Needs:  Node 22 or later and Lune (from LUNE, the PATH or Rokit's folder). Without Lune the tests
//         are skipped and say NOT RUN. Writes into the system's temp folder and removes it again.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import process from "node:process";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));

/** Rokit's own `lune` only starts inside a project that names it, so the real program is used. */
function findLune() {
  const store = join(homedir(), ".rokit", "tool-storage", "lune-org", "lune");
  const kept = existsSync(store) ? readdirSync(store).flatMap((version) =>
    ["lune", "lune.exe"].map((name) => join(store, version, name))).filter(existsSync) : [];
  return [process.env.LUNE, "lune", ...kept].filter(Boolean)
    .find((path) => spawnSync(path, ["--version"]).status === 0);
}

const lune = findLune();
const skip = lune ? false : "NOT RUN: Lune is not installed";
const temp = mkdtempSync(join(tmpdir(), "audit-"));
after(() => rmSync(temp, { recursive: true }));

const item = (className, properties = "", inside = "") =>
  `<Item class="${className}" referent="R"><Properties><string name="Name">${className}</string>`
  + `${properties}</Properties>${inside}</Item>`;
const bool = (name, value) => `<bool name="${name}">${value}</bool>`;
const size = (n) => `<Vector3 name="size"><X>${n}</X><Y>${n}</Y><Z>${n}</Z></Vector3>`;
const part = (anchored, more = "") => item("Part",
  bool("Anchored", anchored) + bool("CanTouch", false) + more);
const script = (code) => item("Script", `<ProtectedString name="Source">${code}</ProtectedString>`);
const mesh = (id, fidelity = 0) => item("MeshPart", bool("Anchored", true) + bool("CanTouch", false)
  + `<Content name="MeshId"><url>rbxassetid://${id}</url></Content>`
  + `<token name="CollisionFidelity">${fidelity}</token>`);

/** The lines of one run: check name to state and count. */
function audit(map, { streaming = true, storage = "" } = {}) {
  const path = join(temp, "Place.rbxlx");
  writeFileSync(path, `<roblox version="4">${item("Workspace", bool("StreamingEnabled", streaming),
    map)}${item("ReplicatedStorage", "", storage)}</roblox>`);
  const { stdout, status } = spawnSync(lune, ["run", join(here, "audit-file.luau"), path],
    { encoding: "utf8" });
  assert.equal(status, 0, stdout);
  return Object.fromEntries([...stdout.matchAll(/^(LOOK|ok|NOT RUN) {2}(\S+) {2}(\d+)/gm)]
    .map(([, state, name, count]) => [name, `${state} ${count}`]));
}

const PLANTED = {
  "script-in-odd-place": [item("Part", bool("Anchored", true), item("Weld", "", script("x = 1")))],
  "loads-foreign-code": [script("require(123456789)"), script("loadstring(a)()")],
  "streaming-off": [""],
  "loose-parts": [part(false).repeat(201)],
  "precise-collisions": [mesh(1, 3).repeat(51)],
  "small-shadows": [part(true, size(0.5) + bool("CastShadow", true)).repeat(301)],
  "shadow-lights": [item("PointLight", bool("Shadows", true)).repeat(21)],
  "busy-particles": [item("ParticleEmitter", '<float name="Rate">500</float>')],
  characters: [item("Model", "", item("Humanoid")).repeat(31)],
  "touch-parts": [item("Part", bool("Anchored", true) + bool("CanTouch", true)).repeat(2001)],
  "doubled-meshes": [mesh(1) + mesh(2)],
  "sent-at-once": [""],
};

test("every planted fault is named by its own check, and by no other", { skip }, () => {
  for (const [name, maps] of Object.entries(PLANTED)) {
    for (const map of maps) {
      const result = audit(map, { streaming: name !== "streaming-off",
        storage: name === "sent-at-once" ? item("Folder").repeat(5001) : "" });
      assert.equal(Object.keys(result).length, Object.keys(PLANTED).length);
      const looked = Object.keys(result).filter((key) => result[key].startsWith("LOOK"));
      assert.deepEqual(looked, [name]);
    }
  }
});

test("an ordinary small place has nothing to look at", { skip }, () => {
  const person = item("Model", "", part(false) + item("Humanoid"));
  const result = audit(part(true) + person + mesh(1) + mesh(1) + script("require(script.Data)")
    + script("-- require(123456789)"));
  assert.deepEqual(Object.values(result).filter((state) => !state.startsWith("ok")), []);
  assert.equal(result["loose-parts"], "ok 0", "a character's parts are never anchored");
});

test("what cannot be read is NOT RUN, and a file that cannot be read ends with 2", { skip }, () => {
  const bare = item("MeshPart", bool("Anchored", true) + bool("CanTouch", false));
  assert.equal(audit(bare)["precise-collisions"], "NOT RUN 0");
  const run = spawnSync(lune, ["run", join(here, "audit-file.luau"), join(temp, "none.rbxl")],
    { encoding: "utf8" });
  assert.equal(run.status, 2);
  assert.match(run.stdout, /^NOT RUN {2}cannot read/);
});
