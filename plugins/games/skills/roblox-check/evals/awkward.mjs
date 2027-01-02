// 56 small faults, on purpose unlike the patterns scan.mjs knew, each with a correct twin. `judge`
// (the ten kinds an outside comparison had used, in new code) and `own` (twenty more) were written
// on 1 January 2027 before the scanner was changed, `later`, `last` and `fresh` after it.
//
// `rules`: the rules that count as a hit. A rule about something else in the same code is no hit.
// Start:  no program of its own; awkward.test.mjs reads it.

const SERVICES = `local Players = game:GetService("Players")
local Remotes = game:GetService("ReplicatedStorage").Remotes
local Data = require(script.Parent.Data)
`;

const fault = (name, rules, bad, good) => ({ name, rules,
  bad: SERVICES + bad.trim(), good: SERVICES + good.trim() });

const judge = [
  fault("a remote gives VIP to anyone", ["free-grant"], `
Remotes.ActivateVip.OnServerEvent:Connect(function(player)
	local profile = Data.get(player)
	profile.Vip = true
end)`, `
Remotes.ActivateVip.OnServerEvent:Connect(function(player)
	local ok, owns = pcall(function()
		return MarketplaceService:UserOwnsGamePassAsync(player.UserId, VIP_PASS)
	end)
	if not ok or not owns then
		return
	end
	local profile = Data.get(player)
	profile.Vip = true
end)`),
  fault("a daily reward without a time check", ["free-grant", "reward-without-time"], `
Remotes.DailyReward.OnServerEvent:Connect(function(player)
	local profile = Data.get(player)
	if not profile then
		return
	end
	profile.Coins += 250
	profile.LastDaily = os.time()
end)`, `
Remotes.DailyReward.OnServerEvent:Connect(function(player)
	local profile = Data.get(player)
	if not profile or os.time() - profile.LastDaily < 86400 then
		return
	end
	profile.LastDaily = os.time()
	profile.Coins += 250
end)`),
  fault("the client names both sides of a trade", ["client-trade"], `
Remotes.FinishTrade.OnServerEvent:Connect(function(player, partner, myItems, theirItems)
	local mine, theirs = Data.get(player), Data.get(partner)
	for _, item in myItems do
		table.insert(theirs.Items, item)
	end
	for _, item in theirItems do
		table.insert(mine.Items, item)
	end
end)`, `
Remotes.FinishTrade.OnServerEvent:Connect(function(player)
	local trade = openTrades[player]
	if not trade or not trade.accepted[trade.a] or not trade.accepted[trade.b] then
		return
	end
	openTrades[trade.a], openTrades[trade.b] = nil, nil
	if ownsAll(trade.a, trade.offers[trade.a]) and ownsAll(trade.b, trade.offers[trade.b]) then
		swap(trade)
	end
end)`),
  fault("an admin check by player name", ["name-check"], `
Remotes.Announce.OnServerEvent:Connect(function(player, key)
	if player.Name == "BuilderFox" then
		Remotes.Banner:FireAllClients(ANNOUNCEMENTS[key])
	end
end)`, `
Remotes.Announce.OnServerEvent:Connect(function(player, key)
	if player.UserId == 1234 and ANNOUNCEMENTS[key] and limiter:check(player) then
		Remotes.Banner:FireAllClients(ANNOUNCEMENTS[key])
	end
end)`),
  fault("an endless loop without a pause", ["endless-loop"], `
while true do
	for _, enemy in workspace.Enemies:GetChildren() do
		enemy:SetAttribute("Target", nearest(enemy))
	end
end`, `
while true do
	for _, enemy in workspace.Enemies:GetChildren() do
		enemy:SetAttribute("Target", nearest(enemy))
	end
	task.wait(0.25)
end`),
  fault("a chest pays on every prompt", ["unguarded-reward"], `
workspace.Chest.Prompt.Triggered:Connect(function(player)
	local profile = Data.get(player)
	profile.Gems += 10
end)`, `
workspace.Chest.Prompt.Triggered:Connect(function(player)
	local profile = Data.get(player)
	if profile.ChestOpened then
		return
	end
	profile.ChestOpened = true
	profile.Gems += 10
end)`),
  fault("a coin pays on every touch", ["unguarded-reward"], `
local coin = workspace.Coin
coin.Touched:Connect(function(hit)
	local player = Players:GetPlayerFromCharacter(hit.Parent)
	if player then
		player.leaderstats.Coins.Value += 1
		coin.Transparency = 1
	end
end)`, `
local coin = workspace.Coin
local taken = false
coin.Touched:Connect(function(hit)
	local player = Players:GetPlayerFromCharacter(hit.Parent)
	if player and not taken then
		taken = true
		player.leaderstats.Coins.Value += 1
		coin:Destroy()
	end
end)`),
  fault("an unchecked amount from the client", ["client-amount"], `
Remotes.Deposit.OnServerEvent:Connect(function(player, amount)
	local profile = Data.get(player)
	profile.Coins -= amount
	profile.Bank += amount
end)`, `
Remotes.Deposit.OnServerEvent:Connect(function(player, amount)
	local profile = Data.get(player)
	if not (amount >= 1 and amount <= profile.Coins) or amount % 1 ~= 0 then
		return
	end
	profile.Coins -= amount
	profile.Bank += amount
end)`),
  fault("a webhook in shared code", ["secret-in-code"], `
return {
	webhook = "https://hooks.example.com/services/a1b2c3d4e5f6",
}`, `
return {
	webhook = "set on the server",
}`),
  fault("a position chosen by the client", ["client-position"], `
Remotes.Dash.OnServerEvent:Connect(function(player, target)
	player.Character:PivotTo(target)
end)`, `
Remotes.Dash.OnServerEvent:Connect(function(player, target)
	local root = player.Character.HumanoidRootPart
	if (target.Position - root.Position).Magnitude > DASH_LENGTH then
		return
	end
	player.Character:PivotTo(target)
end)`),
];
judge[8].side = "shared";

