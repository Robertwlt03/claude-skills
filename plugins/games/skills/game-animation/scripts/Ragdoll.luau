--!strict
-- Lets an R15 character with the new joints fall as a limp body: death, knock-down with get-up,
-- and a stumble in which only the upper body goes soft.
--
-- The server decides, switches the joints and keeps the clock. The machine that owns the body
-- (the player's own client, the server for an NPC) gives it speed and stands it up. Every client
-- blends the get-up for itself, because poses of joints are not sent over the network.
-- No client is asked for anything, so there is no remote to abuse.
--
-- Put this file into ReplicatedStorage as a ModuleScript named Ragdoll. Both scripts begin with
-- `local Ragdoll = require(game:GetService("ReplicatedStorage"):WaitForChild("Ragdoll"))`:
--   -- Script on the server; also set StarterPlayer.CharacterBreakJointsOnDeath to false.
--   -- Once per NPC, and in `player.CharacterAdded` for each new character of a player.
--   local body = Ragdoll.serve(character)
--   body:hit(0.4, direction * 12, "UpperTorso")  -- light: stumble; several in a row: fall
--   body:hit(1, direction * 30, "Head")          -- heavy: fall. Call it before the damage
--   body:hold("caught") ... body:release("caught") -- stays down until every reason is gone
--   -- LocalScript in StarterPlayerScripts, once for all bodies
--   Ragdoll.watch({ fall = function(model) ... end,            -- stop your clips, lock the input
--       rise = function(model, onBack) ... end,                -- play the get-up clip
--       up = function(model) ... end })                        -- give the input back
-- The hooks run on the machine that owns the body; for an NPC give them to `Ragdoll.serve`.
--
-- Needs the joints every R15 avatar has from February 18, 2027: an AnimationConstraint and a
-- BallSocketConstraint per joint. R6 and rigs with Motor6D are refused, see references/ragdoll.md.
-- State of proof: the decisions (first half) are tested in Lune. The engine half ran there against
-- stand-ins only. It has NOT run in Studio yet. Every number is a starting value to tune.

local Ragdoll = {}

export type State = "up" | "stumble" | "down" | "rising" | "dead"
export type Book = {
	state: State, -- never "stumble": that is only an order
	number: number, -- one per knock-down or stumble, so that late work can see it is late
	reasons: { [string]: number },
	since: number,
	calm: number,
	lost: number,
	lostAt: number,
	safeUntil: number,
}
export type Order = { state: State, number: number, push: Vector3?, part: string? }
export type Hooks = {
	fall: ((model: Model) -> ())?,
	rise: ((model: Model, onBack: boolean) -> ())?,
	up: ((model: Model) -> ())?,
}

local DEFAULTS = {
	fallAt = 1, -- lost balance from which a body falls
	recover = 0.5, -- balance that comes back per second
	stumble = 0.6, -- seconds the upper body is soft
	softness = 0.08, -- AngularStrength meanwhile; 1 is the stiff value
	lie = 1.2, -- seconds on the ground at least
	calmSpeed = 3, -- studs a second below which the hips count as still ...
	calm = 0.35, -- ... for this long
	longest = 6, -- then it gets up, still or not
	rise = 1.6, -- length of your get-up clip
	blend = 0.5, -- seconds from the lying pose into that clip
	guard = 1, -- seconds after the get-up in which hits do not count
	pushSpeed = 40, -- most a hit may change the speed of the whole body
	partSpeed = 60, -- most it may change one part
	reach = 1.5, -- studs around the hit that take most of the push
	carrySpeed = 150, -- most speed taken over from the animation
	carrySpin = 30, -- the same for turning, in radians a second
	sideStep = 10, -- studs to the last standing place, when there is no room to stand here
	bodies = 8, -- dead NPCs lying around at once
	bodyLife = 8, -- seconds each of them stays
}
export type Settings = typeof(DEFAULTS)

function Ragdoll.settings(changes: { [string]: number }?): Settings
	local set: any = table.clone(DEFAULTS)
	for name, value in changes or {} do
		assert(set[name], `no setting named {name}`)
		set[name] = value
	end
	return set
end

-- ---- Decisions: no engine calls, tested in ragdoll.test.luau ------------------------------

function Ragdoll.newBook(): Book
	return {
		state = "up" :: State,
		number = 0,
		reasons = {},
		since = 0,
		calm = 0,
		lost = 0,
		lostAt = 0,
		safeUntil = 0,
	}
end

-- True when the body starts to fall now; false when it lies already or is dead.
function Ragdoll.fall(book: Book, now: number): boolean
	if book.state == "dead" or book.state == "down" then
		return false
	end
	book.state, book.since, book.calm, book.lost = "down", now, 0, 0
	book.number += 1
	return true
end

-- Light hits add up and wear off. A body that gets up can be knocked down again; a stumble
-- would only break its blend, so it is left out.
function Ragdoll.hit(book: Book, now: number, strength: number, set: Settings): State?
	if not (strength > 0) or book.state == "dead" or book.state == "down" then
		return nil
	end
	if book.state == "up" and now < book.safeUntil then
		return nil
	end
	book.lost = math.max(0, book.lost - set.recover * (now - book.lostAt)) + strength
	book.lostAt = now
	if book.lost >= set.fallAt then
		Ragdoll.fall(book, now)
		return "down"
	elseif book.state == "up" then
		book.number += 1
		return "stumble"
	end
	return nil
end

-- Reasons are counted one by one: whoever lets go ends only its own.
function Ragdoll.hold(book: Book, now: number, reason: string): boolean
	if book.state == "dead" then
		return false
	end
	book.reasons[reason] = (book.reasons[reason] or 0) + 1
	return Ragdoll.fall(book, now)
end

function Ragdoll.release(book: Book, now: number, reason: string)
	local count = book.reasons[reason]
	if count then
		book.reasons[reason] = if count > 1 then count - 1 else nil
		-- The body may have been dropped from a height: it has to come to rest anew.
		book.since, book.calm = now, 0
	end
end

function Ragdoll.die(book: Book): boolean
	if book.state == "dead" then
		return false
	end
	if book.state ~= "down" then
		book.number += 1
	end
	book.state, book.reasons = "dead", {}
	return true
end

-- Once per step while the body is not up. Waiting for rest alone would hang on a body that
-- rocks on an edge, so the longest time counts too.
function Ragdoll.tick(book: Book, now: number, dt: number, speed: number, set: Settings): State?
	if book.state == "rising" and now - book.since >= set.rise then
		book.state, book.lost, book.safeUntil = "up", 0, now + set.guard
		return "up"
	elseif book.state ~= "down" or next(book.reasons) then
		return nil
	end
	book.calm = if speed < set.calmSpeed then book.calm + dt else 0
	local lying = now - book.since
	if lying >= set.longest or (lying >= set.lie and book.calm >= set.calm) then
		book.state, book.since = "rising", now
		return "rising"
	end
	return nil
end

-- One line of text in one attribute, so nothing of an order can arrive without the rest.
function Ragdoll.write(order: Order): string
	local text = `{order.state} {order.number}`
	local push = order.push
	if push then
		text ..= string.format(" %.2f %.2f %.2f %s", push.X, push.Y, push.Z, order.part or "")
	end
	return text
end

local STATES = { up = true, stumble = true, down = true, rising = true, dead = true }

function Ragdoll.read(text: unknown): Order?
	if typeof(text) ~= "string" then
		return nil
	end
	local state, number, rest = string.match(text, "^(%a+) (%d+)(.*)$")
	if not state or not STATES[state] then
		return nil
	end
	local order: Order = { state = state :: State, number = tonumber(number) :: number }
	local x, y, z, part = string.match(rest :: string, "^ (%S+) (%S+) (%S+) (.*)$")
	local a, b, c = tonumber(x), tonumber(y), tonumber(z)
	if a and b and c then
		order.push = Vector3.new(a, b, c)
		order.part = if part ~= "" then part else nil
	end
	return order
end

-- Shortens a vector to `most`. NaN and infinity become zero, never a flying body.
function Ragdoll.cap(vector: Vector3, most: number): Vector3
	local size = vector.Magnitude
	if size ~= size or size == math.huge then
		return Vector3.zero
	end
	return if size > most then vector * (most / size) else vector
end

export type Weighed = { name: string, mass: number, place: Vector3 }

-- Impulse per part for a hit that changes the speed of the whole body by `push`. Parts near the
-- hit get more of it. What the cap per part cuts off is lost on purpose.
function Ragdoll.spread(
	parts: { Weighed },
	at: Vector3,
	push: Vector3,
	set: Settings
): { [string]: Vector3 }
	local wanted = Ragdoll.cap(push, set.pushSpeed)
	local mass, weighed = 0, 0
	local shares: { number } = {}
	for index, part in parts do
		local away = (part.place - at).Magnitude / set.reach
		shares[index] = math.exp(-away * away) + 0.05 -- the far end feels a little too
		mass += part.mass
		weighed += part.mass * shares[index]
	end
	local impulses = {}
	for index, part in parts do
		local change = Ragdoll.cap(wanted * (mass * shares[index] / weighed), set.partSpeed)
		impulses[part.name] = change * part.mass
	end
	return impulses
end

-- Speed and turning speed of a part from two places it was at, `dt` seconds apart.
function Ragdoll.motion(
	before: CFrame,
	after: CFrame,
	dt: number,
	set: Settings
): (Vector3, Vector3)
	if not (dt > 0) then
		return Vector3.zero, Vector3.zero
	end
	local axis, angle = (after * before:Inverse()).Rotation:ToAxisAngle()
	return Ragdoll.cap((after.Position - before.Position) / dt, set.carrySpeed),
		Ragdoll.cap(axis * (angle / dt), set.carrySpin)
end

-- The joint's Transform that puts `below` where it is, seen from `above`. The same rule as for
-- Motor6D: below = above * c0 * Transform * c1:Inverse().
function Ragdoll.offset(c0: CFrame, c1: CFrame, above: CFrame, below: CFrame): CFrame
	return (above * c0):Inverse() * below * c1
end

-- Where the root stands upright over the lying hips, and whether the body lies on its back.
-- On its back the feet point to where it will look, on its belly the head does.
function Ragdoll.standing(
	hips: CFrame,
	chest: CFrame,
	head: Vector3,
	floor: number,
	rootHeight: number
): (CFrame, boolean)
	local onBack = chest.LookVector.Y > 0
	local along = (head - hips.Position) * Vector3.new(1, 0, 1)
	if onBack then
		along = -along
	end
	if along.Magnitude < 0.2 then -- sits upright: keep looking where the hips look
		along = hips.LookVector * Vector3.new(1, 0, 1)
	end
	if along.Magnitude < 0.01 then
		along = Vector3.new(0, 0, -1)
	end
	local place = Vector3.new(hips.Position.X, floor + rootHeight, hips.Position.Z)
	return CFrame.lookAt(place, place + along), onBack
end

-- The place to stand up at: here if there is room, else the last standing place if it is near.
function Ragdoll.choose(here: CFrame, free: boolean, last: CFrame?, set: Settings): CFrame
	if free or not last or (last.Position - here.Position).Magnitude > set.sideStep then
		return here
	end
	return last
end

function Ragdoll.ease(share: number): number
	local part = math.clamp(share, 0, 1)
	return part * part * (3 - 2 * part)
end

-- How many of the bodies, oldest first, have to go.
function Ragdoll.expired(times: { number }, now: number, set: Settings): number
	local gone = math.max(0, #times - set.bodies)
	while gone < #times and now - times[gone + 1] >= set.bodyLife do
		gone += 1
	end
	return gone
end

-- ---- Engine: written from the documentation, not yet run in Studio --------------------------

local ATTRIBUTE, TAG, GROUP = "Ragdoll", "Ragdoll", "Ragdoll"
local ROOT = "HumanoidRootPart"

type Joint = { joint: AnimationConstraint, above: BasePart, below: BasePart }

-- The joint of the root stays switched on, so the root goes along with the hips. Joints are
-- looked up again for each order, because parts stream in and out.
local function jointsOf(model: Model): { Joint }
	local joints: { Joint } = {}
	for _, found in model:GetDescendants() do
		if found:IsA("AnimationConstraint") and found.Attachment0 and found.Attachment1 then
			local above, below = found.Attachment0.Parent, found.Attachment1.Parent
			if above and below and above:IsA("BasePart") and below:IsA("BasePart") then
				table.insert(joints, { joint = found, above = above, below = below })
			end
		end
	end
	return joints
end

-- What would make this body fall apart or not fall at all. An empty list is good.
function Ragdoll.problems(model: Model): { string }
	local joints, problems = jointsOf(model), {}
	if #joints == 0 then
		return { "no AnimationConstraint joints: R6 or a rig with Motor6D" }
	end
	local held: { [Instance]: { [Instance]: boolean } } = {}
	for _, found in model:GetDescendants() do
		if found:IsA("BallSocketConstraint") and found.Attachment0 and found.Attachment1 then
			local one, two =
				found.Attachment0.Parent :: Instance, found.Attachment1.Parent :: Instance
			held[one], held[two] = held[one] or {}, held[two] or {}
			held[one][two], held[two][one] = true, true
		end
	end
	for _, entry in joints do
		if
			entry.above.Name ~= ROOT and not (held[entry.above] and held[entry.above][entry.below])
		then
			table.insert(problems, `nothing holds {entry.below.Name} once its joint is off`)
		end
	end
	return problems
end

local function isLeg(part: BasePart): boolean
	return string.find(part.Name, "Leg") ~= nil or string.find(part.Name, "Foot") ~= nil
end

-- Runs the orders for one body on this machine. Returns a function that ends it.
local function follow(model: Model, hooks: Hooks, set: Settings): () -> ()
	local RunService = game:GetService("RunService")
	local Players = game:GetService("Players")
	local humanoid = model:WaitForChild("Humanoid") :: Humanoid
	local root = model:WaitForChild(ROOT) :: BasePart
	local isServer = RunService:IsServer()
	local job = 0 -- goes up with every order; waiting work of an older job stops
	local steps: { RBXScriptConnection } = {}
	local solid: { [BasePart]: boolean } = {}
	local limp = false
	local last: CFrame? = nil

	local function owns(): boolean
		local player = Players:GetPlayerFromCharacter(model)
		if player then
			return player == Players.LocalPlayer
		end
		return isServer
	end

	local function stopSteps()
		for _, connection in steps do
			connection:Disconnect()
		end
		table.clear(steps)
	end

	local function call(hook: any, ...: any)
		if hook then
			task.spawn(hook, model, ...)
		end
	end

	-- Speed first, push second, and only once the server's switch has arrived here: as long as
	-- the joints are on, all parts are one body and the last write would count for all of it.
	local function throw(
		order: Order,
		mine: number,
		switched: () -> boolean,
		only: (BasePart) -> boolean
	)
		local before: { [BasePart]: CFrame } = {}
		for _, entry in jointsOf(model) do
			if only(entry.below) then
				before[entry.below] = entry.below.CFrame
			end
		end
		local dt = RunService.PostSimulation:Wait()
		local speeds: { [BasePart]: { Vector3 } } = {}
		for part, place in before do
			speeds[part] = { Ragdoll.motion(place, part.CFrame, dt, set) }
		end
		local tries = 0
		while job == mine and not switched() and tries < 60 do
			tries += 1
			RunService.PostSimulation:Wait()
		end
		if job ~= mine then
			return
		elseif not switched() then
			warn(`{model.Name}: the joints never came loose, so the body gets no speed`)
			return
		end
		local weighed: { Weighed } = {}
		for part, speed in speeds do
			part.AssemblyLinearVelocity, part.AssemblyAngularVelocity = speed[1], speed[2]
			table.insert(weighed, { name = part.Name, mass = part.Mass, place = part.Position })
		end
		local push = order.push
		if push and #weighed > 0 then
			local struck = model:FindFirstChild(order.part or "")
			local at = if struck and struck:IsA("BasePart") then struck.Position else root.Position
			local impulses = Ragdoll.spread(weighed, at, push, set)
			for part in speeds do
				part:ApplyImpulse(impulses[part.Name])
			end
		end
	end

	local function off(): boolean
		for _, entry in jointsOf(model) do
			if entry.above.Name ~= ROOT then
				return not entry.joint.Enabled
			end
		end
		return false
	end

	local function soft(): boolean
		for _, entry in jointsOf(model) do
			if entry.below.Name == "UpperTorso" then
				return not entry.joint.IsKinematic
			end
		end
		return false
	end

	local function drop(order: Order, mine: number)
		last = CFrame.new(root.Position) * CFrame.Angles(0, math.rad(root.Orientation.Y), 0)
		call(hooks.fall)
		if order.state == "down" then
			-- This state pushes nowhere and never ends by itself.
			humanoid:ChangeState(Enum.HumanoidStateType.Physics)
		end
		-- The Humanoid keeps switching the limbs' collision off, so this has to be repeated.
		local joints = jointsOf(model)
		table.insert(
			steps,
			RunService.PreSimulation:Connect(function()
				for _, entry in joints do
					if solid[entry.below] == nil then
						solid[entry.below] = entry.below.CanCollide
					end
					entry.below.CanCollide = true
				end
			end)
		)
		throw(order, mine, off, function()
			return true
		end)
	end

	local function stand(): boolean
		local hips = (model:FindFirstChild("LowerTorso") or root) :: BasePart
		local chest = (model:FindFirstChild("UpperTorso") or hips) :: BasePart
		local head = (model:FindFirstChild("Head") or chest) :: BasePart
		local rootHeight = humanoid.HipHeight + root.Size.Y / 2
		local down = RaycastParams.new()
		down.FilterDescendantsInstances = { model }
		down.RespectCanCollide = true
		local found = workspace:Raycast(hips.Position, Vector3.new(0, -3 * rootHeight, 0), down)
		local floor = if found then found.Position.Y else hips.Position.Y - hips.Size.Y
		local here, onBack =
			Ragdoll.standing(hips.CFrame, chest.CFrame, head.Position, floor, rootHeight)
		local around = OverlapParams.new()
		around.FilterDescendantsInstances = { model }
		around.RespectCanCollide = true
		-- From one stud above the floor, so a slope or a step is no obstacle, to one above the root,
		-- where the head is.
		local box = Vector3.new(root.Size.X, rootHeight + root.Size.Y / 2, root.Size.Z)
		local middle = here * CFrame.new(0, 1 + box.Y / 2 - rootHeight, 0)
		local free = #workspace:GetPartBoundsInBox(middle, box, around) == 0
		for _, entry in jointsOf(model) do
			entry.below.AssemblyLinearVelocity = Vector3.zero
			entry.below.AssemblyAngularVelocity = Vector3.zero
		end
		for part, value in solid do
			part.CanCollide = value
		end
		table.clear(solid)
		root.CFrame = Ragdoll.choose(here, free, last, set)
		root.AssemblyLinearVelocity, root.AssemblyAngularVelocity = Vector3.zero, Vector3.zero
		humanoid:ChangeState(Enum.HumanoidStateType.GettingUp)
		return onBack
	end

	-- From the lying pose into whatever the Animator plays. The joints are cleared before each
	-- evaluation: a joint the clip leaves alone would otherwise blend against its own last frame.
	local function blend(lying: { [BasePart]: CFrame })
		local joints = jointsOf(model)
		local animator = humanoid:FindFirstChildOfClass("Animator")
		local played: { [AnimationConstraint]: CFrame } = {}
		local start = os.clock()
		table.insert(
			steps,
			RunService.PreAnimation:Connect(function()
				for _, entry in joints do
					entry.joint.Transform = CFrame.identity
				end
			end)
		)
		table.insert(
			steps,
			RunService.PreSimulation:Connect(function()
				local share = Ragdoll.ease((os.clock() - start) / set.blend)
				local skipped = animator ~= nil and animator.EvaluationThrottled
				for _, entry in joints do
					local joint = entry.joint
					local target = if skipped
						then played[joint] or CFrame.identity
						else joint.Transform
					played[joint] = target
					local below = lying[entry.below]
					-- The root stands up at once and, for others, a moment later. Measured against
					-- its place in this frame, the hips stay where they lie.
					local above = if entry.above == root then root.CFrame else lying[entry.above]
					local from = target
					if above and below then
						from = Ragdoll.offset(joint.C0, joint.C1, above, below)
					end
					joint.Transform = from:Lerp(target, share)
				end
				if share >= 1 then
					stopSteps()
				end
			end)
		)
	end

	local function rise()
		local lying: { [BasePart]: CFrame } = {}
		for _, entry in jointsOf(model) do
			lying[entry.below] = entry.below.CFrame
		end
		if owns() then
			call(hooks.rise, stand())
		end
		if not isServer or owns() then
			blend(lying)
		end
	end

	local function obey(first: boolean)
		local order = Ragdoll.read(model:GetAttribute(ATTRIBUTE))
		if not order or (order.state == "dead" and limp) then
			return -- a body that lies already just stays down
		end
		local was = limp
		job += 1
		if order.state ~= "up" or was then -- else the blend may still run to its end
			stopSteps()
		end
		limp = order.state == "down" or order.state == "dead"
		if first then
			order.push = nil -- came too late to see the hit
		end
		if limp and owns() then
			task.spawn(drop, order, job)
		elseif order.state == "stumble" and owns() then
			task.spawn(throw, order, job, soft, function(part: BasePart)
				return part.Name ~= "LowerTorso" and not isLeg(part)
			end)
		elseif was then
			rise()
		end
		if order.state == "up" and not first and owns() then
			call(hooks.up)
		end
	end

	local changed = model:GetAttributeChangedSignal(ATTRIBUTE):Connect(function()
		obey(false)
	end)
	obey(true)
	return function()
		job += 1
		changed:Disconnect()
		stopSteps()
	end
end

local graves: { { model: Model, at: number } } = {}

local function sweep(set: Settings)
	local times = {}
	for _, grave in graves do
		table.insert(times, grave.at)
	end
	for _ = 1, Ragdoll.expired(times, os.clock(), set) do
		local grave = table.remove(graves, 1)
		if grave then
			grave.model:Destroy()
		end
	end
end

local Body = {}
Body.__index = Body

export type Body = typeof(setmetatable(
	{} :: {
		model: Model,
		book: Book,
		set: Settings,
		saved: { [Instance]: { [string]: any } },
		loose: boolean,
		blow: Order?, -- the hit whose switch is still to come
		stops: { () -> () },
	},
	Body
))

local function registerGroup()
	if not workspace:IsCollisionGroupRegistered(GROUP) then
		workspace:RegisterCollisionGroup(GROUP)
	end
	-- Limbs would push each other away, and a pile of bodies costs the most.
	workspace:CollisionGroupSetCollidable(GROUP, GROUP, false)
end

-- On the server, once per character or NPC that stands in the Workspace.
function Ragdoll.serve(model: Model, changes: { [string]: number }?, hooks: Hooks?): Body
	local RunService = game:GetService("RunService")
	local problems = Ragdoll.problems(model)
	assert(#problems == 0, `{model.Name} cannot fall: {table.concat(problems, "; ")}`)
	registerGroup()
	local humanoid = model:FindFirstChildOfClass("Humanoid") :: Humanoid
	humanoid.BreakJointsOnDeath = false
	humanoid.RequiresNeck = false -- whether a switched-off neck kills is not documented
	local set = Ragdoll.settings(changes)
	local self = setmetatable({
		model = model,
		book = Ragdoll.newBook(),
		set = set,
		saved = {},
		loose = false,
		stops = {},
	}, Body)
	table.insert(self.stops, follow(model, hooks or {}, set))

	local root = model:FindFirstChild(ROOT) :: BasePart
	local place = root.Position
	local step = RunService.PostSimulation:Connect(function(dt: number)
		-- From places, not from the reported speed: for a player it comes from the client.
		local speed = (root.Position - place).Magnitude / math.max(dt, 1e-3)
		place = root.Position
		local event = Ragdoll.tick(self.book, os.clock(), dt, speed, set)
		if event then
			self:send({ state = event, number = self.book.number })
			if event == "rising" then
				self:later(self.restore)
			end
		end
	end)
	local died = humanoid.Died:Connect(function()
		self:kill()
	end)
	local leaving = model.Destroying:Connect(function()
		self:destroy()
	end)
	-- Whether a respawn destroys the old character or only takes it out is a setting of the place.
	local removed = model.AncestryChanged:Connect(function()
		if not model:IsDescendantOf(workspace) then
			self:destroy()
		end
	end)
	for _, connection in { step, died, leaving, removed } do
		table.insert(self.stops, function()
			connection:Disconnect()
		end)
	end
	model:AddTag(TAG)
	return self
end

function Body.send(self: Body, order: Order)
	self.model:SetAttribute(ATTRIBUTE, Ragdoll.write(order))
end

-- One step after the order, so the owner can still see how the body moved. Skipped when a newer
-- order came in between.
function Body.later(self: Body, run: (Body) -> ())
	local number, state = self.book.number, self.book.state
	task.spawn(function()
		game:GetService("RunService").PostSimulation:Wait()
		if self.book.number == number and self.book.state == state then
			run(self)
			self:claim()
		end
	end)
end

-- Anchoring and letting go loses the owner; welding does so by one author's report. Call this
-- after either, and it is called here after every switch.
function Body.claim(self: Body)
	local root = self.model:FindFirstChild(ROOT)
	if root and root:IsA("BasePart") and root:CanSetNetworkOwnership() then
		root:SetNetworkOwner(game:GetService("Players"):GetPlayerFromCharacter(self.model))
	end
end

function Body.write(self: Body, thing: any, name: string, value: any)
	local saved = self.saved[thing] or {}
	self.saved[thing] = saved
	if saved[name] == nil then
		saved[name] = thing[name]
	end
	thing[name] = value
end

function Body.restore(self: Body)
	for thing: any, values in self.saved do
		for name, value in values do
			thing[name] = value
		end
	end
	table.clear(self.saved)
	self.loose = false
end

function Body.loosen(self: Body)
	self.blow = nil
	if self.loose then
		return -- killed while it lay
	end
	self:restore() -- ends a stumble
	self.loose = true
	for _, entry in jointsOf(self.model) do
		self:write(entry.below, "CollisionGroup", GROUP)
		if entry.above.Name ~= ROOT then
			self:write(entry.joint, "Enabled", false)
		end
	end
end

function Body.soften(self: Body)
	self.blow = nil
	for _, entry in jointsOf(self.model) do
		if entry.above.Name ~= ROOT and not isLeg(entry.below) then
			self:write(entry.joint, "IsKinematic", false)
			self:write(entry.joint, "AngularStrength", self.set.softness)
		end
	end
	local number = self.book.number
	task.delay(self.set.stumble, function()
		if self.book.number == number and self.book.state == "up" then
			self:restore()
			self:claim()
		end
	end)
end

-- `push` is the change of speed of the whole body in studs a second, worked out on the server.
function Body.hit(self: Body, strength: number, push: Vector3?, part: string?): State?
	local event = Ragdoll.hit(self.book, os.clock(), strength, self.set)
	if event then
		local order: Order = { state = event, number = self.book.number, push = push, part = part }
		self.blow = order
		self:send(order)
		self:later(if event == "down" then self.loosen else self.soften)
	end
	return event
end

function Body.hold(self: Body, reason: string)
	if Ragdoll.hold(self.book, os.clock(), reason) then
		self:send({ state = "down", number = self.book.number })
		self:later(self.loosen)
	end
end

function Body.release(self: Body, reason: string)
	Ragdoll.release(self.book, os.clock(), reason)
end

function Body.kill(self: Body, push: Vector3?, part: string?)
	if not Ragdoll.die(self.book) then
		return
	end
	-- A hit that kills at once: "dead" overwrites its order, so the push has to go along. A body
	-- that got the first order lies already and leaves this one out.
	local blow = self.blow
	if not push and blow then
		push, part = blow.push, blow.part
	end
	self:send({ state = "dead", number = self.book.number, push = push, part = part })
	self:later(self.loosen)
	-- A player's body goes with the respawn. An NPC's has a time limit and a place in the queue.
	if not game:GetService("Players"):GetPlayerFromCharacter(self.model) then
		table.insert(graves, { model = self.model, at = os.clock() })
		sweep(self.set)
		-- A little later than its time, or the clock may still say "not yet" and nobody asks again.
		task.delay(self.set.bodyLife + 0.1, sweep, self.set)
	end
end

-- Only when the character goes or stands: nobody would lift a lying one afterwards.
function Body.destroy(self: Body)
	for _, stop in self.stops do
		stop()
	end
	table.clear(self.stops)
	self.book.number += 1 -- whatever still waits is late now
	self:restore()
	self.model:RemoveTag(TAG)
end

-- On each client, once: follows every body the server serves, also those that stream in later.
-- Give the same changes as on the server, above all `blend`.
function Ragdoll.watch(hooks: Hooks?, changes: { [string]: number }?)
	local CollectionService = game:GetService("CollectionService")
	local set = Ragdoll.settings(changes)
	local stops: { [Instance]: () -> () } = {}
	local function add(model: Instance)
		if not stops[model] then
			stops[model] = function() end -- while `follow` waits for the parts
			local stop = follow(model :: Model, hooks or {}, set)
			if stops[model] then
				stops[model] = stop
			else
				stop() -- gone again in the meantime
			end
		end
	end
	CollectionService:GetInstanceRemovedSignal(TAG):Connect(function(model)
		if stops[model] then
			stops[model]()
			stops[model] = nil
		end
	end)
	CollectionService:GetInstanceAddedSignal(TAG):Connect(add)
	for _, model in CollectionService:GetTagged(TAG) do
		task.spawn(add, model)
	end
end

return Ragdoll
