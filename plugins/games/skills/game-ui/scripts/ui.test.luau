--!nocheck
-- Tests the six modules outside Studio. UiCheck runs the cases it shares with ui-check.mjs, and
-- reads stand-ins for the engine's objects, because Lune draws nothing.
--
-- Start:  lune run ui.test.luau   (from this folder; exit 1 when a test fails)
-- Needs:  Lune 0.11 or later. Reads the files beside it, writes nothing.

local fs = require("@lune/fs")
local luau = require("@lune/luau")
local process = require("@lune/process")
local roblox = require("@lune/roblox")
local serde = require("@lune/serde")
local task = require("@lune/task")

local failed = 0

local function test(name, got, want)
	local good = got == want
	if not good then
		failed += 1
	end
	print(
		`{if good then "ok  " else "FAIL"} {name}{if good then "" else ` (got {got}, want {want})`}`
	)
end

local warned = {}
local services = {}
-- Enum.TextXAlignment.Left becomes the text "TextXAlignment.Left": enough to compare.
local FakeEnum = setmetatable({}, {
	__index = function(_, kind)
		return setmetatable({}, {
			__index = function(_, item)
				return `{kind}.{item}`
			end,
		})
	end,
})
local make = {} -- what Instance.new returns, set by the stage test
local env = {
	Color3 = roblox.Color3,
	UDim2 = roblox.UDim2,
	Vector2 = roblox.Vector2,
	Enum = FakeEnum,
	Instance = {
		new = function(class)
			return make.new(class)
		end,
	},
	game = {
		GetService = function(_, name)
			return services[name]
		end,
	},
	print = function() end,
	warn = function(text)
		table.insert(warned, text)
	end,
	task = task,
}

local function load(name)
	return luau.load(fs.readFile(`{name}.luau`), { debugName = name, environment = env })()
end

local NumberFormat, Theme = load("NumberFormat"), load("Theme")
local Windows, Button, UiCheck = load("Windows"), load("Button"), load("UiCheck")

-- NumberFormat ----------------------------------------------------------------------------------

for n, want in
	{
		[0] = "0",
		[7.9] = "7",
		[999] = "999",
		[1000] = "1K",
		[1500] = "1.5K",
		[1050] = "1.05K",
		[12345] = "12.3K",
		[999950] = "999K",
		[1150000] = "1.15M",
		[160000000] = "160M",
		[1234567890] = "1.23B",
		[-1500] = "-1.5K",
		[-0.5] = "0",
		[1e18] = "1Qi",
		[2.5e21] = "2.50e+21",
		[math.huge] = "?",
	}
do
	test(`short {n}`, NumberFormat.short(n), want)
end
test("short, no number", NumberFormat.short(0 / 0), "?")
test("short, German", NumberFormat.short(1234567890, "de-de"), "1,23 Mrd.")
test("short, unknown language", NumberFormat.short(1500, "xx"), "1.5K")
test("German in capitals", NumberFormat.short(1234567890, "DE-de"), "1,23 Mrd.")
test("full", NumberFormat.full(1234567890), "1,234,567,890")
test("full, German", NumberFormat.full(1234567, "de"), "1.234.567")
test("full, three digits", NumberFormat.full(100), "100")
test("full, negative", NumberFormat.full(-1234), "-1,234")

-- Theme -----------------------------------------------------------------------------------------

local function plain(color)
	return { r = color.R * 255, g = color.G * 255, b = color.B * 255 }
end
for _, pair in Theme.Pairs do
	local ratio = UiCheck.contrast(plain(Theme.Colors[pair[1]]), plain(Theme.Colors[pair[2]]))
	test(`{pair[1]} on {pair[2]} is {string.format("%.1f", ratio)} : 1`, ratio >= 4.5, true)
end
for _, side in { 317, 375, 600, 1080, 2160 } do
	local scale = Theme.scaleFor(side, 0.8)
	test(`text on a short side of {side}`, Theme.Text.Small * scale >= 12 - 1e-6, true)
	test(`target on a short side of {side}`, Theme.Target * scale >= 44 - 1e-6, true)
end
for view, perScreen in { pc = 18, tv = 26 } do
	for _, side in { 768, 1080, 2160 } do
		local drawn = Theme.Text.Small * Theme.scaleFor(side, 0.8, view)
		test(
			`{view}: text on a short side of {side}`,
			drawn >= perScreen * side / 1080 - 1e-6,
			true
		)
	end
end
test("the player's choice counts", Theme.scaleFor(1080, 1.2) > Theme.scaleFor(1080), true)
test("motion", Theme.seconds("Open", false), 0.2)
test("reduced motion", Theme.seconds("Open", true), 0)

-- Windows ---------------------------------------------------------------------------------------

local function desk()
	local now, focus, log = 0, "HudShop", {}
	local windows = Windows.new({
		open = function(name)
			table.insert(log, `+{name}`)
			focus = `{name}First`
		end,
		close = function(name)
			table.insert(log, `-{name}`)
		end,
		getFocus = function()
			return focus
		end,
		setFocus = function(target)
			focus = target
		end,
		clock = function()
			return now
		end,
	})
	return {
		windows = windows,
		log = function()
			return table.concat(log, " ")
		end,
		focus = function()
			return focus
		end,
		pass = function(seconds)
			now += seconds
			windows:update()
		end,
	}
end

