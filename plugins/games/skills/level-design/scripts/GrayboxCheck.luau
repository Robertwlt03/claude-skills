--!strict
-- Reads a built level and reports what is wrong with it: loose parts, overlaps, floating parts,
-- cracks to trip over, doors too narrow, blocked spawns, too many parts. It changes nothing.
--
-- Start:  require it in Studio's edit mode and call Check.report(root)
--         (references/roblox.md has the call and what each finding means).
-- Needs:  nothing but the engine. Blocks and WedgeParts are measured exactly; every other shape
--         counts as its bounding box, and the notes say how many there were. Terrain is left out.

export type Finding = { Kind: string, Where: string, Text: string }
export type Options = {
	MeetWidth: number?,
	SingleWidth: number?,
	DoorHeight: number?,
	Overlap: number?,
	Crack: number?,
	MaxParts: number?,
}
type Add = (kind: string, where: string, text: string) -> ()
type Shape = {
	Part: any,
	Name: string,
	Points: { Vector3 },
	Normals: { Vector3 },
	Edges: { Vector3 },
	Low: Vector3,
	High: Vector3,
}

local Check = {}

-- Starting values. Widths hold for the default character, about 4 wide and 5 high.
Check.Limits = {
	MeetWidth = 8,
	SingleWidth = 5,
	DoorHeight = 8,
	Overlap = 0.05,
	Crack = 1,
	MaxParts = 5000,
}

local TOUCH = 0.05 -- closer than this counts as touching
local APPROACH = 2 -- studs free on each side of a door: the radius of the default path agent

local function shapeOf(part: any, frame: CFrame, size: Vector3, isWedge: boolean): Shape
	local x, y, z = size.X / 2, size.Y / 2, size.Z / 2
	local corners = {}
	for _, sideX in { -x, x } do
		for _, sideZ in { -z, z } do
			table.insert(corners, Vector3.new(sideX, -y, sideZ))
			if not isWedge or sideZ > 0 then -- a wedge is high at its back only
				table.insert(corners, Vector3.new(sideX, y, sideZ))
			end
		end
	end
	local points = {}
	local low = Vector3.new(math.huge, math.huge, math.huge)
	local high = -low
	for _, corner in corners do
		local point = frame:PointToWorldSpace(corner)
		low, high = low:Min(point), high:Max(point)
		table.insert(points, point)
	end
	local normals = { frame.RightVector, frame.UpVector, frame.LookVector }
	local edges = table.clone(normals)
	if isWedge then
		table.insert(normals, frame:VectorToWorldSpace(Vector3.new(0, z, -y).Unit))
		table.insert(edges, frame:VectorToWorldSpace(Vector3.new(0, y, z).Unit))
	end
	local name = if part then part:GetFullName() else ""
	return {
		Part = part,
		Name = name,
		Points = points,
		Normals = normals,
		Edges = edges,
		Low = low,
		High = high,
	}
end

local function span(points: { Vector3 }, axis: Vector3): (number, number)
	local low, high = math.huge, -math.huge
	for _, point in points do
		local value = point:Dot(axis)
		low, high = math.min(low, value), math.max(high, value)
	end
	return low, high
end