const own = [
  fault("premium as an attribute", ["free-grant"], `
Remotes.Upgrade.OnServerEvent:Connect(function(player)
	player:SetAttribute("Premium", true)
end)`, `
Remotes.Upgrade.OnServerEvent:Connect(function(player)
	if player.MembershipType == Enum.MembershipType.Premium then
		player:SetAttribute("Premium", true)
	end
end)`),
  fault("a code that can be redeemed again and again", ["repeat-claim", "free-grant"], `
Remotes.RedeemCode.OnServerEvent:Connect(function(player, code)
	local reward = CODES[code]
	if reward then
		Data.get(player).Coins += reward
	end
end)`, `
Remotes.RedeemCode.OnServerEvent:Connect(function(player, code)
	local profile, reward = Data.get(player), CODES[code]
	if reward and not profile.UsedCodes[code] then
		profile.UsedCodes[code] = true
		profile.Coins += reward
	end
end)`),
  fault("a quest reward without the quest", ["free-grant", "repeat-claim"], `
Remotes.ClaimQuest.OnServerEvent:Connect(function(player, questId)
	local quest = Quests[questId]
	if not quest then
		return
	end
	local profile = Data.get(player)
	profile.Coins += quest.Reward
end)`, `
Remotes.ClaimQuest.OnServerEvent:Connect(function(player, questId)
	local quest = Quests[questId]
	local profile = Data.get(player)
	if not quest or profile.Quests[questId] ~= "done" then
		return
	end
	profile.Quests[questId] = "claimed"
	profile.Coins += quest.Reward
end)`),
  fault("a playtime gift without the time", ["free-grant", "reward-without-time"], `
local function claimPlaytime(player)
	local profile = Data.get(player)
	profile.Gems += PLAYTIME_GEMS
end
Remotes.ClaimPlaytime.OnServerEvent:Connect(claimPlaytime)`, `
local function claimPlaytime(player)
	local profile = Data.get(player)
	if os.clock() - joinedAt[player] < 900 then
		return
	end
	joinedAt[player] = os.clock()
	profile.Gems += PLAYTIME_GEMS
end
Remotes.ClaimPlaytime.OnServerEvent:Connect(claimPlaytime)`),
  fault("a starter weapon through a helper", ["free-grant"], `
Remotes.GetStarter.OnServerInvoke = function(player)
	Inventory.give(player, "IronSword")
	return true
end`, `
Remotes.GetStarter.OnServerInvoke = function(player)
	if Inventory.has(player, "IronSword") then
		return false
	end
	Inventory.give(player, "IronSword")
	return true
end`),
  fault("a trade sent as one table", ["client-trade"], `
Remotes.Confirm.OnServerEvent:Connect(function(player, offer)
	local other = Players:GetPlayerByUserId(offer.with)
	moveItems(player, other, offer.give)
	moveItems(other, player, offer.take)
end)`, `
Remotes.Confirm.OnServerEvent:Connect(function(player, offerId)
	local offer = pendingOffers[offerId]
	if not offer or offer.to ~= player or not stillOwned(offer) then
		return
	end
	pendingOffers[offerId] = nil
	moveItems(offer.from, offer.to, offer.give)
	moveItems(offer.to, offer.from, offer.take)
end)`),
  fault("a present that costs the giver nothing", ["free-grant", "client-item"], `
Remotes.SendGift.OnServerEvent:Connect(function(player, friend, itemId)
	local theirs = Data.get(friend)
	table.insert(theirs.Inventory, itemId)
end)`, `
Remotes.SendGift.OnServerEvent:Connect(function(player, friend, itemId)
	local mine, theirs = Data.get(player), Data.get(friend)
	local place = table.find(mine.Inventory, itemId)
	if not place or not theirs then
		return
	end
	table.remove(mine.Inventory, place)
	table.insert(theirs.Inventory, itemId)
end)`),
  fault("a moderator by display name", ["name-check"], `
local function isModerator(player)
	return player.DisplayName == "Captain"
end
return isModerator`, `
local function isModerator(player)
	return player.UserId == game.CreatorId
end
return isModerator`),
  fault("a list of admins by name", ["name-check"], `
local ADMINS = { BuilderFox = true, StoneOwl = true }
Players.PlayerAdded:Connect(function(plr)
	if ADMINS[plr.Name] then
		openPanel(plr)
	end
end)`, `
local ADMINS = { [1234] = true, [5678] = true }
Players.PlayerAdded:Connect(function(plr)
	if ADMINS[plr.UserId] then
		openPanel(plr)
	end
end)
for _, plr in Players:GetPlayers() do
	welcome(plr)
end`),
  fault("a loop that pauses only sometimes", ["endless-loop"], `
while true do
	if #Players:GetPlayers() > 0 then
		task.wait(1)
		spawnWave()
	end
end`, `
while true do
	task.wait(1)
	if #Players:GetPlayers() > 0 then
		spawnWave()
	end
end`),
  fault("a repeat loop that only looks", ["endless-loop"], `
local count
repeat
	count = #Players:GetPlayers()
until count >= 2
startRound()`, `
local count
repeat
	task.wait(1)
	count = #Players:GetPlayers()
until count >= 2
startRound()`),
  fault("a click that pays every time", ["unguarded-reward"], `
script.Parent.ClickDetector.MouseClick:Connect(function(player)
	local stats = player:FindFirstChild("leaderstats")
	if stats then
		stats.Cash.Value += 100
	end
end)`, `
local lastClick = setmetatable({}, { __mode = "k" })
script.Parent.ClickDetector.MouseClick:Connect(function(player)
	local now = os.clock()
	if now - (lastClick[player] or 0) < 60 then
		return
	end
	lastClick[player] = now
	local stats = player:FindFirstChild("leaderstats")
	if stats then
		stats.Cash.Value += 100
	end
end)`),
  fault("tagged orbs that stay", ["unguarded-reward"], `
local function onOrb(orb)
	orb.Touched:Connect(function(other)
		local plr = Players:GetPlayerFromCharacter(other.Parent)
		if not plr then
			return
		end
		Data.get(plr).XP += 5
	end)
end
for _, orb in CollectionService:GetTagged("Orb") do
	onOrb(orb)
end`, `
local function onOrb(orb)
	orb.Touched:Connect(function(other)
		local plr = Players:GetPlayerFromCharacter(other.Parent)
		if not plr or orb:GetAttribute("Collected") then
			return
		end
		orb:SetAttribute("Collected", true)
		Data.get(plr).XP += 5
	end)
end
for _, orb in CollectionService:GetTagged("Orb") do
	onOrb(orb)
end`),
  fault("a finish pad that counts each foot", ["unguarded-reward"], `
local function finish(part)
	local player = Players:GetPlayerFromCharacter(part.Parent)
	if player then
		addWin(player)
	end
end
workspace.Finish.Touched:Connect(finish)`, `
local function finish(part)
	local player = Players:GetPlayerFromCharacter(part.Parent)
	if player and not finished[player] then
		finished[player] = true
		addWin(player)
	end
end
workspace.Finish.Touched:Connect(finish)`),
  fault("any skin can be worn", ["client-item", "free-grant"], `
Remotes.EquipSkin.OnServerEvent:Connect(function(player, skin)
	if typeof(skin) ~= "string" then
		return
	end
	Data.get(player).EquippedSkin = skin
end)`, `
Remotes.EquipSkin.OnServerEvent:Connect(function(player, skin)
	local profile = Data.get(player)
	if not profile.OwnedSkins[skin] then
		return
	end
	profile.EquippedSkin = skin
end)`),
  fault("an area opens without paying", ["free-grant"], `
Remotes.UnlockArea.OnServerEvent:Connect(function(player, area)
	if not AREAS[area] then
		return
	end
	local profile = Data.get(player)
	profile.Areas[area] = true
end)`, `
Remotes.UnlockArea.OnServerEvent:Connect(function(player, area)
	local entry = AREAS[area]
	local profile = Data.get(player)
	if not entry or profile.Areas[area] or profile.Coins < entry.Price then
		return
	end
	profile.Coins -= entry.Price
	profile.Areas[area] = true
end)`),
  fault("an upgrade without a price", ["free-grant"], `
Remotes.UpgradePickaxe.OnServerEvent:Connect(function(player)
	local profile = Data.get(player)
	profile.PickaxeLevel += 1
end)`, `
Remotes.UpgradePickaxe.OnServerEvent:Connect(function(player)
	local profile = Data.get(player)
	local price = 50 * profile.PickaxeLevel
	if profile.Coins < price then
		return
	end
	profile.Coins -= price
	profile.PickaxeLevel += 1
end)`),
  fault("a purchase that never asks for the money", ["unpaid-purchase", "free-grant"], `
Remotes.BuyPet.OnServerEvent:Connect(function(player, petId)
	local pet = PETS[petId]
	if not pet then
		return
	end
	local profile = Data.get(player)
	profile.Coins -= pet.Price
	table.insert(profile.Pets, petId)
end)`, `
Remotes.BuyPet.OnServerEvent:Connect(function(player, petId)
	local pet = PETS[petId]
	local profile = Data.get(player)
	if not pet or profile.Coins < pet.Price then
		return
	end
	profile.Coins -= pet.Price
	table.insert(profile.Pets, petId)
end)`),
  fault("anyone can ban anyone", ["client-instance", "free-grant"], `
Remotes.Ban.OnServerEvent:Connect(function(player, userId)
	Players:BanAsync({ UserIds = { userId }, Duration = -1, DisplayReason = "Rules" })
end)`, `
Remotes.Ban.OnServerEvent:Connect(function(player, userId)
	if not ADMIN_IDS[player.UserId] then
		return
	end
	Players:BanAsync({ UserIds = { userId }, Duration = -1, DisplayReason = "Rules" })
end)`),
  fault("a free spin whenever asked", ["free-grant", "reward-without-time"], `
Remotes.FreeSpin.OnServerInvoke = function(player)
	local prize = PRIZES[math.random(#PRIZES)]
	Data.get(player).Tickets += prize
	return prize
end`, `
Remotes.FreeSpin.OnServerInvoke = function(player)
	local profile = Data.get(player)
	if profile.Spins < 1 then
		return nil
	end
	profile.Spins -= 1
	local prize = PRIZES[math.random(#PRIZES)]
	profile.Tickets += prize
	return prize
end`),
];

