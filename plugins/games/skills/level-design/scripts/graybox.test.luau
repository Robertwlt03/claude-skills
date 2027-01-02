--!nocheck
-- Tests the four modules outside Studio, with Lune's own Instances and a small stand-in for the
-- running game. Every check has a case that passes and one that fails.
--
-- Start:  lune run graybox.test.luau   (from this folder; exit 1 when a test fails)
-- Needs:  Lune 0.11 or later. Reads the modules beside it and roblox.md, writes nothing.

local fs = require("@lune/fs")
local luau = require("@lune/luau")
local process = require("@lune/process")
local roblox = require("@lune/roblox")

local CFrame, Enum, Instance, Vector3 = roblox.CFrame, roblox.Enum, roblox.Instance, roblox.Vector3
local failed = 0

local function test(name, good, got)
	if not good then
		failed += 1
	end
	print(`{if good then "ok  " else "FAIL"} {name}{if good then "" else ` (got {got})`}`)
end

local printed = {}
local services = {}
local env = {
	CFrame = CFrame,
	Color3 = roblox.Color3,
	Enum = Enum,
	Instance = Instance,
	Vector3 = Vector3,
	game = {
		GetService = function(_, name)
			return services[name]
		end,
	},
	print = function(text)
		table.insert(printed, text)
	end,
	task = { wait = function() end },
	workspace = { Gravity = 196.2, CurrentCamera = {} },
}
local function load(name)
	return luau.load(fs.readFile(`{name}.luau`), { debugName = name, environment = env })()
end
local Kit, Build = load("GrayboxKit"), load("GrayboxBuild")
local Check, Walker = load("GrayboxCheck"), load("Walker")

local function at(x, y, z, yaw)
	return CFrame.new(x, y, z) * CFrame.Angles(0, math.rad(yaw or 0), 0)
end

-- What the check finds, as "kind kind ...", for a level built by `make`.
local function kinds(make, options)
	local root = Instance.new("Folder")
	make(root)
	local found = {}
	local findings, notes = Check.run(root, options)
	for _, finding in findings do
		table.insert(found, finding.Kind)
	end
	table.sort(found)
	return table.concat(found, " "), findings, notes, root
end

-- One room: floor, four walls that meet without overlap, one door, stairs up to a platform.
local function room(parent, door, turn)
	local base = at(0, 0, 0, turn)
	Kit.floor(parent, "Floor", base, 60, 60)
	Kit.wall(parent, "North", base * at(0, 0, -29.5), 60, { door or {} })
	Kit.wall(parent, "South", base * at(0, 0, 29.5), 60)
	Kit.wall(parent, "East", base * at(29.5, 0, 0, 90), 58)
	Kit.wall(parent, "West", base * at(-29.5, 0, 0, 90), 58)
	local length = Kit.stairs(parent, "Up", base * at(10, 0, 20), 8, 6)
	Kit.platform(parent, "Deck", base * at(10, 6, 20 - length - 4))
	Kit.ramp(parent, "Ramp", base * at(-10, 0, 10), 8, 4)
	Kit.spawn(parent, "Spawn", base * at(0, 0, 20))
end

-- ---- Kit and check
for _, turn in { 0, 30 } do
	local got, findings = kinds(function(root)
		room(root, nil, turn)
	end)
	local first = if findings[1] then findings[1].Text else ""
	test(`a clean room turned by {turn} has no findings`, got == "", `{got} {first}`)
end
local got = kinds(function(root)
	room(root, { Width = 6 })
end)
test("a door 6 wide is too narrow where players meet", got == "door", got)
got = kinds(function(root)
	room(root, { Traffic = "single" })
end)
test("a single-file door of 5 is fine", got == "", got)
got = kinds(function(root)
	room(root, { Height = 6 })
end)
test("a door 6 high is too low", got == "door", got)

local _, findings = kinds(function(root)
	room(root)
	Kit.floor(root, "Crate", at(4, 3, -29.5), 4, 3).Size = Vector3.new(4, 3, 3)
end)
local text = ""
for _, finding in findings do
	text ..= if finding.Kind == "door" then finding.Text else ""
