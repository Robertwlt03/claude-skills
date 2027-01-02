// Checks every rule of scan.mjs with code it must report and similar code it must leave alone.
// The example games are checked by evals/fixtures.test.mjs.
//
// Start:  node --test scan.test.mjs
// Needs:  Node 22 or later. Writes into the system's temp folder and removes it again.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import process from "node:process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { functionsOf, mask, parseFile } from "./luau.mjs";
import { parseJsonc } from "./project.mjs";
import { RULES, scanFiles } from "./scan.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const rulesIn = (src, side = "server") =>
  scanFiles([parseFile(`a.${side}.luau`, src, side)]).map((s) => s.rule);

const remote = (params, body) =>
  `Remotes.X.OnServerEvent:Connect(function(player, ${params})\n${body}\nend)`;
const named = (name, params, body) =>
  `Remotes.${name}.OnServerEvent:Connect(function(${params ? `player, ${params}` : "player"})\n`
  + `${body}\nend)`;
const onTouch = (body) => "coin.Touched:Connect(function(hit)\n"
  + `local player = Players:GetPlayerFromCharacter(hit.Parent)\nif player then\n${body}\nend\nend)`;
const STORE = 'local store = game:GetService("DataStoreService"):GetDataStore("P")\n';
const COMPLETE = "game:BindToClose(function() end)\nlocal lock = 1\n"; // for project rules
const saved = (call) => `${STORE}${COMPLETE}local function f(player)\n${call}\nend`;
const FAKE = "example-0000-key-1111"; // looks like a secret, is none
const receipt = (body) => `M.ProcessReceipt = function(info)\n${body}\nend`;
const onJoin = (body) => `Players.PlayerAdded:Connect(function(player)\n${body}\nend)`;
const inPcall = (call) =>
  `local ok, v = pcall(function()\nreturn ${call}\nend)\nif not ok then v = 1 end`;

// rule: [code that must be reported, code that must not, side]. Several of each are possible.
const trade = (change) => `${remote("slot, id", change)}\n`
  + remote("", "local offer = trades[player]\noffer.Accepted[player] = true").replaceAll("X", "Y");

const PICKED = "local s = trades[player]\n"
  + "local mine = s.left == player and s.leftPets or s.rightPets\n";

