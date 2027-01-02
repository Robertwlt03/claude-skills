--!strict
local Players = game:GetService("Players")

local Baskets = {}
local mushrooms: { [Player]: number } = {}

function Baskets.take(player: Player, amount: number): boolean
	local have = mushrooms[player] or 0
	if have < amount then
		return false
	end
	mushrooms[player] = have - amount
	return true
end

function Baskets.pay(player: Player, coins: number)
	player:SetAttribute("Coins", (player:GetAttribute("Coins") or 0) + coins)
end

Players.PlayerRemoving:Connect(function(player)
	mushrooms[player] = nil
end)

return Baskets
