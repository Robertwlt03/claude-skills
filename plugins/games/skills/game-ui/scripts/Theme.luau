--!strict
-- One small table of colors, text sizes, spacing and times for the whole interface. The colors
-- are placeholders: put in the game's own, then run the tests, which measure every pair.
--
-- Start:  require it on the client; label.TextColor3 = Theme.Colors.Text
-- Needs:  nothing but the engine.

local Theme = {}

Theme.Colors = {
	Surface = Color3.fromRGB(28, 32, 44), -- windows and HUD plates
	Raised = Color3.fromRGB(46, 52, 70), -- cards, secondary buttons
	RaisedHover = Color3.fromRGB(58, 65, 86),
	Text = Color3.fromRGB(244, 246, 250),
	Muted = Color3.fromRGB(186, 193, 210), -- hints; never the only place a price stands
	Action = Color3.fromRGB(255, 203, 84), -- the one main button of a window
	ActionHover = Color3.fromRGB(255, 219, 130),
	OnAction = Color3.fromRGB(32, 26, 10), -- text on Action
	Danger = Color3.fromRGB(178, 40, 52),
	OnDanger = Color3.fromRGB(255, 255, 255),
	Focus = Color3.fromRGB(120, 200, 255), -- ring for gamepad and keyboard
}

-- Text color and the ground it stands on. Add a pair here when you use a new one.
Theme.Pairs = {
	{ "Text", "Surface" },
	{ "Text", "Raised" },
	{ "Text", "RaisedHover" },
	{ "Muted", "Surface" },
	{ "Muted", "Raised" },
	{ "OnAction", "Action" },
	{ "OnAction", "ActionHover" },
	{ "OnDanger", "Danger" },
}

Theme.Text = { Small = 14, Body = 16, Title = 22, Number = 20 }
Theme.Space = { XS = 4, S = 8, M = 12, L = 16, XL = 24 }
Theme.Target = 48 -- edge of a button in points; the floor is 44 after every scale
Theme.Seconds = { Feedback = 0.1, Open = 0.2, Close = 0.14 }

-- The one UIScale of the interface. Authored for a screen 720 points high. It never shrinks the
-- smallest text under 12 or a button under 44, so a small phone needs fewer elements instead.
-- `view` is "pc" or "tv" for a screen that is not held in the hand: there the smallest text is 18
-- or 26 points on a short side of 1080, and in proportion on any other.
function Theme.scaleFor(shortSide: number, playerChoice: number?, view: string?): number
	local perScreen = if view == "tv" then 26 elseif view == "pc" then 18 else 0
	local text = math.max(12, perScreen * shortSide / 1080)
	local lowest = math.max(text / Theme.Text.Small, 44 / Theme.Target)
	return math.clamp(shortSide / 720 * (playerChoice or 1), lowest, math.max(2, lowest))
end

-- Seconds for a tween: nothing moves when the player asked for reduced motion.
function Theme.seconds(name: string, reducedMotion: boolean): number
	return if reducedMotion then 0 else (Theme.Seconds :: { [string]: number })[name]
end

return Theme
