--!strict
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Baskets = require(script.Parent.Baskets)
local Remotes = ReplicatedStorage.Remotes

local PRICE = 4
local MAX_AT_ONCE = 200

print("version", game.PlaceVersion, "server", game.JobId)

Remotes.SellMushrooms.OnServerEvent:Connect(function(player, amount)
	-- fixed on 27 December: negative and unowned amounts
	if typeof(amount) ~= "number" or not (amount >= 1 and amount <= MAX_AT_ONCE) then
		return
	end
	if amount % 1 ~= 0 or not Baskets.take(player, amount) then
		return
	end
	Baskets.pay(player, amount * PRICE)
	print("sold", amount, "version", game.PlaceVersion, "server", string.sub(game.JobId, 1, 4))
end)
