--!strict
-- Starts the gate scene when somebody steps on the plate, and opens the gate afterwards.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local REWARD = 50
local plate = workspace:WaitForChild("Plate") :: BasePart
local gate = workspace:WaitForChild("Gate") :: BasePart
local used = false

plate.Touched:Connect(function(hit)
	local player = Players:GetPlayerFromCharacter(hit.Parent)
	if player and not used then
		used = true
		ReplicatedStorage.StartScene:FireClient(player)
	end
end)

ReplicatedStorage.SceneDone.OnServerEvent:Connect(function(player)
	gate.Transparency = 1
	gate.CanCollide = false
	player:SetAttribute("Coins", (player:GetAttribute("Coins") or 0) + REWARD)
end)
