-- Shows the boss bar while the attribute InBossFight on the player is true.
local Players = game:GetService("Players")

local player = Players.LocalPlayer
local bar = player:WaitForChild("PlayerGui"):WaitForChild("Hud"):WaitForChild("BossBar")

local function update()
	bar.Visible = player:GetAttribute("InBossFight") == true
end

player:GetAttributeChangedSignal("InBossFight"):Connect(update)
update()
