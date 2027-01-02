--!strict
-- A button that runs its action once per press, however fast it is tapped, and always shows
-- which state it is in: rest, hover, pressed, loading, slow or disabled.
--
-- Start:  Button.attach(guiButton, action, look), or Button.new(action, show) for your own look
-- Needs:  the `task` library. The server still checks every request: this protects the player
--         from a double tap, not the game from a cheater.

local Button = {}
Button.__index = Button

export type State = "rest" | "hover" | "pressed" | "loading" | "slow" | "disabled"
export type Look = (state: State, reason: string?) -> ...any

-- Starting values: a second tap within GAP is a slip; after SLOW the text should say that it
-- takes longer. It never says "failed": the answer may still come.
Button.GAP = 0.3
Button.SLOW = 15

type Fields = {
	action: () -> ...any,
	show: Look,
	running: boolean,
	runs: number,
	reason: string?, -- set while disabled
	pointer: State, -- rest, hover or pressed
}
export type Button = typeof(setmetatable({} :: Fields, Button))

-- On its own thread: a look that throws or waits must not leave the button locked.
local function draw(self: Button, state: State, reason: string?)
	task.spawn(function()
		local ok, problem = pcall(self.show, state, reason)
		if not ok then
			warn(`button look failed: {problem}`)
		end
	end)
end

function Button.new(action: () -> ...any, show: Look): Button
	local self = setmetatable(
		{
			action = action,
			show = show,
			running = false,
			runs = 0,
			reason = nil,
			pointer = "rest",
		} :: Fields,
		Button
	)
	draw(self, "rest")
	return self
end

local function refresh(self: Button)
	if self.running then
		return
	end
	if self.reason then
		draw(self, "disabled", self.reason)
	else
		draw(self, self.pointer)
	end
end

-- Runs the action unless the button is disabled or still at it. The action may yield, for
-- example in a RemoteFunction. Returns whether it ran.
function Button.press(self: Button): boolean
	if self.running or self.reason then
		return false
	end
	self.running = true
	draw(self, "loading")
	self.runs += 1
	local run = self.runs
	task.delay(Button.SLOW, function()
		if self.running and self.runs == run then
			draw(self, "slow")
		end
	end)
	task.spawn(function()
		local ok, problem = pcall(self.action)
		if not ok then
			warn(`button action failed: {problem}`)
		end
		task.wait(Button.GAP)
		self.running = false
		refresh(self)
	end)
	return true
end

-- Give a reason the player can act on ("50 coins missing"), or nil to enable it again.
function Button.disable(self: Button, reason: string?)
	self.reason = reason
	refresh(self)
end

function Button.point(self: Button, pointer: State)
	self.pointer = pointer
	refresh(self)
end

-- Connects a GuiButton. `look` changes colors and text only: when the button itself shrinks on
-- press, its edge moves away from the finger, and the tap is lost.
function Button.attach(guiButton: GuiButton, action: () -> ...any, look: Look): Button
	local self = Button.new(action, look)
	guiButton.AutoButtonColor = false
	guiButton.Activated:Connect(function()
		self:press()
	end)
	guiButton:GetPropertyChangedSignal("GuiState"):Connect(function()
		local state = guiButton.GuiState
		self:point(
			if state == Enum.GuiState.Press
				then "pressed"
				elseif state == Enum.GuiState.Hover then "hover"
				else "rest"
		)
	end)
	return self
end

return Button
