--!strict
local DataStoreService = game:GetService("DataStoreService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Config = require(ReplicatedStorage.Shared.Config)

local store = DataStoreService:GetDataStore("Profiles_v2")
local LEAVE_DELAY = 6

type Profile = { coins: number, wins: number }
local profiles: { [Player]: Profile } = {}

local PlayerData = {}

local function attempt(tries: number, call: () -> any): (boolean, any)
	local ok, result
	for i = 1, tries do
		ok, result = pcall(call)
		if ok then
			return true, result
		end
		if i < tries then
			task.wait(2 ^ i)
		end
	end
	return false, result
end

function PlayerData.addCoins(player: Player, amount: number)
	local profile = profiles[player]
	if profile then
		profile.coins += amount
		player:SetAttribute("Coins", profile.coins)
	end
end

function PlayerData.addWin(player: Player)
	local profile = profiles[player]
	if profile then
		profile.wins += 1
	end
end

local function save(player: Player)
	local profile = profiles[player]
	if not profile then
		return
	end
	local ok, err = attempt(4, function()
		return store:UpdateAsync("User_" .. player.UserId, function()
			return profile, { player.UserId }
		end)
	end)
	if not ok then
		warn("could not save", player.UserId, err)
	end
end

local function load(player: Player)
	local ok, saved = attempt(4, function()
		return store:GetAsync("User_" .. player.UserId)
	end)
	if not ok then
		player:Kick("Your progress could not be loaded. Please try again in a minute.")
		return
	end
	if not player.Parent then
		return
	end
	local profile = saved or { coins = 0, wins = 0 }
	profiles[player] = profile
	player:SetAttribute("Coins", profile.coins)
end

function PlayerData.start()
	Players.PlayerAdded:Connect(load)
	for _, player in Players:GetPlayers() do
		task.spawn(load, player)
	end

	Players.PlayerRemoving:Connect(function(player)
		task.wait(LEAVE_DELAY) -- the round may still pay out its bonus
		save(player)
		profiles[player] = nil
	end)

	task.spawn(function()
		while true do
			task.wait(Config.AutosaveSeconds)
			for player in table.clone(profiles) do
				task.spawn(save, player)
			end
		end
	end)

	game:BindToClose(function()
		local left = 0
		for player in table.clone(profiles) do
			left += 1
			task.spawn(function()
				save(player)
				left -= 1
			end)
		end
		while left > 0 do
			task.wait()
		end
	end)
end

return PlayerData