local d = desk()
test("a window opens", d.windows:open("Shop"), "open")
test("a second one waits", d.windows:open("Bag"), "waiting")
test("the same one twice is one", d.windows:open("Shop"), "open")
test("the same one waits once", d.windows:open("Bag"), "waiting")
test("only one is open", d.log(), "+Shop")
test("closing the top one", d.windows:closeTop(), true)
test("the next one follows", d.log(), "+Shop -Shop +Bag")
d.windows:closeTop()
test("focus is back on the HUD", d.focus(), "HudShop")
test("nothing left to close", d.windows:closeTop(), false)

d = desk()
d.windows:open("Shop")
test("a dialog lies on its window", d.windows:open("Sure", { over = "Shop" }), "open")
test("focus is in the dialog", d.focus(), "SureFirst")
d.windows:closeTop()
test("focus is back in the window", d.focus(), "ShopFirst")
test("a dialog without its window", d.windows:open("Sell", { over = "Bag" }), "refused")
d.windows:open("Sure", { over = "Shop" })
d.windows:close("Shop")
test("a window takes its dialog along", d.log(), "+Shop +Sure -Sure +Sure -Sure -Shop")
test("focus after both", d.focus(), "HudShop")
test("a dialog on an empty screen", d.windows:open("Sure", { over = "Shop" }), "refused")

d = desk()
test("purchase without a press", d.windows:open("Buy", { kind = "purchase" }), "refused")
test("purchase after a press", d.windows:open("Buy", { kind = "purchase", pressed = true }), "open")
d.windows:setBusy("fight", true)
test("a fight takes the purchase away", d.log(), "+Buy -Buy")
test(
	"no purchase in a fight",
	d.windows:open("Buy", { kind = "purchase", pressed = true }),
	"refused"
)
d.windows:setBusy("fight", false)
d.windows:open("Shop")
test(
	"no purchase over a strange window",
	d.windows:open("Buy", { kind = "purchase", pressed = true }),
	"refused"
)
local buy = { kind = "purchase", pressed = true, over = "Shop" }
test("a purchase over its shop", d.windows:open("Buy", buy), "open")
d.windows:close("Shop")
test("a refused purchase never comes later", d.windows:top(), nil)

d = desk()
d.windows:setBusy("dead", true)
test("a popup waits while dead", d.windows:open("Daily", { kind = "popup" }), "waiting")
test("the player's own window does not", d.windows:open("Bag"), "open")
d.windows:close("Bag")
test("still waiting", d.windows:top(), nil)
d.windows:setBusy("dead", false, 8)
d.pass(7)
test("not in the quiet time", d.windows:top(), nil)
d.pass(2)
test("after the quiet time", d.windows:top(), "Daily")

d = desk()
d.windows:setBusy("fight", true)
d.windows:open("Daily", { kind = "popup" })
d.pass(21)
d.windows:setBusy("fight", false)
test("a stale popup is dropped", d.windows:top(), nil)
d.windows:open("Shop")
d.windows:open("News", { kind = "popup" })
d.windows:open("Bag")
d.pass(1)
test("nothing opens while one is open", d.windows:top(), "Shop")
d.windows:closeTop()
test("the player's window comes before the game's", d.windows:top(), "Bag")
d.windows:close("News")
d.windows:closeTop()
test("a closed one leaves the line", d.windows:top(), nil)

-- What the hooks do in the middle of it: ask again, open, close, throw, wait.
d = desk()
d.windows:setBusy("fight", true)
d.windows:open("Daily", { kind = "popup" })
test("the player asks for a waiting popup", d.windows:open("Daily"), "open")
d.windows:close("Daily")
test("and it does not come a second time", d.windows:top(), nil)
d.windows:setBusy("fight", false)
d.windows:open("Shop")
d.windows:open("Daily", { kind = "popup" })
test("the same behind an open window", d.windows:open("Daily"), "waiting")
d.windows:open("Daily", { kind = "popup" })
d.pass(21)
d.windows:close("Shop")
test("the player's wish is not dropped", d.windows:top(), "Daily")
d.windows:open("News", { kind = "popup" })
d.windows:open("News", { kind = "purchase", pressed = true })
d.windows:close("Daily")
test("a refused purchase leaves the popup in line", d.windows:top(), "News")

d = desk()
d.windows:open("Shop")
d.windows:open("Daily", { kind = "popup" })
d.pass(15)
d.windows:open("Daily", { kind = "popup" })
d.pass(6)
d.windows:close("Shop")
test("asking again does not keep a popup alive", d.windows:top(), nil)

d = desk()
d.windows:open("Shop")
d.windows:setBusy("fight", true)
test(
	"a dialog of the game waits",
	d.windows:open("Tip", { kind = "popup", over = "Shop" }),
	"waiting"
)
d.windows:setBusy("fight", false)
test("and comes on its own window", d.log(), "+Shop +Tip")
d.windows:close("Tip")
d.windows:setBusy("fight", true)
d.windows:open("Tip", { kind = "popup", over = "Shop" })
d.windows:close("Shop")
d.windows:setBusy("fight", false)
test("but never without it", d.windows:top(), nil)
d.windows:setBusy("dead", true)
d.windows:setBusy("dead", false, 8)
d.pass(7)
d.windows:setBusy("dead", false, 8)
d.pass(2)
d.windows:open("News", { kind = "popup" })
test("the quiet time is not prolonged", d.windows:top(), "News")

