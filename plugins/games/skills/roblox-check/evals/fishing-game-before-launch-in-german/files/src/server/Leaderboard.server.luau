--!strict
local DataStoreService = game:GetService("DataStoreService")
local Players = game:GetService("Players")

local board = DataStoreService:GetOrderedDataStore("RichestPlayers")

while true do
	for _, player in Players:GetPlayers() do
		local coins = player:GetAttribute("Coins")
		if coins then
			local ok, err = pcall(function()
				board:SetAsync(tostring(player.UserId), coins)
			end)
			if not ok then
				warn("leaderboard", err)
			end
		end
	end
	task.wait(180)
end
