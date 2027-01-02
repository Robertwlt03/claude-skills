--!strict
local MarketplaceService = game:GetService("MarketplaceService")
local Players = game:GetService("Players")

local PlayerData = require("./PlayerData")

local KEEP_RECEIPTS = 200

-- Product id to what it grants. Changes only the data and must not yield.
local grants: { [number]: (data: PlayerData.Data) -> () } = {
	-- [1234567] = function(data) data.coins += 1000 end,
}

local Purchases = { grants = grants }

function Purchases.start()
	MarketplaceService:BindReceiptHandler(Enum.ReceiptType.DeveloperProduct, function(receipt)
		local notYet = Enum.ReceiptDecision.NotProcessedYet
		local player = Players:GetPlayerByUserId(receipt.PlayerId)
		if not player or not PlayerData.waitForLoad(player) then
			return notYet -- Roblox asks again when the player returns or buys something else
		end
		local data = PlayerData.get(player)
		local grant = grants[receipt.ProductId]
		if not data or not grant then
			return notYet
		end
		if not table.find(data.receipts, receipt.PurchaseId) then
			grant(data)
			table.insert(data.receipts, receipt.PurchaseId)
			if #data.receipts > KEEP_RECEIPTS then
				table.remove(data.receipts, 1)
			end
		end
		-- An id recorded earlier may not be stored yet, so save in both cases.
		return if PlayerData.save(player) then Enum.ReceiptDecision.Processed else notYet
	end)
end

return Purchases
