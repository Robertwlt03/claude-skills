--!nocheck
-- Tests ClipBuilder and ClipPlayer outside Studio, with Lune's own Instances and CFrames and a
-- small stand-in for Animator and AnimationTrack.
--
-- Start:  python3 make_examples.py --out examples
--         lune run clip.test.luau examples      (exit 1 when a test fails)
-- Needs:  Lune 0.11 or later. Reads the modules beside it and the clips, writes nothing.

local fs = require("@lune/fs")
local luau = require("@lune/luau")
local process = require("@lune/process")
local roblox = require("@lune/roblox")
local serde = require("@lune/serde")

local CFrame, Enum, Instance, Vector3 = roblox.CFrame, roblox.Enum, roblox.Instance, roblox.Vector3
local folder = assert(process.args[1], "usage: lune run clip.test.luau <folder with clips>")
local failed = 0

local function test(name, good, got)
	if not good then
		failed += 1
	end
	print(`{if good then "ok  " else "FAIL"} {name}{if good then "" else ` (got {got})`}`)
end

local env = { CFrame = CFrame, Enum = Enum, Instance = Instance, Vector3 = Vector3 }

local function module(name)
	return luau.load(fs.readFile(name), { debugName = name, environment = env })()
end

local function read(name)
	return serde.decode("json", fs.readFile(`{folder}/{name}.json`))
end

-- ClipBuilder

local function rigWith(rows)
	local rig = Instance.new("Model")
	local parts = {}
	local function part(name)
		if not parts[name] then
			parts[name] = Instance.new("Part")
			parts[name].Name = name
			parts[name].Parent = rig
		end
		return parts[name]
	end
	for _, row in rows do
		local joint = Instance.new("Motor6D")
		joint.Part0, joint.Part1 = part(row[1]), part(row[2])
		joint.C0, joint.C1 = row[3], row[4]
		joint.Parent = part(row[2])
	end
	return rig, parts
end

local function r15Rows()
	local rows = {
		{ "HumanoidRootPart", "LowerTorso", CFrame.new(0, -1, 0), CFrame.new(0, -0.2, 0) },
		{ "LowerTorso", "UpperTorso", CFrame.new(0, 0.2, 0), CFrame.new(0, -0.849, 0) },
		{ "UpperTorso", "Head", CFrame.new(0, 0.849, 0), CFrame.new(0, -0.576, 0) },
	}
	for side, x in { Right = 1, Left = -1 } do
		for _, row in
			{
				{ "UpperTorso", "UpperArm", { 0.972 * x, 0.598 }, { -0.501 * x, 0.419 } },
				{ "UpperArm", "LowerArm", { 0, -0.355 }, { 0, 0.275 } },
				{ "LowerArm", "Hand", { 0, -0.532 }, { 0, 0.132 } },
				{ "LowerTorso", "UpperLeg", { 0.5 * x, -0.2 }, { 0, 0.471 } },
				{ "UpperLeg", "LowerLeg", { 0, -0.449 }, { 0, 0.413 } },
				{ "LowerLeg", "Foot", { 0, -0.596 }, { 0, 0.106 } },
			}
		do
			local above = if row[1]:find("Torso") then row[1] else side .. row[1]
			table.insert(rows, {
				above,
				side .. row[2],
				CFrame.new(row[3][1], row[3][2], 0),
				CFrame.new(row[4][1], row[4][2], 0),
			})
		end
	end
	return rows
end