const CASES = {
  "client-price": [
    [remote("item, price", "data.coins -= price"), remote("r", "data.Cash -= r.price"),
      remote("cart", "cash.Value -= cart.totalCost"),
      remote("id, cost", "if cost >= 1 and cost % 1 == 0 then\ndata.coins -= cost\nend")],
    [remote("item", "local price = Prices[item]\ndata.coins -= price")]],
  "client-amount": [
    [remote("n", "data.coins += n"), remote("n", "if n < 1 then return end\ndata.coins += n"),
      remote("n", "local k = tonumber(n)\nlocal cost = 5 * k"),
      remote("n", "addCoins(player, n)"), remote("n", "stats.Coins.Value = n"),
      remote("n", 'player:SetAttribute("Coins", n)'), remote("n", "data.level = n"),
      'Net.on("Sell", function(player, n)\ndata.coins += 5 * n\nend)',
      "local function sell(player, n)\ndata.coins += n\nend\nRemotes.X.OnServerEvent:Connect(sell)",
      "Remotes.X.OnServerInvoke = function(player, n)\ndata.coins += n\nend",
      "Remotes.X.OnServerEvent:Connect(limited(5, function(player, n)\ndata.coins += n\nend))",
      "local function sell(player, n)\ndata.coins += n\nend\n"
        + "Remotes.X.OnServerEvent:Connect(limited(sell))",
      remote("r", "local id, n = r.id, r.amount\ndata.coins -= Prices[id] * n"),
      remote("r", "local n = r and r.amount\ndata.coins += n"),
      remote("r", "local n = if r then r.amount else 0\ndata.coins += n"),
      remote("r", 'local n = r["amount"]\ndata.coins += n'),
      remote("n", "if not isNumber(n) then return end\ndata.coins += n"),
      remote("n", "if not isFinite(n) then return end\ndata.coins += n"),
      remote("n", "n = math.floor(n)\nif n < 1 then return end\ndata.coins += n")],
    [remote("n", "if not math.isfinite(n) or n < 1 then return end\ndata.coins += n"),
      remote("n", "if not (n >= 1) or n % 1 ~= 0 then return end\ndata.coins += n"),
      remote("n", "if not isAmount(n) then return end\ndata.coins += n"),
      remote("n", "if not (n >= 1 and n <= 50) then return end\ndata.coins += n"),
      remote("n", "if n < 1 or n ~= math.floor(n) then return end\ndata.coins += n"),
      remote("r", "local id, n = r.id, r.amount\ndata.coins -= Prices[id]"),
      remote("n", "if not PACKS[n] then return end\ndata.coins += n"),
      remote("id", "data.coins += Rewards[id]"), remote("id", "local costs = find(id)"),
      remote("on", 'player:SetAttribute("Sprinting", on)'),
      "Bindable.Event:Connect(function(player, n)\ndata.coins += n\nend)"]],
  "require-by-id": [
    ["require(123456789)", "require(61728394 * 2)", "local r = require\nr(123456789)",
      "local id = 123456789\nrequire(id)", "local n = 1000\nrequire(n * 77)"],
    ["require(script.Parent.Data)", "-- require(123456789)", "local r = require\nr(script.Data)",
      "local Data = require(script.Data)\nData(123456789)", "local id = 123456789\nprint(id)"]],
  "secret-in-code": [
    ["API_KEY", "webhookUrl", "Auth.Secret"].map((name) => `${name} = "${FAKE}"`),
    ['local key = HttpService:GetSecret("stats_key")', 'local TOKEN_NAME = "Golden"',
      'local TokenIcon = "rbxassetid://1234567890"'], "shared"],
  "client-damage": [
    [remote("dmg", "hum:TakeDamage(dmg)"), remote("dmg", "hum.Health -= dmg")],
    [remote("id", "local dmg = Weapons[id].Damage\nif (a - b).Magnitude < 9 then\n"
      + "hum:TakeDamage(dmg)\nend")]],
  "hit-claim": [
    [remote("target", "target.Humanoid:TakeDamage(20)")],
    [remote("target", "if (a - target.Position).Magnitude > 9 then return end\n"
      + "target.Humanoid:TakeDamage(20)"),
      remote("target", "if not canHit(player, target) then return end\nh:TakeDamage(20)"),
      remote("id", "if hum.Health == 0 then return end\nuse(id)")]],
  "client-stat": [
    [remote("speed", "hum.WalkSpeed = speed")],
    [remote("on", "hum.WalkSpeed = if on then 24 else 16"),
      remote("mode", "hum.Health = HP[mode]")]],
  "client-instance": [
    [remote("part", "part:Destroy()"), remote("part", "Debris:AddItem(part, 1)"),
      remote("who", 'who:Kick("bye")'),
      remote("r", "local t = r.target\nt:Destroy()")],
    [remote("part", "if not part:IsDescendantOf(plot) then return end\npart:Destroy()"),
      remote("slot", "placed[slot]:Destroy()"),
      remote("who", 'if not isAdmin[player] then return end\nwho:Kick("bye")'),
      remote("id", "part:Destroy()")]],
  "client-item": [
    [remote("id", "local t = Tools:FindFirstChild(id)\nt:Clone().Parent = player.Backpack")],
    [remote("id", "if not data.owned[id] then return end\n"
      + "local t = Tools:FindFirstChild(id)\nt:Clone().Parent = player.Backpack")]],
  "client-position": [
    [remote("where", "tower:PivotTo(where)"), remote("where", "part.CFrame = CFrame.new(where)")],
    [remote("where", "if (where - root.Position).Magnitude < 20 then\npart.Position = where\nend"),
      remote("slot", "tower:PivotTo(Slots[slot].CFrame)")]],
  "teleport-data": [
    [onJoin("local d = player:GetJoinData().TeleportData\ndata.coins = d.coins"),
      onJoin("local runId = player:GetJoinData().TeleportData.runId\nRuns.load(runId)"),
      onJoin("local j = player:GetJoinData()\nif j.SourceGameId ~= game.GameId then return end\n"
        + "data.coins = j.TeleportData.coins"),
      onJoin("mode = player:GetJoinData().TeleportData.mode"),
      onJoin("local j = player:GetJoinData()\nprint(j.SourceGameId)\nmode = j.TeleportData.mode"),
      onJoin("local j = player:GetJoinData()\nif j.SourceGameId ~= game.GameId then return end\n"
        + 'player:SetAttribute("Coins", j.TeleportData.c)'),
      onJoin("data.coins += tonumber(player:GetJoinData().LaunchData)")],
    [onJoin("local j = player:GetJoinData()\nif j.SourceGameId ~= game.GameId then return end\n"
      + "mode = j.TeleportData.mode"),
    onJoin("local j = player:GetJoinData()\nif j.SourceGameId ~= game.GameId then return end\n"
      + 'player:SetAttribute("Mode", j.TeleportData.mode)'),
    onJoin("local source = player:GetJoinData().LaunchData\nprint(source)"),
    "options:SetTeleportData({ coins = data.coins })"]],
  "free-grant": [
    [named("GetVip", "", "data.Vip = true"), named("Gift", "", 'Bag.give(player, "Sword")'),
      named("Open", "", "if data.loaded then\ndata.Coins += 5\nend"),
      named("GetVip", "", "if rateLimit(player) then\ndata.Vip = true\nend"),
      "local function pay(player)\ndata.Coins += 5\nend\n" + named("Gift", "", "pay(player)"),
      named("Buy", "id", "if not Items[id] then return end\ndata.Pets[id] = true")],
    [named("GetVip", "", "if not hasPass(player) then return end\ndata.Vip = true"),
      named("Gift", "", "if data.Kills < 9 then return end\ndata.Coins += 5"),
      "local function pay(player)\nif paid[player] then return end\npaid[player] = true\n"
        + "data.Coins += 5\nend\n" + named("Gift", "", "pay(player)"),
      named("Mute", "", "data.Muted = true"), named("Sit", "", "seat:Sit(hum)")]],
  "reward-without-time": [
    [named("DailyReward", "", "data.Coins += 50\ndata.LastDaily = os.time()"),
      named("DailyReward", "", "if data.Kills < 9 then return end\ndata.Coins += 50")],
    [named("DailyReward", "", "if os.time() - data.LastDaily < 86400 then return end\n"
      + "data.LastDaily = os.time()\ndata.Coins += 50"),
    named("DailyReward", "", "if not Daily.tryClaim(player) then return end\ndata.Coins += 50")]],
  "repeat-claim": [
    [named("ClaimQuest", "id", "if data.Kills < 9 then return end\ndata.Coins += 50")],
    [named("ClaimQuest", "id", "if data.Kills < 9 or data.Paid then return end\n"
      + "data.Paid = true\ndata.Coins += 50")]],
  "client-trade": [
    [named("Trade", "other, mine, theirs", "moveItems(player, other, mine)\n"
      + "moveItems(other, player, theirs)"),
    named("Trade", "offer", "for _, item in offer.give do\ntable.insert(b.Items, item)\nend\n"
      + "for _, item in offer.take do\ntable.insert(a.Items, item)\nend")],
    [named("Trade", "id", "local trade = trades[id]\nif trade.owner ~= player then return end\n"
      + "moveItems(trade.a, trade.b, trade.give)\nmoveItems(trade.b, trade.a, trade.take)"),
    named("Move", "from, to", "if not bag[from] then return end\nswapSlots(player, from, to)")]],
  "unpaid-purchase": [
    [named("Buy", "id", "local item = Items[id]\ndata.Coins -= item.Price")],
    [named("Buy", "id", "local item = Items[id]\nif data.Coins < item.Price then return end\n"
      + "data.Coins -= item.Price")]],
  "unguarded-reward": [
    [onTouch("player.leaderstats.Coins.Value += 1"),
      onTouch("player.leaderstats.Coins.Value += 1\ntask.wait(1)\ncoin:Destroy()"),
      "chest.Prompt.Triggered:Connect(function(player)\ndata.Gems += 5\nend)",
      "box.Click.MouseClick:Connect(function(player)\ngiveItem(player, 1)\nend)"],
    [onTouch("coin:Destroy()\nplayer.leaderstats.Coins.Value += 1"),
      onTouch("if taken then return end\ntaken = true\nplayer.leaderstats.Coins.Value += 1"),
      onTouch("door.Transparency = 1")]],
  "name-check": [
    ['if player.Name == "Fox" then open() end', 'if "Fox" == plr.DisplayName then open() end',
      "if ADMINS[player.Name] then open() end",
      "if table.find(Admins, player.Name) then open() end",
      "if player.Name == OWNER then open() end", 'if player.Name:lower() == "fox" then open() end'],
    ["if player.UserId == 12 then open() end", "if plot.Name == player.Name then open() end",
      "local folder = plots[player.Name]", "models[player.Name] = nil",
      'if part.Name == "Head" then hit() end']],
  "endless-loop": [
    ["while true do\nn = #list\nend", "while true do\nif a then\ntask.wait()\nend\nend",
      "while true do\nif a then continue end\ntask.wait(1)\nend",
      "repeat n = #Players:GetPlayers() until n > 1",
      "while true do\ntask.spawn(function()\ntask.wait(1)\nend)\nend"],
    ["while true do\ntask.wait(1)\nend", "while true do\nn += 1\nif n > 9 then break end\nend",
      "while true do\nif a then task.wait(1) else task.wait(2) end\nend",
      "local function round()\ntask.wait(9)\nend\nwhile true do\nround()\nend",
      "repeat n += 1 until n > 9", "repeat node = node.Parent until node:IsA('Model')",
      "while true do\npcall(function()\ntask.wait(1)\nend)\nend"]],
  "wrong-time": [
    ["Remotes.PlayAgain.OnServerEvent:Connect(function(player)\nmoveEveryone()\nend)",
      remote("x", "Round.restart()"), remote("x", "player:LoadCharacterAsync()"),
      remote("x", 'Round.restart()\nif phase ~= "Over" then return end'),
      'Net.on("SkipWave", function(player)\nspawnNext()\nend)',
      "local function go()\nload()\nend\n" + remote("x", "go()\nRound.startRound()")],
    ["Remotes.PlayAgain.OnServerEvent:Connect(function(player)\n"
      + 'if round.phase ~= "Over" then return end\nmoveEveryone()\nend)',
    "local function restart()\nif not finished then return end\nload()\nend\n"
      + remote("x", "restart()"),
    remote("x", 'if phase == "Over" then Round.restart() end'),
    remote("x", "data.skin = Skins[x]"), remote("x", "startled(x)")]],
  "runtime-code": [['loadstring("x")()', "getfenv()"],
    ["self.loadstring(1)", "local s = 'getfenv('"]],
  "obfuscated-code": [
    [`local s = "${"\\104".repeat(25)}"`, `local a = 1${" ".repeat(250)}run()`,
      "string.char(114, 101, 113, 117, 105, 114, 101, 40, 41)"],
    ['local s = "\\226\\128\\148"', "string.char(10, 13)"]],
  "remote-spam": [
    [remote("id", "local c = template:Clone()")],
    [remote("id", "if os.clock() - last < 1 then return end\ntemplate:Clone()"),
      remote("id", "state[player] = nil")]],
  "invoke-client": [["remote:InvokeClient(player)"], ["remote:FireClient(player)"]],
  "http-host": [
    ['local h = game:GetService("HttpService")\nh:PostAsync("https://stats.example.com/a", b)'],
    ['local h = game:GetService("HttpService")\nh:GetAsync("https://apis.roblox.com/a")',
      'local link = "https://stats.example.com"']],
  "trade-not-reset": [
    [trade("offer.Items[slot] = id"),
      trade("offer.Items[slot] = id\noffer.Accepted[player] = false"),
      trade(`${PICKED}table.insert(mine, id)`), trade(`${PICKED}mine[#mine + 1] = id`)],
    [trade(`${PICKED}table.insert(mine, id)\ntable.clear(s.Accepted)`),
      trade("offer.Items[slot] = id\ntable.clear(offer.Accepted)"),
      trade("if offer.Accepted[other] then return end\noffer.Items[slot] = id"),
      remote("slot", "offer.Items[slot] = 1")]],
  "client-time": [
    [remote("now", "if now - data.LastDaily < DAY then return end\ndata.LastDaily = os.time()"),
      remote("now", "data.LastDaily = now"),
      remote("sentTime", "if sentTime > EVENT_END then return end\ndata.Coins += 5"),
      remote("x", "local p = profiles[player]\nlocal passed = x - p.lastClaim\n"
        + "if passed < DAY then return end\np.coins += 5"),
      remote("x", "local p = profiles[player]\nif x < p.chest + DAY then return end\n"
        + "p.chest = os.time()")],
    [remote("x", "local p = profiles[player]\nlocal passed = os.time() - p.lastClaim\n"
      + "if passed < DAY then return end\np.lastClaim = os.time()\np.coins += 5"),
      remote("x", "if math.abs(os.time() - x) > 5 then return end\nlocal passed = x - p.lastClaim"),
      remote("now", "if os.time() - data.LastDaily < DAY then return end"),
      remote("slot", "data.LastSlot = slot")]],
  "client-claim": [
    [remote("steps", "if steps >= quest.Goal then\ndata.Coins += 5\nend"),
      remote("isMember", "if isMember and not data.Opened then\ndata.Coins += 5\nend")],
    [remote("id", "if data.Steps[id] >= quest.Goal then\ndata.Coins += 5\nend"),
      remote("isOpen", "if isOpen then\nprint(1)\nend")]],
  "client-data-saved": [
    [remote("layout", "profile.Layout = layout"),
      remote("layout", 'if typeof(layout) ~= "table" then return end\nprofile.Layout = layout'),
      remote("sent", "local ok, house = pcall(Http.JSONDecode, Http, sent)\nif ok then\n"
        + "profile.House = house\nend"),
      remote("layout", "local p = cache[player]\nfor key, value in layout do\n"
        + "p.layout[key] = value\nend"),
      remote("layout", "profile.Layout = table.clone(layout)")],
    [remote("layout", "local p = cache[player]\nfor key, value in layout do\n"
      + 'if not SLOTS[key] or typeof(value) ~= "boolean" then return end\n'
      + "p.layout[key] = value\nend"),
      remote("layout", "if not validLayout(layout) then return end\nprofile.Layout = layout"),
      remote("layout", "profile.Layout = cleaned(layout)"),
      remote("id", "if not THEMES[id] then return end\nprofile.Theme = id")]],
  "load-failure-ignored": [
    [saved("local data\nlocal ok, err = pcall(function()\ndata = store:GetAsync(player.UserId)\n"
      + "end)\nif not ok then warn(err) end\ncache[player] = data or { Coins = 0 }"),
      saved("local ok, v = pcall(function()\nreturn store:GetAsync(player.UserId)\nend)\n"
        + "if not ok then\nv = {}\nend\ndata = v"),
      saved("local ok, v = pcall(function()\nreturn store:GetAsync(player.UserId)\nend)\n"
        + "data = ok and v or {}"),
      saved("local ok, v = pcall(function()\nreturn store:GetAsync(player.UserId)\nend)\n"
      + "data = v or {}"),
      saved("local ok, v = pcall(function()\nreturn store:GetAsync(player.UserId)\nend)\n"
        + 'if not ok then\nwarn("load", v)\nend\ndata = v or {}'),
      saved("local ok, v = pcall(store.GetAsync, store, player.UserId)\ndata = v or {}"),
      saved("local ok, v = pcall(function()\nreturn store:GetAsync(player.UserId)\nend)\n"
        + "if ok and v then\ndata = v\nelse\ndata = {}\nend")],
    [saved("local data\nlocal ok, err = pcall(function()\n"
      + "data = store:GetAsync(player.UserId)\nend)\n"
      + "if not ok then\nplayer:Kick(err)\nreturn\nend\ncache[player] = data or { Coins = 0 }"),
      saved(inPcall("store:GetAsync(player.UserId)")),
      saved("local ok, v = pcall(store.GetAsync, store, player.UserId)\n"
        + "if not ok then return end\nif ok and v then\ndata = v\nend"),
      saved("local ok, v = pcall(function()\nreturn store:GetAsync(player.UserId)\nend)\n"
        + 'if not ok then\nwarn("load", v)\nreturn\nend\ndata = v or {}')]],
  "check-then-wait": [
    ["local function buy(player)\nif data.coins < 50 then return end\ntask.wait(1)\n"
      + "data.coins -= 50\nend",
    "local function buy(p)\nif cash.Value >= cost then\nlocal ok = pcall(function()\n"
      + "store:UpdateAsync(k, f)\nend)\ncash.Value = cash.Value - cost\nend\nend",
    "local function daily(p)\nif now - d.lastDaily < 9 then return end\ngate:Wait()\n"
      + "d.lastDaily = now\nend",
    "local function eat(p, id)\nif not bag[id] then return end\ntask.wait(1)\nbag[id] = nil\nend"],
    ["local function buy(player)\nif data.coins < 50 then return end\ndata.coins -= 50\n"
      + "task.wait(1)\nend",
    "local function buy(p)\nif data.coins < 50 then return end\ntask.wait(1)\n"
      + "if data.coins < 50 then return end\ndata.coins -= 50\nend",
    "local function buy(p)\nif busy[p] or data.coins < 50 then return end\nbusy[p] = true\n"
      + "task.wait(1)\ndata.coins -= 50\nend",
    "local function buy(p)\nif data.coins < 50 then return end\ntask.spawn(function()\n"
      + "task.wait(1)\nend)\ndata.coins -= 50\nend"]],
  "save-result-ignored": [
    [saved("pcall(function()\nstore:UpdateAsync(player.UserId, g)\nend)")],
    [saved(inPcall("store:UpdateAsync(player.UserId, g)"))]],
  "purchase-in-prompt-event": [
    ["M.PromptProductPurchaseFinished:Connect(function(id, product, ok)\ndata.coins += 100\nend)",
      "M.PromptProductPurchaseFinished:Connect(function(id)\nx.Value = x.Value + 1000\nend)"],
    ["M.PromptProductPurchaseFinished:Connect(function()\nstate.open = false\nend)"]],
  "no-receipt-handler": [
    ["M:PromptProductPurchase(player, 1)"],
    ["M:PromptProductPurchase(player, 1)\n" + receipt("return save(info.PurchaseId)"),
      "M:PromptProductPurchase(player, 1)\n"
      + "M:BindReceiptHandler(T, function(info)\nreturn save(info.PurchaseId)\nend)"]],
  "receipt-without-id": [
    ["local function on(info)\ngive(5)\nend\nM.ProcessReceipt = on",
      receipt("give(info.PlayerId)\nreturn D.PurchaseGranted"),
      receipt("print(info.PurchaseId)\ngive(info.PlayerId)\nreturn D.PurchaseGranted")],
    [receipt("if seen[info.PurchaseId] then return D.PurchaseGranted end"),
      receipt("return Shop.deliver(info)")]],
  "several-receipt-handlers": [
    [`${receipt("return a(info)")}\n${receipt("return b(info)")}`], [receipt("return a(info)")]],
  "set-async": [
    [saved(inPcall("store:SetAsync(player.UserId, data)")),
      saved("local ok = pcall(store.SetAsync, store, player.UserId, data)")],
    [saved(inPcall("store:UpdateAsync(player.UserId, g)")),
      saved('local board = S:GetOrderedDataStore("Top")\n'
        + inPcall("board:SetAsync(player.UserId, 5)")),
      `${STORE}local function f()\n${inPcall('store:SetAsync("Season", 4)')}\nend`]],
  "no-bind-to-close": [
    [saved("store:UpdateAsync(player.UserId, g)").replace(COMPLETE, "local lock = 1\n")],
    [saved("store:UpdateAsync(player.UserId, g)")]],
  "no-session-lock": [
    [saved("store:UpdateAsync(player.UserId, g)").replace("local lock", "local unlocked"),
      saved("store:UpdateAsync(player.UserId, g)").replace("local lock", "local x = os.clock()"),
      saved("store:UpdateAsync(player.UserId, g)").replace("local lock", "local ProfileStore")],
    [saved("store:UpdateAsync(player.UserId, g)"),
      `local P = require(x.ProfileStore)\n${saved("store:UpdateAsync(player.UserId, g)")
        .replace("local lock", "local x")}`]],
  "store-without-pcall": [
    [saved("local v = store:GetAsync(player.UserId)")],
    [saved(inPcall("store:GetAsync(player.UserId)")),
      saved("retryTwice(function()\nreturn store:GetAsync(player.UserId)\nend)"),
      `${STORE}local function read()\nreturn store:GetAsync("a")\nend\nlocal ok = pcall(read)`]],
  "connect-per-spawn": [
    ["player.CharacterAdded:Connect(function(char)\nRunService.Heartbeat:Connect(step)\nend)",
      "player.CharacterAdded:Connect(function(char)\nwhile true do\ntask.wait(1)\nend\nend)"],
    ["player.CharacterAdded:Connect(function(char)\nmaid:Give(Run.Heartbeat:Connect(f))\nend)",
      "player.CharacterAdded:Connect(function(char)\nwhile true do\ntask.wait(1)\n"
      + "if not char.Parent then break end\nend\nend)",
      "player.CharacterAdded:Connect(function(char)\nchar.Humanoid.Died:Connect(f)\nend)",
      "player.CharacterAdded:Connect(function(char)\n"
      + "conn = RunService.Heartbeat:Connect(step)\nend)"]],
  "per-frame-work": [
    ["RunService.Heartbeat:Connect(function()\nlocal all = workspace:GetDescendants()\nend)"],
    ["RunService.Heartbeat:Connect(function()\nstep(cached)\nend)\nworkspace:GetDescendants()"]],
  "player-table-leak": [
    ["local last = {}\nlocal function f(player)\nlast[player] = 1\nend"],
    ["local last = {}\nlast[player] = 1\nlast[player] = nil",
      "local heat = {}\nheat[player] = 1\nheat[player], shots = nil, 0",
      'local last = setmetatable({}, { __mode = "k" })\nlast[player] = 1']],
  "player-added-late": [
    ["Players.PlayerAdded:Connect(f)"],
    ["Players.PlayerAdded:Connect(f)\nfor _, p in Players:GetPlayers() do f(p) end"]],
  "wait-without-timeout": [
    [remote("id", 'local t = player:WaitForChild("Tool")')],
    ['local folder = workspace:WaitForChild("Map")',
      remote("id", 'local t = player:WaitForChild("Tool", 5)')]],
  "avatar-joint": [
    ['local m = torso:FindFirstChild("RightShoulder") :: Motor6D', "rig.Neck.C0 = cf"],
    ["local m = door.Hinge :: Motor6D", "neckWeld.Part1 = head"]],
  "deprecated-api": [
    ["wait(1)", "player:LoadCharacter()", "humanoid:LoadAnimation(a)",
      "TeleportService:Teleport(1, player)", 'print("a\\z\n  b") wait(1)'],
    ["task.wait(1)", "player:LoadCharacterAsync()", "animator:LoadAnimation(a)",
      "local function wait(n) end\nwait(1)", "self:wait(1)", 'print("a\\z\n  wait(1)")']],
  "unfiltered-text": [
    [remote("text", "sign.Label.Text = text"), remote("msg", "R:FireAllClients(msg)\nlast = 1"),
      remote("input", "sign.Label.Text = input"),
      remote("line", 'sign.Label.Text = player.Name .. ": " .. tostring(line)'),
      remote("s", "if #s > 50 then return end\nR:FireClient(other, s)")],
    [remote("text", "local r = T:FilterStringAsync(text, id)\nsign.Label.Text = read(r)"),
      "local function clean(t)\nreturn T:FilterStringAsync(t, 1)\nend\n"
      + remote("text", "sign.Label.Text = clean(text)"),
      remote("name", "print(name)"), remote("i", "sign.Label.Text = TITLES[i]"),
      remote("on", 'sign.Label.Text = if on then "yes" else "no"'),
      remote("n", 'if typeof(n) ~= "number" or n > 9 then return end\nsign.Label.Text = n')]],
  "random-items-policy": [
    ["M:PromptProductPurchase(p, 1)\nlocal crate = Random.new():NextInteger(1, 9)"],
    ["M:PromptProductPurchase(p, 1)\nlocal crate = Random.new():NextInteger(1, 9)\n"
      + "if policy.ArePaidRandomItemsRestricted then return end",
    "local crate = Random.new():NextInteger(1, 9)"]],
  "chat-text": [["player.Chatted:Connect(f)"], ["command.Triggered:Connect(f)"]],
};

