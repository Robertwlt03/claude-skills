--!strict
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Items = require(ReplicatedStorage.Shared.Items)
local PlayerData = require(script.Parent.PlayerData)
local Remotes = ReplicatedStorage.Remotes

local MAX_BAIT = 50

Remotes.SellFish.OnServerEvent:Connect(function(player, fishName, amount)
	local fish = Items.Fish[fishName]
	local profile = PlayerData.get(player)
	if not fish or not profile then
		return
	end
	profile.Coins += fish.Value * amount
	player:SetAttribute("Coins", profile.Coins)
end)

Remotes.BuyBait.OnServerEvent:Connect(function(player, baitName, count)
	if typeof(baitName) ~= "string" or typeof(count) ~= "number" then
		return
	end
	if not (count >= 1 and count <= MAX_BAIT) or count % 1 ~= 0 then
		return
	end
	local bait = Items.Bait[baitName]
	local profile = PlayerData.get(player)
	if not bait or not profile then
		return
	end
	local cost = bait.Price * count
	if profile.Coins < cost then
		return
	end
	profile.Coins -= cost
	profile.Bait[baitName] = (profile.Bait[baitName] or 0) + count
	player:SetAttribute("Coins", profile.Coins)
end)
