--!strict
local Players = game:GetService("Players")
local ServerStorage = game:GetService("ServerStorage")

task.wait(3)
local template = ServerStorage:WaitForChild("Plot")
local nextSlot = 0

Players.PlayerAdded:Connect(function(player)
	local plot = template:Clone()
	plot.Name = player.Name
	plot:PivotTo(CFrame.new(nextSlot * 60, 0, 0))
	nextSlot += 1
	plot.Parent = workspace.Plots
end)

Players.PlayerRemoving:Connect(function(player)
	local plot = workspace.Plots:FindFirstChild(player.Name)
	if plot then
		plot:Destroy()
	end
end)