test("every rule has a case; streaming has its own below", () => {
  assert.deepEqual(Object.keys(RULES).filter((r) => !CASES[r]), ["streaming-off"]);
});

for (const [rule, [bad, good, side]] of Object.entries(CASES)) {
  test(rule, () => {
    for (const src of bad) assert.ok(rulesIn(src, side).includes(rule), `not reported:\n${src}`);
    for (const src of good) assert.ok(!rulesIn(src, side).includes(rule), `false alarm:\n${src}`);
  });
}

test("teleport data stays tracked through guarded copies", () => {
  for (const copy of ["d and d.runId", "if d then d.runId else nil", 'd["runId"]',
    "tostring(d.runId)"]) {
    const [found] = scanFiles([parseFile("a.server.luau", `${onJoin(
      `local d = player:GetJoinData().TeleportData\nlocal id = ${copy}\nRuns.load(id)`)}`)]);
    assert.deepEqual([found.rule, found.severity, found.line], ["teleport-data", "high", 4], copy);
  }
});

test("the same results with Windows line ends", () => {
  for (const [rule, [bad, good, side]] of Object.entries(CASES)) {
    for (const src of [...bad, ...good]) {
      assert.deepEqual(rulesIn(src.replaceAll("\n", "\r\n"), side), rulesIn(src, side), rule);
    }
  }
});

