--!strict
-- Measures an interface as it is drawn and lists what breaks on a small screen: overlaps, cut or
-- tiny text, small targets, elements off the safe area or under the thumbs, weak contrast, buttons
-- a gamepad cannot reach. The rules and limits are the same as in ui-check.mjs.
--
-- Warnings are no faults: a HUD that covers much of the game, and a visual order that looks like
-- an accident.
--
-- Start:  edit mode: UiCheck.sizes(game.StarterGui.Hud)   play mode: UiCheck.live(playerGui)
--         With { stretch = true } every text is also measured longer and with accents.
-- Needs:  nothing but the engine. sizes() builds a stage beside the interface, copies it in, and
--         deletes the stage again. The original is only read.
--
-- Attributes on an element: UiSkip = "overlap,cut-off" leaves rules out on purpose (the report
-- counts them), Label = "Shop" names a button that shows only a picture, UiJob = "buy" marks
-- buttons that do the same and should look the same.

local UiCheck = {}

UiCheck.LIMITS = {
	text = 12, -- points, as drawn
	target = 44, -- points, touch; without touch 24
	pointerTarget = 24,
	contrast = 4.5,
	largeContrast = 3, -- text from 24 points, or bold from 19; see VIEWS for larger screens
	cover = 0.5, -- a plate at least this solid hides what lies under it
	slack = 1, -- points of rounding that count as nothing
	-- Only for warnings, from judgment. Shares of the screen, and of the middle of it.
	hudShare = 0.2,
	hudMiddle = 0.05,
	middle = 0.4, -- the middle is this part of the width and of the height
	backdrop = 0.9, -- what fills more of the screen than this is the game itself
	nearly = 1.25, -- two sizes closer than this look as if they should be equal
	gap = 2,
	apart = 2, -- a gap this many times as wide is a group, no accident
	loud = 3, -- contrast of a button's plate against the window it lies on
}
local LIMITS = UiCheck.LIMITS

-- Where the screen stands decides how large a text must be: points on a short side of 1080, which
-- grow and shrink with the screen and never fall below LIMITS. From Xbox guidelines 101 and 102.
export type View = "phone" | "pc" | "tv"
UiCheck.VIEWS = {
	pc = { text = 18, large = 36 },
	tv = { text = 26, large = 52 },
}

export type Box = { x: number, y: number, w: number, h: number }
export type Zone = Box & { name: string, buttonsOnly: boolean? }
export type Screen = {
	name: string,
	w: number,
	h: number,
	touch: boolean?,
	short: number?, -- short side of the whole screen, when w and h leave out a top bar
	view: View?, -- left out: "pc" when touch is false, otherwise "phone"
	safe: Box?,
	zones: { Zone }?,
	hidden: number?, -- elements scrolled out of their list
	hud: boolean?, -- only what the player always sees while playing, no window open
}
export type Back = { r: number?, g: number?, b: number?, a: number?, picture: boolean? }
-- Items stand in the order they are drawn: a later one lies on top.
export type Item = Box & {
	id: number?,
	parent: number?,
	name: string,
	button: boolean?,
	disabled: boolean?,
	panel: boolean?, -- a plate or a picture: judged only for what it covers
	picture: boolean?, -- a panel that may have holes, so nobody can say what it hides
	named: boolean?, -- has text or a Label
	focusable: boolean?,
	order: number?,
	group: string?,
	job: string?, -- buttons with the same job should look the same
	text: string?,
	textSize: number?,
	bold: boolean?,
	unlimited: boolean?, -- TextScaled without a lower limit
	cut: boolean?,
	color: Back?,
	outline: Back?,
	backs: { Back }?, -- nearest first
	safe: Box?, -- when it differs from the screen's
	skip: { string }?,
}
export type Finding = { rule: string, where: string, text: string }
export type Report = {
	screen: string,
	findings: { Finding },
	warnings: { Finding },
	notes: { string },
}
type Judge = (item: Item, screen: Screen) -> string?

-- Colors ----------------------------------------------------------------------------------------

local function luminance(color: Back): number
	local function linear(channel: number?): number
		local c = (channel or 0) / 255
		return if c <= 0.04045 then c / 12.92 else ((c + 0.055) / 1.055) ^ 2.4
	end
	return 0.2126 * linear(color.r) + 0.7152 * linear(color.g) + 0.0722 * linear(color.b)
end

function UiCheck.contrast(a: Back, b: Back): number
	local first, second = luminance(a), luminance(b)
	return (math.max(first, second) + 0.05) / (math.min(first, second) + 0.05)
end

-- The color behind a text when the world shows `world` (0 black, 255 white) through the plates.
-- Nil when a picture or a gradient lies there: that needs an eye.
local function ground(backs: { Back }, world: number): Back?
	local depth = 0
	for _, back in backs do
		if back.picture then
			return nil
		end
		depth += 1
		if (back.a or 1) >= 1 then
			break
		end
	end
	local r, g, b = world, world, world
	for index = depth, 1, -1 do
		local back = backs[index]
		local a = back.a or 1
		r += ((back.r or 0) - r) * a
		g += ((back.g or 0) - g) * a
		b += ((back.b or 0) - b) * a
	end
	return { r = r, g = g, b = b }
end

-- Worst contrast over a black and a white world, or nil when it cannot be judged.
local function textContrast(item: Item): number?
	local color = item.color :: Back
	local outline = item.outline
	if
		outline
		and (outline.a or 1) >= 0.5
		and UiCheck.contrast(color, outline) >= LIMITS.contrast
	then
		return LIMITS.contrast
	end
	-- A text one can look through takes on the color behind it.
	local function against(under: Back): number
		local alpha = color.a or 1
		local function mix(over: number?, below: number?): number
			return (below or 0) + ((over or 0) - (below or 0)) * alpha
		end
		local drawn =
			{ r = mix(color.r, under.r), g = mix(color.g, under.g), b = mix(color.b, under.b) }
		return UiCheck.contrast(drawn, under)
	end
	local dark, bright = ground(item.backs or {}, 0), ground(item.backs or {}, 255)
	if not dark or not bright then
		return nil
	end
	return math.min(against(dark), against(bright))
