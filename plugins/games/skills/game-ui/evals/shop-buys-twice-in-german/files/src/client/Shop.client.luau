-- The shop. The ScreenGui "Shop" is built in Studio: Open (button on the HUD side), Window with
-- Close and one button per item in Window.Items, named after the item.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local gui = Players.LocalPlayer:WaitForChild("PlayerGui"):WaitForChild("Shop")
local window = gui:WaitForChild("Window")

gui:WaitForChild("Open").Activated:Connect(function()
	window.Visible = true
end)

window:WaitForChild("Close").Activated:Connect(function()
	window.Visible = false
end)

for _, button in window:WaitForChild("Items"):GetChildren() do
	if button:IsA("TextButton") then
		button.Activated:Connect(function()
			local text = button.Text
			button.Text = "..."
			local ok = ReplicatedStorage.Buy:InvokeServer(button.Name)
			button.Text = if ok then "Gekauft" else "Zu teuer"
			task.wait(1)
			button.Text = text
		end)
	end
end
