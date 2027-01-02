--!strict
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")

local Animations = require(ReplicatedStorage.Shared.Animations)

local character = script.Parent
local humanoid = character:WaitForChild("Humanoid") :: Humanoid
local animator = humanoid:WaitForChild("Animator") :: Animator
local root = character:WaitForChild("HumanoidRootPart") :: BasePart
local hitbox = character:WaitForChild("Hitbox") :: BasePart

local runAnimation = Instance.new("Animation")
runAnimation.AnimationId = Animations.Run
local run = animator:LoadAnimation(runAnimation)
run.Priority = Enum.AnimationPriority.Movement
run.Looped = true

RunService.Heartbeat:Connect(function()
	local velocity = root.AssemblyLinearVelocity
	local speed = Vector3.new(velocity.X, 0, velocity.Z).Magnitude
	if speed < 0.5 then
		run:Stop(0.15)
		return
	end
	if not run.IsPlaying then
		run:Play(0.15)
	end
	-- keeps the legs from looking silly
	run:AdjustSpeed(math.clamp(speed / Animations.RunMadeFor, 0.5, 1.2))
end)

local function attack()
	local animation = Instance.new("Animation")
	animation.AnimationId = Animations.Attack
	local track = animator:LoadAnimation(animation)
	track:GetMarkerReachedSignal("HitStart"):Connect(function()
		hitbox.CanTouch = true
	end)
	track:GetMarkerReachedSignal("HitEnd"):Connect(function()
		hitbox.CanTouch = false
	end)
	track:Play()
end

UserInputService.InputBegan:Connect(function(input, processed)
	if processed then
		return
	end
	if input.UserInputType == Enum.UserInputType.MouseButton1 then
		attack()
	elseif input.KeyCode == Enum.KeyCode.LeftShift then
		humanoid.WalkSpeed = Animations.SprintSpeed
	end
end)

UserInputService.InputEnded:Connect(function(input)
	if input.KeyCode == Enum.KeyCode.LeftShift then
		humanoid.WalkSpeed = 16
	end
end)
