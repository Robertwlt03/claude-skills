--!strict
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Config = require(ReplicatedStorage.Shared.Config)
local PlayerData = require(script.Parent.PlayerData)

PlayerData.start()

local function watchCoin(coin: BasePart)
	local taken = false
	coin.Touched:Connect(function(hit)
		local player = Players:GetPlayerFromCharacter(hit.Parent)
		if player and not taken then
			taken = true
			coin:Destroy()
			PlayerData.addCoins(player, Config.CoinValue)
		end
	end)
end

for _, coin in workspace.Coins:GetChildren() do
	watchCoin(coin)
end
workspace.Coins.ChildAdded:Connect(watchCoin)

while true do
	task.wait(Config.RoundSeconds)
	for _, player in Players:GetPlayers() do
		PlayerData.addCoins(player, Config.RoundBonus)
		PlayerData.addWin(player)
	end
end
