--!strict
local DataStoreService = game:GetService("DataStoreService")
local Players = game:GetService("Players")

local store = DataStoreService:GetDataStore("PlayerData")
local profiles: { [Player]: any } = {}

local PlayerData = {}

local function newProfile()
	return { Coins = 0, Bait = {}, Purchases = {}, DoubleCoins = false }
end

function PlayerData.get(player: Player): any
	return profiles[player]
end

function PlayerData.save(player: Player): boolean
	local profile = profiles[player]
	if not profile then
		return false
	end
	local ok, err = pcall(function()
		store:SetAsync("User_" .. player.UserId, profile)
	end)
	if not ok then
		warn("save failed", player.UserId, err)
	end
	return ok
end

local function load(player: Player)
	local success, saved = pcall(function()
		return store:GetAsync("User_" .. player.UserId)
	end)
	profiles[player] = saved or newProfile()
	player:SetAttribute("Coins", profiles[player].Coins)
end

Players.PlayerAdded:Connect(load)
for _, player in Players:GetPlayers() do
	task.spawn(load, player)
end

Players.PlayerRemoving:Connect(function(player)
	PlayerData.save(player)
	profiles[player] = nil
end)

task.spawn(function()
	while true do
		task.wait(120)
		for _, player in Players:GetPlayers() do
			PlayerData.save(player)
		end
	end
end)

return PlayerData