test("an empty local on the line above changes nothing", () => {
  const withEmpty = (src) => src.replace(/^(?=\s*local \w+\b[^\n]*=)/gm, "local nothing\n");
  for (const [rule, [bad, good, side]] of Object.entries(CASES)) {
    for (const src of [...bad, ...good]) {
      assert.deepEqual(rulesIn(withEmpty(src), side), rulesIn(src, side), `${rule}:\n${src}`);
    }
  }
});

test("a table that may not be saved is reported with that doubt", () => {
  const [found] = scanFiles([parseFile("a.server.luau", remote("layout",
    "local p = cache[player]\np.layout = layout"), "server")]);
  assert.match(found.note, /cannot tell whether `p` is saved/);
});

test("a handler that another file connects", () => {
  const connects = (call) => parseFile("Main.server.luau", `R.X.OnServerEvent:Connect(${call})`);
  const shop = parseFile("server/Shop.luau",
    "local M = {}\nfunction M.sell(player, n)\ndata.coins += n\nend\nreturn M");
  const rules = (...files) => scanFiles(files).map((s) => `${s.rule} ${s.file}:${s.line}`);
  assert.deepEqual(rules(connects("Shop.sell"), shop), ["client-amount server/Shop.luau:3"]);
  assert.deepEqual(rules(connects("Bank.sell"), shop), []);
});