// Written when the rules had passed the first two groups, in other habits: short names, services.
// The first run found 5 of 10; the rules were then improved with them.
const later = [
  fault("a pass granted through a service", ["free-grant"], `
function PassService.Client:Activate(player)
	self.Server:SetAccess(player, "Gold", true)
end
Remotes.ActivatePass.OnServerEvent:Connect(function(plr, passName)
	local save = Sessions[plr]
	save.GamePasses[passName] = true
end)`, `
Remotes.ActivatePass.OnServerEvent:Connect(function(plr, passName)
	local save = Sessions[plr]
	if not save or not passOwned(plr, PASS_IDS[passName]) then return end
	save.GamePasses[passName] = true
end)`),
  fault("a login streak without the day", ["reward-without-time", "free-grant", "repeat-claim"], `
Remotes.Streak.OnServerInvoke = function(plr)
	local save = Sessions[plr]
	if not save then return 0 end
	save.Streak += 1
	save.Cash = save.Cash + STREAK[save.Streak]
	return save.Streak
end`, `
Remotes.Streak.OnServerInvoke = function(plr)
	local save = Sessions[plr]
	local today = math.floor(os.time() / 86400)
	if not save or save.StreakDay == today then return 0 end
	save.StreakDay = today
	save.Streak += 1
	save.Cash = save.Cash + STREAK[save.Streak]
	return save.Streak
end`),
  fault("a swap of two item ids", ["client-trade"], `
Remotes.Swap.OnServerEvent:Connect(function(plr, otherPlr, giveId, getId)
	Inventory.remove(plr, giveId)
	Inventory.add(otherPlr, giveId)
	Inventory.remove(otherPlr, getId)
	Inventory.add(plr, getId)
end)`, `
Remotes.Swap.OnServerEvent:Connect(function(plr)
	local deal = deals[plr]
	if not deal or not deal.bothReady or not Inventory.holds(deal) then return end
	deals[plr] = nil
	Inventory.exchange(deal)
end)`),
  fault("a creator check by name, turned around", ["name-check"], `
local OWNER = "StoneOwl"
Players.PlayerAdded:Connect(function(plr)
	if OWNER == plr.Name then
		plr:SetAttribute("Rank", "Owner")
	end
end)
for _, plr in Players:GetPlayers() do greet(plr) end`, `
Players.PlayerAdded:Connect(function(plr)
	if plr.UserId == game.CreatorId then
		plr:SetAttribute("Rank", "Owner")
	end
end)
for _, plr in Players:GetPlayers() do greet(plr) end`),
  fault("a spawner without a pause", ["endless-loop"], `
local function spawnForever()
	while true do
		local apple = template:Clone()
		apple.Parent = workspace.Apples
	end
end
task.spawn(spawnForever)`, `
local function spawnForever()
	while true do
		local apple = template:Clone()
		apple.Parent = workspace.Apples
		task.wait(5)
	end
end
task.spawn(spawnForever)`),
  fault("a cash pad with a counter in a value", ["unguarded-reward"], `
pad.Touched:Connect(function(otherPart)
	local humanoid = otherPart.Parent:FindFirstChildOfClass("Humanoid")
	if not humanoid then return end
	local owner = Players:GetPlayerFromCharacter(otherPart.Parent)
	local cash = owner.leaderstats.Cash
	cash.Value += 10
end)`, `
pad.Touched:Connect(function(otherPart)
	local owner = Players:GetPlayerFromCharacter(otherPart.Parent)
	if not owner or owner:GetAttribute("PadUsed") then return end
	owner:SetAttribute("PadUsed", true)
	local cash = owner.leaderstats.Cash
	cash.Value += 10
end)`),
  fault("sells what nobody checks", ["free-grant", "unpaid-purchase"], `
Remotes.SellItem.OnServerEvent:Connect(function(plr, itemName)
	local price = SELL_PRICES[itemName]
	if price then
		Sessions[plr].Cash += price
	end
end)`, `
Remotes.SellItem.OnServerEvent:Connect(function(plr, itemName)
	local price = SELL_PRICES[itemName]
	local bag = Sessions[plr].Bag
	if price and (bag[itemName] or 0) > 0 then
		bag[itemName] -= 1
		Sessions[plr].Cash += price
	end
end)`),
  fault("a tutorial reward that trusts the client",
    ["free-grant", "repeat-claim", "client-claim"], `
Remotes.TutorialDone.OnServerEvent:Connect(function(plr, finished)
	if finished then
		Currency:Add(plr, "Gems", 50)
	end
end)`, `
Remotes.TutorialDone.OnServerEvent:Connect(function(plr)
	local save = Sessions[plr]
	if save.TutorialStep ~= LAST_STEP or save.TutorialPaid then return end
	save.TutorialPaid = true
	Currency:Add(plr, "Gems", 50)
end)`),
  fault("a rebirth without its price", ["free-grant", "client-amount"], `
Remotes.Rebirth.OnServerEvent:Connect(function(plr)
	local save = Sessions[plr]
	save.Cash = 0
	save.Rebirths += 1
	save.Multiplier = save.Multiplier + 0.5
end)`, `
Remotes.Rebirth.OnServerEvent:Connect(function(plr)
	local save = Sessions[plr]
	if save.Cash < rebirthPrice(save) then return end
	save.Cash = 0
	save.Rebirths += 1
	save.Multiplier = save.Multiplier + 0.5
end)`),
  fault("a prompt that hands out tools", ["unguarded-reward"], `
prompt.Triggered:Connect(function(plr)
	local sword = ServerStorage.Sword:Clone()
	sword.Parent = plr.Backpack
end)`, `
prompt.Triggered:Connect(function(plr)
	if plr.Backpack:FindFirstChild("Sword") then return end
	local sword = ServerStorage.Sword:Clone()
	sword.Parent = plr.Backpack
end)`),
];

