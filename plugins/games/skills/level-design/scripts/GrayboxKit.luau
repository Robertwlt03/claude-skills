--!strict
-- Gray building pieces for a Roblox level: floor, platform, wall with doors, ramp, stairs, spawn.
-- Every size comes from the one table below, so a change there changes the whole level.
--
-- Start:  put it as ModuleScript "GrayboxKit" next to GrayboxBuild and call it from a chunk's Make
--         function (references/roblox.md has the call). It makes parts only inside `parent`.
-- Needs:  nothing but the engine. Units are studs.
--
-- What the frames mean: `top` is the middle of a surface to stand on. `foot` is the middle of a
-- lower edge: a wall runs along its X axis, ramp and stairs climb along its LookVector.

export type Door = { Offset: number?, Width: number?, Height: number?, Traffic: string? }
export type Span = { From: number, To: number }

local Kit = {}

Kit.Sizes = {
	DoorWidth = 10, -- where players meet: two pass each other and the camera fits
	SingleWidth = 5, -- quiet single-file doors only; path agents are 4 wide by default
	DoorHeight = 10,
	WallHeight = 12,
	WallThickness = 1,
	FloorThickness = 1,
	StepRise = 1,
	StepRun = 2,
	RampRun = 2.5, -- studs forward per stud up, about 22 degrees
	Landing = 8, -- square platform a character can rest on
}

local Shade = {
	Ground = Color3.fromRGB(170, 170, 170),
	Upright = Color3.fromRGB(110, 110, 110),
	Climb = Color3.fromRGB(205, 205, 205),
}

local THIN = 0.001 -- spans shorter than this are rounding, not walls

local function put(parent: Instance, class: string, name: string, shade: Color3): any
	local part: any = Instance.new(class)
	part.Name = name
	part.Color = shade
	part.Material = Enum.Material.SmoothPlastic
	part.Anchored = true
	part.Parent = parent
	return part
end

-- Gives a part its place. The engine quietly turns a size of 0 or less into 0.05, so refuse it.
local function fit(part: any, middle: CFrame, size: Vector3): any
	if math.min(size.X, size.Y, size.Z) > 0 then
		part.Size = size
		part.CFrame = middle
		return part
	end
	return error(`{part.Name}: a size of {size} is not possible`)
end

-- Seen or measured only: nothing collides with it, touches it or hits it with a ray.
local function untouchable(part: any): any
	part.CanCollide, part.CanTouch, part.CanQuery = false, false, false
	return part
end

function Kit.floor(parent: Instance, name: string, top: CFrame, width: number, depth: number): any
	local thickness = Kit.Sizes.FloorThickness
	local floor = put(parent, "Part", name, Shade.Ground)
	floor:SetAttribute("GrayboxWalk", true)
	floor:SetAttribute("GrayboxSupport", true) -- may hang in the air on purpose
	return fit(floor, top - top.UpVector * thickness / 2, Vector3.new(width, thickness, depth))
end

function Kit.platform(
	parent: Instance,
	name: string,
	top: CFrame,
	width: number?,
	depth: number?
): any
	local side = width or Kit.Sizes.Landing
	return Kit.floor(parent, name, top, side, depth or side)
end

-- What is left of a line from 0 to `length` once the openings are cut out, from left to right.
-- An opening that does not lie wholly in a remaining span gives nil and the opening's number;
-- sticking out by no more than THIN is rounding and gets cut off.
function Kit.solidSpans(length: number, openings: { Span }): ({ Span }?, number?)
	local spans: { Span } = { { From = 0, To = length } }
	for number, opening in openings do
		local home: number? = nil
		for index, span in spans do
			if opening.From >= span.From - THIN and opening.To <= span.To + THIN then
				home = index
			end
		end
		if not home then
			return nil, number
		end
		local whole = spans[home]
		spans[home] = { From = whole.From, To = math.max(whole.From, opening.From) }
		table.insert(spans, home + 1, { From = math.min(whole.To, opening.To), To = whole.To })
	end
	local solid: { Span } = {}
	for _, span in spans do
		if span.To - span.From > THIN then
			table.insert(solid, span)
		end
	end
	return solid, nil
end