end

-- Rules for one element -------------------------------------------------------------------------

local function hit(a: Box, b: Box): boolean
	local wide = math.min(a.x + a.w, b.x + b.w) - math.max(a.x, b.x)
	local high = math.min(a.y + a.h, b.y + b.h) - math.max(a.y, b.y)
	return wide > LIMITS.slack and high > LIMITS.slack
end

local function viewOf(screen: Screen): View
	return screen.view or (if screen.touch == false then "pc" else "phone")
end

-- The smallest text, and from where on a text counts as large.
local function textLimits(screen: Screen): (number, number)
	local view = (UiCheck.VIEWS :: { [string]: { text: number, large: number } })[viewOf(screen)]
	if not view then
		return LIMITS.text, 24
	end
	local share = (screen.short or math.min(screen.w, screen.h)) / 1080
	return math.max(LIMITS.text, view.text * share), math.max(24, view.large * share)
end

local judges: { [string]: Judge } = {}

judges["cut-off"] = function(item: Item): string?
	return if item.cut then "does not fit its box" else nil
end

judges["text-small"] = function(item: Item, screen: Screen): string?
	local size = item.textSize
	local least = textLimits(screen)
	local shown = string.format("%.1f", least):gsub("%.0$", "")
	return if size and size < least - 0.05
		then string.format("text is drawn at %.1f points, %s is the least", size, shown)
		else nil
end

judges["target-small"] = function(item: Item, screen: Screen): string?
	local least = if screen.touch == false then LIMITS.pointerTarget else LIMITS.target
	return if item.button and math.min(item.w, item.h) < least - 0.5
		then string.format("%.0f x %.0f points, %d x %d is the least", item.w, item.h, least, least)
		else nil
end

judges["outside-safe"] = function(item: Item, screen: Screen): string?
	local safe: Box = item.safe or screen.safe or { x = 0, y = 0, w = screen.w, h = screen.h }
	local over = math.max(
		safe.x - item.x,
		safe.y - item.y,
		item.x + item.w - safe.x - safe.w,
		item.y + item.h - safe.y - safe.h
	)
	return if over > LIMITS.slack
		then string.format("%.0f points outside the safe area", over)
		else nil
end

judges["under-controls"] = function(item: Item, screen: Screen): string?
	local zones: { Zone } = screen.zones or {}
	for _, zone in zones do
		if hit(item, zone) and (item.button or not zone.buttonsOnly) then
			return `lies under: {zone.name}`
		end
	end
	return nil
end

judges["contrast"] = function(item: Item, screen: Screen): string?
	local ratio = if item.color and not item.disabled then textContrast(item) else nil
	local size = item.textSize or 0
	local _, largeFrom = textLimits(screen)
	local large = size >= largeFrom or (viewOf(screen) == "phone" and item.bold and size >= 19)
	local least = if large then LIMITS.largeContrast else LIMITS.contrast
	return if ratio and ratio < least
		then string.format(
			"%.1f : 1 at worst over a dark or bright world, %.1f is the least",
			ratio,
			least
		)
		else nil
end

judges["no-focus"] = function(item: Item): string?
	return if item.button
			and not item.disabled
			and item.focusable == false
		then "gamepad and keyboard cannot reach it"
		else nil
end

judges["scaled-text"] = function(item: Item): string?
	return if item.unlimited
		then `text scales with its box and nothing keeps it at {LIMITS.text} or more`
		else nil
end

judges["no-name"] = function(item: Item): string?
	return if item.button and item.named == false
		then "only a picture: blank when it does not load"
		else nil
end

-- Rules for several elements --------------------------------------------------------------------

-- The limit ends the walk when a hand-written list names an element as its own ancestor.
local function isInside(item: Item, outer: Item, byId: { [number]: Item }, limit: number): boolean
	local at: Item? = item
	for _ = 0, limit do
		if not at or at == outer then
			return at ~= nil
		end
		at = if at.parent then byId[at.parent] else nil
	end
	return false
end

local function skips(item: Item, rule: string): boolean
	return item.skip ~= nil and table.find(item.skip, rule) ~= nil
end

