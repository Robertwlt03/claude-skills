-- Daily reward and starter pack. The ScreenGui "Daily" is built in Studio.
local MarketplaceService = game:GetService("MarketplaceService")
local Players = game:GetService("Players")

local STARTER_PACK = 1234567

local player = Players.LocalPlayer
local gui = player:WaitForChild("PlayerGui"):WaitForChild("Daily")
local window = gui:WaitForChild("Window")

window:WaitForChild("Claim").Activated:Connect(function()
	window.Visible = false
end)

task.delay(30, function()
	window.Visible = true
end)

task.delay(90, function()
	MarketplaceService:PromptProductPurchase(player, STARTER_PACK)
end)
