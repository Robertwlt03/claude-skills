--!strict
-- Writes down how a body falls and gets up, step by step, for fall-check.mjs.
--
-- Works with Ragdoll.luau, whose attribute gives the moments, and with any other ragdoll: call
-- `mark("fall")`, `mark("rise")` and `mark("up")` yourself. For a test in Studio, never for
-- players. Run it on the server and on a client that only watches: a jump often shows on one only.
--   local trace = FallTrace.start(model, "knock-down")     -- a moment before the hit
--   ... fall, get up, one second more ...
--   local text = trace.stop()
-- A StringValue holds at most 200,000 characters, a few seconds of an R15 body. Put a longer
-- text into several with string.sub and join them again. Copy the text into a file, then:
--   node fall-check.mjs fall.json
--
-- State of proof: ran in Lune against stand-ins. It has NOT run in Studio yet.

local FallTrace = {}

export type Kind = "death" | "knock-down" | "stumble"
export type Trace = { mark: (moment: string) -> (), stop: () -> string }

local ROOT = "HumanoidRootPart"
local MOMENTS = { down = "fall", dead = "fall", stumble = "fall", rising = "rise", up = "up" }

local function rounded(value: number, digits: number): number
	local scale = 10 ^ digits
	return math.round(value * scale) / scale
end

local function listed(vector: Vector3): { number }
	return { rounded(vector.X, 3), rounded(vector.Y, 3), rounded(vector.Z, 3) }
end

-- Place, then the turn as a quaternion x, y, z, w.
local function placed(place: CFrame): { number }
	local axis, angle = place:ToAxisAngle()
	local turn = axis.Unit * math.sin(angle / 2)
	return {
		rounded(place.X, 2),
		rounded(place.Y, 2),
		rounded(place.Z, 2),
		rounded(turn.X, 3),
		rounded(turn.Y, 3),
		rounded(turn.Z, 3),
		rounded(math.cos(angle / 2), 3),
	}
end

-- Everything a fall changes and a get-up has to put back.
local function stateOf(model: Model): { [string]: any }
	local state: { [string]: any } = {}
	for _, found in model:GetDescendants() do
		if found:IsA("AnimationConstraint") then
			state[`{found.Name} joint on`] = found.Enabled
			state[`{found.Name} joint kinematic`] = found.IsKinematic
			state[`{found.Name} joint strength`] = rounded(found.AngularStrength, 3)
		elseif found:IsA("BasePart") and found.Parent == model then
			state[`{found.Name} collides`] = found.CanCollide
			state[`{found.Name} group`] = found.CollisionGroup
		end
	end
	return state
end

function FallTrace.start(model: Model, kind: Kind): Trace
	local RunService = game:GetService("RunService")
	local root = model:WaitForChild(ROOT) :: BasePart
	local parts: { BasePart }, rows, joints = {}, {}, {}
	for _, part in model:GetChildren() do
		if part:IsA("BasePart") and part ~= root then
			table.insert(parts, part)
			table.insert(rows, { name = part.Name, size = listed(part.Size), mass = part.Mass })
		end
	end
	for _, found in model:GetDescendants() do
		if found:IsA("BallSocketConstraint") and found.Attachment0 and found.Attachment1 then
			local one, two = found.Attachment0, found.Attachment1
			table.insert(joints, {
				above = (one.Parent :: Instance).Name,
				below = (two.Parent :: Instance).Name,
				c0 = listed(one.Position),
				c1 = listed(two.Position),
			})
		end
	end
	local start, events, frames, pushed = os.clock(), {}, {}, false
	local before = stateOf(model)
	local down = RaycastParams.new()
	down.FilterDescendantsInstances = { model }
	down.RespectCanCollide = true

	local function mark(moment: string)
		events[moment] = events[moment] or rounded(os.clock() - start, 4)
	end
	local heard = model:GetAttributeChangedSignal("Ragdoll"):Connect(function()
		local words = string.split(tostring(model:GetAttribute("Ragdoll")), " ")
		pushed = pushed or #words > 2
		if MOMENTS[words[1]] then
			mark(MOMENTS[words[1]])
		end
	end)
	local step = RunService.PostSimulation:Connect(function()
		local places = {}
		for index, part in parts do
			places[index] = placed(part.CFrame)
		end
		local found = workspace:Raycast(root.Position, Vector3.new(0, -50, 0), down)
		table.insert(frames, {
			t = rounded(os.clock() - start, 4),
			floor = if found then rounded(found.Position.Y, 2) else nil,
			places = places,
		})
	end)
	return {
		mark = mark,
		stop = function(): string
			heard:Disconnect()
			step:Disconnect()
			return game:GetService("HttpService"):JSONEncode({
				kind = kind,
				unit = "studs",
				events = events,
				pushed = pushed,
				parts = rows,
				joints = joints,
				before = before,
				after = stateOf(model),
				frames = frames,
			})
		end,
	}
end

return FallTrace