d = desk()
d.windows:open("Shop")
d.windows:setBusy("fight", true)
d.windows:open("Tip", { kind = "popup", over = "Shop" })
test("the player asks for the waiting dialog", d.windows:open("Tip", { over = "Shop" }), "open")
d.windows:close("Shop")
d.windows:setBusy("fight", false)
d.windows:open("Shop")
d.windows:update()
test("then it is no longer in line", d.windows:top(), "Shop")

-- `hooks` replaces single hooks of a desk.
local function deskWith(hooks)
	local desk = desk()
	for name, hook in hooks do
		local old = desk.windows.hooks[name]
		desk.windows.hooks[name] = function(...)
			old(...)
			return hook(desk.windows, ...)
		end
	end
	return desk
end

d = deskWith({
	close = function(windows, name)
		if name == "Sure" then
			windows:open("Next")
		end
	end,
})
d.windows:open("Shop")
d.windows:open("Sure", { over = "Shop" })
d.windows:close("Shop")
test("a window opened by the close hook stays", d.windows:top(), "Next")
test("and is closed once, by the player", d.log(), "+Shop +Sure -Sure +Next -Shop")
test("its focus stays too", d.focus(), "NextFirst")
d.windows:closeTop()
test("focus goes back to the HUD", d.focus(), "HudShop")

d = deskWith({
	close = function(windows, name)
		if name == "Shop" then
			windows:open("Next")
		end
	end,
})
d.windows:open("Shop")
d.windows:close("Shop")
test("opened by the hook of the only window", d.log(), "+Shop -Shop +Next")

local function throws(which)
	return function(_, name)
		if name == which then
			error("no such window")
		end
	end
