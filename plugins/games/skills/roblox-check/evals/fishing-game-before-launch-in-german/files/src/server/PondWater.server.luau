--!strict
-- Water ripple pack
local RunService = game:GetService("RunService")
local ripples = require(4815162342)

ripples.attach(workspace.Pond)

RunService.Heartbeat:Connect(function()
	for _, part in workspace:GetDescendants() do
		if part:GetAttribute("Floats") then
			part.CFrame *= CFrame.new(0, math.sin(os.clock()) * 0.01, 0)
		end
	end
end)