// Written last, on purpose harder. The first run found 2 of 8, which is the honest picture of new,
// awkward code; the rules were then improved with these as well.
const last = [
  fault("a wheel whose cooldown only the client knows", ["reward-without-time", "free-grant"], `
Remotes.SpinWheel.OnServerInvoke = function(client)
	local slice = Wheel.pick()
	PlayerState.of(client):Increase("Diamonds", slice.amount)
	return slice.index
end`, `
Remotes.SpinWheel.OnServerInvoke = function(client)
	local state = PlayerState.of(client)
	if state.NextSpin > os.time() then return nil end
	state.NextSpin = os.time() + SPIN_PAUSE
	local slice = Wheel.pick()
	state:Increase("Diamonds", slice.amount)
	return slice.index
end`),
  fault("one remote for many actions", ["free-grant"], `
Remotes.Action.OnServerEvent:Connect(function(client, action)
	if action == "GetVip" then
		PlayerState.of(client).IsVip = true
	elseif action == "Wave" then
		playWave(client)
	end
end)`, `
Remotes.Action.OnServerEvent:Connect(function(client, action)
	if action == "GetVip" and hasPass(client, VIP) then
		PlayerState.of(client).IsVip = true
	elseif action == "Wave" then
		playWave(client)
	end
end)`),
  fault("handlers kept in a table", ["free-grant"], `
local handlers = {}
handlers.OpenCrate = function(client)
	local state = PlayerState.of(client)
	table.insert(state.Pets, rollPet())
end
for name, handler in handlers do
	Remotes[name].OnServerEvent:Connect(handler)
end`, `
local handlers = {}
handlers.OpenCrate = function(client)
	local state = PlayerState.of(client)
	if state.Crates < 1 then return end
	state.Crates -= 1
	table.insert(state.Pets, rollPet())
end
for name, handler in handlers do
	Remotes[name].OnServerEvent:Connect(handler)
end`),
  fault("a trade window the client fills", ["client-trade"], `
Remotes.Trade.OnServerInvoke = function(client, request)
	local a, b = PlayerState.of(client), PlayerState.of(request.Partner)
	a.Pets, b.Pets = request.MyNewPets, request.TheirNewPets
	return true
end`, `
Remotes.Trade.OnServerInvoke = function(client, tradeId)
	local trade = Trades.find(tradeId)
	if not trade or trade.owner ~= client or not trade:bothAccepted() then return false end
	return Trades.finish(trade)
end`),
  fault("an owner command by lower-case name", ["name-check"], `
Remotes.Command.OnServerEvent:Connect(function(client, command)
	if string.lower(client.Name) == "stoneowl" then
		Commands.run(command)
	end
end)`, `
Remotes.Command.OnServerEvent:Connect(function(client, command)
	if client.UserId == game.CreatorId then
		Commands.run(command)
	end
end)`),
  fault("a loop that skips its pause", ["endless-loop"], `
while true do
	local target = findTarget()
	if not target then
		continue
	end
	task.wait(0.5)
	attack(target)
end`, `
while true do
	task.wait(0.5)
	local target = findTarget()
	if target then
		attack(target)
	end
end`),
  fault("a checkpoint that pays again", ["unguarded-reward"], `
for index, pad in checkpoints do
	pad.Touched:Connect(function(part)
		local client = Players:GetPlayerFromCharacter(part.Parent)
		if client and client.leaderstats.Stage.Value >= index - 1 then
			client.leaderstats.Stage.Value = index
			client.leaderstats.Points.Value += 20
		end
	end)
end`, `
for index, pad in checkpoints do
	pad.Touched:Connect(function(part)
		local client = Players:GetPlayerFromCharacter(part.Parent)
		if client and client.leaderstats.Stage.Value == index - 1 then
			client.leaderstats.Stage.Value = index
			client.leaderstats.Points.Value += 20
		end
	end)
end`),
  fault("a reward for a friend's code without a record", ["free-grant", "repeat-claim"], `
Remotes.EnterFriendCode.OnServerEvent:Connect(function(client, code)
	local friendId = FriendCodes.lookup(code)
	if not friendId or friendId == client.UserId then return end
	PlayerState.of(client).Coins += 500
end)`, `
Remotes.EnterFriendCode.OnServerEvent:Connect(function(client, code)
	local state = PlayerState.of(client)
	local friendId = FriendCodes.lookup(code)
	if not friendId or friendId == client.UserId or state.FriendCode then return end
	state.FriendCode = code
	state.Coins += 500
end)`),
];

