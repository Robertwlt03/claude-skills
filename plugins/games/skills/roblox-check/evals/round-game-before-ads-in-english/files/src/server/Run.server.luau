--!strict
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TeleportService = game:GetService("TeleportService")

local Remotes = ReplicatedStorage:WaitForChild("Remotes")
local RUN_PLACE = 71002233445566
local REVIVES_PER_RUN = 1

local phase = "Countdown"
local revivesUsed: { [Player]: number } = setmetatable({}, { __mode = "k" }) :: any

local function setPhase(nextPhase: string)
	phase = nextPhase
	workspace:SetAttribute("Phase", nextPhase)
end

Remotes.PlayAgain.OnServerEvent:Connect(function(_player)
	local options = Instance.new("TeleportOptions")
	options.ShouldReserveServer = true
	local ok, problem = pcall(function()
		TeleportService:TeleportAsync(RUN_PLACE, Players:GetPlayers(), options)
	end)
	if not ok then
		warn("play again", problem)
	end
end)

Remotes.Revive.OnServerEvent:Connect(function(player)
	local used = revivesUsed[player] or 0
	if phase ~= "Running" or used >= REVIVES_PER_RUN then
		return
	end
	revivesUsed[player] = used + 1
	player:LoadCharacterAsync()
end)

Remotes.SkipCountdown.OnServerEvent:Connect(function(_player)
	if phase ~= "Countdown" then
		return
	end
	setPhase("Running")
end)

workspace:WaitForChild("Crystal").Destroying:Once(function()
	setPhase("Over")
end)
