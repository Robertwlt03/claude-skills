-- Decides sword hits on the server and applies damage.
local Players = game:GetService("Players")
local Remotes = require(game:GetService("ReplicatedStorage").Shared.Remotes)

local DAMAGE = 20
local RANGE = 6
local COOLDOWN = 0.5
local lastSwing = {}

Remotes.SwingRequest.OnServerEvent:Connect(function(player: Player)
	local now = os.clock()
	if now - (lastSwing[player] or 0) < COOLDOWN then
		return
	end
	lastSwing[player] = now
	local root = player.Character and player.Character:FindFirstChild("HumanoidRootPart")
	if not root then
		return
	end
	for _, other in Players:GetPlayers() do
		local target = other ~= player and other.Character
		local targetRoot = target and target:FindFirstChild("HumanoidRootPart")
		local humanoid = target and target:FindFirstChildOfClass("Humanoid")
		if targetRoot and humanoid and (targetRoot.Position - root.Position).Magnitude <= RANGE then
			humanoid:TakeDamage(DAMAGE)
			Remotes.HitConfirmed:FireAllClients(player, target)
		end
	end
end)

Players.PlayerRemoving:Connect(function(player)
	lastSwing[player] = nil
end)