-- Returns how many elements lie under a picture.
local function overlaps(items: { Item }, add: (string, Item, string) -> ()): number
	local byId: { [number]: Item } = {}
	for _, item in items do
		if item.id then
			byId[item.id] = item
		end
	end
	local veiled = 0
	for index, a in items do
		local cover: Item? = nil
		local picture = false
		for other = if a.panel then #items + 1 else index + 1, #items do
			local b = items[other]
			local related = isInside(a, b, byId, #items) or isInside(b, a, byId, #items)
			if related or not hit(a, b) then
				continue
			elseif b.picture then
				picture = true
			elseif not b.panel then
				add("overlap", if skips(b, "overlap") then b else a, `overlaps {b.name}`)
			elseif not cover or not isInside(b, cover, byId, #items) then
				-- Of a panel and the panels inside it, only the outer one is named.
				cover = b
				add("overlap", if skips(b, "overlap") then b else a, `covered by {b.name}`)
			end
		end
		veiled += if picture then 1 else 0
	end
	return veiled
end

-- The first focus of a window goes to the lowest order. Two with the same one are a draw.
local function firstFocus(items: { Item }, add: (string, Item, string) -> ())
	local lowest: { [string]: Item } = {}
	local draws: { [string]: boolean } = {}
	for _, item in items do
		local group, order = item.group, item.order
		if group and order and item.button and item.focusable ~= false then
			local best = lowest[group]
			if not best or order < (best.order :: number) then
				lowest[group] = item
				draws[group] = false
			elseif order == best.order then
				draws[group] = true
			end
		end
	end
	for group, item in lowest do
		if draws[group] then
			add(
				"no-focus",
				item,
				`first focus in {group} is a draw: give one button the lowest order`
			)
		end
	end
end

-- Warnings --------------------------------------------------------------------------------------

type Warn = (rule: string, item: Item, text: string, other: Item?) -> ()

local function overlapOf(a: Box, b: Box?): Box
	if not b then
		return a
	end
	local x, y = math.max(a.x, b.x), math.max(a.y, b.y)
	local w, h = math.min(a.x + a.w, b.x + b.w) - x, math.min(a.y + a.h, b.y + b.h) - y
	return { x = x, y = y, w = math.max(w, 0), h = math.max(h, 0) }
end

local function sizeOf(box: Box): number
	return box.w * box.h
end

-- How much of a strip from `left` to `right` the boxes cover. They come sorted from the top.
local function heightAt(boxes: { Box }, left: number, right: number): number
	local sum, bottom = 0, -math.huge
	for _, box in boxes do
		if box.x <= left and box.x + box.w >= right then
			sum += math.max(0, box.y + box.h - math.max(box.y, bottom))
			bottom = math.max(bottom, box.y + box.h)
		end
	end
	return sum
end

-- How much boxes cover together: what lies under two of them counts once.
local function union(boxes: { Box }): number
	table.sort(boxes, function(a: Box, b: Box): boolean
		return a.y < b.y
	end)
	local edges: { number } = {}
	for _, box in boxes do
		table.insert(edges, box.x)
		table.insert(edges, box.x + box.w)
	end
	table.sort(edges)
	local sum = 0
	for index = 2, #edges do
		local left, right = edges[index - 1], edges[index]
		sum += if right > left then (right - left) * heightAt(boxes, left, right) else 0
	end
	return sum
end

local function judgeShare(
	hud: { Item },
	area: Box,
	rule: string,
	limit: number,
	of: string,
	warn: Warn
)
	local boxes: { Box } = {}
	local largest: Item? = nil
	local most = 0
	for _, item in hud do
		local seen = overlapOf(item, area)
		if skips(item, rule) then
			warn(rule, item, "") -- counted as left out
		elseif sizeOf(seen) > 0 then
			table.insert(boxes, seen)
			if sizeOf(seen) > most then
				largest, most = item, sizeOf(seen)
			end
		end
	end
	local share = union(boxes) / sizeOf(area)
	if largest and share > limit then
		local text = "the HUD covers %.1f %% of %s, %.1f %% is the limit; this is its largest part"
		warn(rule, largest, string.format(text, share * 100, of, limit * 100))
	end
end

-- Returns how many plates and pictures were taken for the game itself.
local function hudBudget(screen: Screen, items: { Item }, warn: Warn): number
	local part = LIMITS.middle
	local whole: Box = { x = 0, y = 0, w = screen.w, h = screen.h }
	local middle: Box = {
		x = screen.w * (1 - part) / 2,
		y = screen.h * (1 - part) / 2,
		w = screen.w * part,
		h = screen.h * part,
	}
	local hud: { Item } = {}
	for _, item in items do
		local fills = sizeOf(overlapOf(item, whole)) >= LIMITS.backdrop * sizeOf(whole)
		if not (item.panel and fills) then
			table.insert(hud, item)
		end
	end
	judgeShare(hud, whole, "hud-share", LIMITS.hudShare, "the screen", warn)
	local where = "the middle, where the player looks"
	judgeShare(hud, middle, "hud-middle", LIMITS.hudMiddle, where, warn)
	return #items - #hud
end

-- A button seen along a row or a column: `at` and `long` in its direction, the rest across it.
type Place = { item: Item, at: number, long: number, side: number, across: number }
type Way = { name: string, size: string, place: (item: Item) -> Place }

local WAYS: { Way } = {
	{
		name = "row",
		size = "high",
		place = function(item: Item): Place
			return { item = item, at = item.x, long = item.w, side = item.y, across = item.h }
		end,
	},
	{
		name = "column",
		size = "wide",
		place = function(item: Item): Place
			return { item = item, at = item.y, long = item.h, side = item.x, across = item.w }
		end,
	},
}

-- The line in which `place` stands beside the first one, or a new line.
local function lineFor(lines: { { Place } }, place: Place): { Place }
	for _, line in lines do
		local first = line[1]
		local both = math.min(first.side + first.across, place.side + place.across)
			- math.max(first.side, place.side)
		if both > math.min(first.across, place.across) / 2 then
			return line
		end
	end
	local line: { Place } = {}
	table.insert(lines, line)
	return line
end

-- Buttons of one window that stand in one row or one column, as neighbors: a wide gap ends a run.
local function runsOf(buttons: { Item }, way: Way): { { Place } }
	local places: { Place } = {}
	for _, item in buttons do
		table.insert(places, way.place(item))
	end
	table.sort(places, function(a: Place, b: Place): boolean
		return if a.side == b.side then a.at < b.at else a.side < b.side
	end)
	local lines: { { Place } } = {}
	for _, place in places do
		table.insert(lineFor(lines, place), place)
	end
	local runs: { { Place } } = {}
	for _, line in lines do
		table.sort(line, function(a: Place, b: Place): boolean
			return a.at < b.at
		end)
		for index, place in line do
			local last = line[index - 1]
			local gap = if last then place.at - last.at - last.long else math.huge
			local widest = if last
				then math.min(last.long, last.across, place.long, place.across)
				else 0
			if gap < -LIMITS.slack or gap > widest then
				table.insert(runs, {})
			end
			table.insert(runs[#runs], place)
		end
	end
	return runs
end

local function sameJob(a: Item, b: Item): boolean
	local first, second = a.job or a.text, b.job or b.text
	return first ~= nil and first ~= "" and first == second
end

local function isNear(a: number, b: number): boolean
	return math.max(a, b) < math.min(a, b) * LIMITS.nearly
end

local function differs(a: number, b: number): boolean
	return math.abs(a - b) > LIMITS.slack
end

local EQUAL = "make them equal, or clearly different"

local function unevenSizes(run: { Place }, way: Way, warn: Warn)
	for index = 2, #run do
		local a, b = run[index - 1], run[index]
		if
			differs(a.across, b.across)
			and isNear(a.across, b.across)
			and not sameJob(a.item, b.item)
		then
			if b.across < a.across then
				a, b = b, a
			end
			local sizes = string.format("%.0f points %s, ", a.across, way.size)
			local beside = string.format("%s beside it %.0f: %s", b.item.name, b.across, EQUAL)
			warn("uneven-size", a.item, sizes .. beside, b.item)
			return
		end
	end
end

local function unevenGaps(run: { Place }, way: Way, warn: Warn)
	local least, most = math.huge, -math.huge
	local after: Item? = nil
	for index = 2, #run do
		local gap = run[index].at - run[index - 1].at - run[index - 1].long
		least = math.min(least, gap)
		if gap > most then
			most, after = gap, run[index].item
		end
	end
	if after and most - least > LIMITS.gap and most < least * LIMITS.apart then
		local text = string.format("gaps of %.0f and %.0f points in one %s", least, most, way.name)
		warn("uneven-gap", after, `{text}: {EQUAL}`)
	end
end

-- Buttons that do the same, by their mark or by the same words, look the same everywhere.
local function unevenJobs(buttons: { Item }, warn: Warn)
	local firsts: { [string]: Item } = {}
	for _, item in buttons do
		local job = item.job or item.text
		local first = if job and job ~= "" then firsts[job] else nil
		if first and (differs(first.w, item.w) or differs(first.h, item.h)) then
			local own = string.format("%.0f x %.0f points, ", item.w, item.h)
			local other =
				string.format("%s does the same at %.0f x %.0f", first.name, first.w, first.h)
			warn("uneven-size", item, own .. other, first)
		elseif job and not first then
			firsts[job] = item
		end
	end
end

local function isLoud(item: Item): boolean
	local backs: { Back } = item.backs or {}
	for index = 1, 2 do
		local back = backs[index]
		if not back or back.picture or (back.a or 1) < 0.5 then
			return false
		end
	end
	return not item.disabled and UiCheck.contrast(backs[1], backs[2]) >= LIMITS.loud
end

local function twoMains(buttons: { Item }, warn: Warn)
	for index, a in buttons do
		for other = if isLoud(a) then index + 1 else #buttons + 1, #buttons do
			local b = buttons[other]
			if isLoud(b) and not sameJob(a, b) and isNear(sizeOf(a), sizeOf(b)) then
				warn("two-mains", a, `as loud as {b.name}: which one is the main action?`, b)
				return
			end
		end
	end
end

local function visualOrder(items: { Item }, warn: Warn)
	local buttons: { Item } = {}
	local panels: { [number]: boolean } = {}
	local windows: { [number]: { Item } } = {} -- 0 for buttons without a plate around them
	for _, item in items do
		if item.panel and item.id then
			panels[item.id] = true
		elseif item.button then
			local parent = item.parent or 0
			windows[parent] = windows[parent] or {}
			table.insert(windows[parent], item)
			table.insert(buttons, item)
		end
	end
	for parent, members in windows do
		for _, way in WAYS do
			for _, run in runsOf(members, way) do
				unevenSizes(run, way, warn)
				unevenGaps(run, way, warn)
			end
		end
		if panels[parent] then
			twoMains(members, warn)
		end
	end
	unevenJobs(buttons, warn)
end

-- The verdict ------------------------------------------------------------------------------------

-- Judges a list of elements. Pure: the same list gives the same report, in or out of the engine.
function UiCheck.check(items: { Item }, screen: Screen): Report
	local findings: { Finding } = {}
	local warnings: { Finding } = {}
	local skipped, unjudged, seen, sized = 0, 0, 0, 0
	local function into(list: { Finding }): Warn
		return function(rule: string, item: Item, text: string, other: Item?)
			if skips(item, rule) or (other and skips(other, rule)) then
				skipped += 1
			else
				table.insert(list, { rule = rule, where = item.name, text = text })
			end
		end
	end
	local add = into(findings)
	for _, item in items do
		if item.panel then
			continue
		end
		seen += 1
		sized += if item.textSize then 1 else 0
		for rule, judge in judges do
			local text = judge(item, screen)
			if text then
				add(rule, item, text)
			end
		end
		if item.color and not item.disabled and not textContrast(item) then
			unjudged += 1
		end
	end
	local veiled = overlaps(items, add)
	firstFocus(items, add)
	visualOrder(items, into(warnings))
	local game = if screen.hud then hudBudget(screen, items, into(warnings)) else 0
	for _, list in { findings, warnings } do
		table.sort(list, function(a: Finding, b: Finding): boolean
			return a.rule .. a.where .. a.text < b.rule .. b.where .. b.text
		end)
	end

	local notes = {}
	if seen == 0 then
		table.insert(notes, "nothing visible was found, so nothing was checked")
	end
	if skipped > 0 then
		table.insert(notes, `{skipped} left out by a skip mark`)
	end
	if unjudged > 0 then
		table.insert(
			notes,
			`{unjudged} text(s) on a picture or gradient: look at the contrast yourself`
		)
	end
	if veiled > 0 then
		table.insert(notes, `{veiled} element(s) under a picture: look whether it hides them`)
	end
	if sized > 0 and viewOf(screen) ~= "phone" then
		table.insert(
			notes,
			`{sized} text(s) judged by font size; letters are lower: measure one in a screenshot`
		)
	end
	if (screen.hidden or 0) > 0 then
		table.insert(
			notes,
			`{screen.hidden} element(s) scrolled out of their list: scroll and run again`
		)
	end
	if game > 0 then
		table.insert(
			notes,
			`{game} plate(s) or picture(s) fill the screen and count as the game, not as HUD`
		)
	end
	return { screen = screen.name, findings = findings, warnings = warnings, notes = notes }
end

-- Reading the engine ----------------------------------------------------------------------------

type Walk = {
	path: string,
	parent: number?,
	group: string,
	scale: number,
	backs: { Back },
	window: Box?, -- what a scrolling list shows
	clip: Box?,
	safe: Box?,
	origin: Vector2,
}

local function colorOf(color: Color3, alpha: number): Back
	return { r = color.R * 255, g = color.G * 255, b = color.B * 255, a = alpha }
end

local function within(rect: Box, outer: Box?): boolean
	return outer == nil
		or (
			rect.x >= outer.x - LIMITS.slack
			and rect.y >= outer.y - LIMITS.slack
			and rect.x + rect.w <= outer.x + outer.w + LIMITS.slack
			and rect.y + rect.h <= outer.y + outer.h + LIMITS.slack
		)
end

local function boxOf(object: GuiObject, origin: Vector2): Box
	local at, size = object.AbsolutePosition - origin, object.AbsoluteSize
	return { x = at.X, y = at.Y, w = size.X, h = size.Y }
end

-- Where the letters stand inside the box, so that a name on the left and a price on the right of
-- the same row do not count as an overlap.
local function lettersOf(label: any, box: Box): Box
	local w, h = math.min(label.TextBounds.X, box.w), math.min(label.TextBounds.Y, box.h)
	local x, y = box.x + (box.w - w) / 2, box.y + (box.h - h) / 2
	if label.TextXAlignment == Enum.TextXAlignment.Left then
		x = box.x
	elseif label.TextXAlignment == Enum.TextXAlignment.Right then
		x = box.x + box.w - w
	end
	if label.TextYAlignment == Enum.TextYAlignment.Top then
		y = box.y
	elseif label.TextYAlignment == Enum.TextYAlignment.Bottom then
		y = box.y + box.h - h
	end
	return { x = x, y = y, w = w, h = h }
end

local function hasText(object: Instance): boolean
	local isText = object:IsA("TextLabel") or object:IsA("TextButton") or object:IsA("TextBox")
	return isText and (object :: any).Text ~= "" and (object :: any).TextTransparency < 1
end

local function isNamed(object: Instance): boolean
	if hasText(object) or object:GetAttribute("Label") or object:IsA("TextBox") then
		return true
	end
	for _, child in object:GetDescendants() do
		if hasText(child) then
			return true
		end
	end
	return false
end

local function outlineOf(label: any): Back?
	local stroke = label:FindFirstChildOfClass("UIStroke")
	if stroke and stroke.Enabled and stroke.Transparency < 0.5 and stroke.Thickness >= 1 then
		return colorOf(stroke.Color, 1)
	elseif label.TextStrokeTransparency < 0.5 then
		return colorOf(label.TextStrokeColor3, 1)
	end
	return nil
end

local function addText(item: Item, label: any, scale: number)
	local limit = label:FindFirstChildOfClass("UITextSizeConstraint")
	if label.TextScaled then
		item.unlimited = limit == nil or limit.MinTextSize < LIMITS.text
	else
		item.textSize = label.TextSize * scale
	end
	item.text = label.Text
	item.bold = label.FontFace.Weight.Value >= 700
	item.cut = item.cut or not label.TextFits
	item.color = colorOf(label.TextColor3, 1 - label.TextTransparency)
	item.outline = outlineOf(label)
end

local function itemOf(object: any, id: number, walk: Walk, box: Box): Item
	local button = object:IsA("GuiButton") or object:IsA("TextBox")
	local rect = if button then box else lettersOf(object, box)
	local skip = object:GetAttribute("UiSkip")
	local item: Item = {
		id = id,
		parent = walk.parent,
		name = walk.path,
		x = rect.x,
		y = rect.y,
		w = rect.w,
		h = rect.h,
		button = button,
		disabled = button and not object.Interactable,
		named = not button or isNamed(object),
		focusable = object.Selectable,
		order = object.SelectionOrder,
		group = walk.group,
		job = object:GetAttribute("UiJob"),
		cut = not within(rect, walk.clip),
		backs = walk.backs,
		safe = walk.safe,
		skip = if skip then string.split((skip :: string):gsub("%s", ""), ",") else nil,
	}
	if hasText(object) then
		addText(item, object, walk.scale)
	end
	return item
end

local function hasPicture(object: any): boolean
	if not (object:IsA("ImageLabel") or object:IsA("ImageButton")) then
		return false
	end
	return object.Image ~= "" and object.ImageTransparency < 1
end

-- A plate or a picture that can hide what was drawn before it, or nil when one looks through.
local function panelOf(object: any, id: number, walk: Walk, box: Box): Item?
	local solid = 1 - object.BackgroundTransparency >= LIMITS.cover
	local picture = not solid and hasPicture(object)
	local rect = overlapOf(overlapOf(box, walk.window), walk.clip)
	if not (solid or picture) or rect.w <= 0 or rect.h <= 0 then
		return nil
	end
	local skip = object:GetAttribute("UiSkip")
	return {
		id = id,
		parent = walk.parent,
		name = walk.path,
		x = rect.x,
		y = rect.y,
		w = rect.w,
		h = rect.h,
		panel = true,
		picture = picture,
		skip = if skip then string.split((skip :: string):gsub("%s", ""), ",") else nil,
	}
end

-- The children in the order they are drawn: by ZIndex, equal ones as they come.
local function drawn(object: Instance): { Instance }
	local children: { Instance } = object:GetChildren()
	local place: { [Instance]: number } = {}
	for index, child in children do
		place[child] = index
	end
	local function level(child: Instance): number
		return if child:IsA("GuiObject") then child.ZIndex else 0
	end
	table.sort(children, function(a: Instance, b: Instance): boolean
		local first, second = level(a), level(b)
		return if first == second then place[a] < place[b] else first < second
	end)
	return children
end

-- What the children of `object` stand on and in.
local function step(object: any, walk: Walk, box: Box): Walk
	local inner = table.clone(walk)
	local scale = object:FindFirstChildOfClass("UIScale")
	inner.scale *= if scale then scale.Scale else 1
	inner.backs = table.clone(walk.backs)
	if object.BackgroundTransparency < 1 then
		local gradient = object:FindFirstChildOfClass("UIGradient")
		local plate = colorOf(object.BackgroundColor3, 1 - object.BackgroundTransparency)
		table.insert(inner.backs, 1, if gradient then { picture = true } else plate)
	end
	if hasPicture(object) then
		table.insert(inner.backs, 1, { picture = true })
	end
	if object:IsA("ScrollingFrame") then
		inner.window = box
	elseif object.ClipsDescendants then
		inner.clip = box
	end
	if object.SelectionGroup then
		inner.group = walk.path
	end
	return inner
end

local visitAll: (object: Instance, walk: Walk, items: { Item }) -> number

-- Returns how many elements are scrolled out of their list.
local function visit(object: Instance, walk: Walk, items: { Item }): number
	if not object:IsA("GuiObject") then
		-- A folder draws its children as if it were not there. A ScreenGui inside is read apart.
		if object:IsA("LayerCollector") then
			return 0
		end
		local folder = table.clone(walk)
		folder.path = `{walk.path}/{object.Name}`
		return visitAll(object, folder, items)
	elseif not object.Visible then
		return 0
	end
	local here = table.clone(walk)
	here.path = `{walk.path}/{object.Name}`
	local box = boxOf(object, walk.origin)
	local inner = step(object, here, box)
	here.backs, here.scale = inner.backs, inner.scale
	local counts = object:IsA("GuiButton") or object:IsA("TextBox") or hasText(object)
	-- A row that is scrolled out of its list is not wrong, only not visible yet.
	local hidden = 0
	if counts and box.w > 0 and box.h > 0 and not within(box, walk.window) then
		hidden = 1
	elseif counts and box.w > 0 and box.h > 0 then
		local item = itemOf(object, #items + 1, here, box)
		table.insert(items, item)
		inner.parent = item.id
	elseif not counts then
		local panel = panelOf(object, #items + 1, here, box)
		if panel then
			table.insert(items, panel)
			inner.parent = panel.id
		end
	end
	return hidden + visitAll(object, inner, items)
end

function visitAll(object: Instance, walk: Walk, items: { Item }): number
	local hidden = 0
	for _, child in drawn(object) do
		hidden += visit(child, walk, items)
	end
	return hidden
end

-- Lists what is visible under `root`, a ScreenGui or a Frame that stands for one, and counts what
-- is scrolled out of a list.
function UiCheck.read(root: Instance, origin: Vector2?, safe: Box?): ({ Item }, number)
	local items: { Item } = {}
	local walk: Walk = {
		path = root.Name,
		group = root.Name,
		scale = 1,
		backs = {},
		safe = safe,
		origin = origin or Vector2.zero,
	}
	local scale = root:FindFirstChildOfClass("UIScale")
	walk.scale = if scale then scale.Scale else 1
	return items, visitAll(root, walk, items)
end

-- Longer text -----------------------------------------------------------------------------------

-- Total length against the English one, by its characters: the lower ends of IBM's table at the
-- W3C. The same numbers and letters as in ui-dump.js; stretch-cases.json tests both.
local GROWTH =
	{ { 10, 200 }, { 20, 180 }, { 30, 160 }, { 50, 140 }, { 70, 131 }, { math.huge, 130 } }
local ACCENTS = {
	a = "\u{E4}",
	e = "\u{E9}",
	i = "\u{EE}",
	o = "\u{F6}",
	u = "\u{FC}",
	A = "\u{C4}",
	E = "\u{C9}",
	I = "\u{CE}",
	O = "\u{D6}",
	U = "\u{DC}",
}
local FILLER = { "\u{E4}", "n", "e", "u", "r", "\u{FC}" }

-- "Shop" gets twice as long and keeps to one word; a sentence gets more words. Numbers stay.
function UiCheck.longer(text: string): string
	local length = utf8.len(text)
	if not length or not string.find(text, "%a") then
		return text
	end
	local filler = table.clone(FILLER)
	if length > 20 then
		table.insert(filler, 1, " ")
	end
	local wanted = length
	for _, row in GROWTH do
		if length <= row[1] then
			wanted = math.ceil(length * row[2] / 100)
			break
		end
	end
	local more = {}
	for index = 0, wanted - length - 1 do
		table.insert(more, filler[index % #filler + 1])
	end
	return string.gsub(text, "[aeiouAEIOU]", ACCENTS) .. table.concat(more)
end

-- Makes every text under `root` longer and returns the function that puts the old ones back. Text
-- with RichText stays as it is, since its marks are no words; the second value counts them.
function UiCheck.stretch(root: Instance): (() -> (), number)
	local changed: { { object: any, old: string, new: string } } = {}
	local left = 0
	for _, object: any in root:GetDescendants() do
		if object:IsA("TextBox") or not hasText(object) then
			continue
		elseif object.RichText then
			left += 1
			continue
		end
		local old: string = object.Text
		object.Text = UiCheck.longer(old)
		table.insert(changed, { object = object, old = old, new = object.Text })
	end
	return function()
		for _, one in changed do
			-- What the game wrote in the meantime is newer than the old text.
			if one.object.Text == one.new then
				one.object.Text = one.old
			end
		end
	end,
		left
end

local function noteOfLeft(left: number, report: Report)
	if left > 0 then
		table.insert(report.notes, `{left} text(s) with RichText were not made longer`)
	end
end

-- Screens ---------------------------------------------------------------------------------------

-- Where Roblox puts the thumbstick and the jump button, inside the core UI area. Taken from the
-- default PlayerModule scripts of 30 December 2026, without avatar abilities, which move both
-- inward. live() reads the real places instead. A game with its own controls passes its own zones.
function UiCheck.zones(w: number, h: number): { Zone }
	local small = math.min(w, h) <= 500
	local jump = if small then 70 else 120
	local lift = if small then 90 else 210
	local ring = if small then 74 else 148
	local middle = if small then Vector2.new(66, 56) else Vector2.new(132, 112)
	local tall = w < h
	return {
		{
			name = "thumbstick area",
			x = 0,
			y = if tall then h * 0.6 else h / 3,
			w = if tall then w else w * 0.4,
			h = if tall then h * 0.4 else h * 2 / 3,
			buttonsOnly = true,
		},
		{
			name = "left thumb",
			x = middle.X - ring / 2,
			y = h - middle.Y - ring / 2,
			w = ring,
			h = ring,
		},
		{ name = "jump button", x = w - jump * 1.5 + 10, y = h - lift, w = jump, h = jump },
	}
end

-- Whole screens, and what Roblox's top bar and a notch leave of them. 58 points of top bar and
-- the notch values are the example in the GuiService documentation; read the real ones in play.
-- The television loses 5 % on each side, a starting value.
UiCheck.SCREENS = {
	{ name = "small phone upright", w = 375, h = 667, touch = true, side = 0, bottom = 0 },
	{ name = "small phone", w = 667, h = 375, touch = true, side = 0, bottom = 0 },
	{ name = "phone", w = 844, h = 390, touch = true, side = 0, bottom = 0 },
	{ name = "phone with notch", w = 844, h = 390, touch = true, side = 59, bottom = 21 },
	{ name = "large phone", w = 932, h = 430, touch = true, side = 59, bottom = 21 },
	{ name = "small tablet", w = 1024, h = 600, touch = true, side = 0, bottom = 0 },
	{ name = "laptop", w = 1366, h = 768, touch = false, side = 0, bottom = 0 },
	{ name = "large screen", w = 1920, h = 1080, touch = false, side = 0, bottom = 0 },
	{ name = "television", w = 1920, h = 1080, touch = false, view = "tv", side = 96, bottom = 54 },
}
UiCheck.TOPBAR = 58

local function printed(report: Report): Report
	print(`{report.screen}: {#report.findings} finding(s), {#report.warnings} warning(s)`)
	for _, finding in report.findings do
		print(`  {finding.rule}  {finding.where}: {finding.text}`)
	end
	for _, warning in report.warnings do
		print(`  warning: {warning.rule}  {warning.where}: {warning.text}`)
	end
	for _, note in report.notes do
		print(`  note: {note}`)
	end
	return report
end

-- `hud` marks the state in which only the HUD is there, so that what it covers is judged. `longer`
-- makes every text longer; sizes() sets it.
export type Situation = {
	name: string,
	apply: ((root: Instance) -> ())?,
	hud: boolean?,
	longer: boolean?,
}
export type Options = { stretch: boolean?, hud: boolean? }

local function withLonger(situations: { Situation }): { Situation }
	local all: { Situation } = {}
	for _, one in situations do
		table.insert(all, one)
		local longer = table.clone(one)
		longer.name, longer.longer = `{one.name}, longer text`, true
		table.insert(all, longer)
	end
	return all
end

local function onStage(gui: ScreenGui, stage: Frame, area: Screen, situation: Situation): Report
	for _, child in gui:GetChildren() do
		local copy = assert(child:Clone(), `{child.Name} cannot be copied: Archivable is off`)
		copy.Parent = stage
	end
	-- A UIScale scales the frame it sits in, so the frame is made larger by the same factor.
	local scale = stage:FindFirstChildOfClass("UIScale")
	local factor = if scale then scale.Scale else 1
	stage.Size = UDim2.fromOffset(area.w / factor, area.h / factor)
	if situation.apply then
		situation.apply(stage)
	end
	local left = 0
	if situation.longer then
		left = select(2, UiCheck.stretch(stage)) -- only a copy, so nothing is put back
	end
	task.wait(0.1) -- layouts and automatic sizes need a frame or two
	local items, hidden = UiCheck.read(stage, stage.AbsolutePosition)
	area.hidden = hidden
	local report = UiCheck.check(items, area)
	noteOfLeft(left, report)
	return report
end

-- With ZIndexBehavior.Global the drawing order goes over all parents, which the reader ignores.
local function warnOfOrder(gui: ScreenGui, report: Report)
	if gui.ZIndexBehavior == Enum.ZIndexBehavior.Global then
		local text = "sorts by a global ZIndex, so what covers what is a guess"
		table.insert(report.notes, `{gui.Name} {text}`)
	end
end

-- Edit mode: every screen size with every situation. `apply` gets the copy and brings it into a
-- state, for example the shop open with the longest German words. Code that places elements at run
-- time does not run here: for that, use live() in a playtest with the Device Simulator.
-- With { stretch = true } each situation is measured a second time with longer text.
function UiCheck.sizes(gui: ScreenGui, situations: { Situation }?, options: Options?): { Report }
	local reports = {}
	local wanted: { Situation } = situations or { { name = "as it is" } :: Situation }
	local marked = false
	for _, situation in wanted do
		marked = marked or situation.hud == true
	end
	if not marked then
		print(
			"Not checked: how much of the game the HUD covers, because no situation has hud = true"
		)
	end
	if options and options.stretch then
		wanted = withLonger(wanted)
	end
	local turn = (gui.Parent :: any).ScreenOrientation
	local upright = turn == Enum.ScreenOrientation.Portrait or turn == Enum.ScreenOrientation.Sensor
	if not upright then
		print(
			"Not checked: 375x667 upright, because StarterGui.ScreenOrientation is not set for it"
		)
	end
	for _, screen in UiCheck.SCREENS do
		if screen.w < screen.h and not upright then
			continue
		end
		local w, h = screen.w - 2 * screen.side, screen.h - UiCheck.TOPBAR - screen.bottom
		for _, situation in wanted do
			local area: Screen = {
				name = `{screen.name} {screen.w}x{screen.h}, {situation.name}`,
				w = w,
				h = h,
				touch = screen.touch,
				short = math.min(screen.w, screen.h),
				view = screen.view :: View?,
				zones = if screen.touch then UiCheck.zones(w, h) else {},
				hud = situation.hud,
			}
			local holder = Instance.new("ScreenGui")
			holder.Name = "UiCheckStage"
			holder.ZIndexBehavior = gui.ZIndexBehavior
			local stage = Instance.new("Frame")
			stage.Name = gui.Name
			stage.BackgroundTransparency = 1
			stage.Parent = holder
			holder.Parent = gui.Parent
			local ok, result = pcall(onStage, gui, stage, area, situation)
			holder:Destroy()
			if not ok then
				error(`{area.name}: {result}`, 0)
			end
			warnOfOrder(gui, result :: Report)
			table.insert(reports, printed(result :: Report))
		end
	end
	return reports
end

local function rectOf(area: Rect): Box
	return { x = area.Min.X, y = area.Min.Y, w = area.Width, h = area.Height }
end

-- A sheet stays "Visible" when only the window around it was hidden, so its parents count too.
local function isShown(object: Instance): boolean
	local at: Instance? = object
	while at and at:IsA("GuiObject") do
		if not at.Visible then
			return false
		end
		at = at.Parent
	end
	return true
end

-- The highest element that takes every input all over the screen, for example the dark sheet
-- behind a window. A small one, such as a list that keeps presses to itself, covers nothing else.
local function sheetOf(guis: { ScreenGui }, core: Box): GuiObject?
	local found: GuiObject? = nil
	for _, gui in guis do
		for _, object in gui:GetDescendants() do
			local isSheet = object:IsA("GuiObject") and object.InputSink == Enum.InputSink.All
			if isSheet and isShown(object) and within(core, boxOf(object :: any, Vector2.zero)) then
				found = object :: GuiObject
			end
		end
	end
	return found
end

-- Play mode: what is on the screen right now, all ScreenGuis together. Run it once per state: HUD,
-- each window, fight with boss bar, dialog over a window. What lies behind a sheet that takes all
-- input (InputSink.All) is left out, since nobody can press it. { hud = true } says that only the
-- HUD is there, { stretch = true } measures with longer text and puts the old text back.
function UiCheck.live(playerGui: Instance, name: string?, options: Options?): Report
	if not (options and options.stretch) then
		return printed(UiCheck.look(playerGui, name, options))
	end
	local restore, left = UiCheck.stretch(playerGui)
	task.wait(0.1) -- layouts and automatic sizes need a frame or two
	local ok, result = pcall(UiCheck.look, playerGui, `{name or "now"}, longer text`, options)
	restore()
	if not ok then
		error(result, 0)
	end
	noteOfLeft(left, result :: Report)
	return printed(result :: Report)
end

-- The names the default scripts give their parts, for each zone.
local CONTROLS: { [string]: string } = {
	["thumbstick area"] = "DynamicThumbstickFrame",
	["left thumb"] = "ThumbstickStart",
	["jump button"] = "JumpButton",
}

-- Where the controls are in this playtest. What is not there keeps the assumed place, with a note.
-- Keep the thumbs off the screen meanwhile: the ring follows them.
local function measuredZones(playerGui: Instance, core: Box): ({ Zone }, { string })
	local parts: { [string]: Box } = {}
	for _, object in playerGui:GetDescendants() do
		if object:IsA("GuiObject") and object:FindFirstAncestor("TouchGui") then
			parts[object.Name] = boxOf(object, Vector2.zero)
		end
	end
	local zones, notes = UiCheck.zones(core.w, core.h), {}
	for _, zone in zones do
		local box = parts[CONTROLS[zone.name]]
		if box and box.w > 0 and box.h > 0 then
			zone.x, zone.y, zone.w, zone.h = box.x, box.y, box.w, box.h
		else
			table.insert(notes, `{zone.name}: place assumed, no default control is on the screen`)
		end
	end
	return zones, notes
end

-- What live() measures, without printing it.
function UiCheck.look(playerGui: Instance, name: string?, options: Options?): Report
	local GuiService = game:GetService("GuiService")
	local input = game:GetService("UserInputService").PreferredInput
	local core = rectOf(GuiService:GetInsetArea(Enum.ScreenInsets.CoreUISafeInsets) :: any)
	local whole = rectOf(GuiService:GetInsetArea(Enum.ScreenInsets.None) :: any)
	local device = rectOf(GuiService:GetInsetArea(Enum.ScreenInsets.DeviceSafeInsets) :: any)
	local topbar = rectOf(GuiService:GetInsetArea(Enum.ScreenInsets.TopbarSafeInsets) :: any)
	local guis: { ScreenGui } = {}
	for _, gui in playerGui:GetDescendants() do
		if gui:IsA("ScreenGui") and gui.Enabled and gui.Name ~= "TouchGui" then
			table.insert(guis, gui)
		end
	end
	table.sort(guis, function(a: ScreenGui, b: ScreenGui): boolean
		return a.DisplayOrder < b.DisplayOrder
	end)

	local sheet = sheetOf(guis, core)
	local sheetGui = if sheet then sheet:FindFirstAncestorOfClass("ScreenGui") else nil
	local first = if sheetGui then table.find(guis, sheetGui) or 1 else 1
	local items: { Item } = {}
	local hidden = 0
	for index = first, #guis do
		local gui = guis[index]
		local root: Instance = if gui == sheetGui and sheet then sheet.Parent :: Instance else gui
		local safe = if gui.ScreenInsets == Enum.ScreenInsets.TopbarSafeInsets then topbar else nil
		local shift = #items
		local found, out = UiCheck.read(root, nil, safe)
		hidden += out
		for _, item in found do
			item.id = (item.id :: number) + shift
			item.parent = if item.parent then item.parent + shift else nil
			table.insert(items, item)
		end
	end
	local touch = input == Enum.PreferredInput.Touch and GuiService.TouchControlsEnabled
	local zones: { Zone }, notes: { string } = {}, {}
	if touch and not sheet then
		zones, notes = measuredZones(playerGui, core)
	end
	local isLarge = GuiService.ViewportDisplaySize == Enum.DisplaySize.Large
	local report = UiCheck.check(items, {
		name = name or `{core.w}x{core.h}`,
		w = core.w,
		h = core.h,
		touch = input == Enum.PreferredInput.Touch,
		short = math.min(whole.w, whole.h),
		view = if isLarge then "tv" else nil,
		safe = core,
		hidden = hidden,
		hud = options and options.hud,
		zones = zones,
	})
	table.move(notes, 1, #notes, #report.notes + 1, report.notes)
	local bar = core.y - device.y
	if bar ~= UiCheck.TOPBAR then
		table.insert(
			report.notes,
			`the top bar is {bar} points high here, sizes() assumes {UiCheck.TOPBAR}`
		)
	end
	for index = first, #guis do
		warnOfOrder(guis[index], report)
	end
	if sheet then
		table.insert(report.notes, `what lies behind {sheet:GetFullName()} was not judged`)
	end
	return report
end

return UiCheck