end
test("a crate in the door is named with the free width", string.find(text, "Crate") ~= nil, text)

local function crateBehind(z, isWalkway)
	return kinds(function(root)
		room(root)
		local crate = Kit.floor(root, "Crate", at(0, 3, z), 9, 3)
		crate.Size = Vector3.new(9, 3, 3)
		crate:SetAttribute("GrayboxWalk", isWalkway)
	end)
end
-- The wall stands from -30 to -29, the crate is 3 deep.
test("a crate right behind the door blocks it", crateBehind(-27) == "door", crateBehind(-27))
test("a crate 3 studs behind it does not", crateBehind(-24.5) == "", crateBehind(-24.5))
test("a walkway right behind it is fine", crateBehind(-27, true) == "", crateBehind(-27, true))

local function twoFloors(gap, change)
	return function(root)
		Kit.spawn(root, "Spawn", at(0, 0, 0))
		Kit.floor(root, "A", at(0, 0, 0), 20, 20)
		local b = Kit.floor(root, "B", at(20 + gap, 0, 0), 20, 20)
		if change then
			change(b, root)
		end
	end
end
test("floors that touch are fine", kinds(twoFloors(0)) == "", kinds(twoFloors(0)))
test("a crack of 0.5 is found", kinds(twoFloors(0.5)) == "crack", kinds(twoFloors(0.5)))
test("a gap of 6 is a jump, not a crack", kinds(twoFloors(6)) == "", kinds(twoFloors(6)))
test("an overlap of 1 is found", kinds(twoFloors(-1)) == "overlap", kinds(twoFloors(-1)))
got = kinds(twoFloors(0, function(b)
	b.Anchored = false
end))
test("a loose part is found", got == "loose", got)
local function block(y)
	return twoFloors(0, function(_, root)
		local part = Instance.new("Part")
		part.Anchored, part.Size, part.CFrame = true, Vector3.new(2, 2, 2), at(20, y, 0)
		part.Parent = root
	end)
end
test("a crate on the floor stands", kinds(block(1)) == "", kinds(block(1)))
test("a crate in the air floats", kinds(block(5)) == "floating", kinds(block(5)))
got = kinds(function(root)
	Kit.floor(root, "A", at(0, 0, 0), 20, 20)
end)
test("a missing spawn is found", got == "spawn", got)
got = kinds(twoFloors(0, function(_, root)
	Kit.platform(root, "Roof", at(0, 5, 0))
end))
test("a spawn with a roof 4 studs above is found", got == "spawn", got)
test("the part budget", kinds(twoFloors(0), { MaxParts = 2 }) == "budget", "no budget finding")

got = kinds(function(root)
	twoFloors(0)(root)
	Kit.ramp(root, "Ramp", at(0, 0, -4), 8, 4)
	local part = Instance.new("Part") -- above the low end of the ramp, inside its bounding box only
	part.Anchored, part.Size, part.CFrame = true, Vector3.new(1, 1, 1), at(0, 1.3, -5, 30)
	part.Parent = root
end)
test("a wedge is measured as a wedge, rising away from its foot", got == "floating", got)

