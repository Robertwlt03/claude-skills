--!strict
local GuiService = game:GetService("GuiService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local UserInputService = game:GetService("UserInputService")

-- `require` does not wait for what is still on its way to this device.
ReplicatedStorage:WaitForChild("Shared")
local Mixer = require("./Mixer")
local Preferences = require("./Preferences")
local SettingsMenu = require("./SettingsMenu")

local player = Players.LocalPlayer
local menu = SettingsMenu.build()
menu.gui.Parent = player:WaitForChild("PlayerGui")

for _, entry in menu.buttons do
	entry.button.Activated:Connect(function()
		Preferences.set(entry.key, SettingsMenu.pressed(entry, Preferences.get()))
	end)
end

-- One action for the key, the gamepad and the button on the screen.
local toggle = ReplicatedStorage:WaitForChild("Inputs")
	:WaitForChild("MenuContext")
	:WaitForChild("ToggleSettings") :: InputAction
local onScreen = toggle:WaitForChild("Touch") :: InputBinding
onScreen.UIButton = menu.toggle
toggle.Pressed:Connect(function()
	menu.panel.Visible = not menu.panel.Visible
	local hasGamepad = UserInputService.PreferredInput == Enum.PreferredInput.Gamepad
	if menu.panel.Visible and hasGamepad then
		GuiService:Select(menu.panel) -- without a selected button a gamepad cannot press any
	end
end)

Mixer.start()
Preferences.onChange(Mixer.apply)
Preferences.onChange(function(settings)
	SettingsMenu.show(menu, settings)
end)
Preferences.start()
