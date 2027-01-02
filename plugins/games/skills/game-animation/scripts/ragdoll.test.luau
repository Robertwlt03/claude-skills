--!nocheck
-- Tests Ragdoll.luau and FallTrace.luau outside Studio. The decisions run as they are. The engine
-- half runs against stand-ins for services, signals and time; they show the order of the calls and
-- that everything is put back. They say nothing about how Roblox's physics behaves.
--
-- Start:  lune run ragdoll.test.luau      (exit 1 when a test fails)
-- Needs:  Lune 0.11 or later, both modules beside it. Writes nothing, unless a file is named:
--         lune run ragdoll.test.luau fall.json     a trace to try fall-check.mjs on

local fs = require("@lune/fs")
local luau = require("@lune/luau")
local process = require("@lune/process")
local roblox = require("@lune/roblox")
local serde = require("@lune/serde")

local CFrame, Enum, Vector3 = roblox.CFrame, roblox.Enum, roblox.Vector3
local failed = 0

local function test(name, good, got)
	if not good then
		failed += 1
	end
	print(`{if good then "ok  " else "FAIL"} {name}{if good then "" else ` (got {got})`}`)
end

local function near(a, b, limit)
	return (a - b).Magnitude < (limit or 1e-3)
end

local function samePlace(a, b)
	return near(a.Position, b.Position)
		and near(a.LookVector, b.LookVector)
		and near(a.UpVector, b.UpVector)
end

local function load(extra, name)
	name = name or "Ragdoll.luau"
	local env = { CFrame = CFrame, Enum = Enum, Vector3 = Vector3 }
	for name, value in extra or {} do
		env[name] = value
	end
	local code = fs.readFile(name)
	return luau.load(code, { debugName = name, environment = env })()
end

-- ---- Decisions ------------------------------------------------------------------------------

local Ragdoll = load()
local set = Ragdoll.settings()

do
	local book = Ragdoll.newBook()
	test("a light hit is a stumble", Ragdoll.hit(book, 0, 0.4, set) == "stumble", book.state)
	test("a stumble leaves the body up", book.state == "up", book.state)
	test(
		"a second light hit at once is one more stumble",
		Ragdoll.hit(book, 0.1, 0.4, set) == "stumble",
		book.lost
	)
	test("the third in a row throws it down", Ragdoll.hit(book, 0.2, 0.4, set) == "down", book.lost)
	test("a hit on a lying body does nothing", Ragdoll.hit(book, 0.3, 1, set) == nil, book.state)

	local calm = Ragdoll.newBook()
	for second = 0, 9 do
		Ragdoll.hit(calm, second * 2, 0.4, set)
	end
	test("light hits far apart never add up", calm.state == "up", calm.state)
	for _, wrong in { 0 / 0, 0, -3 } do
		test(
			`a strength of {wrong} is no hit`,
			Ragdoll.hit(Ragdoll.newBook(), 0, wrong, set) == nil
		)
	end
end

-- Lets the clock of a lying body run and returns the time of the first event.
local function wait(book, from, speed, last)
	for step = 1, math.floor((last or 10) * 60) do
		local now = from + step / 60
		local event = Ragdoll.tick(book, now, 1 / 60, speed(now), set)
		if event then
			return event, now - from
		end
	end
	return nil, last
end

do
	local function lying()
		local book = Ragdoll.newBook()
		Ragdoll.fall(book, 0)
		return book
	end
	local event, at = wait(lying(), 0, function()
		return 0
	end)
	test(
		"a still body gets up after the shortest time",
		event == "rising" and math.abs(at - set.lie) < 0.03,
		at
	)
	event, at = wait(lying(), 0, function(now)
		return if now < 2 then 20 else 1
	end)
	test("a body that slides waits until it is calm", math.abs(at - 2 - set.calm) < 0.05, at)
	event, at = wait(lying(), 0, function(now)
		return if math.floor(now * 5) % 2 == 0 then 9 else 0
	end)
	test(
		"a body that rocks gets up after the longest time",
		event == "rising" and math.abs(at - set.longest) < 0.03,
		at
	)
	event, at = wait(lying(), 0, function()
		return 0 / 0
	end)
	test("a speed that is no number never counts as calm", math.abs(at - set.longest) < 0.03, at)

	local book = lying()
	Ragdoll.hold(book, 0, "caught")
	Ragdoll.hold(book, 0, "caught")
	Ragdoll.hold(book, 0, "asleep")
	test("holding a lying body is no second fall", book.number == 1, book.number)
	local function still()
		return 0
	end
	Ragdoll.release(book, 1, "asleep")
	Ragdoll.release(book, 1, "asleep") -- once too often
	Ragdoll.release(book, 1, "never there")
	test("one reason gone, another holds", wait(book, 1, still) == nil, book.state)
	Ragdoll.release(book, 11, "caught")
	test("a reason given twice has to go twice", wait(book, 11, still) == nil, book.state)
	Ragdoll.release(book, 21, "caught")
	event, at = wait(book, 21, still)
	test(
		"after the last reason it comes to rest anew",
		event == "rising" and math.abs(at - set.lie) < 0.03,
		at
	)
end