test("a secret does not reach the output", () => {
  const [found] = scanFiles([parseFile("Keys.luau", `API_KEY = "${FAKE}"`, "shared")]);
  assert.equal(found.text, 'API_KEY = "exam..."');
});

test("comments and strings are blanked, positions stay", () => {
  const src = 'a = "x -- y" -- wait(1)\n--[[ wait(1)\n]] b = [[ wait(1) ]]\nc = `w\\`x`';
  const { code, text } = mask(src);
  assert.equal(code.length, src.length);
  assert.equal(text.length, src.length);
  assert.ok(!code.includes("wait"));
  assert.ok(text.includes("x -- y"));
  assert.equal(code.split("\n").length, src.split("\n").length);
});

test("function ranges survive an if used as a value", () => {
  const src = "local function a(p: { x: number, y: string }, q)\n"
    + "local v = if p then 1 elseif q then 2 else if v then 3 else 4\n"
    + "if p then return end\nfor i = 1, 2 do end\nrepeat x() until y\nend\nafter()";
  const [fn] = functionsOf(mask(src).code);
  assert.deepEqual(fn.params, ["p", "q"]);
  assert.equal(src.slice(fn.end), "end\nafter()");
});

test("text that goes through an unknown helper is only a hint", () => {
  const [found] = scanFiles([parseFile("a.server.luau",
    remote("text", "sign.Label.Text = Words.clean(player, text)"))]);
  assert.equal(found.rule, "unfiltered-text");
  assert.equal(found.severity, "low");
  assert.match(found.note, /Words\.clean/);
});

