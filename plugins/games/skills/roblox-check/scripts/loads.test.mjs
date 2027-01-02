// Checks what loads.mjs says about a load that fails: an empty save, stopped in time, or unknown.
//
// Start:  node --test loads.test.mjs
// Needs:  Node 22 or later. Writes one file into the system's temporary folder.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import process from "node:process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { parseFile } from "./luau.mjs";
import { playerLoads } from "./scan.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const STORE = 'local store = game:GetService("DataStoreService"):GetDataStore("P")\n';
const verdicts = (...sources) => playerLoads(sources.map((source, i) =>
  parseFile(`${["Main.server", "Saves"][i]}.luau`, source, "server"))).map((l) => l.verdict);

// "bad": a failed load becomes an empty save. "fine": it is stopped. "open": nobody can tell.
const LOADS = [
  ["a helper gives nil back", "bad", `
local function read(id)
	local ok, data = pcall(function() return store:GetAsync(id) end)
	if ok then return data end
	warn("x")
	return nil
end
game.Players.PlayerAdded:Connect(function(player)
	cache[player] = read("p"..player.UserId) or {coins = 0}
end)`],
  ["a helper gives its success back", "fine", `
local function read(id)
	local ok, data = pcall(function() return store:GetAsync(id) end)
	if ok then return true, data end
	return false
end
game.Players.PlayerAdded:Connect(function(player)
	local ok, data = read("p"..player.UserId)
	if not ok then player:Kick("x") return end
	cache[player] = data or {coins = 0}
end)`],
  ["the failure is only printed in else", "bad", `
game.Players.PlayerAdded:Connect(function(player)
	local ok, result = pcall(function() return store:GetAsync("u" .. player.UserId) end)
	local data
	if ok then data = result else warn(result) end
	if not data then data = {coins = 0} end
	cache[player] = data
end)`],
  ["the failure is only printed in else", "fine", `
game.Players.PlayerAdded:Connect(function(player)
	local ok, result = pcall(function() return store:GetAsync("u" .. player.UserId) end)
	local data
	if ok then data = result else warn(result) return end
	if not data then data = {coins = 0} end
	cache[player] = data
end)`],
  ["xpcall", "bad", `
game.Players.PlayerAdded:Connect(function(player)
	local data
	local success, message = xpcall(function()
		data = store:GetAsync(player.UserId)
	end, debug.traceback)
	if message then print(message) end
	cache[player] = data or {coins=0}
end)`],
  ["xpcall, then a question for nil", "bad", `
game.Players.PlayerAdded:Connect(function(player)
	local data
	local success, message = xpcall(function()
		data = store:GetAsync(player.UserId)
	end, debug.traceback)
	if message then print(message) end
	if data == nil then data = {coins=0} end
	setUp(player, data)
end)`],
  ["xpcall", "fine", `
game.Players.PlayerAdded:Connect(function(player)
	local data
	local success, message = xpcall(function()
		data = store:GetAsync(player.UserId)
	end, debug.traceback)
	if not success then player:Kick(message) return end
	cache[player] = data or {coins=0}
end)`],
  ["a retry helper", "bad", `
local function retry(f)
	for i = 1, 3 do
		local ok, r = pcall(f)
		if ok then return r end
		task.wait(i)
	end
	return nil
end
game.Players.PlayerAdded:Connect(function(player)
	local d = retry(function() return store:GetAsync(player.UserId) end)
	cache[player] = d or table.clone(DEFAULT)
end)`],
  ["a retry helper", "fine", `
local function retry(f)
	for i = 1, 3 do
		local ok, r = pcall(f)
		if ok then return true, r end
		task.wait(i)
	end
	return false
end
game.Players.PlayerAdded:Connect(function(player)
	local ok, d = retry(function() return store:GetAsync(player.UserId) end)
	if not ok then player:Kick() return end
	cache[player] = d or table.clone(DEFAULT)
end)`],
  ["tries until it works", "fine", `
game.Players.PlayerAdded:Connect(function(player)
	local ok, d
	repeat
		ok, d = pcall(store.GetAsync, store, player.UserId)
		if not ok then task.wait(1) end
	until ok
	cache[player] = d or {}
end)`],
  ["gives up after some tries", "bad", `
game.Players.PlayerAdded:Connect(function(player)
	local ok, d
	local n = 0
	repeat
		n += 1
		ok, d = pcall(store.GetAsync, store, player.UserId)
	until ok or n > 3
	cache[player] = (ok and d) or {}
end)`],
  ["a mark that the save asks for", "fine", `
game.Players.PlayerAdded:Connect(function(player)
	local ok, result = pcall(function() return store:GetAsync("u" .. player.UserId) end)
	if ok then loaded[player] = true end
	cache[player] = ok and result or {}
end)
local function save(player)
	if not loaded[player] then return end
	store:UpdateAsync(1, f)
end`],
  ["a mark nobody asks for", "bad", `
game.Players.PlayerAdded:Connect(function(player)
	local ok, result = pcall(function() return store:GetAsync("u" .. player.UserId) end)
	if ok then loaded[player] = true end
	cache[player] = ok and result or {}
end)`],
  ["a number instead of the save", "bad", `
game.Players.PlayerAdded:Connect(function(player)
	local ok, result = pcall(function() return store:GetAsync("u" .. player.UserId) end)
	if not ok then result = nil end
	coins.Value = result or 0
end)`],
  ["a number for a new player", "fine", `
game.Players.PlayerAdded:Connect(function(player)
	local ok, result = pcall(function() return store:GetAsync("u" .. player.UserId) end)
	if not ok then player:Kick("no") return end
	coins.Value = result or 0
end)`],
  ["a wrapper from a package", "open", `
game.Players.PlayerAdded:Connect(function(player)
	local d = Promise.try(function() return store:GetAsync(player.UserId) end)
	cache[player] = d or {}
end)`],
  ["nil is stored for others to find", "open", `
game.Players.PlayerAdded:Connect(function(player)
	local ok, result = pcall(function() return store:GetAsync("u" .. player.UserId) end)
	cache[player] = if ok then result else nil
	end)`],
  ["a helper that lets the error through", "bad", `
local function raw(id) return store:GetAsync(id) end
game.Players.PlayerAdded:Connect(function(player)
	local ok, d = pcall(raw, player.UserId)
	cache[player] = if ok and d then d else {coins = 0}
	end)`],
  ["a function that is not in the files", "open", `
game.Players.PlayerAdded:Connect(function(player)
	local ok, result = pcall(function() return store:GetAsync("u" .. player.UserId) end)
	if not ok then markBad(player) end
	cache[player] = result or {}
end)`],
  ["a helper that blocks the player", "fine", `
local function fail(player)
	blocked[player] = true
end
game.Players.PlayerAdded:Connect(function(player)
	local ok, result = pcall(function() return store:GetAsync("u" .. player.UserId) end)
	if not ok then fail(player) return end
	cache[player] = result or {}
end)`],
  ["a question for the type", "bad", `
game.Players.PlayerAdded:Connect(function(player)
	local ok, result = pcall(function() return store:GetAsync("u" .. player.UserId) end)
	if typeof(result) ~= "table" then result = {coins=0} end
	cache[player] = result
end)`],
  ["an empty save from the start", "bad", `
game.Players.PlayerAdded:Connect(function(player)
	local data = {coins = 0}
	pcall(function() data = store:GetAsync(player.UserId) or data end)
	cache[player] = data
end)`],
  ["methods of a module", "bad", `
local Saves = {}
function Saves:fetch(key)
	local good, value = pcall(function() return store:GetAsync(key) end)
	if not good then warn(value) value = nil end
	return value
end
function Saves:open(player)
	local value = self:fetch(player.UserId)
	if value == nil then value = makeFresh() end
	sessions[player] = value
end
return Saves`],
  ["no data and no answer are one case", "bad", `
game.Players.PlayerAdded:Connect(function(player)
	local ok, result = pcall(function() return store:GetAsync("u" .. player.UserId) end)
	local profile
	if ok and result ~= nil then
		profile = result
	else
		profile = {coins = 0}
	end
	setmetatable(profile, M)
	cache[player] = profile
end)`],
  ["stored values are copied over an empty save", "bad", `
game.Players.PlayerAdded:Connect(function(player)
	local data = table.clone(DEFAULTS)
	local ok, stored = pcall(function() return store:GetAsync(player.UserId) end)
	if ok and stored then for k, v in stored do data[k] = v end end
	cache[player] = data
end)`],
  ["stored values are copied over an empty save", "fine", `
game.Players.PlayerAdded:Connect(function(player)
	local data = table.clone(DEFAULTS)
	local ok, stored = pcall(function() return store:GetAsync(player.UserId) end)
	if not ok then return end
	if stored then for k, v in stored do data[k] = v end end
	cache[player] = data
end)`],
  ["the value is kept in a field", "bad", `
local function load(player)
	local res = {}
	local ok = pcall(function() res.data = store:GetAsync(player.UserId) end)
	return res.data or {}
end
game.Players.PlayerAdded:Connect(function(player)
	cache[player] = load(player)
end)`],
  ["assert stops", "fine", `
game.Players.PlayerAdded:Connect(function(player)
	local ok, result = pcall(function() return store:GetAsync("u" .. player.UserId) end)
	assert(ok, result)
	cache[player] = result or {}
end)`],
  ["a mark inside the empty save", "fine", `
game.Players.PlayerAdded:Connect(function(player)
	local ok, result = pcall(function() return store:GetAsync("u" .. player.UserId) end)
	local profile = result
	if not ok then profile = {coins = 0, NoSave = true} end
	cache[player] = profile
end)
local function save(p)
	if cache[p].NoSave then return end
end`],
  ["a field of the save falls back to 0", "bad", `
local function setUp(player)
	local ok, result = pcall(function() return store:GetAsync("u" .. player.UserId) end)
	task.spawn(function() build(player) end)
	cache[player] = {coins = ok and result and result.coins or 0}
end
Players.PlayerAdded:Connect(setUp)`],
];