function Kit.wall(
	parent: Instance,
	name: string,
	foot: CFrame,
	length: number,
	doors: { Door }?,
	height: number?
)
	local sizes = Kit.Sizes
	local tall = height or sizes.WallHeight
	local corner = foot * CFrame.new(-length / 2, 0, 0) -- lower left end; spans count from here

	local function fill(label: string, span: Span, bottom: number, top: number): any
		local middle = corner * CFrame.new((span.From + span.To) / 2, (bottom + top) / 2, 0)
		local size = Vector3.new(span.To - span.From, top - bottom, sizes.WallThickness)
		return fit(put(parent, "Part", `{name}_{label}`, Shade.Upright), middle, size)
	end

	local openings: { Span } = {}
	local tops: { number } = {}
	for number, door in doors or {} :: { Door } do
		local usual = if door.Traffic == "single" then sizes.SingleWidth else sizes.DoorWidth
		local half = (door.Width or usual) / 2
		local center = length / 2 + (door.Offset or 0)
		openings[number] = { From = center - half, To = center + half }
		tops[number] = door.Height or sizes.DoorHeight
	end
	local solid, misfit = Kit.solidSpans(length, openings)
	for number, top in tops do
		local fits = top > 0 and top <= tall + THIN -- not a number fails both
		misfit = misfit or if fits then nil else number
	end
	if misfit or not solid then
		error(`{name}: door {misfit} does not fit into a wall of {length} x {tall}`)
	end

	for number, span in solid :: { Span } do
		fill(`Solid{number}`, span, 0, tall)
	end
	for number, opening in openings do
		if tall - tops[number] > THIN then
			fill(`Above{number}`, opening, tops[number], tall)
		end
		local passage = untouchable(fill(`Door{number}`, opening, 0, tops[number]))
		passage.Transparency = 1
		local single = (doors :: { Door })[number].Traffic == "single"
		passage:SetAttribute("GrayboxDoor", if single then "single" else "meet")
	end
end

-- The way from a low edge to a high edge, given by the middle of each: forward on the ground,
-- upward, and an orientation whose Z axis points forward, because a WedgePart is highest there.
local function climb(low: Vector3, high: Vector3, up: Vector3): (Vector3, Vector3, CFrame)
	local upward = up * (high - low):Dot(up)
	local forward = high - low - upward
	return forward, upward, CFrame.fromMatrix(Vector3.zero, up:Cross(forward.Unit), up)
end

-- Fills the space under the line between two edges. The middle of the line is the middle of the
-- part, for a wedge as for a block.
local function between(part: any, low: Vector3, high: Vector3, up: Vector3, width: number): any
	local forward, upward, turn = climb(low, high, up)
	local size = Vector3.new(width, upward:Dot(up), forward.Magnitude)
	return fit(part, turn + (low + high) / 2, size)
end

local function highEdge(name: string, foot: CFrame, rise: number, run: number): Vector3
	if rise > 0 and run > 0 then
		return (foot * CFrame.new(0, rise, -run)).Position
	end
	return error(`{name}: it cannot climb {rise} over a length of {run}`)
end

function Kit.ramp(
	parent: Instance,
	name: string,
	foot: CFrame,
	width: number,
	rise: number,
	run: number?
): any
	local high = highEdge(name, foot, rise, run or rise * Kit.Sizes.RampRun)
	local ramp = put(parent, "WedgePart", name, Shade.Climb)
	ramp:SetAttribute("GrayboxWalk", true)
	return between(ramp, foot.Position, high, foot.UpVector, width)
end

-- The steps are for the eye; the character walks on an invisible wedge through the step noses.
-- The first nose is one step high, so the wedge begins one step before `foot`: leave that much
-- floor free. Returns how long the stairs are.
function Kit.stairs(
	parent: Instance,
	name: string,
	foot: CFrame,
	width: number,
	rise: number
): number
	local steps = math.max(1, math.ceil(rise / Kit.Sizes.StepRise - THIN))
	local run = steps * Kit.Sizes.StepRun
	local low, up = foot.Position, foot.UpVector
	local high = highEdge(name, foot, rise, run)
	local forward, upward = climb(low, high, up)
	local tread, riser = forward / steps, upward / steps

	for step = 1, steps do
		local back = low + tread * step + riser * step
		local block = put(parent, "Part", `{name}_Step{step}`, Shade.Climb)
		between(block, low + tread * (step - 1), back, up, width)
		if step < steps then
			untouchable(block)
		else
			block:SetAttribute("GrayboxWalk", true) -- the last step is the landing
		end
	end

	local slope = put(parent, "WedgePart", `{name}_Slope`, Shade.Climb)
	slope.Transparency = 1
	slope:SetAttribute("GrayboxWalk", true)
	between(slope, low - tread, high - tread, up, width)
	return run
end

function Kit.spawn(parent: Instance, name: string, top: CFrame): any
	local plate = Vector3.new(Kit.Sizes.Landing, 0.2, Kit.Sizes.Landing)
	local spawn = put(parent, "SpawnLocation", name, Shade.Climb)
	return fit(spawn, top + top.UpVector * plate.Y / 2, plate)
end

return Kit
