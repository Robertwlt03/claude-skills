// Checks that a place saved as XML gives the same suspects as its script files.
//
// Start:  node --test place-file.test.mjs
// Needs:  Node 22 or later. Writes into the system's temp folder and removes it again.

import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

import { readPlace } from "./place-file.mjs";
import { scanPath } from "./scan.mjs";

const evals = join(dirname(fileURLToPath(import.meta.url)), "..", "evals");
const temp = mkdtempSync(join(tmpdir(), "place-"));
after(() => rmSync(temp, { recursive: true }));

const escape = (text) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
const item = (className, name, inside) => `<Item class="${className}" referent="R"><Properties>`
  + `<string name="Name">${name}</string>${inside}</Item>`;
const script = (className, name, source) => item(className, name,
  `<ProtectedString name="Source">${source}</ProtectedString></Properties>`);
const put = (name, text) => {
  writeFileSync(join(temp, name), text);
  return join(temp, name);
};

/** One folder of a fixture game as scripts inside a service. */
function service(name, folder) {
  const scripts = readdirSync(folder).map((file) => {
    const className = file.includes(".server.") ? "Script"
      : file.includes(".client.") ? "LocalScript" : "ModuleScript";
    const source = readFileSync(join(folder, file), "utf8");
    return script(className, file.replace(/\..*$/, ""),
      className === "Script" ? escape(source) : `<![CDATA[${source}]]>`);
  });
  return item(name, name, `</Properties>${scripts.join("\n")}`);
}

const SERVICES = { server: "ServerScriptService", client: "StarterPlayer",
  shared: "ReplicatedStorage" };
const signature = (suspects) => suspects.map((s) =>
  `${s.rule} ${s.severity} ${basename(s.file)}:${s.line} ${s.text}`).sort();

for (const game of ["fishing-game-before-launch-in-german", "round-game-before-ads-in-english",
  "coins-lost-after-rejoin-in-english"]) {
  test(`${game}: folder and XML agree`, () => {
    const source = join(evals, game, "files", "src");
    const xml = readdirSync(source).map((side) => service(SERVICES[side], join(source, side)));
    const place = put(`${game}.rbxlx`, `<roblox version="4">\n${xml.join("\n")}\n</roblox>`);
    const fromPlace = signature(scanPath(place).suspects);
    assert.ok(fromPlace.length > 0);
    assert.deepEqual(fromPlace, signature(scanPath(join(evals, game, "files")).suspects));
  });
}

test("text that looks like an item, run context, packages and entities", () => {
  const { scripts, streamingOff } = readPlace("<roblox>"
    + item("Workspace", "Workspace", '<bool name="StreamingEnabled">false</bool></Properties>'
      + script("Script", "A", "<![CDATA[local s = '<Item class=\"Part\">']]>")
      + item("Script", "B", '<token name="RunContext">2</token></Properties>')
      + item("Folder", "Packages", `</Properties>${script("ModuleScript", "C", "")}`)
      + script("LocalScript", "D", "if a &lt; 1 &amp;&#65;")) + "</roblox>");
  assert.deepEqual(scripts.map((s) => s.path),
    ["Workspace/A.server.luau", "Workspace/B.client.luau", "Workspace/D.client.luau"]);
  assert.equal(scripts[2].source, "if a < 1 &A");
  assert.equal(streamingOff, true);
});

test("a broken or foreign file is an error, never an empty result", () => {
  assert.throws(() => readPlace("<roblox!binary"), /no items/);
  assert.throws(() => readPlace('<roblox><Item class="Part">'), /ends in the middle/);
});

test("binary files and places beside script files are named as not scanned", () => {
  put("Old.rbxm", "<roblox!");
  put("Game.rbxlx", `<roblox>${script("Script", "A", "loadstring(a)")}</roblox>`);
  const model = put("Lamp.rbxmx", `<roblox>${item("Model", "Lamp",
    `</Properties>${script("Script", "Glow", "require(123456789)")}`)}</roblox>`);
  assert.ok(scanPath(model).suspects.some((s) => s.rule === "require-by-id"
    && s.file === "Lamp.rbxmx/Lamp/Glow.server.luau"));
  put("Main.server.luau", "print(1)");
  const { suspects, left } = scanPath(temp);
  assert.ok(left.some((l) => /Old\.rbxm \(binary/.test(l)));
  assert.ok(left.some((l) => /Game\.rbxlx \(a place beside/.test(l)));
  assert.deepEqual(suspects.map((s) => s.rule), ["require-by-id"]);
});