for (const [name, wanted, source] of LOADS) {
  test(`${wanted}: ${name}`, () => assert.deepEqual(verdicts(STORE + source), [wanted]));
}

test("the load is in a module, the empty save in the script that calls it", () => {
  const module = `${STORE}local Saves = {}
function Saves.read(player)
	local ok, data = pcall(store.GetAsync, store, player.UserId)
	return if ok then data else nil
end
return Saves`;
  const main = (body) => `Players.PlayerAdded:Connect(function(player)\n${body}\nend)`;
  assert.deepEqual(verdicts(main("cache[player] = Saves.read(player) or {}"), module), ["bad"]);
  assert.deepEqual(verdicts(main("local data = Saves.read(player)\n"
    + "if not data then player:Kick() return end\ncache[player] = data"), module), ["fine"]);
});

test("code that cannot be read is open, not fine", () => {
  assert.deepEqual(verdicts(`${STORE}local function f(player)\nlocal ok, d = pcall(store.GetAsync,`
    + " store, player.UserId)\nlocal = = d\nend"), ["open"]);
});

test("command line: a load that cannot be followed is named", () => {
  const folder = mkdtempSync(join(tmpdir(), "loads-"));
  try {
    const source = LOADS.find(([, wanted]) => wanted === "open")[2];
    writeFileSync(join(folder, "Main.server.luau"), STORE + source);
    const run = spawnSync(process.execPath, [join(here, "scan.mjs"), folder],
      { encoding: "utf8" });
    assert.match(run.stdout, /^CANNOT TELL {2}Main\.server\.luau:\d+: .* when this load fails/m);
  } finally {
    rmSync(folder, { recursive: true });
  }
});
