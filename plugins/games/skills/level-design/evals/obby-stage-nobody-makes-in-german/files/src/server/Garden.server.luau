--!strict
-- The garden next to stage 3, placed by hand. Please leave it where it is.
local spots = { Vector3.new(9, 22, -30), Vector3.new(11, 22, -33), Vector3.new(9, 22, -36) }

for index, spot in spots do
	local flower = Instance.new("Part")
	flower.Name = `Flower{index}`
	flower.Shape = Enum.PartType.Ball
	flower.Size = Vector3.new(2, 2, 2)
	flower.Anchored = true
	flower.CFrame = CFrame.new(spot)
	flower.Parent = workspace
end
