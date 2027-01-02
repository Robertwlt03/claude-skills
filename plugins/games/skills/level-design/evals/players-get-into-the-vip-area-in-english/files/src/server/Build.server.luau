--!strict
local Map = require(game:GetService("ReplicatedStorage").Shared.Map)

local folder = Instance.new("Folder")
folder.Name = "Map"
folder.Parent = workspace

for _, piece in Map do
	local part = Instance.new("Part")
	part.Name = piece.Name
	part.Anchored = true
	part.Size = piece.Size
	part.CFrame = CFrame.new(piece.Top - Vector3.new(0, piece.Size.Y / 2, 0))
	part.Parent = folder
end