end
warned = {}
d = deskWith({ open = throws("Shop") })
local state, reason = d.windows:open("Shop")
test("a failed open hook is a refusal", state, "refused")
test("with its reason", string.find(reason, "no such window", 1, true) ~= nil, true)
test("half a window is closed again", d.log(), "+Shop -Shop")
test("focus is back", d.focus(), "HudShop")
test("the next one opens", d.windows:open("Bag"), "open")
d.windows:open("Shop")
d.windows:open("Map")
d.windows:close("Bag")
test("a failure in the line does not stop it", d.windows:top(), "Map")
test("each failure is reported", #warned, 2)

d = deskWith({ close = throws("Shop") })
d.windows:open("Shop")
d.windows:open("Bag")
d.windows:close("Shop")
test("a failed close hook does not stop the line", d.windows:top(), "Bag")

d = deskWith({
	open = function(windows, name)
		windows:close(name)
	end,
})
test("closed by its own open hook", d.windows:open("Shop"), "refused")
test("nothing is left", d.windows:top(), nil)

d = deskWith({
	open = function()
		task.wait(0.05)
	end,
})
task.spawn(function()
	d.windows:open("Shop")
end)
test("while the open hook waits, the window counts", d.windows:open("Bag"), "waiting")
d.windows:close("Shop")
task.wait(0.1)
test("closed while it opened", d.log(), "+Shop -Shop +Bag")
test("the late hook changes nothing", d.windows:top(), "Bag")
warned = {}

-- Button ----------------------------------------------------------------------------------------

Button.GAP, Button.SLOW = 0.03, 0.12
local shown, runs = {}, 0
local function look(state, reason)
	table.insert(shown, if reason then `{state}:{reason}` else state)
end
local button = Button.new(function()
	runs += 1
	task.wait(0.02)
end, look)
test("first tap", button:press(), true)
test("second tap", button:press(), false)
button:point("hover")
task.wait(0.03)
test("a tap in the gap", button:press(), false)
task.wait(0.06)
test("ran once", runs, 1)
test("a tap afterwards", button:press(), true)
task.wait(0.1)
test("states", table.concat(shown, " "), "rest loading hover loading hover")
button:disable("50 coins missing")
test("disabled", button:press(), false)
test("the reason is shown", shown[#shown], "disabled:50 coins missing")
button:disable(nil)
test("enabled again", shown[#shown], "hover")

shown = {}
local slow = Button.new(function()
	task.wait(0.2)
end, look)
slow:press()
task.wait(0.35)
test("a slow answer says so", table.concat(shown, " "), "rest loading slow rest")

local broken = Button.new(function()
	error("no server")
end, look)
broken:press()
task.wait(0.06)
test("an error is reported", #warned, 1)
test("and the button works again", broken:press(), true)

warned, runs = {}, 0
local ugly = Button.new(function()
	runs += 1
end, function()
	error("no label")
end)
ugly:press()
task.wait(0.06)
ugly:press()
test("a look that throws does not lock the button", runs, 2)
test("and is reported", #warned >= 4, true)
runs = 0
Button.new(function()
	runs += 1
end, function()
	task.wait(1)
end):press()
test("a look that waits does not hold the action back", runs, 1)

local signals = {}
local guiButton = {
	GuiState = "GuiState.Idle",
	Activated = {
		Connect = function(_, call)
			signals.tap = call
		end,
	},
	GetPropertyChangedSignal = function(_, name)
		return {
			Connect = function(_, call)
				signals[name] = call
			end,
		}
	end,
}
shown, runs = {}, 0
Button.attach(guiButton, function()
	runs += 1
end, look)
for _, state in { "Press", "Hover", "Idle" } do
	guiButton.GuiState = `GuiState.{state}`
	signals.GuiState()
end
signals.tap()
signals.tap()
test("attached states", table.concat(shown, " "), "rest pressed hover rest loading")
test("attached, two taps, one run", runs, 1)
test("own colors instead of the automatic ones", guiButton.AutoButtonColor, false)

-- UiCheck: the shared cases -----------------------------------------------------------------------

for _, case in serde.decode("json", fs.readFile("ui-cases.json")) do
	local report = UiCheck.check(case.items, case.screen)
	local lines = {}
	for _, finding in report.findings do
		table.insert(lines, `{finding.rule} {finding.where}: {finding.text}`)
	end
	test(`case: {case.name}`, table.concat(lines, "; "), table.concat(case.want, "; "))
	if case.warn then
		local warnings = {}
		for _, one in report.warnings do
			table.insert(warnings, `{one.rule} {one.where}: {one.text}`)
		end
		test(`warnings: {case.name}`, table.concat(warnings, "; "), table.concat(case.warn, "; "))
	end
	test(`notes: {case.name}`, table.concat(report.notes, "; "), table.concat(case.notes, "; "))
end

-- UiCheck: reading objects ------------------------------------------------------------------------

local KINDS = {
	TextButton = { "TextButton", "GuiButton", "GuiObject" },
	ImageButton = { "ImageButton", "GuiButton", "GuiObject" },
	TextLabel = { "TextLabel", "GuiObject" },
	ImageLabel = { "ImageLabel", "GuiObject" },
	ScreenGui = { "ScreenGui", "LayerCollector" },
	Frame = { "Frame", "GuiObject" },
	ScrollingFrame = { "ScrollingFrame", "GuiObject" },
}
local WHITE = roblox.Color3.new(1, 1, 1)

-- at = { x, y, w, h }. Everything the reader asks for, with the engine's defaults.
local function gui(class, name, at, set, children)
	local self = {
		ClassName = class,
		Name = name,
		Visible = true,
		Enabled = true,
		DisplayOrder = 0,
		ZIndex = 1,
		ZIndexBehavior = "ZIndexBehavior.Sibling",
		AbsolutePosition = roblox.Vector2.new(at[1], at[2]),
		AbsoluteSize = roblox.Vector2.new(at[3], at[4]),
		BackgroundTransparency = 0,
		BackgroundColor3 = roblox.Color3.fromRGB(28, 32, 44),
		Interactable = true,
		Selectable = true,
		SelectionOrder = 0,
		Image = "",
		Text = "",
		TextTransparency = 0,
		TextSize = 14,
		TextColor3 = WHITE,
		TextFits = true,
		TextStrokeTransparency = 1,
		TextBounds = roblox.Vector2.new(at[3], at[4]),
		FontFace = { Weight = { Value = 400 } },
		children = children or {},
		attributes = {},
	}
	for key, value in set or {} do
		self[key] = value
	end
	for _, child in self.children do
		child.Parent = self
	end
	function self:IsA(kind)
		return class == kind or table.find(KINDS[class] or {}, kind) ~= nil
	end
	function self:GetChildren()
		return self.children
	end
	function self:GetDescendants()
		local all = {}
		for _, child in self.children do
			table.insert(all, child)
			table.move(child:GetDescendants(), 1, #child.children + 99, #all + 1, all)
		end
		return all
	end
	function self:FindFirstAncestor(wanted)
		local at = self.Parent
		while at and at.Name ~= wanted do
			at = at.Parent
		end
		return at
	end
	function self:FindFirstChildOfClass(kind)
		for _, child in self.children do
			if child.ClassName == kind then
				return child
			end
		end
		return nil
	end
	function self:FindFirstAncestorOfClass(kind)
		local at = self.Parent
		while at and at.ClassName ~= kind do
			at = at.Parent
		end
		return at
	end
	function self:GetFullName()
		return name
	end
	function self:GetAttribute(key)
		return self.attributes[key]
	end
	return self
end

local function part(class, set)
	return gui(class, class, { 0, 0, 0, 0 }, set)
end

local PHONE = { name = "phone", w = 667, h = 317, touch = true }
local function rulesOf(children)
	local items, hidden = UiCheck.read(gui("ScreenGui", "Hud", { 0, 0, 667, 317 }, nil, children))
	PHONE.hidden = hidden
	local lines = {}
	for _, finding in UiCheck.check(items, PHONE).findings do
		table.insert(lines, `{finding.rule} {finding.where}`)
	end
	return table.concat(lines, "; ")
end
local BIG = { 10, 10, 100, 48 }

test("read: a clean button", rulesOf({ gui("TextButton", "Shop", BIG, { Text = "Shop" }) }), "")
test(
	"read: an invisible one",
	rulesOf({ gui("TextButton", "Shop", { 0, 0, 9, 9 }, { Visible = false }) }),
	""
)
test(
	"read: a UIScale shrinks the text",
	rulesOf({
		gui("Frame", "Bar", BIG, nil, {
			part("UIScale", { Scale = 0.35 }),
			gui("TextLabel", "Coins", BIG, { Text = "5" }),
		}),
	}),
	"text-small Hud/Bar/Coins"
)
test(
	"read: picture button without words",
	rulesOf({ gui("ImageButton", "Bag", BIG, { Image = "rbxassetid://1", ImageTransparency = 0 }) }),
	"no-name Hud/Bag"
)
test(
	"read: picture button with a Label",
	rulesOf({
		gui("ImageButton", "Bag", BIG, {
			Image = "rbxassetid://1",
			ImageTransparency = 0,
			attributes = { Label = "Bag" },
		}),
	}),
	""
)
local word = gui("TextLabel", "Word", BIG, { Text = "Bag" })
test(
	"read: a label inside its button",
	rulesOf({ gui("ImageButton", "Bag", BIG, nil, { word }) }),
	""
)
local A = gui("TextButton", "A", BIG, { Text = "x" })
local B = gui("TextButton", "B", { 200, 10, 48, 48 }, { Text = "x" })
test("read: first focus is a draw", rulesOf({ A, B }), "no-focus Hud/A")
local group = gui("Frame", "List", BIG, { SelectionGroup = true }, { A })
test("read: two groups, each with its own first focus", rulesOf({ group, B }), "")
local left = {
	Text = "Sword",
	TextXAlignment = "TextXAlignment.Left",
	TextBounds = roblox.Vector2.new(40, 14),
}
local right = {
	Text = "250",
	TextXAlignment = "TextXAlignment.Right",
	TextBounds = roblox.Vector2.new(30, 14),
}
test(
	"read: name left, price right in one row",
	rulesOf({ gui("TextLabel", "Name", BIG, left), gui("TextLabel", "Price", BIG, right) }),
	""
)
left.TextBounds = roblox.Vector2.new(90, 14)
test(
	"read: the long name runs into the price",
	rulesOf({ gui("TextLabel", "Name", BIG, left), gui("TextLabel", "Price", BIG, right) }),
	"overlap Hud/Name"
)
test(
	"read: text that does not fit",
	rulesOf({ gui("TextLabel", "A", BIG, { Text = "x", TextFits = false }) }),
	"cut-off Hud/A"
)
test(
	"read: scaled text without a limit",
	rulesOf({ gui("TextLabel", "A", BIG, { Text = "x", TextScaled = true }) }),
	"scaled-text Hud/A"
)
test(
	"read: scaled text with a limit",
	rulesOf({
		gui("TextLabel", "A", BIG, { Text = "x", TextScaled = true }, {
			part("UITextSizeConstraint", { MinTextSize = 12 }),
		}),
	}),
	""
)
local bare = { Text = "x", BackgroundTransparency = 1 }
test(
	"read: a text one can look through",
	rulesOf({ gui("TextLabel", "A", BIG, { Text = "x", TextTransparency = 0.8 }) }),
	"contrast Hud/A"
)
test("read: no plate", rulesOf({ gui("TextLabel", "A", BIG, bare) }), "contrast Hud/A")
local stroke =
	{ Enabled = true, Transparency = 0, Thickness = 2, Color = roblox.Color3.new(0, 0, 0) }
test(
	"read: an outline helps",
	rulesOf({ gui("TextLabel", "A", BIG, bare, { part("UIStroke", stroke) }) }),
	""
)
test(
	"read: the parent's plate helps",
	rulesOf({ gui("Frame", "P", BIG, nil, { gui("TextLabel", "A", BIG, bare) }) }),
	""
)

-- What covers a button: a boss bar without any text of its own.
local FIRE = gui("TextButton", "Fire", BIG, { Text = "x", ZIndex = 2 })
local function cover(set, class)
	return gui(class or "Frame", "Bar", { 0, 0, 300, 30 }, set)
end
test("read: a bar over a button", rulesOf({ FIRE, cover({ ZIndex = 3 }) }), "overlap Hud/Fire")
test("read: a bar under it", rulesOf({ FIRE, cover({ ZIndex = 1 }) }), "")
test(
	"read: equal ZIndex, later on top",
	rulesOf({ FIRE, cover({ ZIndex = 2 }) }),
	"overlap Hud/Fire"
)
test(
	"read: a bar one looks through",
	rulesOf({ FIRE, cover({ ZIndex = 3, BackgroundTransparency = 0.6 }) }),
	""
)
local filled = gui("Frame", "Bar", { 0, 0, 300, 30 }, { ZIndex = 3 }, {
	gui("Frame", "Fill", { 0, 0, 200, 30 }),
})
test("read: a bar with a fill is one finding", rulesOf({ FIRE, filled }), "overlap Hud/Fire")
local art =
	{ ZIndex = 3, BackgroundTransparency = 1, Image = "rbxassetid://1", ImageTransparency = 0 }
local items = UiCheck.read(
	gui("ScreenGui", "Hud", { 0, 0, 667, 317 }, nil, { FIRE, cover(art, "ImageLabel") })
)
local report = UiCheck.check(items, PHONE)
test("read: a picture over it is a note", `{#report.findings} {#report.notes}`, "0 1")
test(
	"read: a plate cut off by its frame does not reach the button",
	rulesOf({
		FIRE,
		gui(
			"Frame",
			"Box",
			{ 200, 0, 100, 50 },
			{ ZIndex = 3, ClipsDescendants = true },
			{ cover() }
		),
	}),
	""
)
test(
	"read: a folder hides nothing",
	rulesOf({
		gui("Folder", "F", BIG, nil, {
			gui("TextButton", "A", { 10, 10, 20, 48 }, { Text = "x" }),
		}),
	}),
	"target-small Hud/F/A"
)

local function list(class, set)
	return {
		gui(
			class,
			"List",
			{ 0, 0, 200, 100 },
			set,
			{ gui("TextButton", "Row", { 0, 80, 200, 48 }, { Text = "x" }) }
		),
	}
end
test("read: a row scrolled out is no finding", rulesOf(list("ScrollingFrame")), "")
test("read: but it is counted", PHONE.hidden, 1)
test(
	"read: a frame that cuts",
	rulesOf(list("Frame", { ClipsDescendants = true })),
	"cut-off Hud/List/Row"
)
test(
	"read: a skip mark",
	rulesOf({
		gui(
			"TextButton",
			"A",
			{ 0, 0, 20, 48 },
			{ Text = "x", attributes = { UiSkip = "overlap, target-small" } }
		),
	}),
	""
)

-- UiCheck: live and sizes -------------------------------------------------------------------------

local function area(x, y, w, h)
	return { Min = roblox.Vector2.new(x, y), Width = w, Height = h }
end
services.GuiService = {
	TouchControlsEnabled = true,
	GetInsetArea = function(_, insets)
		return if insets == "ScreenInsets.TopbarSafeInsets"
			then area(164, -58, 400, 58)
			else if insets == "ScreenInsets.None"
				then area(0, -58, 667, 375)
				else if insets == "ScreenInsets.DeviceSafeInsets"
					then area(0, -58, 667, 375)
					else area(0, 0, 667, 317)
	end,
}
services.UserInputService = { PreferredInput = "PreferredInput.Touch" }
local function where(playerGui)
	local lines = {}
	for _, finding in UiCheck.live(playerGui).findings do
		table.insert(lines, `{finding.rule} {finding.where}`)
	end
	return table.concat(lines, "; ")
end
local FULL = { 0, 0, 667, 317 }
local hud = gui(
	"ScreenGui",
	"Hud",
	FULL,
	nil,
	{ gui("TextButton", "Fire", { 580, 235, 48, 48 }, { Text = "x" }) }
)
local bar = gui("ScreenGui", "Bar", FULL, { ScreenInsets = "ScreenInsets.TopbarSafeInsets" }, {
	gui("TextButton", "Menu", { 200, -53, 48, 48 }, { Text = "x" }, {
		gui("TextLabel", "Word", { 204, -40, 40, 20 }, { Text = "x" }),
	}),
})
local boss = gui(
	"ScreenGui",
	"Boss",
	FULL,
	nil,
	{ gui("TextLabel", "Name", { 590, 240, 60, 20 }, { Text = "x" }) }
)
test(
	"live: two ScreenGuis and the jump button",
	where(gui("PlayerGui", "PlayerGui", FULL, nil, { hud, bar, boss })),
	"overlap Hud/Fire; under-controls Boss/Name; under-controls Hud/Fire"
)
local shop = gui("ScreenGui", "Shop", FULL, { DisplayOrder = 10 }, {
	gui("Frame", "Sheet", FULL, { InputSink = "InputSink.All" }),
	gui("TextButton", "Close", { 600, 10, 30, 48 }, { Text = "x" }),
	-- Buy lies where the jump button is, which the sheet covers.
	gui("TextButton", "Buy", { 580, 235, 48, 48 }, { Text = "x", SelectionOrder = -1 }, {
		gui("TextLabel", "Price", { 585, 240, 30, 20 }, { Text = "5" }),
	}),
})
test(
	"live: behind a sheet nothing is judged",
	where(gui("P", "P", FULL, nil, { hud, boss, shop })),
	"target-small Shop/Close"
)

local closed = gui("ScreenGui", "Closed", FULL, { DisplayOrder = 20 }, {
	gui("Frame", "Window", FULL, { Visible = false }, {
		gui("Frame", "Sheet", FULL, { InputSink = "InputSink.All" }),
	}),
})
test(
	"live: the sheet of a hidden window covers nothing",
	where(gui("P", "P", FULL, nil, { boss, closed })),
	"under-controls Boss/Name"
)

local shield = gui("ScreenGui", "List", FULL, { DisplayOrder = 5 }, {
	gui(
		"Frame",
		"Rows",
		{ 0, 0, 100, 100 },
		{ InputSink = "InputSink.All", BackgroundTransparency = 1 }
	),
})
local behind = gui("P", "P", FULL, nil, { boss, shield })
test("live: a small shield is no sheet", where(behind), "under-controls Boss/Name")
test(
	"live: a sheet is named",
	table.concat(UiCheck.live(gui("P", "P", FULL, nil, { hud, shop })).notes),
	"what lies behind Sheet was not judged"
)
services.UserInputService.PreferredInput = "PreferredInput.Gamepad"
services.GuiService.ViewportDisplaySize = "DisplaySize.Large"
local BODY = { 200, 100, 60, 20 }
local insetsBefore = services.GuiService.GetInsetArea
services.GuiService.GetInsetArea = function(_, insets)
	return if insets == "ScreenInsets.None"
		then area(0, -58, 1920, 1080)
		else if insets == "ScreenInsets.DeviceSafeInsets"
			then area(0, -58, 1920, 1080)
			else area(0, 0, 1920, 1022)
end
local function tvText(size)
	return where(gui("P", "P", FULL, nil, {
		gui("ScreenGui", "Tv", FULL, nil, {
			gui("TextLabel", "A", BODY, { Text = "x", TextSize = size }),
		}),
	}))
end
test("live: 25 points on a television", tvText(25), "text-small Tv/A")
test("live: 26 points on a television", tvText(26), "")
services.GuiService.ViewportDisplaySize = "DisplaySize.Medium"
test("live: 18 points on a monitor", tvText(18), "")
test("live: 17 points on a monitor", tvText(17), "text-small Tv/A")
services.GuiService.GetInsetArea = insetsBefore
services.UserInputService.PreferredInput = "PreferredInput.Touch"
services.GuiService.ViewportDisplaySize = "DisplaySize.Small"
local folder = gui("Folder", "Guis", FULL, nil, { boss })
test(
	"live: a ScreenGui in a folder",
	where(gui("P", "P", FULL, nil, { folder })),
	"under-controls Boss/Name"
)
boss.ZIndexBehavior = "ZIndexBehavior.Global"
local function notesOf(playerGui)
	return table.concat(UiCheck.live(playerGui).notes, "; ")
end
local global = notesOf(gui("P", "P", FULL, nil, { boss }))
test("live: a global ZIndex is said", global:find("Boss sorts by a global ZIndex") ~= nil, true)

-- The default controls as the engine's scripts place them while avatar abilities are on.
local function touchGui(jumpAt)
	return gui("ScreenGui", "TouchGui", FULL, nil, {
		gui("Frame", "TouchControlFrame", FULL, nil, {
			gui("Frame", "DynamicThumbstickFrame", { 0, 106, 267, 211 }, nil, {
				gui("ImageLabel", "ThumbstickStart", { 64, 179, 74, 74 }),
			}),
			gui("ImageButton", "JumpButton", jumpAt),
		}),
	})
end
local moved = touchGui({ 531, 181, 72, 72 })
local function labelled(name, at)
	return gui("ScreenGui", name, FULL, nil, { gui("TextLabel", "A", at, { Text = "x" }) })
end
local under, free = labelled("Under", { 535, 185, 30, 20 }), labelled("Free", { 610, 260, 30, 20 })
test(
	"live: the jump button where it really is",
	where(gui("P", "P", FULL, nil, { moved, under, free })),
	"under-controls Under/A"
)
test(
	"live: and where it is assumed without one",
	where(gui("P", "P", FULL, nil, { under, free })),
	"under-controls Free/A"
)
local ASSUMED = "jump button: place assumed"
local function saysAssumed(...)
	return notesOf(gui("P", "P", FULL, nil, { ... })):find(ASSUMED) ~= nil
end
test("live: measured controls need no note", saysAssumed(moved, under), false)
test("live: assumed ones are named", saysAssumed(under), true)
test("live: a button without a size is not there yet", saysAssumed(touchGui({ 0, 0, 0, 0 })), true)
local function saysBar()
	return notesOf(gui("P", "P", FULL, nil, { moved })):match("top bar is (%d+) points") or "no"
end
test("live: the top bar as assumed", saysBar(), "no")
local barBefore = UiCheck.TOPBAR
UiCheck.TOPBAR = 36
test("live: another top bar is said", saysBar(), "58")
UiCheck.TOPBAR = barBefore

-- UiCheck: longer text ----------------------------------------------------------------------------

for _, case in serde.decode("json", fs.readFile("stretch-cases.json")) do
	test(`longer: {case[1]}`, UiCheck.longer(case[1]), case[2])
end
do
	local coins = gui("TextLabel", "Coins", BIG, { Text = "Coins" })
	local rich = gui("TextLabel", "Rich", BIG, { Text = "<b>Hi</b>", RichText = true })
	local score = gui("TextLabel", "Score", BIG, { Text = "Score" })
	local field = gui("TextBox", "Name", BIG, { Text = "Robin" })
	local restore, leftOut =
		UiCheck.stretch(gui("P", "P", FULL, nil, { coins, rich, score, field }))
	test("stretch: longer", #coins.Text > 10, true)
	test("stretch: marks and what the player typed stay", rich.Text .. field.Text, "<b>Hi</b>Robin")
	test("stretch: and are counted", leftOut, 1)
	score.Text = "7" -- the game writes in the meantime
	restore()
	test("stretch: put back, unless the game was faster", `{coins.Text} {score.Text}`, "Coins 7")
	local root = gui("P", "P", FULL, nil, { gui("ScreenGui", "Hud", FULL, nil, { coins }) })
	local stretched = UiCheck.live(root, "HUD", { stretch = true, hud = true })
	test("live: longer text is named", stretched.screen, "HUD, longer text")
	test("live: and gone afterwards", coins.Text, "Coins")
	-- A label that holds ten characters, as the engine would say it.
	local tight = setmetatable({}, {
		__index = function(_, key)
			return if key == "TextFits" then #coins.Text <= 10 else coins[key]
		end,
		__newindex = coins,
	})
	local plain = gui("P", "P", FULL, nil, { gui("ScreenGui", "Hud", FULL, nil, { tight }) })
	test("live: the English word fits", where(plain), "")
	local cut = UiCheck.live(plain, "HUD", { stretch = true }).findings[1]
	test("live: the longer one does not", cut and cut.rule, "cut-off")
	local area_ = { gui("Frame", "Plate", { 0, 0, 667, 100 }) }
	local hudRoot = gui("P", "P", FULL, nil, { gui("ScreenGui", "Hud", FULL, nil, area_) })
	test(
		"live: the HUD's share",
		UiCheck.live(hudRoot, "HUD", { hud = true }).warnings[1].rule,
		"hud-share"
	)
	test("live: not judged without the mark", #UiCheck.live(hudRoot, "HUD").warnings, 0)
end

local small, big = UiCheck.zones(667, 317), UiCheck.zones(1024, 542)
test("zones: jump on a phone", `{small[3].x} {small[3].y} {small[3].w}`, "572 227 70")
test("zones: jump on a tablet", `{big[3].x} {big[3].y} {big[3].w}`, "854 332 120")
test("zones: upright", UiCheck.zones(375, 600)[1].w, 375)

local stages = {}
local original = gui("ScreenGui", "Hud", FULL, {
	Parent = { ScreenOrientation = "ScreenOrientation.LandscapeSensor" },
}, { gui("TextButton", "A", BIG, { Text = "x" }) })
original.children[1].Clone = function()
	-- Taking a parent puts it into the parent's children, as in the engine.
	return setmetatable(gui("TextButton", "A", BIG, { Text = "x" }), {
		__newindex = function(self, key, value)
			rawset(self, key, value)
			if key == "Parent" then
				table.insert(value.children, self)
			end
		end,
	})
end
function make.new(class)
	local object = gui(class, class, FULL)
	if class == "Frame" then
		object.FindFirstChildOfClass = function(_, kind)
			return if kind == "UIScale" then { Scale = 0.5 } else nil
		end
	end
	object.Destroy = function(self)
		self.gone = true
	end
	table.insert(stages, object)
	return object
end
local seen = {}
local reports = UiCheck.sizes(original, {
	{ name = "empty" },
	{
		name = "full",
		apply = function(root)
			table.insert(seen, root.Size.X.Offset)
		end,
	},
})
test("sizes: eight screens, two situations", #reports, 16)
test("sizes: the name says which", reports[2].screen, "small phone 667x375, full")
test("sizes: the copy is what gets read", #reports[1].findings + #reports[1].notes, 1)
test("sizes: a UIScale is evened out", seen[1], 1334)
local longer = UiCheck.sizes(original, { { name = "HUD", hud = true } }, { stretch = true })
test("sizes: with longer text, twice as many", #longer, 16)
test("sizes: the name says so", longer[2].screen, "small phone 667x375, HUD, longer text")
test("sizes: the original keeps its text", original.children[1].Text, "x")
original.Parent.ScreenOrientation = "ScreenOrientation.Sensor"
local upright = UiCheck.sizes(original)
test(
	"sizes: upright when the game allows it",
	`{#upright} {upright[1].screen}`,
	"9 small phone upright 375x667, as it is"
)
local clone = original.children[1].Clone
original.children[1].Clone = function()
	return nil
end
local copied, why = pcall(UiCheck.sizes, original)
test(
	"sizes: what cannot be copied is said",
	copied == false and string.find(why, "Archivable") ~= nil,
	true
)
original.children[1].Clone = clone
local ok = pcall(UiCheck.sizes, original, {
	{
		name = "bad",
		apply = function()
			error("no")
		end,
	},
})
test("sizes: an error is passed on", ok, false)
local left_over = 0
for _, stage in stages do
	left_over += if stage.ClassName == "ScreenGui" and not stage.gone then 1 else 0
end
test("sizes: every stage is gone again", left_over, 0)

-- Settings ----------------------------------------------------------------------------------------

local function flat(values)
	local names = {}
	for name in values do
		table.insert(names, name)
	end
	table.sort(names)
	for index, name in names do
		names[index] = `{name}={values[name]}`
	end
	return table.concat(names, " ")
end

local Settings = load("Settings")
for _, case in serde.decode("json", fs.readFile("settings-cases.json")) do
	local settings = Settings.new({ saved = case.saved, reducedMotion = case.reducedMotion })
	local refused = 0
	for _, change in case.sets do
		refused += if settings:set(change[1], change[2]) then 0 else 1
	end
	test(`settings: {case.name}`, flat(settings:all()), flat(case.want))
	test(`settings, chosen: {case.name}`, flat(settings:chosen()), flat(case.chosen))
	test(`settings, refused: {case.name}`, refused, case.refused)
	test(`settings, shake: {case.name}`, settings:canShake(), case.canShake)
end
warned = {}
local stored, heard = {}, {}
local prefs = Settings.new({
	saved = { volumeMaster = 0 / 0, volumeMusic = 0.5 },
	save = function(chosen)
		table.insert(stored, flat(chosen))
	end,
})
test("settings: a number that is none", prefs:get("volumeMaster"), 0.8)
test("settings: the master turns the music down", prefs:volume("Music"), 0.4)
prefs:onChange(function()
	error("broken menu")
end)
local stop = prefs:onChange(function(values)
	table.insert(heard, tostring(values.shake))
end)
prefs:set("shake", false)
test("settings: heard at once, now and after the change", table.concat(heard, " "), "true false")
test("settings: saved with the change", stored[#stored], "shake=false volumeMusic=0.5")
test("settings: a broken listener is reported and stops nothing", #warned, 2)
prefs:followPlatform(true)
test("settings: the platform's change arrives", prefs:get("reducedMotion"), true)
test("settings: but is not saved", #stored, 1)
stop()
prefs:reset()
test("settings: reset", `{prefs:get("shake")} {stored[#stored]}`, "true ")
test("settings: nobody listens any more", #heard, 3)
test("settings: an unknown name is an error", pcall(prefs.get, prefs, "coins"), false)

process.exit(if failed > 0 then 1 else 0)
