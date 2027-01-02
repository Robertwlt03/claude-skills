--!strict
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")

local BLEND = 0.5
local player = Players.LocalPlayer

local function lyingPose(character: Model): { [AnimationConstraint]: CFrame }
	local pose = {}
	for _, joint in character:GetDescendants() do
		if joint:IsA("AnimationConstraint") and joint.Attachment0 and joint.Attachment1 then
			pose[joint] = joint.Attachment0.WorldCFrame:ToObjectSpace(joint.Attachment1.WorldCFrame)
		end
	end
	return pose
end

local function standUp(character: Model)
	local pose, start = lyingPose(character), os.clock()
	local connection: RBXScriptConnection
	connection = RunService.PreSimulation:Connect(function()
		local share = math.min((os.clock() - start) / BLEND, 1)
		for joint, lying in pose do
			joint.Transform = lying:Lerp(joint.Transform, share)
		end
		if share == 1 then
			connection:Disconnect()
		end
	end)
end

local function watch(character: Model)
	character:GetAttributeChangedSignal("Down"):Connect(function()
		if not character:GetAttribute("Down") then
			standUp(character)
		end
	end)
end

player.CharacterAdded:Connect(watch)
if player.Character then
	watch(player.Character)
end