do
	local book = Ragdoll.newBook()
	Ragdoll.fall(book, 0)
	wait(book, 0, function()
		return 0
	end)
	local first = book.number
	test("a light hit does not disturb the get-up", Ragdoll.hit(book, 2, 0.2, set) == nil, "a hit")
	test("a heavy one throws it down again", Ragdoll.hit(book, 2, 1, set) == "down", book.state)
	test("the new fall has a new number", book.number == first + 1, book.number)
	wait(book, 2, function()
		return 0
	end)
	local event, at = wait(book, book.since, function()
		return 0
	end)
	test(
		"the get-up ends after the length of its clip",
		event == "up" and math.abs(at - set.rise) < 0.03,
		at
	)
	test(
		"hits right after the get-up do not count",
		Ragdoll.hit(book, book.safeUntil - 0.1, 1, set) == nil,
		"a hit"
	)
	test("later they do", Ragdoll.hit(book, book.safeUntil, 1, set) == "down", book.state)
	test(
		"death ends everything",
		Ragdoll.die(book)
			and not Ragdoll.die(book)
			and not Ragdoll.hold(book, 9, "caught")
			and Ragdoll.hit(book, 9, 1, set) == nil
			and wait(book, 9, function()
				return 0
			end) == nil
			and book.state == "dead",
		book.state
	)
end

do
	local order =
		{ state = "down", number = 7, push = Vector3.new(1.5, -2, 30), part = "Right Arm" }
	local back = Ragdoll.read(Ragdoll.write(order))
	test(
		"an order survives as text",
		back.state == "down"
			and back.number == 7
			and near(back.push, order.push)
			and back.part == "Right Arm",
		Ragdoll.write(order)
	)
	back = Ragdoll.read(Ragdoll.write({ state = "rising", number = 8 }))
	test("an order without a push too", back.state == "rising" and back.push == nil, back.state)
	for _, wrong in { "", "down", "fly 3", "down -1", 5, "down x 1 2 3" } do
		test(`"{wrong}" is no order`, Ragdoll.read(wrong) == nil, "an order")
	end
	test("no text is no order", Ragdoll.read(nil) == nil, "an order")
	test("a setting with a wrong name is an error", not pcall(Ragdoll.settings, { lie_ = 1 }))
end

do
	local parts = {
		{ name = "Head", mass = 1, place = Vector3.new(0, 5, 0) },
		{ name = "UpperTorso", mass = 4, place = Vector3.new(0, 3.5, 0) },
		{ name = "Foot", mass = 1, place = Vector3.new(0, 0, 0) },
	}
	local function total(impulses)
		local sum = Vector3.zero
		for _, impulse in impulses do
			sum += impulse
		end
		return sum
	end
	local push = Vector3.new(10, 0, 0)
	local impulses = Ragdoll.spread(parts, parts[1].place, push, set)
	test("the impulses add up to the push", near(total(impulses), push * 6), total(impulses))
	test(
		"the struck part is the fastest, the far one the slowest",
		impulses.Head.X > impulses.UpperTorso.X / 4
			and impulses.UpperTorso.X / 4 > impulses.Foot.X
			and impulses.Foot.X > 0,
		impulses.Head
	)
	local wild = Ragdoll.spread(parts, parts[1].place, Vector3.new(1e9, 0, 0), set)
	test("no part gets more than its cap", wild.Head.X <= set.partSpeed + 1e-3, wild.Head)
	test(
		"the body gets no more than its cap",
		total(wild).X <= set.pushSpeed * 6 + 1e-3,
		total(wild)
	)
	for _, wrong in { 0 / 0, math.huge } do
		local none = total(Ragdoll.spread(parts, parts[1].place, Vector3.new(wrong, 0, 0), set))
		test(`a push of {wrong} moves nothing`, near(none, Vector3.zero), none)
	end
	local far = total(Ragdoll.spread(parts, Vector3.new(1e4, 0, 0), push, set))
	test("a hit far off the body still adds up", near(far, push * 6, 0.01), far)
	test("no parts, no impulses", next(Ragdoll.spread({}, Vector3.zero, push, set)) == nil)
end

do
	local before = CFrame.new(1, 2, 3)
	local after = CFrame.new(1.5, 2, 3) * CFrame.Angles(0, 0.1, 0)
	local speed, spin = Ragdoll.motion(before, after, 0.1, set)
	test("speed from two places", near(speed, Vector3.new(5, 0, 0)), speed)
	test("turning speed from two places", near(spin, Vector3.new(0, 1, 0)), spin)
	test(
		"a teleport is no speed of a thousand",
		Ragdoll.motion(before, CFrame.new(1e4, 0, 0), 1 / 60, set).Magnitude
			<= set.carrySpeed + 1e-3
	)
	test("no time, no speed", Ragdoll.motion(before, after, 0, set) == Vector3.zero)

	local c0, c1 = CFrame.new(0, 0.8, 0) * CFrame.Angles(0.3, 0, 0), CFrame.new(0, -0.5, 0.1)
	local above = CFrame.new(4, 1, 2) * CFrame.Angles(1.2, 0.4, -0.3)
	local below = CFrame.new(5, 1.4, 2) * CFrame.Angles(-0.4, 2, 1)
	local offset = Ragdoll.offset(c0, c1, above, below)
	test(
		"the offset puts the part where it lay",
		samePlace(above * c0 * offset * c1:Inverse(), below),
		offset
	)
