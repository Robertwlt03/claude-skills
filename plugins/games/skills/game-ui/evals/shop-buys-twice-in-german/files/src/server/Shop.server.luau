local DataStoreService = game:GetService("DataStoreService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local PRICES = { Sword = 250, Shield = 400, Potion = 50 }
local purchases = DataStoreService:GetDataStore("Purchases")

ReplicatedStorage.Buy.OnServerInvoke = function(player, item)
	local price = PRICES[item]
	local coins = player:GetAttribute("Coins") or 0
	if not price or coins < price then
		return false
	end
	purchases:IncrementAsync(`{player.UserId}/{item}`, 1)
	player:SetAttribute("Coins", player:GetAttribute("Coins") - price)
	return true
end
