--!strict
-- The player's settings on this device. Effects ask here before they shake, flash or stop time.
local GuiService = game:GetService("GuiService")

local Remotes = require("@game/ReplicatedStorage/Shared/Remotes")
local Settings = require("@game/ReplicatedStorage/Shared/Settings")

local SEND_AFTER_SECONDS = 1

local current = Settings.defaults()
local listeners: { (Settings.Settings) -> () } = {}
local changes = 0
local hasUnsent = false

local Preferences = {}

function Preferences.get(): Settings.Settings
	return current
end

-- Calls `listener` now and after every change.
function Preferences.onChange(listener: (Settings.Settings) -> ())
	table.insert(listeners, listener)
	listener(current)
end

local function tell()
	for _, listener in listeners do
		listener(current)
	end
end

-- Many clicks in a row become one message, because the server takes only a few a second.
function Preferences.set(key: string, value: unknown)
	current = Settings.clean({ [key] = value }, current)
	tell()
	changes += 1
	hasUnsent = true
	local mine = changes
	task.delay(SEND_AFTER_SECONDS, function()
		if mine == changes then
			hasUnsent = false
			Remotes.Settings:FireServer(current)
		end
	end)
end

-- True when the game or the player's Roblox settings ask for less motion.
function Preferences.hasReducedMotion(): boolean
	return current.reducedMotion or GuiService.ReducedMotionEnabled
end

-- Camera shake is motion, so Reduce Motion wins over the switch.
function Preferences.canShake(): boolean
	return current.shake and not Preferences.hasReducedMotion()
end

function Preferences.start()
	Remotes.Settings.OnClientEvent:Connect(function(saved: unknown)
		-- What the player has just changed is newer than what was saved.
		if not hasUnsent then
			current = Settings.clean(saved, current)
			tell()
		end
	end)
end

return Preferences