-- How far two shapes are apart; below zero, how deep they sit in each other.
local function distance(a: Shape, b: Shape): number
	local axes = table.clone(a.Normals)
	table.move(b.Normals, 1, #b.Normals, #axes + 1, axes)
	for _, one in a.Edges do
		for _, two in b.Edges do
			local cross = one:Cross(two)
			if cross.Magnitude > 0.001 then
				table.insert(axes, cross.Unit)
			end
		end
	end
	local best = -math.huge
	for _, axis in axes do
		local lowA, highA = span(a.Points, axis)
		local lowB, highB = span(b.Points, axis)
		best = math.max(best, lowB - highA, lowA - highB)
	end
	return best
end

local function near(a: Shape, b: Shape, reach: number): boolean
	return a.Low.Y - reach <= b.High.Y
		and b.Low.Y - reach <= a.High.Y
		and a.Low.Z - reach <= b.High.Z
		and b.Low.Z - reach <= a.High.Z
end

-- Calls `visit` for every pair closer than `reach`. Sorted along X, so far pairs are never met.
local function eachPair(shapes: { Shape }, reach: number, visit: (Shape, Shape, number) -> ())
	table.sort(shapes, function(a: Shape, b: Shape)
		return a.Low.X < b.Low.X
	end)
	for index, a in shapes do
		for other = index + 1, #shapes do
			local b = shapes[other]
			if b.Low.X - reach > a.High.X then
				break
			end
			if near(a, b, reach) then
				visit(a, b, distance(a, b))
			end
		end
	end
end

local function show(value: number): string
	return `{math.round(value * 100) / 100}`
end

local function isCrack(a: Shape, b: Shape, gap: number, limit: number): boolean
	local walkable = a.Part:GetAttribute("GrayboxWalk") and b.Part:GetAttribute("GrayboxWalk")
	return walkable == true and gap > TOUCH and gap < limit
end

-- Parts that hang together, found by walking from every part that may stand in the air.
local function held(shapes: { Shape }, links: { [Shape]: { Shape } }): { [Shape]: boolean }
	local reached: { [Shape]: boolean } = {}
	local queue = {}
	for _, shape in shapes do
		if shape.Part:GetAttribute("GrayboxSupport") then
			reached[shape] = true
			table.insert(queue, shape)
		end
	end
	while #queue > 0 do
		local shape = table.remove(queue) :: Shape
		for _, neighbor in links[shape] do
			if not reached[neighbor] then
				reached[neighbor] = true
				table.insert(queue, neighbor)
			end
		end
	end
	return reached
end

local function checkPairs(shapes: { Shape }, limits: any, add: Add): boolean
	local links: { [Shape]: { Shape } } = {}
	for _, shape in shapes do
		links[shape] = {}
	end
	eachPair(shapes, limits.Crack, function(a, b, gap)
		if gap <= TOUCH then
			table.insert(links[a], b)
			table.insert(links[b], a)
		end
		if gap < -limits.Overlap then
			add("overlap", a.Name, `{show(-gap)} deep in {b.Name}`)
		elseif isCrack(a, b, gap, limits.Crack) then
			add("crack", a.Name, `{show(gap)} wide gap to {b.Name}; close it or make it a jump`)
		end
	end)
	local reached = held(shapes, links)
	for _, shape in shapes do
		if next(reached) and not reached[shape] then
			add("floating", shape.Name, "touches nothing that leads to a floor or platform")
		end
	end
	return next(reached) ~= nil
end

-- The first solid part inside a box standing on `bottom`, a finger's breadth above it.
-- `skipWalk` leaves walkways out: a ramp may begin right behind a door.
local function blocker(
	bottom: CFrame,
	size: Vector3,
	shapes: { Shape },
	skipWalk: boolean?
): string?
	local lift = 0.1
	local body = Vector3.new(size.X, size.Y - lift, size.Z)
	local box = shapeOf(nil, bottom * CFrame.new(0, lift + body.Y / 2, 0), body, false)
	for _, shape in shapes do
		if box.High.X > shape.Low.X and shape.High.X > box.Low.X and near(box, shape, 0) then
			local skip = skipWalk and shape.Part:GetAttribute("GrayboxWalk")
			if not skip and distance(box, shape) < -TOUCH then
				return shape.Name
			end
		end
	end
	return nil
end

local function checkDoor(door: any, shapes: { Shape }, limits: any, add: Add)
	local bottom = door.CFrame * CFrame.new(0, -door.Size.Y / 2, 0)
	local single = door:GetAttribute("GrayboxDoor") == "single"
	local need = if single then limits.SingleWidth else limits.MeetWidth
	local size = Vector3.new(need, limits.DoorHeight, door.Size.Z)
	local first = blocker(bottom, size, shapes)
	if not first then
		-- A body is deeper than most walls: something right behind the opening blocks it as well.
		local deep = Vector3.new(size.X, size.Y, size.Z + 2 * APPROACH)
		local behind = blocker(bottom, deep, shapes, true)
		if behind then
			local text = `less than {APPROACH} studs free before or behind it: {behind}`
			add("door", door:GetFullName(), text)
		end
		return
	end
	local free = 0 -- the widest body, in steps of half a stud, that still fits
	while not blocker(bottom, Vector3.new(free + 0.5, size.Y, size.Z), shapes) do
		free += 0.5
	end
	local use = if single then "single file" else "players meeting"
	local text = `{free} free at {size.Y} height, {use} needs {need}; in the way: {first}`
	add("door", door:GetFullName(), text)
end

local function checkSpawns(spawns: { any }, shapes: { Shape }, add: Add)
	for _, spawn in spawns do
		local top = spawn.CFrame * CFrame.new(0, spawn.Size.Y / 2, 0)
		local first = blocker(top, Vector3.new(4, 8, 4), shapes)
		if first then
			add("spawn", spawn:GetFullName(), `no room to appear, in the way: {first}`)
		end
	end
	if #spawns == 0 then
		add("spawn", "level", "no SpawnLocation in here")
	end
end

function Check.run(root: Instance, options: Options?): ({ Finding }, { string })
	local limits: any = table.clone(Check.Limits)
	for name, value in (options or {}) :: any do
		if type(value) ~= "number" or limits[name] == nil then
			error(`option {name} = {value}: unknown, or not a number`)
		end
		limits[name] = value
	end
	local findings: { Finding } = {}
	local add: Add = function(kind, where, text)
		table.insert(findings, { Kind = kind, Where = where, Text = text })
	end

	local shapes: { Shape }, doors, spawns = {}, {}, {}
	local parts, rough = 0, 0
	for _, item in root:GetDescendants() do
		if not item:IsA("BasePart") or item:IsA("Terrain") then
			continue
		end
		local part: any = item
		parts += 1
		if not part.Anchored then
			add("loose", part:GetFullName(), "not anchored, it falls or gets pushed")
		end
		if part:GetAttribute("GrayboxDoor") then
			table.insert(doors, part)
		end
		if part:IsA("SpawnLocation") then
			table.insert(spawns, part)
		end
		if part.CanCollide then
			local isWedge = part.ClassName == "WedgePart"
			local isBlock = part.ClassName == "Part" and part.Shape == Enum.PartType.Block
			rough += if isWedge or isBlock or part:IsA("SpawnLocation") then 0 else 1
			table.insert(shapes, shapeOf(part, part.CFrame, part.Size, isWedge))
		end
	end

	local hasSupport = checkPairs(shapes, limits, add)
	for _, door in doors do
		checkDoor(door, shapes, limits, add)
	end
	checkSpawns(spawns, shapes, add)
	if parts > limits.MaxParts then
		add("budget", "level", `{parts} parts, planned were {limits.MaxParts}`)
	end

	local notes = { `{parts} parts read, {#shapes} of them solid, {#doors} doors` }
	if rough > 0 then
		table.insert(notes, `{rough} parts of other shapes measured as boxes only`)
	end
	if not hasSupport then
		table.insert(notes, "floating parts NOT checked: nothing has the attribute GrayboxSupport")
	end
	if #doors == 0 then
		table.insert(notes, "door widths NOT checked: nothing has the attribute GrayboxDoor")
	end
	return findings, notes
end

function Check.report(root: Instance, options: Options?): number
	local findings, notes = Check.run(root, options)
	for _, finding in findings do
		print(`{string.upper(finding.Kind)}  {finding.Where}: {finding.Text}`)
	end
	for _, note in notes do
		print(`note: {note}`)
	end
	print(`{#findings} findings`)
	return #findings
end

-- One line per solid or touchable part. Take it before and after decorating: the two must match.
function Check.collision(root: Instance): string
	local lines = {}
	for _, item in root:GetDescendants() do
		local part: any = item
		if item:IsA("BasePart") and (part.CanCollide or part.CanTouch or part.CanQuery) then
			local line = { item.ClassName }
			for _, value in { part.CFrame:GetComponents() } do
				table.insert(line, show(value + 0))
			end
			for _, value in { part.Size.X, part.Size.Y, part.Size.Z } do
				table.insert(line, show(value))
			end
			table.insert(line, `{part.CanCollide} {part.CanTouch} {part.CanQuery}`)
			table.insert(lines, table.concat(line, " "))
		end
	end
	table.sort(lines)
	return table.concat(lines, "\n")
end

-- The movement block for reach.mjs, read from the place. Scripts may change these at run time.
function Check.movement(): string
	local starter: any = game:GetService("StarterPlayer")
	local usesPower = starter.CharacterUseJumpPower
	local jump = if usesPower
		then `"jumpSpeed": {show(starter.CharacterJumpPower)}`
		else `"jumpHeight": {show(starter.CharacterJumpHeight)}`
	return `"movement": \{ "speed": {show(starter.CharacterWalkSpeed)}, {jump}, `
		.. `"gravity": {show(workspace.Gravity)}, "maxSlope": {show(starter.CharacterMaxSlopeAngle)}, `
		.. `"source": "StarterPlayer and Workspace in the place" \}`
end

return Check
