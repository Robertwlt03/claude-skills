--!strict
local MarketplaceService = game:GetService("MarketplaceService")
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")

local player = Players.LocalPlayer
local hud = player:WaitForChild("PlayerGui"):WaitForChild("Hud")

local function setUp(character: Model)
	local humanoid = character:WaitForChild("Humanoid") :: Humanoid
	humanoid.Died:Connect(function()
		hud.Oxygen.Visible = false
	end)
	RunService.RenderStepped:Connect(function()
		hud.Oxygen.Bar.Size = UDim2.fromScale(humanoid.Health / humanoid.MaxHealth, 1)
	end)
end

player.CharacterAdded:Connect(setUp)
if player.Character then
	setUp(player.Character)
end

player:GetAttributeChangedSignal("Coins"):Connect(function()
	hud.Coins.Text = tostring(player:GetAttribute("Coins"))
end)

MarketplaceService.PromptProductPurchaseFinished:Connect(function(_, _, bought)
	hud.Thanks.Visible = bought
end)
