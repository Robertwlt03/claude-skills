--!strict
-- Sends each player their saved settings and keeps what they change.
local Players = game:GetService("Players")

local PlayerData = require("./PlayerData")
local RateLimit = require("@game/ReplicatedStorage/Shared/RateLimit")
local Remotes = require("@game/ReplicatedStorage/Shared/Remotes")
local Settings = require("@game/ReplicatedStorage/Shared/Settings")

local limit = RateLimit.new(5, 1)

local SettingsSync = {}

local function send(player: Player)
	PlayerData.waitForLoad(player)
	local data = PlayerData.get(player)
	if data then
		Remotes.Settings:FireClient(player, data.settings)
	end
end

function SettingsSync.start()
	Remotes.Settings.OnServerEvent:Connect(function(player: Player, wanted: unknown)
		if not limit:allow(player, os.clock()) then
			return
		end
		local data = PlayerData.get(player)
		if data then
			data.settings = Settings.clean(wanted, data.settings)
		end
	end)
	Players.PlayerAdded:Connect(send)
	for _, player in Players:GetPlayers() do
		task.spawn(send, player)
	end
	Players.PlayerRemoving:Connect(function(player)
		limit:forget(player)
	end)
end

return SettingsSync