end

do
	-- Lying along +X, feet at the origin: the head lies in +X of the hips.
	local hips, head = Vector3.new(2, 0.5, 0), Vector3.new(4.5, 0.5, 0)
	local back = CFrame.lookAt(hips, hips + Vector3.new(0, 1, 0), Vector3.new(1, 0, 0))
	local belly = CFrame.lookAt(hips, hips - Vector3.new(0, 1, 0), Vector3.new(1, 0, 0))
	local place, onBack = Ragdoll.standing(back, back, head, 0, 3)
	test(
		"on its back it will look along its feet",
		onBack and near(place.LookVector, Vector3.new(-1, 0, 0)),
		place.LookVector
	)
	test(
		"the root stands upright over the hips",
		near(place.Position, Vector3.new(2, 3, 0)) and near(place.UpVector, Vector3.new(0, 1, 0)),
		place
	)
	place, onBack = Ragdoll.standing(belly, belly, head, 0, 3)
	test(
		"on its belly it will look along its head",
		not onBack and near(place.LookVector, Vector3.new(1, 0, 0)),
		place.LookVector
	)
	local sitting = CFrame.new(hips) * CFrame.Angles(0, 1, 0)
	place = Ragdoll.standing(sitting, sitting, hips + Vector3.new(0, 2, 0), 0, 3)
	test("a sitting body keeps its direction", near(place.LookVector, sitting.LookVector), place)
	place = Ragdoll.standing(back, back, hips, 0, 3)
	test(
		"no direction at all still gives a real place",
		place.X == place.X and near(place.UpVector, Vector3.new(0, 1, 0)),
		place
	)

	local here = CFrame.new(0, 3, 0)
	test("room here: here", Ragdoll.choose(here, true, CFrame.new(1, 3, 0), set) == here)
	test("no room: the last place", Ragdoll.choose(here, false, CFrame.new(1, 3, 0), set).X == 1)
	test(
		"the last place is up on the cliff: here",
		Ragdoll.choose(here, false, CFrame.new(0, 60, 0), set) == here
	)
	test(
		"the blend starts and ends flat",
		Ragdoll.ease(-1) == 0
			and Ragdoll.ease(0) == 0
			and Ragdoll.ease(2) == 1
			and Ragdoll.ease(0.5) == 0.5
			and Ragdoll.ease(0.05) < 0.01
	)

	test("nothing to clear", Ragdoll.expired({}, 0, set) == 0)
	test("old bodies go", Ragdoll.expired({ 0, 1, 5 }, 9, set) == 2)
	local times = table.create(set.bodies + 3, 5)
	test("too many: the oldest go", Ragdoll.expired(times, 5, set) == 3)
end

-- ---- The engine half against stand-ins ------------------------------------------------------

local clock, sleepers = 0, {}

local function signal()
	local handlers, waiting = {}, {}
	local self = {}
	function self:Connect(run)
		local connection = { run = run }
		handlers[connection] = true
		function connection:Disconnect()
			handlers[connection] = nil
		end
		return connection
	end
	function self:Wait()
		table.insert(waiting, coroutine.running())
		return coroutine.yield()
	end
	function self.fire(...)
		local now = waiting
		waiting = {}
		for connection in table.clone(handlers) do
			if handlers[connection] then
				local thread = coroutine.create(connection.run)
				local ok, problem = coroutine.resume(thread, ...)
				assert(ok, problem)
			end
		end
		for _, thread in now do
			local ok, problem = coroutine.resume(thread, ...)
			assert(ok, problem)
		end
	end
	function self.count()
		local count = 0
		for _ in handlers do
			count += 1
		end
		return count
	end
	return self
end

local stepped = { PreAnimation = signal(), PreSimulation = signal(), PostSimulation = signal() }
local playerOf = {}
local world = { floor = 0, beam = nil }
local groups, warnings = {}, {}
local tagged, tagAdded, tagRemoved = {}, signal(), signal()

local services = {
	HttpService = {
		JSONEncode = function(_, value)
			return serde.encode("json", value)
		end,
	},
	CollectionService = {
		GetTagged = function()
			return tagged
		end,
		GetInstanceAddedSignal = function()
			return tagAdded
		end,
		GetInstanceRemovedSignal = function()
			return tagRemoved
		end,
	},
}

-- One machine: the server without a player of its own, or a client with one.
local function machine(localPlayer)
	local own = table.clone(services)
	own.RunService = setmetatable({
		IsServer = function()
			return localPlayer == nil
		end,
	}, { __index = stepped })
	own.Players = {
		LocalPlayer = localPlayer,
		GetPlayerFromCharacter = function(_, model)
			return playerOf[model]
		end,
	}
	return {
		GetService = function(_, name)
			return own[name]
		end,
	}
end