-- The joints of an R6 character are turned, which is why turns cannot be copied as they are.
local sideways = CFrame.Angles(0, math.pi / 2, 0)
local r6Rows = {
	{ "HumanoidRootPart", "Torso", CFrame.Angles(-math.pi / 2, 0, math.pi),
		CFrame.Angles(-math.pi / 2, 0, math.pi) },
	{ "Torso", "Head", CFrame.new(0, 1, 0) * CFrame.Angles(-math.pi / 2, 0, math.pi),
		CFrame.new(0, -0.5, 0) * CFrame.Angles(-math.pi / 2, 0, math.pi) },
	{ "Torso", "Right Arm", CFrame.new(1, 0.5, 0) * sideways,
		CFrame.new(-0.5, 0.5, 0) * sideways },
	{ "Torso", "Left Arm", CFrame.new(-1, 0.5, 0) * sideways:Inverse(),
		CFrame.new(0.5, 0.5, 0) * sideways:Inverse() },
	{ "Torso", "Right Leg", CFrame.new(1, -1, 0) * sideways, CFrame.new(0.5, 1, 0) * sideways },
	{ "Torso", "Left Leg", CFrame.new(-1, -1, 0) * sideways:Inverse(),
		CFrame.new(-0.5, 1, 0) * sideways:Inverse() },
}

local function posesOf(keyframe)
	local found = {}
	for _, pose in keyframe:GetDescendants() do
		if pose.ClassName == "Pose" then
			found[pose.Name] = pose
		end
	end
	return found
end

-- World turn of every part, once with the engine's rule and once straight from the clip.
local function largestError(rows, keyframe, key)
	local poses, engine, clip, worst = posesOf(keyframe), {}, {}, 0
	engine.HumanoidRootPart, clip.HumanoidRootPart = CFrame.new(), CFrame.new()
	local waiting = table.clone(rows)
	while #waiting > 0 do
		local row = table.remove(waiting, 1)
		if not engine[row[1]] then
			table.insert(waiting, row)
			continue
		end
		local own = key.joints[row[2]]
		local turned = CFrame.new(0, 0, 0, own[2], own[3], own[4], own[1])
		local slide = if row[1] == "HumanoidRootPart" then key.root else (key.shifts or {})[row[2]]
		if slide then
			turned = CFrame.new(slide[1], slide[2], slide[3]) * turned
		end
		engine[row[2]] = engine[row[1]] * row[3] * poses[row[2]].CFrame * row[4]:Inverse()
		-- by the clip's rule: turn around the joint, in the parent's axes, then the rest pose
		local rest = row[3] * row[4]:Inverse()
		local at = CFrame.new(row[3].Position)
		clip[row[2]] = clip[row[1]] * at * turned * at:Inverse() * rest
		local gap = engine[row[2]]:Inverse() * clip[row[2]]
		local turnedBy = (gap.LookVector - Vector3.new(0, 0, -1)).Magnitude
		worst = math.max(worst, gap.Position.Magnitude, turnedBy)
	end
	return worst
end

local ClipBuilder = module("ClipBuilder.luau")

local examples = { overhead = r15Rows(), ["great-overhead"] = r15Rows(),
	["r6-overhead"] = r6Rows, ["r6-run"] = r6Rows, ["r6-jab"] = r6Rows }
