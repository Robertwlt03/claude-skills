--!strict
-- Turns a clip from the JSON format of this skill into a KeyframeSequence for one rig.
--
-- In Studio, on a rig with the same part names as the clip (from the command bar or a plugin):
--   local jsonText = game:GetService("ServerStorage").Cut.Value -- the file, pasted in or synced
--   local clip = game:GetService("HttpService"):JSONDecode(jsonText)
--   local sequence = ClipBuilder.build(clip, workspace.Rig)
--   sequence.Parent = workspace.Rig      -- to look at it in the Animation Editor
--   print(ClipBuilder.preview(sequence)) -- an ID that only works in this Studio session
-- It reads the joints of the rig, so old Motor6D rigs, R6 with its turned joints, and the new
-- AnimationConstraint avatars all get the right turns. It never uploads anything.

export type Key = {
	time: number,
	joints: { [string]: { number } }, -- turn against the parent as w, x, y, z
	root: { number }?, -- shift of the first part in studs
	shifts: { [string]: { number } }?, -- stiff limbs that slide in their joint, in studs
}

export type Clip = {
	format: string,
	name: string,
	loop: boolean?,
	priority: string?, -- "Action" if it is missing
	keys: { Key },
	events: { { time: number, name: string } }?,
}

type Joint = { child: string, parent: string, turn: CFrame }

local ClipBuilder = {}

local function rotationOnly(frame: CFrame): CFrame
	return frame - frame.Position
end

local function jointsOf(rig: Instance): { [string]: Joint }
	local joints: { [string]: Joint } = {}
	for _, found in rig:GetDescendants() do
		if found:IsA("Motor6D") or found:IsA("AnimationConstraint") then
			local joint = found :: any
			if joint.Part0 and joint.Part1 then
				joints[joint.Part1.Name] = {
					child = joint.Part1.Name,
					parent = joint.Part0.Name,
					turn = rotationOnly(joint.C0),
				}
			end
		end
	end
	return joints
end

-- The clip gives turns in the parent's axes; the engine wants them in the joint's own axes.
local function transformFor(joint: Joint, turned: { number }, shift: Vector3): CFrame
	local rotation = CFrame.new(0, 0, 0, turned[2], turned[3], turned[4], turned[1])
	return joint.turn:Inverse() * (CFrame.new(shift) * rotation) * joint.turn
end

local function newPose(name: string, weight: number): Pose
	local pose = Instance.new("Pose")
	pose.Name = name
	pose.Weight = weight
	pose.EasingStyle = Enum.PoseEasingStyle.Linear
	return pose
end

local function newKeyframe(key: Key, start: number, joints: { [string]: Joint }): Keyframe
	local keyframe = Instance.new("Keyframe")
	keyframe.Time = key.time - start
	local poses: { [string]: Pose } = {}

	local function poseFor(name: string): Pose
		local known = poses[name]
		if known then
			return known
		end
		local joint, turned = joints[name], key.joints[name]
		local pose = newPose(name, if turned and joint then 1 else 0)
		poses[name] = pose
		if not joint then -- the root part: nothing moves it, it only holds the others
			pose.Parent = keyframe
			return pose
		end
		if turned then
			local isFirst = key.joints[joint.parent] == nil
			local slide = if key.shifts then key.shifts[name] else nil
			local shift = if isFirst and key.root then key.root else slide or { 0, 0, 0 }
			pose.CFrame = transformFor(joint, turned, Vector3.new(shift[1], shift[2], shift[3]))
		end
		pose.Parent = poseFor(joint.parent)
		return pose
	end

	for name in key.joints do
		poseFor(name)
	end
	return keyframe
end

local function addMarkers(clip: Clip, keyframes: { Keyframe }, start: number)
	local events: { { time: number, name: string } } = clip.events or {}
	for _, event in events do
		local nearest = keyframes[1]
		for _, keyframe in keyframes do
			local gap = math.abs(keyframe.Time - (event.time - start))
			if gap < math.abs(nearest.Time - (event.time - start)) then
				nearest = keyframe
			end
		end
		local marker = Instance.new("KeyframeMarker")
		marker.Name = event.name
		marker.Parent = nearest
	end
end

function ClipBuilder.build(clip: Clip, rig: Instance): KeyframeSequence
	assert(clip.format == "pose-clip-1", "not a clip of this skill")
	local joints = jointsOf(rig)
	for name in clip.keys[1].joints do
		assert(joints[name], `{rig.Name} has no joint that moves {name}`)
	end
	local sequence = Instance.new("KeyframeSequence")
	sequence.Name = clip.name
	sequence.Loop = clip.loop == true
	sequence.Priority = (Enum.AnimationPriority :: any)[clip.priority or "Action"]
	local start = clip.keys[1].time
	local keyframes: { Keyframe } = {}
	for _, key in clip.keys do
		local keyframe = newKeyframe(key, start, joints)
		table.insert(keyframes, keyframe)
		keyframe.Parent = sequence
	end
	addMarkers(clip, keyframes, start)
	keyframes[#keyframes].Name = "End" -- the default Animate script waits for this name
	return sequence
end

-- Takes the legs and the part that carries them out of a copy, for an attack while walking. On R6
-- that part is the whole Torso, so only head and arms are left there. Another body names its parts
-- in `drop`, as patterns; for the creature of this skill, whose chest carries the front legs:
--   ClipBuilder.upperBody(clip, { "Hips", "Chest", "Upper_", "Lower_", "Hock", "Paw" })
local HUMAN_LEGS: { string } = { "Leg", "Foot", "^LowerTorso$", "^Torso$" }

function ClipBuilder.upperBody(clip: Clip, drop: { string }?): Clip
	local patterns: { string } = drop or HUMAN_LEGS
	local dropped = 0
	local function isLeg(name: string): boolean
		for _, pattern in patterns do
			if name:find(pattern) then
				return true
			end
		end
		return false
	end
	local copy = table.clone(clip)
	copy.name = `{clip.name}-upper`
	copy.keys = {}
	for _, key in clip.keys do
		local joints: { [string]: { number } } = {}
		local shifts: { [string]: { number } } = {}
		for name, turned in key.joints do
			if isLeg(name) then
				dropped += 1
			else
				joints[name] = turned
				shifts[name] = if key.shifts then key.shifts[name] else nil :: any
			end
		end
		table.insert(copy.keys, { time = key.time, joints = joints, shifts = shifts })
	end
	assert(dropped > 0, `{clip.name} has no legs by these names; name the parts to drop`)
	return copy
end

function ClipBuilder.preview(sequence: KeyframeSequence): string
	local provider = game:GetService("KeyframeSequenceProvider")
	return provider:RegisterKeyframeSequence(sequence)
end

return ClipBuilder