local extra = {
	game = machine(nil),
	workspace = {
		Raycast = function(_, from, direction)
			local y = world.floor
			if y and from.Y >= y and from.Y + direction.Y <= y then
				return { Position = Vector3.new(from.X, y, from.Z) }
			end
			return nil
		end,
		-- A beam across the world, from one height to another.
		GetPartBoundsInBox = function(_, place, size)
			local beam, half = world.beam, size.Y / 2
			return if beam
					and place.Y + half > beam[1]
					and place.Y - half < beam[2]
				then { true }
				else {}
		end,
		IsCollisionGroupRegistered = function(_, name)
			return groups[name] ~= nil
		end,
		RegisterCollisionGroup = function(_, name)
			groups[name] = true
		end,
		CollisionGroupSetCollidable = function(_, one, two, value)
			groups[one] = { [two] = value }
		end,
	},
	RaycastParams = {
		new = function()
			return {}
		end,
	},
	OverlapParams = {
		new = function()
			return {}
		end,
	},
	os = {
		clock = function()
			return clock
		end,
	},
	task = {
		spawn = function(run, ...)
			local thread = coroutine.create(run)
			local ok, problem = coroutine.resume(thread, ...)
			assert(ok, problem)
		end,
		delay = function(seconds, run, ...)
			table.insert(sleepers, { at = clock + seconds, run = run, args = { ... } })
		end,
	},
	warn = function(text)
		table.insert(warnings, text)
	end,
}

-- Lune's own Instances refuse what only a running engine knows (places, speeds, signals), so these
-- are small objects with just the members the module uses.
local getters = {
	Position = function(part)
		return part.CFrame.Position
	end,
	Orientation = function(part)
		local x, y, z = part.CFrame:ToOrientation()
		return Vector3.new(math.deg(x), math.deg(y), math.deg(z))
	end,
	Mass = function(part)
		return part.Size.X * part.Size.Y * part.Size.Z
	end,
	C0 = function(joint)
		return joint.Attachment0.CFrame
	end,
	C1 = function(joint)
		return joint.Attachment1.CFrame
	end,
}
local methods = {}
function methods:IsA(class)
	return self.ClassName == class or (class == "BasePart" and self.ClassName == "Part")
