--!strict
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Remotes = ReplicatedStorage:WaitForChild("Remotes")
local gui = Players.LocalPlayer:WaitForChild("PlayerGui"):WaitForChild("RunOver")

-- The button is only visible when the run is over.
workspace:GetAttributeChangedSignal("Phase"):Connect(function()
	gui.Enabled = workspace:GetAttribute("Phase") == "Over"
end)

gui.PlayAgain.Activated:Connect(function()
	Remotes.PlayAgain:FireServer()
end)
