--!strict
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TextService = game:GetService("TextService")

local Remotes = ReplicatedStorage.Remotes
local COOLDOWN = 60
local lastName: { [Player]: number } = {}

Remotes.SetSign.OnServerEvent:Connect(function(player, text)
	local plot = workspace.Plots:FindFirstChild(player.Name)
	if plot and typeof(text) == "string" and #text <= 60 then
		plot.Sign.SurfaceGui.Label.Text = text
	end
end)

Remotes.SetBoatName.OnServerEvent:Connect(function(player, name)
	if typeof(name) ~= "string" or #name > 24 then
		return
	end
	local now = os.clock()
	if now - (lastName[player] or -COOLDOWN) < COOLDOWN then
		return
	end
	lastName[player] = now
	local ok, shown = pcall(function()
		local result = TextService:FilterStringAsync(name, player.UserId)
		return result:GetNonChatStringForBroadcastAsync()
	end)
	local boat = workspace.Boats:FindFirstChild(player.Name)
	if ok and boat then
		boat.Label.Text = shown
	end
end)

Players.PlayerRemoving:Connect(function(player)
	lastName[player] = nil
end)
