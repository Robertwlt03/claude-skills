--!strict
local Debris = game:GetService("Debris")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local GLOW = "rbxasset://textures/particles/sparkles_main.dds"

ReplicatedStorage:WaitForChild("BarrelExploded").OnClientEvent:Connect(function(point: Vector3)
	local part = Instance.new("Part")
	part.Anchored, part.CanCollide, part.Transparency = true, false, 1
	part.Position = point
	part.Parent = workspace
	for _ = 1, 5 do
		local emitter = Instance.new("ParticleEmitter")
		emitter.Texture = GLOW
		emitter.Color = ColorSequence.new(Color3.new(1, 1, 0.9))
		emitter.LightEmission = 1
		emitter.Size = NumberSequence.new(12)
		emitter.Lifetime = NumberRange.new(1)
		emitter.Speed = NumberRange.new(10)
		emitter.SpreadAngle = Vector2.new(180, 180)
		emitter.Enabled = false
		emitter.Parent = part
		emitter:Emit(40)
	end
	Debris:AddItem(part, 5)
end)
