--!strict
local Players = game:GetService("Players")

local DOWN_TIME = 2.5

local function setLimp(character: Model, limp: boolean)
	for _, joint in character:GetDescendants() do
		if joint:IsA("AnimationConstraint") and joint.Name ~= "Root" then
			joint.Enabled = not limp
		end
	end
	character:SetAttribute("Down", limp)
end

local function watch(character: Model)
	character:GetAttributeChangedSignal("LastHit"):Connect(function()
		if character:GetAttribute("Down") then
			return
		end
		setLimp(character, true)
		task.wait(DOWN_TIME)
		if character.Parent then
			setLimp(character, false)
		end
	end)
end

local function added(player: Player)
	player.CharacterAdded:Connect(watch)
	if player.Character then
		watch(player.Character)
	end
end

Players.PlayerAdded:Connect(added)
for _, player in Players:GetPlayers() do
	added(player)
end
