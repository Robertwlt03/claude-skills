--!strict
-- Flies the camera to the boss gate.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TweenService = game:GetService("TweenService")

local POINTS = {
	CFrame.lookAt(Vector3.new(0, 12, 60), Vector3.new(0, 8, 0)),
	CFrame.lookAt(Vector3.new(20, 14, 45), Vector3.new(0, 8, 0)),
	CFrame.lookAt(Vector3.new(24, 16, 12), Vector3.new(0, 8, 0)),
	CFrame.lookAt(Vector3.new(0, 10, 18), Vector3.new(0, 8, 0)),
}

ReplicatedStorage.StartScene.OnClientEvent:Connect(function()
	local camera = workspace.CurrentCamera
	local character = Players.LocalPlayer.Character or Players.LocalPlayer.CharacterAdded:Wait()
	local humanoid = character:WaitForChild("Humanoid") :: Humanoid
	humanoid.WalkSpeed = 0
	camera.CameraType = Enum.CameraType.Scriptable
	for _, point in POINTS do
		TweenService:Create(camera, TweenInfo.new(1.5), { CFrame = point }):Play()
		task.wait(1.5)
	end
	ReplicatedStorage.SceneDone:FireServer()
	camera.CameraType = Enum.CameraType.Custom
	humanoid.WalkSpeed = 16
end)