local _, _, notes = kinds(function(root)
	local ball = Instance.new("Part")
	ball.Shape, ball.Parent = Enum.PartType.Ball, root
end)
test("what was not checked is said", #notes == 4 and string.find(notes[3], "NOT checked"), #notes)
-- Spans as "from-to from-to", or "no" and the number of the opening that does not fit.
local function spans(length, openings)
	local solid, misfit = Kit.solidSpans(length, openings)
	local words = if solid then {} else { `no {misfit}` }
	for _, span in solid or {} do
		table.insert(words, `{span.From}-{span.To}`)
	end
	return table.concat(words, " ")
end
local function open(from, to)
	return { From = from, To = to }
end
for _, case in
	{
		{ "0-20", {} },
		{ "0-4 10-20", { open(4, 10) } },
		{ "0-2 5-12 15-20", { open(12, 15), open(2, 5) } }, -- in any order
		{ "0-4 12-20", { open(4, 8), open(8, 12) } }, -- side by side
		{ "6-20", { open(0, 6) } },
		{ "", { open(0, 20) } },
		{ "no 1", { open(-1, 4) } },
		{ "no 1", { open(18, 21) } },
		{ "no 2", { open(4, 10), open(9, 12) } },
	}
do
	got = spans(20, case[2])
	test(`solid spans "{case[1]}"`, got == case[1], got)
end

-- Every flush door and every pair of touching doors on a 0.1 grid fits, although the sums are off
-- by rounding; a door that is 0.1 too far out does not.
do
	local refused, wrong, slivers, misplaced = 0, 0, 0, 0
	local function try(length, openings, solidLength)
		local solid = Kit.solidSpans(length, openings)
		if not solid then
			refused += 1
			return
		end
		local sum, last = 0, 0
		for _, span in solid do
			slivers += if span.To - span.From < 0.05 then 1 else 0
			misplaced += if span.From < last or span.To > length then 1 else 0
			sum, last = sum + span.To - span.From, span.To
		end
		misplaced += if math.abs(sum - solidLength) > 0.01 then 1 else 0
	end
	local function door(length, offset, width)
		return open(length / 2 + offset - width / 2, length / 2 + offset + width / 2)
	end
	for tenths = 200, 600 do
		local length = tenths / 10
		for step = 40, 140, 7 do
			local width = step / 10
			local offset = (tenths - step) / 20
			for _, side in { -1, 1 } do
				try(length, { door(length, side * offset, width) }, length - width)
				local out = { door(length, side * (offset + 0.1), width) }
				wrong += if Kit.solidSpans(length, out) then 1 else 0
			end
			local second = 4.3
			local shift = (width + second) / 2
			local start = -length / 2 + 0.7 + width / 2
			local pair = { door(length, start, width), door(length, start + shift, second) }
			try(length, pair, length - width - second)
			pair[2] = door(length, start + shift - 0.1, second)
			wrong += if Kit.solidSpans(length, pair) then 1 else 0
		end
	end
	test("sweep: no door that fits is refused", refused == 0, refused)
	test("sweep: no door that sticks out or overlaps is accepted", wrong == 0, wrong)
	test("sweep: no slivers", slivers == 0, slivers)
	test("sweep: what is left has the right place and length", misplaced == 0, misplaced)
end
local flush = { { Width = 6.8, Offset = -22.1 } }
got = pcall(Kit.wall, Instance.new("Folder"), "W", at(0, 0, 0), 51, flush)
test("a door 6.8 wide at the end of a wall of 51 fits", got)
do
	local tall = 0.1 + 0.2 -- a hair more than 0.3
	local folder = Instance.new("Folder")
	got = pcall(Kit.wall, folder, "W", at(0, 0, 0), 20, { { Height = 10 * tall } }, 3)
	test("a door as high as the wall fits in spite of rounding", got)
	test("and leaves no sliver above", not folder:FindFirstChild("W_Above1"))
	got = pcall(Kit.wall, folder, "W", at(0, 0, 0), 20, { { Height = 3.1 } }, 3)
	test("a door higher than the wall is refused", not got)
	got = pcall(Kit.wall, folder, "W", at(0, 0, 0), 20, { { Height = 0 / 0 } }, 3)
	test("a door without a real height is refused", not got)
end

-- Where the walkable line of a ramp and of stairs really is, on a turned and lifted foot.
do
	local foot = at(5, 3, -7, 40)
	local folder = Instance.new("Folder")
	local ramp = Kit.ramp(folder, "Ramp", foot, 8, 4, 10)
	Kit.stairs(folder, "Up", foot, 8, 4)
	local function off(part, x, y, z, target)
		local corner = part.CFrame * CFrame.new(Vector3.new(x, y, z) * part.Size / 2)
		return (corner.Position - (foot * target).Position).Magnitude
	end
	test("the ramp's low edge is at the foot", off(ramp, 0, -1, -1, at(0, 0, 0)) < 0.001)
	test("the ramp's high edge is ahead of it", off(ramp, 0, 1, 1, at(0, 4, -10)) < 0.001)
	local slope, first = folder.Up_Slope, folder.Up_Step1
	test("the slope starts one step early", off(slope, 0, -1, -1, at(0, 0, 2)) < 0.001)
	test("the slope ends at the last nose", off(slope, 0, 1, 1, at(0, 4, -6)) < 0.001)
	test("the first step stands at the foot", off(first, 0, -1, -1, at(0, 0, 0)) < 0.001)
	local more = folder:FindFirstChild("Up_Step5")
	test("there is one step per stud", folder:FindFirstChild("Up_Step4") and not more, more)
	test("only the last step is solid", folder.Up_Step4.CanCollide and not first.CanCollide)
end
got = pcall(Kit.ramp, Instance.new("Folder"), "R", at(0, 0, 0), 8, -3, 5)
test("a ramp that goes down is refused", not got)
got = pcall(Kit.ramp, Instance.new("Folder"), "R", at(0, 0, 0), 8, 3, -5)
test("a ramp of negative length is refused", not got)
got = pcall(Kit.floor, Instance.new("Folder"), "F", at(0, 0, 0), 0, 8)
test("an impossible size is refused", not got)
got = kinds(twoFloors(0, function(_, root)
	Instance.new("Terrain").Parent = root
end))
test("terrain is left out", got == "", got)
for _, wrong in { { MaxPart = 5 }, { MaxParts = "5" } } do
	test("a wrong option of the check is refused", not pcall(kinds, twoFloors(0), wrong))
end
for _, door in { { Width = 9 }, { Width = 4, Height = 20 }, { Offset = 3, Width = 4 } } do
	local wall = { Instance.new("Folder"), "Wall", at(0, 0, 0), 8, { door } }
	test("a door that does not fit is refused", not pcall(Kit.wall, table.unpack(wall)))
end
got = kinds(twoFloors(0, function(_, root)
	for index, frame in { at(0, 9, 8), at(0, 9 + 1.5, 8) * CFrame.Angles(0, math.pi / 2, 0) } do
		local bar = Instance.new("Part") -- two bars on edge, crossed, one just above the other
		bar.Anchored, bar.Size = true, Vector3.new(20, 1, 1)
		bar.CFrame = frame * CFrame.Angles(math.pi / 4, 0, 0)
		bar.Name, bar.Parent = `Bar{index}`, root
	end
end))
test("crossed bars that do not meet do not overlap", got == "floating floating", got)

local _, _, _, decorated = kinds(twoFloors(0))
local before = Check.collision(decorated)
local lamp = Instance.new("Part")
lamp.CanCollide, lamp.CanTouch, lamp.CanQuery, lamp.Parent = false, false, false, decorated
test(
	"decoration that touches nothing keeps the collision print",
	Check.collision(decorated) == before
)
lamp.CanQuery = true
test("decoration that blocks rays changes it", Check.collision(decorated) ~= before)

services.StarterPlayer = {
	CharacterUseJumpPower = true,
	CharacterJumpPower = 50,
	CharacterJumpHeight = 7.2,
	CharacterWalkSpeed = 16,
	CharacterMaxSlopeAngle = 89,
}
test(
	"jump power is read as speed",
	string.find(Check.movement(), '"jumpSpeed": 50', 1, true) ~= nil
)
services.StarterPlayer.CharacterUseJumpPower = false
local height = string.find(Check.movement(), '"jumpHeight": 7.2', 1, true)
test("jump height is read as height", height ~= nil)

-- ---- Build
local calls = {}
services.ChangeHistoryService = {
	TryBeginRecording = function()
		table.insert(calls, "begin")
		return "id"
	end,
	FinishRecording = function()
		table.insert(calls, "end")
	end,
}
local place = Instance.new("Folder")
local width = 20
local plan = {
	Name = "Level",
	Parent = place,
	Chunks = {
		{
			Name = "Hall",
			Make = function(chunk)
				Kit.floor(chunk, "Floor", at(0, 0, 0), width, 20)
			end,
		},
		{
			Name = "Yard",
			Make = function(chunk)
				Kit.floor(chunk, "Floor", at(50, 0, 0), 20, 20)
			end,
		},
	},
}
local function run(changes)
	local options = table.clone(plan)
	for key, value in changes or {} do
		options[key] = value
	end
	local words = {}
	for _, line in Build.run(options) do
		table.insert(words, line.Status)
	end
	return table.concat(words, " ")
end
local function chunk(name)
	return place.Level:FindFirstChild(name)
end

got = run({ DryRun = true })
test("a dry run builds nothing", got == "built built" and #place:GetChildren() == 0, got)
got = run()
test("the first run builds", got == "built built" and #place.Level:GetChildren() == 2, got)
test("one undo step", table.concat(calls, " ") == "begin end", table.concat(calls, " "))
got = run()
test("the second run changes nothing", got == "unchanged unchanged", got)
width = 24
got = run()
test(
	"a new size replaces one chunk",
	got == "replaced unchanged" and #place.Level:GetChildren() == 2,
	got
)
test("the new size is there", chunk("Hall").Floor.Size.X == 24, chunk("Hall").Floor.Size)

width = 26
got = run({ DryRun = true })
test(
	"a dry run on a built level only reports",
	got == "replaced unchanged" and chunk("Hall").Floor.Size.X == 24,
	got
)
chunk("Hall").Floor.CFrame = at(0, 1, 0)
width = 30
got = run()
test(
	"a part moved by hand stays",
	got == "kept unchanged" and chunk("Hall").Floor.Size.X == 24,
	got
)
chunk("Hall"):Destroy()
got = run()
test("a chunk deleted by hand stays away", got == "kept unchanged" and not chunk("Hall"), got)
got = run({ Rebuild = { Hall = true } })
test("Rebuild brings it back", got == "built unchanged" and chunk("Hall") ~= nil, got)

local own = Instance.new("Part")
own.Name, own.Parent = "MyStatue", chunk("Yard")
got = run()
test("a part added by hand protects its chunk", got == "unchanged kept" and own.Parent ~= nil, got)
own.Parent = place.Level
got = run()
test(
	"a part beside the chunks is left alone",
	got == "unchanged unchanged" and own.Parent ~= nil,
	got
)

-- Each edit in a fresh level: the chunk must be kept although the plan has changed.
local edits = {
	Shape = function(floor)
		floor.Shape = Enum.PartType.Ball
	end,
	Reflectance = function(floor)
		floor.Reflectance = 0.5
	end,
	CollisionGroup = function(floor)
		floor.CollisionGroup = "Ghosts"
	end,
	MaterialVariant = function(floor)
		floor.MaterialVariant = "Moss"
	end,
	["a small turn"] = function(floor)
		floor.CFrame *= CFrame.Angles(0, 0.003, 0)
	end,
	["a decal's picture"] = function(floor)
		floor.Decal.Texture = "rbxassetid://1"
	end,
	["a light's brightness"] = function(floor)
		floor.PointLight.Brightness = 5
	end,
	["a script's text"] = function(floor)
		floor.Script.Source = "print(1)"
	end,
	["an attachment's place"] = function(floor)
		floor.Attachment.CFrame = at(0, 2, 0)
	end,
	["a renamed chunk"] = function(floor)
		floor.Parent.Name = "Living room"
	end,
	["an attribute of the chunk"] = function(floor)
		floor.Parent:SetAttribute("Owner", "me")
	end,
	["a tag"] = function(floor)
		floor:AddTag("Lava")
	end,
	["another parent"] = function(floor)
		floor.Decal.Parent = floor.Script
	end,
}
local function furnished(size)
	local level = Instance.new("Folder")
	local chunks = {
		{
			Name = "Room",
			Make = function(model)
				local floor = Kit.floor(model, "Floor", at(0, 0, 0), size, 20)
				for _, kind in { "Decal", "PointLight", "Script", "Attachment" } do
					Instance.new(kind).Parent = floor
				end
			end,
		},
	}
	return level, chunks
end
for name, edit in edits do
	local level, chunks = furnished(20)
	Build.run({ Name = "Level", Parent = level, Chunks = chunks })
	local floor = level.Level.Room.Floor
	edit(floor)
	local _, wider = furnished(30)
	local lines = Build.run({ Name = "Level", Parent = level, Chunks = wider })
	local stays = lines[1].Status == "kept" and floor.Size.X == 20 and floor.Parent ~= nil
	test(`handwork stays: {name}`, stays, lines[1].Status)
end
do
	local level, chunks = furnished(20)
	Build.run({ Name = "Level", Parent = level, Chunks = chunks })
	got = Build.run({ Name = "Level", Parent = level, Chunks = chunks })[1].Status
	test("without an edit the furnished chunk is unchanged", got == "unchanged", got)
end
test("a misspelled Rebuild is refused", not pcall(run, { Rebuild = { Hal = true } }))
do
	local ended
	services.ChangeHistoryService.FinishRecording = function(_, _, how)
		ended = how
	end
	env.task.wait = function()
		error("stopped")
	end
	local good = pcall(run)
	env.task.wait = function() end
	local cancelled = ended ~= nil and ended.Name == "Cancel"
	test("a run that breaks takes its changes back", not good and cancelled, ended)
end

got = run({
	Chunks = {
		{
			Name = "Hall",
			Make = function(model)
				Kit.floor(model, "Half", at(0, 0, 0), 5, 5)
				error("broken")
			end,
		},
	},
})
test(
	"a broken chunk keeps the old one, a dropped one stays",
	got == "kept failed" and chunk("Hall").Floor,
	got
)
Instance.new("Folder").Parent = place
place:FindFirstChild("Folder").Name = "Mine"
test("a folder of the user is never taken over", not pcall(run, { Name = "Mine" }))
test(
	"a doubled chunk name is refused",
	not pcall(run, { Chunks = { plan.Chunks[1], plan.Chunks[1] } })
)
services.ChangeHistoryService.TryBeginRecording = function()
	error("no rights")
end
got = run()
test("without plugin rights it builds and says so", got == "unchanged unchanged note", got)

-- ---- Walker, in a small world: floors {x from, x to, height}, walls {x, height of the top}
local function world(floors, walls)
	local x, y, speed, time, down, facing = 0, 0, 0, 0, {}, 1
	local function floorAt()
		local best
		for _, floor in floors do
			if x >= floor[1] and x <= floor[2] and y >= floor[3] - 0.5 then
				best = math.max(best or floor[3], floor[3])
			end
		end
		return best
	end
	local function grounded()
		local floor = floorAt()
		return floor ~= nil and y <= floor + 0.01 and speed <= 0
	end
	local body = {}
	function body.Feet()
		return Vector3.new(x, y, 0)
	end
	body.Grounded = grounded
	function body.Face(direction)
		facing = direction.X
	end
	function body.Press(key, isDown)
		down[key] = isDown
	end
	function body.Clock()
		return time
	end
	function body.Wait()
		time += 1 / 60
		if grounded() then
			speed = if down.Space then 50 else 0
		else
			speed -= 196.2 / 60
		end
		local nextX = x + (if down.W then facing * 16 / 60 else 0)
		for _, wall in walls or {} do
			if (x - wall[1]) * (nextX - wall[1]) <= 0 and y < wall[2] then
				nextX = x
			end
		end
		x = nextX
		local floor = floorAt()
		y += speed / 60
		if floor and y < floor then
			y, speed = floor, 0
		end
	end
	return body, down
end
local function stop(x, y, jump)
	return { Position = Vector3.new(x, y, 0), Jump = jump }
end

local body, down = world({ { -5, 60, 0 } })
local result = Walker.follow(body, { stop(20, 0), stop(50, 0) })
test(
	"an open way is walked in about 3 s",
	result.Reached and math.abs(result.Seconds - 3) < 0.3,
	result.Text
)
test("all keys are released", not down.W and not down.Space)
result = Walker.follow(world({ { -5, 60, 0 } }, { { 30, 12 } }), { stop(20, 0), stop(50, 0) })
test(
	"a wall stops it",
	not result.Reached and string.find(result.Text, "stuck at 30") ~= nil,
	result.Text
)
local function jump(gap, rise)
	local floors = { { -5, 20, 0 }, { 20 + gap, 60 + gap, rise } }
	local route = { stop(19.5, 0), stop(24 + gap, rise, true), stop(40 + gap, rise) }
	return Walker.follow(world(floors), route, { Arrive = 0.75, Delay = 0.03 })
end
test("a gap of 5 is jumped", jump(5, 0).Reached, jump(5, 0).Text)
test("a gap of 12 is not", string.find(jump(12, 0).Text, "fell") ~= nil, jump(12, 0).Text)
test("a ledge of 4 is climbed", jump(1, 4).Reached, jump(1, 4).Text)
test("a ledge of 8 is not", not jump(1, 8).Reached, jump(1, 8).Text)
result = Walker.follow(world({ { -5, 60, 0 } }), { stop(20, 8) })
test("standing below the goal is not reaching it", not result.Reached, result.Text)
result = Walker.follow(world({ { -5, 900, 0 } }), { stop(800, 0) }, { Limit = 5 })
test("the time limit ends it", string.find(result.Text, "not done after 5") ~= nil, result.Text)
body = world({ { -5, 60, 0 } })
body.Face = function()
	error("no camera")
end
result = Walker.follow(body, { stop(20, 0) })
test("an error ends it with a reason", string.find(result.Text, "no camera") ~= nil, result.Text)

result = Walker.follow(world({ { -5, 60, 0 } }), {})
test("a route without stops is no success", result.Text == "the route has no stops", result.Text)

-- Measuring a jump in the same small world: 50 up, 196.2 down, 16 forward. It counts in steps of
-- 1/60 s, which makes its jump 0.4 higher and up to 0.5 longer than the formula.
printed = {}
body, down = world({ { -100, 100, 0 } })
local measured, text = Walker.measure(body, Vector3.new(1, 0, 0))
local near = measured and math.abs(measured.Height - 6.37) < 0.5
test("the measured height is near the formula", near, text)
test(
	"the measured distance is at most one step off",
	measured and math.abs(measured.Distance - 8.5) < 0.27,
	text
)
test("the measured speed", measured and math.abs(measured.Speed - 16) < 0.1, text)
test("keys are released after measuring", not down.W and not down.Space)
local function unmeasured(floors, change)
	local broken = world(floors)
	if change then
		change(broken)
	end
	return select(2, Walker.measure(broken, Vector3.new(1, 0, 0)))
end
text = unmeasured({ { -100, 10, 0 } })
test("no floor for the run-up is no measurement", string.find(text, "no floor") ~= nil, text)
text = unmeasured({ { -100, 26, 0 }, { 26, 90, -4 } })
test("landing lower is no measurement", string.find(text, "another height") ~= nil, text)
text = unmeasured({ { -100, 26, 0 } })
test("falling for good is no measurement", string.find(text, "did not land") ~= nil, text)
text = unmeasured({ { -100, 100, 0 } }, function(broken)
	local press = broken.Press
	function broken.Press(key, isDown)
		press(key, isDown and key ~= "Space")
	end
end)
test("a locked jump is no measurement", string.find(text, "did not lift") ~= nil, text)

-- The real body, on fakes for the player's character.
local function character(rig, hip)
	local root = { Position = Vector3.new(0, 10, 0), Size = Vector3.new(2, 2, 1) }
	local parts = {
		Humanoid = { RigType = rig, HipHeight = hip, FloorMaterial = Enum.Material.Plastic },
		HumanoidRootPart = root,
		["Left Leg"] = { Size = Vector3.new(1, 2, 1) },
	}
	local model = {
		WaitForChild = function(_, name)
			return parts[name]
		end,
	}
	local blocked = { SendKey = function() end }
	services.Players = { LocalPlayer = { Character = model } }
	services.UserInputService = {
		CreateVirtualInput = function()
			return blocked
		end,
	}
	services.RunService = { Heartbeat = { Wait = function() end } }
	env.workspace.CurrentCamera = { CameraType = Enum.CameraType.Follow }
	return root, blocked
end
character(Enum.HumanoidRigType.R15, 2)
got = Walker.body().Feet().Y
test("feet of an R15 character", got == 7, got)
character(Enum.HumanoidRigType.R6, 0)
got = Walker.body().Feet().Y
test("feet of an R6 character", got == 7, got)
for _, case in { "arrives", "is stuck", "cannot press" } do
	local _, input = character(Enum.HumanoidRigType.R6, 0)
	if case == "cannot press" then
		input.SendKey = function()
			error("chat has focus")
		end
	end
	local real = Walker.body()
	local turned = false
	local face = real.Face
	real.Face = function(direction)
		face(direction)
		turned = env.workspace.CurrentCamera.CameraType == Enum.CameraType.Scriptable
	end
	local good, answer = pcall(Walker.follow, real, { stop(if case == "arrives" then 1 else 50, 7) }, {
		Stall = 0.01,
	})
	local after = env.workspace.CurrentCamera.CameraType
	test(`the camera is given back when it {case}`, good and after == Enum.CameraType.Follow, answer)
	test(`the result when it {case}`, good and answer.Reached == (case == "arrives"), answer)
	test(`the camera was turned when it {case}`, turned == (case == "is stuck"), turned)
end

local function path(status, last, breaks)
	services.PathfindingService = {
		CreatePath = function()
			return {
				Status = status,
				ComputeAsync = function()
					if breaks then
						error("busy")
					end
				end,
				GetWaypoints = function()
					return {
						{ Position = Vector3.new(0, 0, 0), Action = Enum.PathWaypointAction.Walk },
						{ Position = Vector3.new(last, 0, 0), Action = Enum.PathWaypointAction.Jump },
					}
				end,
			}
		end,
	}
	return Walker.path(Vector3.new(0, 0, 0), Vector3.new(50, 0, 0))
end
local full = path(Enum.PathStatus.Success, 49)
test("a full path becomes a route with its jump", full and #full == 2 and full[2].Jump == true)
test("a path that ends early is refused", path(Enum.PathStatus.Success, 30) == nil)
test("a path without success is refused", path(Enum.PathStatus.NoPath, 49) == nil)
test("a failed request is refused", path(Enum.PathStatus.Success, 49, true) == nil)

-- The trigger zone written out in roblox.md.
local written = fs.readFile("../references/roblox.md")
local zoneCode = string.match(written, "```luau\n(%-%- `inside` is the last answer.-)\n```")
local isIn = luau.load(`{zoneCode}\nreturn isIn`, { debugName = "zone", environment = env })()
local zone = Instance.new("Part")
zone.Size, zone.CFrame = Vector3.new(10, 10, 20), at(100, 5, 0, 90)
local function enters(places)
	local inside, count = false, 0
	for _, x in places do
		local now = isIn(zone, Vector3.new(x, 5, 0), inside)
		count += if now and not inside then 1 else 0
		inside = now
	end
	return count, inside
end
local count, inside = enters({ 80, 89.9, 90.1, 89.9, 88, 90.1, 86.5 })
test("walking on the edge of a trigger zone enters it once", count == 1 and inside, count)
count, inside = enters({ 90.1, 85.9, 89.9 })
test("beyond the leaving distance the zone is left", count == 1 and not inside, count)
test("coming back enters it again", enters({ 90.1, 85.9, 90.1 }) == 2)

print(if failed == 0 then "all tests passed" else `{failed} tests failed`)
process.exit(if failed == 0 then 0 else 1)
