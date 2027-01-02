--!strict
local AnalyticsService = game:GetService("AnalyticsService")
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")

-- The place in the list is the step number in the dashboard: append, never reorder.
-- After CanPlay come the game's own: first use of the main action, first success, first reward.
local STEPS = { "Joined", "CanPlay" }

local reached: { [Player]: { [string]: boolean } } = {}

local Onboarding = {}

-- Call it where the server has just done the thing, after every check.
function Onboarding.reached(player: Player, step: string)
	local number = table.find(STEPS, step)
	if not number then
		warn(`unknown onboarding step: {step}`)
		return
	end
	local steps = reached[player]
	if not steps or steps[step] then
		return
	end
	steps[step] = true
	if RunService:IsStudio() then
		print(`onboarding {number} {step}`) -- Studio sends no events, so show them
	else
		AnalyticsService:LogOnboardingFunnelStepEvent(player, number, step)
	end
end

-- Runs `start` once the player can see the game: after loading and after an ad.
function Onboarding.whenPresent(player: Player, start: () -> ())
	if player.Presence == Enum.PlayerPresence.Connected then
		start()
		return
	end
	local connection: RBXScriptConnection
	connection = player:GetPropertyChangedSignal("Presence"):Connect(function()
		if player.Presence == Enum.PlayerPresence.Connected then
			connection:Disconnect()
			start()
		end
	end)
end

local function join(player: Player)
	if reached[player] then
		return
	end
	reached[player] = {}
	Onboarding.reached(player, "Joined")
	Onboarding.whenPresent(player, function()
		Onboarding.reached(player, "CanPlay")
	end)
end

function Onboarding.start()
	Players.PlayerAdded:Connect(join)
	for _, player in Players:GetPlayers() do
		join(player)
	end
	Players.PlayerRemoving:Connect(function(player)
		reached[player] = nil
	end)
end

return Onboarding