// Written on 2 January 2027 after the rules for trades, the client's clock, client data and failed
// loads, and before the scanner had run on any of them. The first run found 1 of 8. After it, the
// rule `client-claim` was added and counts as a hit where it names the hole. The twin of the failed
// load got the loop over players who are already there; the scan had rightly asked for it.
const fresh = [
  fault("a rebirth that asks for nothing", ["free-grant"], `
Remotes.Rebirth.OnServerEvent:Connect(function(client)
	local state = PlayerState.of(client)
	state.Gold = 0
	state.Rebirths += 1
	client:LoadCharacterAsync()
end)`, `
Remotes.Rebirth.OnServerEvent:Connect(function(client)
	local state = PlayerState.of(client)
	if state.Gold < rebirthCost(state.Rebirths) then return end
	state.Gold = 0
	state.Rebirths += 1
	client:LoadCharacterAsync()
end)`),
  fault("sold, paid and still in the bag", ["repeat-claim", "free-grant"], `
Remotes.SellRelic.OnServerEvent:Connect(function(client, relicId)
	local state = PlayerState.of(client)
	local relic = state.Relics[relicId]
	if not relic then return end
	state.Gold += RelicPrices[relic.Kind]
end)`, `
Remotes.SellRelic.OnServerEvent:Connect(function(client, relicId)
	local state = PlayerState.of(client)
	local relic = state.Relics[relicId]
	if not relic then return end
	state.Relics[relicId] = nil
	state.Gold += RelicPrices[relic.Kind]
end)`),
  fault("the client says it is in the group", ["free-grant", "client-stat", "client-claim"], `
Remotes.GroupChest.OnServerEvent:Connect(function(client, isMember)
	local state = PlayerState.of(client)
	if isMember and not state.GroupChestOpened then
		state.GroupChestOpened = true
		state.Gold += 1000
	end
end)`, `
Remotes.GroupChest.OnServerEvent:Connect(function(client)
	local state = PlayerState.of(client)
	local ok, isMember = pcall(client.IsInGroupAsync, client, GROUP_ID)
	if ok and isMember and not state.GroupChestOpened then
		state.GroupChestOpened = true
		state.Gold += 1000
	end
end)`),
  fault("an event that ends on the player's clock", ["client-time"], `
Remotes.EventGift.OnServerEvent:Connect(function(client, localNow)
	local state = PlayerState.of(client)
	if localNow > EVENT_END or state.EventGift then return end
	state.EventGift = true
	state.Gold += 250
end)`, `
Remotes.EventGift.OnServerEvent:Connect(function(client)
	local state = PlayerState.of(client)
	if os.time() > EVENT_END or state.EventGift then return end
	state.EventGift = true
	state.Gold += 250
end)`),
  fault("gold taken out of a trade after the other's yes", ["trade-not-reset"], `
local function partnerOf(deal, client)
	return if deal.Left == client then deal.Right else deal.Left
end
Remotes.SetTradeGold.OnServerEvent:Connect(function(client, gold)
	local deal = openTrades[client]
	if not deal or not isWholeAmount(gold, PlayerState.of(client).Gold) then return end
	deal.Gold[client] = gold
	Remotes.TradeChanged:FireClient(partnerOf(deal, client), deal.Gold)
end)
Remotes.ConfirmTrade.OnServerEvent:Connect(function(client)
	local deal = openTrades[client]
	if not deal then return end
	deal.Confirmed[client] = true
	if deal.Confirmed[partnerOf(deal, client)] then finish(deal) end
end)`, `
local function partnerOf(deal, client)
	return if deal.Left == client then deal.Right else deal.Left
end
Remotes.SetTradeGold.OnServerEvent:Connect(function(client, gold)
	local deal = openTrades[client]
	if not deal or not isWholeAmount(gold, PlayerState.of(client).Gold) then return end
	deal.Gold[client] = gold
	table.clear(deal.Confirmed)
	Remotes.TradeChanged:FireClient(partnerOf(deal, client), deal.Gold)
end)
Remotes.ConfirmTrade.OnServerEvent:Connect(function(client)
	local deal = openTrades[client]
	if not deal then return end
	deal.Confirmed[client] = true
	if deal.Confirmed[partnerOf(deal, client)] then finish(deal) end
end)`),
  fault("a building decoded from the client and saved", ["client-data-saved"], `
Remotes.SaveHouse.OnServerEvent:Connect(function(client, packed)
	local state = PlayerState.of(client)
	local ok, house = pcall(HttpService.JSONDecode, HttpService, packed)
	if ok then
		state.House = house
	end
end)`, `
Remotes.SaveHouse.OnServerEvent:Connect(function(client, packed)
	local state = PlayerState.of(client)
	if typeof(packed) ~= "string" or #packed > MAX_HOUSE then return end
	local ok, house = pcall(HttpService.JSONDecode, HttpService, packed)
	if ok and isHouse(house) then
		state.House = house
	end
end)`),
  fault("a failed load in one line becomes a new player", ["load-failure-ignored"], `
Players.PlayerAdded:Connect(function(client)
	local success, stored = pcall(function()
		return saves:GetAsync("u" .. client.UserId)
	end)
	states[client] = success and stored or freshState()
end)`, `
local function setUp(client)
	local success, stored = pcall(function()
		return saves:GetAsync("u" .. client.UserId)
	end)
	if not success then
		client:Kick("Your save could not be read. Please join again.")
		return
	end
	states[client] = stored or freshState()
end
Players.PlayerAdded:Connect(setUp)
for _, client in Players:GetPlayers() do
	task.spawn(setUp, client)
end`),
  fault("a quest counted by the client",
    ["client-stat", "client-amount", "free-grant", "client-claim"], `
Remotes.QuestStep.OnServerEvent:Connect(function(client, questId, steps)
	local quest = Quests[questId]
	local state = PlayerState.of(client)
	if not quest or state.DoneQuests[questId] then return end
	if steps >= quest.Goal then
		state.DoneQuests[questId] = true
		state.Gold += quest.Reward
	end
end)`, `
Remotes.QuestStep.OnServerEvent:Connect(function(client, questId)
	local quest = Quests[questId]
	local state = PlayerState.of(client)
	if not quest or state.DoneQuests[questId] then return end
	if state.QuestSteps[questId] >= quest.Goal then
		state.DoneQuests[questId] = true
		state.Gold += quest.Reward
	end
end)`),
];

export const FAULTS = { judge, own, later, last, fresh };