test("project files with comments and trailing commas", () => {
  const text = '{ // note\n "a": "https://x,}", /* b */ "c": [1, 2, /* d */ ],\n}';
  assert.deepEqual(parseJsonc(text), { a: "https://x,}", c: [1, 2] });
  assert.throws(() => parseJsonc("{ broken"));
});

test("command line: long lists, links and folders it did not read; umlauts and spaces", () => {
  const dir = join(mkdtempSync(join(tmpdir(), "scan-")), "Mein \u00dcbungs Spiel");
  const run = (...args) => spawnSync(process.execPath, [join(here, "scan.mjs"), ...args],
    { encoding: "utf8" }).stdout;
  mkdirSync(join(dir, "src"), { recursive: true });
  try {
    writeFileSync(join(dir, "src", "Many.server.luau"), "loadstring(a)\n".repeat(45));
    writeFileSync(join(dir, "default.project.json"), JSON.stringify({ tree: {
      ServerScriptService: { A: { $path: "src" }, B: { $path: "../other" }, C: { $path: ".." } },
    } }));
    symlinkSync(here, join(dir, "linked"), "junction");
    const short = run(dir);
    assert.equal(short.match(/^HIGH/gm).length, 40);
    assert.match(short, /5 more, --all lists them: runtime-code 5/);
    assert.match(short, /45 suspects in 1 files/);
    assert.match(short, /\.\.\/other \(named in default\.project\.json, not there\)/);
    assert.match(short, /\.\. \(outside this folder\)/);
    assert.match(short, /linked \(a link\)/);
    assert.equal(run(dir, "--all").match(/^HIGH/gm).length, 45);
  } finally {
    rmSync(dirname(dir), { recursive: true });
  }
});

