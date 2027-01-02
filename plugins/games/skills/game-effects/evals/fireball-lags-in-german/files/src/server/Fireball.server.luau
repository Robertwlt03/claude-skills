--!strict
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local Fireball = require(ReplicatedStorage.Shared.Fireball)

local cast = Instance.new("RemoteEvent")
cast.Name = "CastFireball"
cast.Parent = ReplicatedStorage
local last: { [Player]: number } = {}

local function emitter(parent: Instance, color: Color3, size: number, rate: number, life: number)
	local one = Instance.new("ParticleEmitter")
	one.Texture = "rbxasset://textures/particles/smoke_main.dds"
	one.Color = ColorSequence.new(color)
	one.Size = NumberSequence.new(size)
	one.Rate = rate
	one.Lifetime = NumberRange.new(life)
	one.Parent = parent
end

cast.OnServerEvent:Connect(function(player, direction)
	if typeof(direction) ~= "Vector3" or direction.Magnitude < 0.5 or direction ~= direction then
		return
	end
	if os.clock() - (last[player] or 0) < Fireball.Cooldown or not player.Character then
		return
	end
	last[player] = os.clock()
	local ball = Instance.new("Part")
	ball.Shape = Enum.PartType.Ball
	ball.Size = Vector3.one * 2
	ball.Anchored, ball.CanCollide = true, false
	ball.Color = Color3.fromRGB(255, 140, 30)
	ball.Position = player.Character:GetPivot().Position
	ball.Parent = workspace
	emitter(ball, Color3.fromRGB(255, 200, 80), 5, 800, 2)
	emitter(ball, Color3.fromRGB(255, 90, 20), 8, 600, 3)
	emitter(ball, Color3.fromRGB(60, 60, 60), 14, 500, 4)
	emitter(ball, Color3.fromRGB(255, 255, 255), 3, 900, 2)
	local way = 0
	local connection
	connection = RunService.Heartbeat:Connect(function(dt)
		local step = direction.Unit * Fireball.Speed * dt
		local result = workspace:Raycast(ball.Position, step)
		ball.Position += step
		way += step.Magnitude
		local model = result and result.Instance:FindFirstAncestorOfClass("Model")
		local humanoid = model and model ~= player.Character and model:FindFirstChildOfClass("Humanoid")
		if humanoid then
			humanoid:TakeDamage(Fireball.Damage)
		end
		if humanoid or way > Fireball.Range then
			connection:Disconnect()
			ball:Destroy()
		end
	end)
end)
