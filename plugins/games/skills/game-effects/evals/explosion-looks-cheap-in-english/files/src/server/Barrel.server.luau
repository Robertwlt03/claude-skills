--!strict
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Barrel = require(ReplicatedStorage.Shared.Barrel)

local exploded = Instance.new("RemoteEvent")
exploded.Name = "BarrelExploded"
exploded.Parent = ReplicatedStorage

local function explode(barrel: BasePart)
	local point = barrel.Position
	barrel:Destroy()
	for _, model in workspace.Enemies:GetChildren() do
		local humanoid = model:FindFirstChildOfClass("Humanoid")
		if humanoid and (model:GetPivot().Position - point).Magnitude <= Barrel.Radius then
			humanoid:TakeDamage(Barrel.Damage)
		end
	end
	exploded:FireAllClients(point)
end

for _, barrel in workspace.Barrels:GetChildren() do
	barrel:GetAttributeChangedSignal("Hit"):Once(function()
		explode(barrel)
	end)
end