end
function methods:GetDescendants()
	local found = {}
	for _, child in self.children do
		table.insert(found, child)
		table.move(child:GetDescendants(), 1, #child:GetDescendants(), #found + 1, found)
	end
	return found
end
function methods:GetChildren()
	return table.clone(self.children)
end
function methods:FindFirstChild(name)
	for _, child in self.children do
		if child.Name == name then
			return child
		end
	end
	return nil
end
methods.WaitForChild = methods.FindFirstChild
function methods:FindFirstChildOfClass(class)
	for _, child in self.children do
		if child.ClassName == class then
			return child
		end
	end
	return nil
end
function methods:Destroy()
	self.Destroying.fire()
	if self.Parent then
		table.remove(self.Parent.children, table.find(self.Parent.children, self))
	end
	table.clear(self.children)
end
function methods:SetAttribute(name, value)
	self.attributes[name] = value
end
function methods:GetAttribute(name)
	return self.attributes[name]
end
function methods:GetAttributeChangedSignal()
	return self.changed
end
-- Taken out of the world without being destroyed, as a place may do it on a respawn.
function methods:IsDescendantOf()
	return not self.removed
end
function methods:Remove()
	self.removed = true
	self.AncestryChanged.fire()
end
function methods.AddTag() end
function methods.RemoveTag() end
function methods:ApplyImpulse(impulse)
	self.impulse = impulse
end
function methods.CanSetNetworkOwnership()
	return true
end
function methods:SetNetworkOwner(player)
	self.owner, self.claims = player or "server", self.claims + 1
end
function methods:ChangeState(new)
	table.insert(self.states, new.Name)
end

local function make(class, name, parent, values)
	local self = setmetatable({
		ClassName = class,
		Name = name,
		Parent = parent,
		children = {},
		attributes = {},
		states = {},
		claims = 0,
		changed = signal(),
		Destroying = signal(),
		AncestryChanged = signal(),
		Died = signal(),
	}, {
		__index = function(self, key)
			if getters[key] then
				return getters[key](self)
			end
			return methods[key]
		end,
	})
	for key, value in values or {} do
		self[key] = value
	end
	if parent then
		table.insert(parent.children, self)
	end
	return self
end

local live = load(extra)

local function figure(name)
	local model = make("Model", name)
	local humanoid = make(
		"Humanoid",
		"Humanoid",
		model,
		{ HipHeight = 2, BreakJointsOnDeath = true, RequiresNeck = true }
	)
	make("Animator", "Animator", humanoid, { EvaluationThrottled = false })
	local parts = {}
	local function part(partName, size, place)
		parts[partName] = make("Part", partName, model, {
			Size = size,
			CFrame = CFrame.new(place),
			CanCollide = partName:find("Torso") ~= nil or partName == "Head",
			CollisionGroup = "Default",
			AssemblyLinearVelocity = Vector3.zero,
			AssemblyAngularVelocity = Vector3.zero,
		})
	end
	local function joint(above, below, place)
		local ends = {}
		for index, side in { above, below } do
			ends[`Attachment{index - 1}`] = make(
				"Attachment",
				below,
				parts[side],
				{ CFrame = CFrame.new(place - parts[side].Position) }
			)
		end
		make("AnimationConstraint", below, parts[below], {
			Attachment0 = ends.Attachment0,
			Attachment1 = ends.Attachment1,
			Enabled = true,
			IsKinematic = true,
			AngularStrength = 1,
			Transform = CFrame.identity,
		})
		if above ~= "HumanoidRootPart" then
			make("BallSocketConstraint", below, parts[below], ends)
		end
	end
	part("HumanoidRootPart", Vector3.new(2, 2, 1), Vector3.new(0, 3, 0))
	part("LowerTorso", Vector3.new(2, 0.4, 1), Vector3.new(0, 2, 0))
	part("UpperTorso", Vector3.new(2, 1.6, 1), Vector3.new(0, 3, 0))
	part("Head", Vector3.new(1, 1, 1), Vector3.new(0, 4.5, 0))
	part("RightUpperArm", Vector3.new(1, 1.2, 1), Vector3.new(1.5, 3, 0))
	part("RightUpperLeg", Vector3.new(1, 1.2, 1), Vector3.new(0.5, 1.2, 0))
	joint("HumanoidRootPart", "LowerTorso", Vector3.new(0, 2, 0))
	joint("LowerTorso", "UpperTorso", Vector3.new(0, 2.2, 0))
	joint("UpperTorso", "Head", Vector3.new(0, 3.9, 0))
	joint("UpperTorso", "RightUpperArm", Vector3.new(1, 3.5, 0))
	joint("LowerTorso", "RightUpperLeg", Vector3.new(0.5, 1.8, 0))
	return model, parts, humanoid
end

local function jointOf(part)
	return part:FindFirstChildOfClass("AnimationConstraint")
end

-- One step of the engine. `animated` is what the Animator writes, `physics` moves the parts.
local seen = {}
local function step(models, animated, physics)
	clock += 1 / 60
	for index = #sleepers, 1, -1 do
		if sleepers[index].at <= clock then
			local sleeper = table.remove(sleepers, index)
			sleeper.run(table.unpack(sleeper.args))
		end
	end
	for _, model in models do
		local now = model:GetAttribute("Ragdoll")
		if seen[model] ~= now then
			seen[model] = now
			model.changed.fire()
		end
	end
	stepped.PreAnimation.fire(1 / 60)
	if animated then
		animated()
	end
	stepped.PreSimulation.fire(1 / 60)
	if physics then
		physics()
	end
	stepped.PostSimulation.fire(1 / 60)
end

local function state(model)
	local found = {}
	for _, each in model:GetDescendants() do
		if each.ClassName == "AnimationConstraint" then
			found[`{each.Name} joint`] = `{each.Enabled} {each.IsKinematic} {each.AngularStrength}`
		elseif each.ClassName == "Part" then
			found[each.Name] = `{each.CanCollide} {each.CollisionGroup}`
		end
	end
	return found
end

local function difference(one, two)
	for name, value in one do
		if two[name] ~= value then
			return `{name}: {value}, now {two[name]}`
		end
	end
	return nil
end

do -- an NPC on the server: knocked down in a run, gets up, all is as before
	local model, parts, humanoid = figure("Guard")
	test("a complete body has no problems", #live.problems(model) == 0, live.problems(model)[1])
	local calls, before = {}, state(model)
	local body = live.serve(model, { rise = 1 }, {
		fall = function()
			table.insert(calls, "fall")
		end,
		rise = function(_, onBack)
			table.insert(calls, if onBack then "rise from back" else "rise from belly")
		end,
		up = function()
			table.insert(calls, "up")
		end,
	})
	test("bodies do not push each other", groups.Ragdoll.Ragdoll == false, "no group")
	test(
		"death leaves the joints whole, a loose neck does not kill",
		humanoid.BreakJointsOnDeath == false and humanoid.RequiresNeck == false,
		true
	)

	local function run() -- 12 studs a second along X, the arm twice as fast
		for name, part in parts do
			part.CFrame += Vector3.new(if name == "RightUpperArm" then 0.4 else 0.2, 0, 0)
		end
	end
	step({ model }, nil, run)
	body:hit(1, Vector3.new(0, 0, 10), "Head")
	test("the switch waits one step", jointOf(parts.Head).Enabled, "off already")
	step({ model }, nil, run)
	step({ model })
	test(
		"joints off, the root's stays on",
		not jointOf(parts.Head).Enabled and jointOf(parts.LowerTorso).Enabled,
		"wrong joints"
	)
	test(
		"the body keeps the speed of its run",
		near(parts.Head.AssemblyLinearVelocity, Vector3.new(12, 0, 0), 0.05),
		parts.Head.AssemblyLinearVelocity
	)
	test(
		"and the arm its own",
		near(parts.RightUpperArm.AssemblyLinearVelocity, Vector3.new(24, 0, 0), 0.05),
		parts.RightUpperArm.AssemblyLinearVelocity
	)
	test(
		"the push lands on the struck part most",
		parts.Head.impulse.Z > parts.RightUpperLeg.impulse.Z,
		parts.Head.impulse
	)
	test("the humanoid lets go", humanoid.states[1] == "Physics", humanoid.states[1])
	step({ model })
	test(
		"limbs hit the floor",
		parts.RightUpperLeg.CanCollide and parts.RightUpperLeg.CollisionGroup == "Ragdoll",
		parts.RightUpperLeg.CanCollide
	)
	test("the server holds the NPC", parts.HumanoidRootPart.owner == "server", "nobody")

	-- It lies on its back, head towards -Z, so it will look towards +Z.
	local lie = CFrame.new(5, 0.5, 5) * CFrame.Angles(math.pi / 2, 0, 0) * CFrame.new(0, -2, 0)
	local _, rest = figure("rest")
	for name, part in parts do
		part.CFrame = lie * rest[name].CFrame
	end
	parts.RightUpperArm.CFrame *= CFrame.Angles(0.8, 0, 0.4)
	local onBack = parts.UpperTorso.CFrame.LookVector.Y > 0
	local hips, arm = parts.LowerTorso.CFrame, parts.RightUpperArm.CFrame
	local frames = 0
	while #calls < 2 and frames < 200 do
		frames += 1
		step({ model })
	end
	test(
		"it gets up after the shortest time",
		calls[2] == (if onBack then "rise from back" else "rise from belly")
			and math.abs(frames / 60 - set.lie) < 0.1,
		`{calls[2]} {frames}`
	)
	local root = parts.HumanoidRootPart
	test(
		"the root stands upright over the hips",
		near(root.Position, Vector3.new(hips.X, 3, hips.Z))
			and near(root.CFrame.UpVector, Vector3.new(0, 1, 0)),
		root.CFrame
	)

	-- Follow the joints from the root, as the engine does, and see where the parts would be.
	local function shown(part)
		if part == root then
			return root.CFrame
		end
		local joint = jointOf(part)
		return shown(joint.Attachment0.Parent) * joint.C0 * joint.Transform * joint.C1:Inverse()
	end
	test(
		"the first frame shows the body where it lay",
		samePlace(shown(parts.LowerTorso), hips) and samePlace(shown(parts.RightUpperArm), arm),
		shown(parts.LowerTorso)
	)
	test("the humanoid gets up", humanoid.states[2] == "GettingUp", humanoid.states[2])
	test("the next step switches the joints on", jointOf(parts.Head).Enabled, false)

	local clip = CFrame.Angles(0.5, 0, 0)
	local worst, was = 0, shown(parts.Head)
	for frame = 1, 40 do
		if frame == 15 then
			humanoid:FindFirstChildOfClass("Animator").EvaluationThrottled = true
		end
		step({ model }, function()
			-- The clip moves the head only. A skipped evaluation writes nothing.
			if frame ~= 15 then
				jointOf(parts.Head).Transform = clip
			end
		end)
		humanoid:FindFirstChildOfClass("Animator").EvaluationThrottled = false
		local now = shown(parts.Head)
		worst = math.max(
			worst,
			(now.Position - was.Position).Magnitude,
			(now.LookVector - was.LookVector).Magnitude
		)
		was = now
	end
	test("no frame of the get-up jumps", worst < 0.25, worst)
	test(
		"at its end the clip alone counts",
		samePlace(jointOf(parts.Head).Transform, clip),
		jointOf(parts.Head).Transform
	)
	test(
		"a joint the clip leaves alone ends at rest",
		samePlace(jointOf(parts.RightUpperArm).Transform, CFrame.identity),
		jointOf(parts.RightUpperArm).Transform
	)
	test(
		"nothing of the blend keeps running",
		stepped.PreAnimation.count() == 0 and stepped.PreSimulation.count() == 0,
		stepped.PreSimulation.count()
	)
	for _ = 1, 30 do
		step({ model })
	end
	test(
		"the hooks came once each, in order",
		table.concat(calls, ", ") == "fall, rise from back, up",
		table.concat(calls, ", ")
	)
	test(
		"everything is as it was",
		difference(before, state(model)) == nil,
		difference(before, state(model))
	)
	test("the server took the body back after each switch", root.claims == 2, root.claims)

	-- a stumble, and a heavy hit in the middle of it
	for _ = 1, 60 do
		step({ model })
	end
	body:hit(0.3, Vector3.new(3, 0, 0), "UpperTorso")
	step({ model })
	step({ model })
	test(
		"a stumble softens the upper body only",
		not jointOf(parts.Head).IsKinematic
			and jointOf(parts.Head).AngularStrength < 0.2
			and jointOf(parts.RightUpperLeg).IsKinematic
			and jointOf(parts.LowerTorso).IsKinematic
			and jointOf(parts.Head).Enabled,
		"others too"
	)
	for _ = 1, 45 do
		step({ model })
	end
	test("and passes", difference(before, state(model)) == nil, difference(before, state(model)))
	body:hit(0.3)
	step({ model })
	step({ model })
	body:hit(1)
	step({ model })
	step({ model })
	test(
		"a fall in a stumble switches off, not soft",
		not jointOf(parts.Head).Enabled and jointOf(parts.Head).IsKinematic,
		"soft"
	)
	for _ = 1, 20 do -- the stumble's own end comes now and must not stand the body up
		step({ model })
	end
	for _ = 1, 20 do
		step({ model })
	end
	test(
		"the end of the stumble does not lift a fallen body",
		not jointOf(parts.Head).Enabled,
		"on again"
	)

	-- death while it lies, then the limit of time
	local joints = humanoid.states
	humanoid.Died.fire()
	step({ model })
	step({ model })
	test(
		"death leaves a lying body lying",
		not jointOf(parts.Head).Enabled and joints[#joints] == "Physics",
		joints[#joints]
	)
	for _ = 1, 60 * 7 do
		step({ model })
	end
	test("a dead body never gets up", body.book.state == "dead" and #calls == 4, #calls)
	test("it lies for its time", model:FindFirstChild("Head") ~= nil, "gone")
	for _ = 1, 68 do
		step({ model })
	end
	test("and then it is gone", model:FindFirstChild("Head") == nil, "still there")
end

do -- a player: the server switches, the client's half is the same code on another machine
	local model, parts, humanoid = figure("Player")
	local player = { Name = "someone" }
	playerOf[model] = player
	local body = live.serve(model)
	tagged = { model }
	local calls = {}
	local there = table.clone(extra)
	there.game = machine(player)
	local client = load(there)
	client.watch({
		fall = function()
			table.insert(calls, "fall")
		end,
		rise = function()
			table.insert(calls, "rise")
		end,
	})
	body:hit(1)
	for _ = 1, 5 do
		step({ model })
	end
	test(
		"the player's client runs its own fall once",
		#calls == 1 and humanoid.states[1] == "Physics" and #humanoid.states == 1,
		#calls
	)
	test(
		"the server gives the body to the player",
		parts.HumanoidRootPart.owner == player,
		parts.HumanoidRootPart.owner
	)
	body:hold("caught")
	for _ = 1, 60 * 8 do
		step({ model })
	end
	test("a held player stays down past the longest time", #calls == 1, #calls)
	body:release("caught")
	for _ = 1, 90 do
		step({ model })
	end
	test("and gets up when let go", calls[2] == "rise", calls[2])

	-- Orders whose switch never arrives, as on a bad connection.
	local function order(text, steps)
		model:SetAttribute("Ragdoll", text)
		for _ = 1, steps do
			step({ model })
		end
	end
	order(model:GetAttribute("Ragdoll"), 60) -- until the server has nothing more to say
	order("stumble 90", 3)
	order("up 90", 70)
	test("an order that was overtaken stops without a word", #warnings == 0, warnings[1])
	order("stumble 91", 70)
	test("joints that never come loose are named", #warnings == 1, #warnings)
	table.clear(warnings)
	local running = stepped.PostSimulation.count()
	body:destroy()
	tagRemoved.fire(model)
	test(
		"a respawn leaves no connection behind",
		running == 1
			and stepped.PostSimulation.count() == 0
			and model.changed.count() == 0
			and stepped.PreSimulation.count() == 0,
		stepped.PostSimulation.count()
	)
	tagged = {}
end

do -- a whole fall, written down by FallTrace: a made-up figure that tips over, no real physics
	local model, parts = figure("Recorded")
	local _, rest = figure("rest")
	local root = parts.HumanoidRootPart
	local body = live.serve(model, { rise = 1 })
	local trace = load(extra, "FallTrace.luau").start(model, "knock-down")
	local function follow(part)
		if part ~= root then
			local joint = jointOf(part)
			part.CFrame = follow(joint.Attachment0.Parent)
				* joint.C0
				* joint.Transform
				* joint.C1:Inverse()
		end
		return part.CFrame
	end
	local from
	local function physics()
		if jointOf(parts.Head).Enabled then
			for _, part in parts do
				follow(part)
			end
		elseif body.book.state == "down" then
			from = from or clock
			local share = Ragdoll.ease((clock - from) / 0.8)
			local tip = CFrame.new(0, share / 2, 0) * CFrame.Angles(share * math.pi / 2, 0, 0)
			for name, part in parts do
				part.CFrame = tip * rest[name].CFrame
			end
		end
	end
	for frame = 1, 260 do
		if frame == 20 then
			body:hit(1)
		end
		step({ model }, nil, physics)
	end
	local text = trace.stop()
	local got = serde.decode("json", text)
	test(
		"the trace knows fall, get-up and end",
		got.events.fall < got.events.rise and got.events.rise < got.events.up and not got.pushed,
		text:sub(1, 200)
	)
	test(
		"every step has every part, without the root",
		#got.frames == 260 and #got.frames[1].places == 5 and #got.parts == 5 and #got.joints == 4,
		#got.frames
	)
	test(
		"the state before and after is the same",
		difference(got.before, got.after) == nil,
		difference(got.before, got.after)
	)
	test(
		"the recorder leaves no connection behind",
		model.changed.count() == 1,
		model.changed.count()
	)
	if process.args[1] then
		assert(not fs.isFile(process.args[1]), `{process.args[1]} exists already`)
		fs.writeFile(process.args[1], text)
	end
	body:destroy()
end

do -- somebody else's client only watches: no hook, no throw, but its own blend
	local model, parts, humanoid = figure("Watched")
	playerOf[model] = { Name = "the one who falls" }
	local body = live.serve(model)
	tagged = { model }
	local there, calls = table.clone(extra), 0
	there.game = machine({ Name = "the one who watches" })
	local function called()
		calls += 1
	end
	load(there).watch({ fall = called, rise = called, up = called })
	body:hit(1, Vector3.new(0, 0, 10), "Head")
	for _ = 1, 5 do
		step({ model })
	end
	local root = parts.HumanoidRootPart
	local lie = CFrame.new(5, 0.5, 5) * CFrame.Angles(math.pi / 2, 0, 0) * CFrame.new(0, -2, 0)
	for _, part in parts do
		part.CFrame = lie * part.CFrame
	end
	local hips, frames = parts.LowerTorso.CFrame, 0
	while body.book.state ~= "rising" and frames < 200 do
		frames += 1
		step({ model })
	end
	local worst = 0
	for frame = 1, 6 do
		if frame == 3 then -- the fallen player's client stands the root up; that arrives later
			root.CFrame = CFrame.new(hips.X, 3, hips.Z)
		end
		step({ model })
		local joint = jointOf(parts.LowerTorso)
		local shown = root.CFrame * joint.C0 * joint.Transform * joint.C1:Inverse()
		worst = math.max(worst, (shown.Position - hips.Position).Magnitude)
	end
	test("for a watcher the hips stay where they lie while the root jumps", worst < 0.3, worst)
	test(
		"a watcher gets no hooks and moves nothing",
		calls == 0 and #humanoid.states == 0 and parts.Head.impulse == nil,
		calls
	)
	body:destroy()
	tagRemoved.fire(model)
	tagged = {}
end

do -- orders that come late
	local model, parts = figure("Late")
	local before = state(model)
	local body = live.serve(model)
	body:hit(1)
	body:destroy()
	for _ = 1, 3 do
		step({ model })
	end
	test(
		"a body given up in the step of a hit keeps its joints",
		not difference(before, state(model))
	)

	model:SetAttribute("Ragdoll", "down 1 0.00 0.00 10.00 Head")
	seen[model] = model:GetAttribute("Ragdoll") -- was there before, so no signal
	body = live.serve(model)
	jointOf(parts.Head).Enabled = false
	for _, name in { "UpperTorso", "RightUpperArm", "RightUpperLeg" } do
		jointOf(parts[name]).Enabled = false
	end
	for _ = 1, 3 do
		step({ model })
	end
	local impulse = parts.Head.impulse
	test("whoever comes late adds no second push", impulse == nil, impulse)
	body:destroy()
end

do -- where there is no room, it stands up at its last standing place
	local function standsAt(beam)
		local model, parts = figure("Cramped")
		local body = live.serve(model)
		body:hit(1)
		for frame = 1, 90 do
			if frame == 5 then
				for _, part in parts do -- it slides on by four studs and lies there
					part.CFrame += Vector3.new(4, 0, 0)
				end
				world.beam = beam
			end
			step({ model })
		end
		world.beam = nil
		body:destroy()
		return parts.HumanoidRootPart.Position.X
	end
	for _, case in
		{
			{ "a ceiling at the chest", { 3.5, 9 }, 0 },
			{ "a low beam at the hips", { 1.2, 1.8 }, 0 },
			{ "a step of less than a stud", { 0, 0.9 }, 4 },
			{ "a ceiling above the head", { 5.2, 9 }, 4 },
		}
	do
		local x = standsAt(case[2])
		test(
			`{case[1]}: {if case[3] == 0 then "elsewhere" else "here"}`,
			math.abs(x - case[3]) < 1e-3,
			x
		)
	end
end

do -- hits that kill, and a body that is taken away
	local function killedBy(strength, shown)
		local model, parts, humanoid = figure("Victim")
		local body = live.serve(model)
		step({ model })
		body:hit(strength, Vector3.new(0, 0, 10), "Head")
		if shown then
			step({ model })
		end
		humanoid.Died.fire()
		for _ = 1, 5 do
			step({ model })
		end
		return parts.Head.impulse, body, model, humanoid
	end
	for _, strength in { 0.3, 1 } do
		local impulse, _, model = killedBy(strength)
		model:Remove()
		test(`a push of strength {strength} that kills at once lands`, impulse ~= nil, impulse)
	end
	local impulse, body, model, humanoid = killedBy(1, true)
	test("so does one that kills a step later", impulse ~= nil, impulse)
	model:Remove()
	test(
		"a body taken out of the world leaves no connection behind",
		humanoid.Died.count() == 0
			and model.changed.count() == 0
			and next(body.saved) == nil
			and stepped.PostSimulation.count() == 0,
		stepped.PostSimulation.count()
	)
end

do -- planted faults in the body itself
	local model, parts = figure("Loose")
	parts.Head:FindFirstChildOfClass("BallSocketConstraint"):Destroy()
	local problems = live.problems(model)
	test(
		"a head that nothing holds is named",
		#problems == 1 and problems[1]:find("Head"),
		problems[1]
	)
	test("and the body is refused", not pcall(live.serve, model), "served")
	local old = make("Model", "Old")
	test(
		"a rig without the new joints is refused",
		live.problems(old)[1]:find("Motor6D") ~= nil,
		live.problems(old)[1]
	)
	test("no warning in all of this", #warnings == 0, warnings[1])
end

if failed > 0 then
	print(`{failed} tests failed`)
	process.exit(1)
end
print("all tests passed")
