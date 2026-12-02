-- Swings the sword on click and plays the swing animation.
local Players = game:GetService("Players")
local UserInputService = game:GetService("UserInputService")
local Remotes = require(game:GetService("ReplicatedStorage").Shared.Remotes)

local player = Players.LocalPlayer
local SWING_ANIMATION = "rbxassetid://0000000000" -- placeholder id of the swing animation

local function swing()
	local character = player.Character
	local humanoid = character and character:FindFirstChildOfClass("Humanoid")
	local animator = humanoid and humanoid:FindFirstChildOfClass("Animator")
	if animator then
		local animation = Instance.new("Animation")
		animation.AnimationId = SWING_ANIMATION
		animator:LoadAnimation(animation):Play()
	end
	Remotes.SwingRequest:FireServer()
end

UserInputService.InputBegan:Connect(function(input, processed)
	if not processed and input.UserInputType == Enum.UserInputType.MouseButton1 then
		swing()
	end
end)

Remotes.HitConfirmed.OnClientEvent:Connect(function(_attacker: Player, _target: Model)
	-- nothing happens on a hit yet
end)