test("command line: exit codes, sides, skipped folders, streaming", () => {
  const dir = mkdtempSync(join(tmpdir(), "scan-"));
  const run = (...args) => spawnSync(process.execPath, [join(here, "scan.mjs"), ...args],
    { encoding: "utf8" });
  const put = (path, text) => {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  };
  const project = (streaming) => JSON.stringify({ tree: {
    ReplicatedStorage: { Common: { $path: "src/common" } },
    Workspace: { $properties: { StreamingEnabled: streaming } },
  } });
  try {
    assert.equal(run().status, 2);
    assert.equal(run(dir).status, 2, "a folder without Luau is not a clean result");
    put("default.project.json", "{ broken");
    assert.equal(run(dir).status, 2, "a broken project file is not a list of suspects");
    put("default.project.json", project(true));
    put("Packages/Old.lua", "wait(1)");
    put("src/a.spec.luau", "wait(1)");
    put("src/common/Good.luau", "return 1");
    const clean = run(dir);
    assert.equal(clean.status, 0);
    assert.match(clean.stdout, /no suspects does not mean no holes/);
    assert.match(clean.stdout, /0 suspects in 1 files \(0 server, 0 client, 1 shared\)/);
    put("default.project.json", project(false));
    put("src/common/Keys.luau", `return { ApiKey = "${FAKE}" }`);
    const found = run(dir);
    assert.equal(found.status, 1);
    assert.match(found.stdout, /MEDIUM {3}streaming-off {2}default\.project\.json:1/);
    symlinkSync(here, join(dir, "linked"), "junction");
    const linked = spawnSync(process.execPath, [join(dir, "linked", "scan.mjs"), join(dir, "src")],
      { encoding: "utf8" });
    assert.equal(linked.status, 1, "started through a linked folder");
    rmSync(join(dir, "linked"));
    rmSync(join(dir, "default.project.json"));
    put("default.project.jsonc", `// note\n${project(false)}`);
    assert.match(run(dir).stdout, /streaming-off {2}default\.project\.jsonc:1/);
    assert.match(found.stdout, /CRITICAL secret-in-code {2}src.common.Keys\.luau:1/);
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test("calls through a table and attributes named by a variable do not stop the scan", () => {
  assert.deepEqual(rulesIn(remote("id, k", "if not h[id](player) then return end\n"
    + "player:SetAttribute(k, (1))\ndata.Coins += 1")), []);
});
