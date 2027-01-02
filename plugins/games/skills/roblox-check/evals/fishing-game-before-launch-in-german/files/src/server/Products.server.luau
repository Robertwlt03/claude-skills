--!strict
local MarketplaceService = game:GetService("MarketplaceService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Items = require(ReplicatedStorage.Shared.Items)
local PlayerData = require(script.Parent.PlayerData)

MarketplaceService.ProcessReceipt = function(receipt)
	local player = Players:GetPlayerByUserId(receipt.PlayerId)
	local profile = player and PlayerData.get(player)
	local product = Items.Products[receipt.ProductId]
	if not player or not profile or not product then
		return Enum.ProductPurchaseDecision.NotProcessedYet
	end
	if not profile.Purchases[receipt.PurchaseId] then
		profile.Coins += product.Coins
		profile.Purchases[receipt.PurchaseId] = true
		player:SetAttribute("Coins", profile.Coins)
	end
	if PlayerData.save(player) then
		return Enum.ProductPurchaseDecision.PurchaseGranted
	end
	return Enum.ProductPurchaseDecision.NotProcessedYet
end

MarketplaceService.PromptProductPurchaseFinished:Connect(function(userId, productId, bought)
	local player = Players:GetPlayerByUserId(userId)
	local profile = player and PlayerData.get(player)
	if profile and bought and productId == Items.DoubleCoinsProduct then
		profile.DoubleCoins = true
		player:SetAttribute("DoubleCoins", true)
	end
end)