for name, rows in examples do
	local clip = read(name)
	local sequence = ClipBuilder.build(clip, (rigWith(rows)))
	local keyframes = sequence:GetChildren()
	table.sort(keyframes, function(a, b)
		return a.Time < b.Time
	end)
	test(`{name}: one Keyframe per key`, #keyframes == #clip.keys, #keyframes)
	local worst = 0
	for index, keyframe in keyframes do
		worst = math.max(worst, largestError(rows, keyframe, clip.keys[index]))
	end
	test(`{name}: the engine's rule gives the pose of the clip`, worst < 0.001, worst)
	test(`{name}: loop and priority`, sequence.Loop == clip.loop
		and sequence.Priority == Enum.AnimationPriority[clip.priority], sequence.Priority)
	local root = keyframes[1]:FindFirstChild("HumanoidRootPart")
	test(`{name}: the root part holds the poses and moves nothing`, root and root.Weight == 0, root)
end

do
	local clip = read("overhead")
	local rig = rigWith(r15Rows())
	local sequence = ClipBuilder.build(clip, rig)
	local markers = {}
	for _, found in sequence:GetDescendants() do
		if found.ClassName == "KeyframeMarker" then
			markers[found.Name] = found.Parent.Time
		end
	end
	local contact = clip.plan.contact
	test("the hit window opens before and closes after contact", markers.HitStart < contact
		and markers.HitEnd > contact and markers.HitEnd - contact < 0.11, markers.HitEnd)
	local last = sequence:FindFirstChild("End")
	test("the last key is named End, which the default Animate script waits for",
		last and last.Time > clip.plan.follow, last)
	local bytes = roblox.serializeModel({ sequence })
	local again = roblox.deserializeModel(bytes)[1]
	local count = #again:GetChildren()
	test("the sequence survives as a file", count == #clip.keys, count)

	local upper = posesOf(ClipBuilder.build(ClipBuilder.upperBody(clip), rig):GetChildren()[1])
	test("the upper body has no leg that moves", not upper.LeftUpperLeg and upper.RightHand.Weight
		== 1 and upper.LowerTorso.Weight == 0, upper.LowerTorso.Weight)
	test("the upper body leaves the hips where they are",
		upper.UpperTorso.CFrame.Position.Magnitude < 1e-6, upper.UpperTorso.CFrame.Position)

	local old = read("r6-overhead")
	local above = posesOf(ClipBuilder.build(ClipBuilder.upperBody(old), (rigWith(r6Rows)))
		:GetChildren()[10])
	test("on R6 the upper body leaves the torso alone, which carries the legs",
		above.Torso.Weight == 0 and above["Right Arm"].Weight == 1 and not above["Left Leg"],
		above.Torso.Weight)

	local jab = read("r6-jab")
	local slid = posesOf(ClipBuilder.build(ClipBuilder.upperBody(jab), (rigWith(r6Rows)))
		:GetChildren()[math.round(jab.plan.contact * 30) + 1])["Right Arm"].CFrame.Position.Magnitude
	test("an arm in one piece slides in its joint, on the upper body too", slid > 0.2, slid)

	local bare = table.clone(clip)
	bare.events, bare.priority, bare.loop = nil, nil, nil
	local built, plain = pcall(ClipBuilder.build, bare, rig)
	test("a clip without events, priority and loop is built", built and not plain.Loop
		and plain.Priority == Enum.AnimationPriority.Action, plain)

	local beast = read("creature-walk")
	test("an upper body without known legs is refused",
		not pcall(ClipBuilder.upperBody, beast), "no error")
	local kept = {}
	local front = { "Hips", "Chest", "Upper_", "Lower_", "Hock", "Paw" }
	for name in ClipBuilder.upperBody(beast, front).keys[1].joints do
		table.insert(kept, name)
	end
	table.sort(kept)
	test("a creature keeps neck, head and tail", table.concat(kept, " ")
		== "Head Neck Tail1 Tail2", table.concat(kept, " "))

	local ok = pcall(ClipBuilder.build, clip, (rigWith(r6Rows)))
	test("a rig without the parts is refused", not ok, ok)
end

-- ClipPlayer

local function signal()
	local handlers = {}
	return {
		Connect = function(_, run)
			handlers[run] = true
			return {
				Disconnect = function()
					handlers[run] = nil
				end,
			}
		end,
		fire = function()
			for run in table.clone(handlers) do
				run()
			end
		end,
		count = function()
			local count = 0
			for _ in handlers do
				count += 1
			end
			return count
		end,
	}
end

local function fakeAnimator()
	local animator = { loaded = 0, tracks = {} }
	function animator:LoadAnimation(animation)
		self.loaded += 1
		local track = { IsPlaying = false, plays = 0, markers = {}, Stopped = signal() }
		function track:Play(fade, weight, speed)
			self.IsPlaying, self.plays, self.Speed = true, self.plays + 1, speed
			self.fade = fade
		end
		function track:Stop()
			if self.IsPlaying then
				self.IsPlaying = false
				self.Stopped.fire()
			end
		end
		function track:AdjustSpeed(speed)
			self.Speed = speed
		end
		function track:GetMarkerReachedSignal(name)
			self.markers[name] = self.markers[name] or signal()
			return self.markers[name]
		end
		function track:Destroy()
			self.destroyed = true
		end
		self.tracks[animation.AnimationId] = track
		return track
	end
	return animator
end

do
	local ClipPlayer = module("ClipPlayer.luau")
	local animator = fakeAnimator()
	local moves = ClipPlayer.new(animator, {
		Cut = { id = "cut", fade = 0.05 },
		Run = { id = "run", looped = true, groundSpeed = 16,
			priority = Enum.AnimationPriority.Movement },
	})
	local cut, run = animator.tracks.cut, animator.tracks.run
	local opened, closed = 0, 0
	moves:window("Cut", "HitStart", "HitEnd", function()
		opened += 1
	end, function()
		closed += 1
	end)

	for _ = 1, 20 do
		moves:play("Cut")
		cut.markers.HitStart.fire()
		cut.markers.HitEnd.fire()
		cut:Stop()
	end
	test("twenty cuts load two tracks", animator.loaded == 2, animator.loaded)
	test("the window opens and closes once per cut", opened == 20 and closed == 20, closed)

	moves:play("Cut")
	cut.markers.HitStart.fire()
	moves:stop("Cut")
	test("a cut that is broken off closes its window", closed == 21, closed)
	cut.markers.HitStart.fire()
	test("a clip that fades out opens no window", opened == 21, opened)

	moves:play("Run")
	moves:play("Run")
	test("a running loop does not start over", run.plays == 1, run.plays)
	moves:matchSpeed("Run", 24)
	test("the legs follow the ground", run.Speed == 1.5, run.Speed)
	moves:play("Run", 2)
	test("a new speed reaches a loop that runs", run.Speed == 2 and run.plays == 1, run.Speed)
	moves:stop("Run")
	moves:matchSpeed("Run", 8)
	moves:play("Run")
	test("a speed set before the start is kept", run.Speed == 0.5, run.Speed)
	moves:matchSpeed("Run", 24, 3)
	test("a body three times as big takes steps three times as long", run.Speed == 0.5, run.Speed)
	moves:play("Cut", 0.5)
	moves:play("Cut")
	test("a speed for one cut does not stay for the next", cut.Speed == 1, cut.Speed)
	cut:Stop()
	test("priority and loop are set", run.Priority == Enum.AnimationPriority.Movement
		and run.Looped and cut.Priority == Enum.AnimationPriority.Action and not cut.Looped,
		cut.Priority)
	test("an unknown name is an error", not pcall(moves.play, moves, "Kick"), "no error")
	test("a clip without a ground speed is an error",
		not pcall(moves.matchSpeed, moves, "Cut", 16), "no error")

	moves:play("Cut")
	cut.markers.HitStart.fire()
	cut.Stopped.fire = function() end -- deferred: it would arrive after the disconnect
	local connections = 0
	moves:window("Run", "HitStart", "HitEnd", function() end, function()
		error("a mistake in the game")
	end)
	run.markers.HitStart.fire()
	local survived = pcall(moves.destroy, moves)
	for _, track in animator.tracks do
		connections += track.Stopped.count() + track.markers.HitStart.count()
	end
	test("destroy frees everything, even when a window of the game fails to close",
		survived and connections == 0 and run.destroyed and cut.destroyed, connections)
	moves:destroy()
	test("destroy closes the window and frees everything", closed == 22 and cut.destroyed
		and run.destroyed and cut.markers.HitStart.count() == 0 and cut.Stopped.count() == 0,
		closed)
end

if failed > 0 then
	print(`{failed} tests failed`)
	process.exit(1)
end
print("all tests passed")
