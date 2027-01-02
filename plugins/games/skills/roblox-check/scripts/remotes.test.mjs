// Checks the list of ways into the server: every handler is there, with its checks and changes.
//
// Start:  node --test remotes.test.mjs
// Needs:  Node 22 or later. Reads only.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import process from "node:process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { FAULTS } from "../evals/awkward.mjs";
import { parseFile } from "./luau.mjs";
import { inventory } from "./remotes.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const games = join(here, "..", "evals");
const rowsOf = (...sources) => inventory(sources.map((source, i) =>
  parseFile(i === 0 ? "Main.server.luau" : source[0], i === 0 ? source : source[1], "server")));

test("VIP, daily reward and trade are listed without a condition, their twins with one", () => {
  const wanted = ["a remote gives VIP to anyone", "a daily reward without a time check",
    "the client names both sides of a trade"];
  for (const fault of FAULTS.judge.filter((f) => wanted.includes(f.name))) {
    const [bad] = rowsOf(fault.bad).rows;
    assert.ok(bad.gives && bad.conditions.length === 0 && bad.changes.length > 0, fault.name);
    assert.ok(rowsOf(fault.good).rows[0].conditions.length > 0, fault.name);
  }
});

test("name, arguments, limit and changes of a handler", () => {
  const { rows: [row], missing } = rowsOf('Remotes:WaitForChild("Buy").OnServerEvent:Connect('
    + 'function(player, id, n)\nif typeof(id) ~= "string" then return end\n'
    + "if not (n >= 1 and n <= 9) then return end\nif limiter:check(player) then return end\n"
    + "data.Coins -= n\nend)");
  assert.equal(row.name, "Buy");
  assert.deepEqual(row.args, ["id type only", "n checked"]);
  assert.equal(row.limited, true);
  assert.deepEqual(row.changes, ["data.Coins -= n"]);
  assert.deepEqual(missing, []);
});

test("one call further, in this file and in a module", () => {
  const { rows } = rowsOf("Remotes.Open.OnServerEvent:Connect(function(player)\n"
    + "Crates.open(player)\nend)", ["server/Crates.luau",
    "local M = {}\nfunction M.open(player)\ndata.Gems += 5\nend\nreturn M"]);
  assert.ok(rows[0].gives);
  assert.ok(rows[0].changes.includes("in Crates.open: data.Gems += 5"));
});

test("a handler nobody can find is named, not dropped", () => {
  assert.deepEqual(rowsOf("Remotes.Open.OnServerEvent:Connect(Package.open)").missing,
    ["Package.open in Main.server.luau"]);
});

const TABLE = `local handlers = {
	Buy = function(player, id)
		data.Coins += 5
	end,
	Sell = onSell,
}
function handlers.Trade(player)
	data.Gems += 1
end
local function onSell(player, n)
	data.Coins -= 1
end
`;

test("a table of handlers connected in a loop is read, also when it holds names", () => {
  const { rows, missing } = rowsOf(`${TABLE}for name, fn in handlers do\n`
    + "Remotes[name].OnServerEvent:Connect(fn)\nend");
  assert.deepEqual(missing, []);
  assert.deepEqual(rows.map((r) => r.changes).sort(),
    [["data.Coins += 5"], ["data.Coins -= 1"], ["data.Gems += 1"]]);
});

test("dispatch by a name from the client says what it can reach", () => {
  const { rows } = rowsOf(`${TABLE}Remotes.Action.OnServerEvent:Connect(`
    + "function(player, action, ...)\nhandlers[action](player, ...)\nend)");
  const action = rows.find((r) => r.name === "Action");
  assert.match(action.changes[0], /^handlers\[action].* runs one of: Buy, Trade, onSell$/);
  assert.ok(rows.some((r) => r.gives && r.changes[0] === "data.Coins += 5"));
});

test("what cannot be followed is called that, never none", () => {
  const body = (code) => rowsOf("Remotes.Action.OnServerEvent:Connect("
    + `function(player, action, ...)\n${code}\nend)`).rows[0];
  for (const code of ["actions[action](player, ...)", "unknownHelper(player, action)",
    "local run = actions[action]\nif run then run(player) end"]) {
    const row = body(code);
    assert.ok(row.open && row.changes.some((c) => /cannot tell/.test(c)), code);
  }
  assert.deepEqual(body("print(action)").changes, []);
});

test("prompts are listed when they change something", () => {
  const { rows } = rowsOf("chest.Prompt.Triggered:Connect(function(player)\ndata.Gems += 5\nend)\n"
    + "lamp.Prompt.Triggered:Connect(function(player)\nprint(player)\nend)");
  assert.deepEqual(rows.map((r) => [r.name, r.kind]), [["chest.Prompt.Triggered", "world"]]);
});

test("command line: every remote of the fishing game, the checked ones below", () => {
  const files = join(games, "fishing-game-before-launch-in-german", "files");
  const run = spawnSync(process.execPath, [join(here, "scan.mjs"), files, "--remotes"],
    { encoding: "utf8" });
  assert.equal(run.status, 0);
  const names = [...run.stdout.matchAll(/^(\w+) {2}src/gm)].map((m) => m[1]);
  assert.deepEqual(names,
    ["HitFish", "SellFish", "ScoopFish", "BuyBait", "SetSign", "SetBoatName"]);
  assert.match(run.stdout, /Ways in: 6\. Giving something without a condition .*: 2\./);
  assert.match(run.stdout, /Cannot tell: 0\..*no verdict/);
});
