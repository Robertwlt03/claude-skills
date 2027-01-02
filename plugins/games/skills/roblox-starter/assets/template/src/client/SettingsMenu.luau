--!strict
-- A plain settings menu that works with mouse, touch and gamepad. Give it the game's look later:
-- colors and sizes stand in LOOK, and the rows come from ROWS.
local Settings = require("@game/ReplicatedStorage/Shared/Settings")

local LOOK = {
	panel = Color3.fromRGB(28, 30, 38),
	button = Color3.fromRGB(62, 68, 88),
	text = Color3.fromRGB(255, 255, 255),
	textSize = 18,
	buttonSize = UDim2.fromOffset(48, 48), -- large enough for a thumb
}

type Row = { key: string, label: string, step: number? }

-- A row with a step is a number with minus and plus, one without is a switch.
local ROWS: { Row } = {
	{ key = "volumeMaster", label = "Volume", step = 0.1 },
	{ key = "volumeMusic", label = "Music", step = 0.1 },
	{ key = "volumeEffects", label = "Effects", step = 0.1 },
	{ key = "textSize", label = "Text size", step = 0.25 },
	{ key = "shake", label = "Camera shake" },
	{ key = "flashes", label = "Flashes" },
	{ key = "hitStop", label = "Hit stop" },
	{ key = "reducedMotion", label = "Less motion" },
}

-- A TextLabel or a TextButton. The type check cannot write to a union of the two.
type Text = any

export type Button = { button: TextButton, key: string, step: number? }
export type Menu = {
	gui: ScreenGui,
	panel: ScrollingFrame,
	toggle: TextButton,
	buttons: { Button },
	values: { [string]: TextLabel },
	texts: { Text },
}

local SettingsMenu = {}

local function style(text: Text, words: string, parent: Instance)
	text.Text = words
	text.TextColor3 = LOOK.text
	text.TextSize = LOOK.textSize
	text.Parent = parent
end

local function addButton(menu: Menu, words: string, parent: Instance): TextButton
	local button = Instance.new("TextButton")
	button.BackgroundColor3 = LOOK.button
	button.Size = LOOK.buttonSize
	button.AutomaticSize = Enum.AutomaticSize.X
	style(button, words, parent)
	table.insert(menu.texts, button)
	return button
end

local function addLabel(menu: Menu, words: string, width: number, parent: Instance): TextLabel
	local label = Instance.new("TextLabel")
	label.BackgroundTransparency = 1
	label.Size = UDim2.fromOffset(width, LOOK.buttonSize.Y.Offset)
	label.AutomaticSize = Enum.AutomaticSize.XY
	style(label, words, parent)
	table.insert(menu.texts, label)
	return label
end

local function addList(parent: Instance, direction: Enum.FillDirection)
	local list = Instance.new("UIListLayout")
	list.FillDirection = direction
	list.SortOrder = Enum.SortOrder.LayoutOrder
	list.Padding = UDim.new(0, 8)
	list.Parent = parent
end

local function addRow(menu: Menu, row: Row, order: number)
	local frame = Instance.new("Frame")
	frame.Name = row.key
	frame.LayoutOrder = order
	frame.BackgroundTransparency = 1
	frame.AutomaticSize = Enum.AutomaticSize.XY
	frame.Parent = menu.panel
	addList(frame, Enum.FillDirection.Horizontal)
	addLabel(menu, row.label, 140, frame)
	local step = row.step
	if step then
		local less = addButton(menu, "-", frame)
		table.insert(menu.buttons, { button = less, key = row.key, step = -step })
	end
	menu.values[row.key] = addLabel(menu, "", 56, frame)
	local more = addButton(menu, if step then "+" else "Change", frame)
	table.insert(menu.buttons, { button = more, key = row.key, step = step })
end

-- Builds everything without a parent, so a test can look at it outside the game.
function SettingsMenu.build(): Menu
	local gui = Instance.new("ScreenGui")
	gui.Name = "SettingsMenu"
	gui.ResetOnSpawn = false
	gui.ScreenInsets = Enum.ScreenInsets.CoreUISafeInsets

	local panel = Instance.new("ScrollingFrame")
	panel.Name = "Panel"
	panel.Visible = false
	panel.AnchorPoint = Vector2.new(0.5, 0.5)
	panel.Position = UDim2.fromScale(0.5, 0.5)
	panel.Size = UDim2.fromScale(0.9, 0.8)
	panel.CanvasSize = UDim2.new()
	panel.AutomaticCanvasSize = Enum.AutomaticSize.XY
	panel.BackgroundColor3 = LOOK.panel
	panel.Parent = gui
	addList(panel, Enum.FillDirection.Vertical)
	local widest = Instance.new("UISizeConstraint")
	widest.MaxSize = Vector2.new(440, 560)
	widest.Parent = panel

	local menu: Menu =
		{ gui = gui, panel = panel, toggle = nil :: any, buttons = {}, values = {}, texts = {} }
	menu.toggle = addButton(menu, "Settings", gui)
	menu.toggle.Name = "Toggle"
	for order, row in ROWS do
		addRow(menu, row, order)
	end
	return menu
end

local function words(value: unknown): string
	if type(value) == "number" then
		return `{math.round(value * 100)} %`
	end
	return if value then "On" else "Off"
end

function SettingsMenu.show(menu: Menu, settings: Settings.Settings)
	for key, label in menu.values do
		label.Text = words((settings :: any)[key])
	end
	for _, text in menu.texts do
		text.TextSize = LOOK.textSize * settings.textSize
	end
end

-- The value after a press on `button`. Limits are the job of Settings.clean.
function SettingsMenu.pressed(button: Button, settings: Settings.Settings): number | boolean
	local value = (settings :: any)[button.key]
	local step = button.step
	if step then
		return math.round((value + step) * 100) / 100 -- no 0.30000000000000004
	end
	return not value
end

return SettingsMenu
