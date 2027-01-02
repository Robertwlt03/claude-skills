--!strict
local Stages = require(game:GetService("ReplicatedStorage").Shared.Stages)

local folder = Instance.new("Folder")
folder.Name = "Obby"
folder.Parent = workspace

for _, stage in Stages do
	local part = Instance.new("Part")
	part.Name = `Stage{stage.Stage}`
	part.Anchored = true
	part.Size = stage.Size
	part.CFrame = CFrame.new(stage.Top - Vector3.new(0, stage.Size.Y / 2, 0))
	part.Parent = folder
end
