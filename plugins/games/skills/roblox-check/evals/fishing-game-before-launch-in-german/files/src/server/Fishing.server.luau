--!strict
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local PlayerData = require(script.Parent.PlayerData)
local Remotes = ReplicatedStorage.Remotes

local HARPOON_DAMAGE = 25
local NET_REACH = 14
local NET_COOLDOWN = 0.5
local lastScoop: { [Player]: number } = setmetatable({}, { __mode = "k" }) :: any

local function reward(player: Player, fish: Model)
	local profile = PlayerData.get(player)
	if profile then
		profile.Coins += fish:GetAttribute("Value") or 0
		player:SetAttribute("Coins", profile.Coins)
	end
	fish:Destroy()
end

Remotes.HitFish.OnServerEvent:Connect(function(player, fish)
	local humanoid = fish:FindFirstChildOfClass("Humanoid")
	if humanoid then
		humanoid:TakeDamage(HARPOON_DAMAGE)
		if humanoid.Health <= 0 then
			reward(player, fish)
		end
	end
end)

Remotes.ScoopFish.OnServerEvent:Connect(function(player, fish)
	local now = os.clock()
	if now - (lastScoop[player] or 0) < NET_COOLDOWN then
		return
	end
	lastScoop[player] = now
	if typeof(fish) ~= "Instance" or not fish:IsDescendantOf(workspace.Fish) then
		return
	end
	local character = player.Character
	if not character or not fish:IsA("Model") then
		return
	end
	if (character:GetPivot().Position - fish:GetPivot().Position).Magnitude > NET_REACH then
		return
	end
	local humanoid = fish:FindFirstChildOfClass("Humanoid")
	if humanoid then
		humanoid:TakeDamage(humanoid.MaxHealth)
		reward(player, fish)
	end
end)
