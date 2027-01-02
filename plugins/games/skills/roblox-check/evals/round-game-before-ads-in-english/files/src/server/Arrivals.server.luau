--!strict
local Players = game:GetService("Players")

local RunSaves = require(script.Parent.RunSaves)

local started = false

local function onPlayer(player: Player)
	local arrival = player:GetJoinData().TeleportData
	if started or typeof(arrival) ~= "table" then
		return
	end
	started = true
	local runId = arrival.runId
	RunSaves.load(runId)
end

Players.PlayerAdded:Connect(onPlayer)
for _, player in Players:GetPlayers() do
	onPlayer(player)
end
