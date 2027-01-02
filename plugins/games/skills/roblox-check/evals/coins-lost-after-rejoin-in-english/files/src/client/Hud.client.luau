--!strict
local Players = game:GetService("Players")
local TweenService = game:GetService("TweenService")

local player = Players.LocalPlayer
local hud = player:WaitForChild("PlayerGui"):WaitForChild("Hud")
local label = hud:WaitForChild("Coins") :: TextLabel
local shown = Instance.new("NumberValue")

shown.Changed:Connect(function(value: number)
	label.Text = tostring(math.floor(value + 0.5))
end)

local function refresh()
	local coins = player:GetAttribute("Coins") or 0
	TweenService:Create(shown, TweenInfo.new(0.4), { Value = coins }):Play()
end

player:GetAttributeChangedSignal("Coins"):Connect(refresh)
refresh()
