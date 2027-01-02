# Roblox (Luau)

Contents: tuning module, camera shake, hit flash, hit stop, sound, particles and rumble, coyote
time and jump buffer, recording, checks.

Copy `scripts/FeelCore.luau` to `ReplicatedStorage/FeelCore.luau` first: it holds the limits and
time windows, tested outside Studio. The modules below connect it to Roblox; their tests run with
stand-ins for the services, so the look in Studio is still to be checked.

Feel runs on the client: in a `LocalScript` (or a `Script` with `RunContext` set to `Client`)
under `StarterPlayerScripts` or the character. The server validates hits and tells the other
players with a `RemoteEvent`, or an `UnreliableRemoteEvent` for effects that may be dropped.
Players typically have 100 to 300 ms of network latency, so the player who acted sees the swing and
a light contact at once, before the server answers. Damage numbers, a kill effect and everything
else that claims success wait for the server, or a rejected hit looks like a landed one.

## One tuning module

`ReplicatedStorage/Feel.luau` holds every value and the switches, so code never hard-codes them:

```lua
-- ReplicatedStorage/Feel.luau
local GuiService = game:GetService("GuiService")
local VRService = game:GetService("VRService")

local Feel = {
	Shake = { Strength = 1, Decay = 1, MaxAngle = math.rad(2), Speed = 18 },
	-- Max: a chain of hits never freezes longer than this. Rest: pause before the next freeze.
	HitStop = { Light = 0.08, Heavy = 0.2, Max = 0.25, Rest = 0.1 },
	-- Gap: at least this long between two flashes, so never more than three a second.
	Flash = { Duration = 0.1, Gap = 0.34, Same = 0.03, Color = Color3.new(1, 1, 1) },
	Pitch = { Min = 0.92, Max = 1.08 },
	Jump = { Coyote = 0.1, Buffer = 0.1 },
	-- Switches a settings menu can change.
	Settings = { shake = true, flashes = true, hitStop = true, reducedMotion = false },
}

-- Asked before every shake, field-of-view punch and camera kick.
function Feel.CameraMayMove(): boolean
	local reduced = Feel.Settings.reducedMotion or GuiService.ReducedMotionEnabled
	return not reduced and not VRService.VREnabled
end

return Feel
```

`GuiService.ReducedMotionEnabled` is the player's "Reduce Motion" setting; listen with
`GuiService:GetPropertyChangedSignal("ReducedMotionEnabled")` if a cached value is used.
In a headset the picture belongs to the player's head, so `VREnabled` blocks the camera the same
way. Roblox has no flash setting of its own, so the game offers the switch. The strengths above are
the middle set; light and strong are the same table with other values for `Shake.Strength` and
`HitStop`.

## Camera shake with trauma

Two steps each frame: before the default camera runs, put the camera back as it was without the
shake; after it has run, add the new offset. The first step matters: the default camera takes its
look direction from the camera's current CFrame, so an offset left in it turns the player's view
for good, and further the higher the frame rate is.

```lua
-- StarterPlayerScripts/Shake.luau
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local Feel = require(ReplicatedStorage.Feel)
local FeelCore = require(ReplicatedStorage.FeelCore)

local CAMERA = Enum.RenderPriority.Camera.Value
local trauma = FeelCore.Trauma({ Decay = Feel.Shake.Decay })
local clock = 0 -- own time: os.clock() grows so large that noise loses its fraction
local shaken: { camera: Camera, before: CFrame, after: CFrame }? = nil

local Shake = { Add = trauma.Add }

RunService:BindToRenderStep("FeelShakeUndo", CAMERA - 1, function()
	-- When something else has moved the camera since, its new place stands.
	if shaken and shaken.camera.CFrame == shaken.after then
		shaken.camera.CFrame = shaken.before
	end
	shaken = nil
end)

RunService:BindToRenderStep("FeelShake", CAMERA + 1, function(dt)
	local shake = trauma.Step(dt) * Feel.Shake.Strength
	if shake == 0 or not Feel.Settings.shake or not Feel.CameraMayMove() then
		return
	end
	clock = (clock + dt * Feel.Shake.Speed) % 256 -- noise repeats every 256
	local yaw = Feel.Shake.MaxAngle * shake * math.noise(clock, 0.5)
	local pitch = Feel.Shake.MaxAngle * shake * math.noise(clock, 37.3)
	local roll = Feel.Shake.MaxAngle * shake * math.noise(clock, 91.7)
	local camera = workspace.CurrentCamera
	local before = camera.CFrame
	camera.CFrame = before * CFrame.Angles(pitch, yaw, roll)
	shaken = { camera = camera, before = before, after = camera.CFrame }
end)

return Shake
```

This works with a `Scriptable` camera too; a script that moves it runs at the `Camera` priority,
or it hides the shake. Shake by rotation, not position: it cannot push the camera through a wall.
For a positional kick on the character's own camera, `Humanoid.CameraOffset` is the safe lever. A
field-of-view punch is a `TweenService` tween of `Camera.FieldOfView` a few degrees up and back
(it stays within 1 to 120). Tween back to a fixed base value: a second punch in the middle of the
first would otherwise keep the wide view.

## Hit flash

A `Highlight` tweened from opaque to transparent, then destroyed. Destroy it: a client can show
at most 255 highlights, and disabled ones still count.

```lua
-- StarterPlayerScripts/Flash.luau
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TweenService = game:GetService("TweenService")
local Feel = require(ReplicatedStorage.Feel)
local FeelCore = require(ReplicatedStorage.FeelCore)

local gate = FeelCore.FlashGate({ Gap = Feel.Flash.Gap, Same = Feel.Flash.Same })

return function(model: Model)
	if not Feel.Settings.flashes or not gate.Allow(os.clock()) then
		return -- too soon: sound, particles and hit stop tell this hit alone
	end
	local highlight = Instance.new("Highlight")
	highlight.FillColor = Feel.Flash.Color
	highlight.FillTransparency = 0
	highlight.OutlineTransparency = 1
	highlight.Adornee = model
	highlight.Parent = model
	local fade = TweenService:Create(highlight, TweenInfo.new(Feel.Flash.Duration), {
		FillTransparency = 1,
	})
	fade.Completed:Once(function()
		highlight:Destroy()
	end)
	fade:Play()
end
```

The gate counts for the whole screen, not per target, because the limit of three flashes a second
is about what the player sees. Several targets hit at the same moment light up as one flash. Every
effect uses this one module; two copies would each count on their own.

## Hit stop

Roblox has no global time scale, so freeze what is involved: pause the attacker's and the
target's playing animation tracks with `AnimationTrack:AdjustSpeed(0)` and give each its old
speed back afterwards. Run it on every client that sees the hit; speed changes do not replicate
reliably. Two hits often overlap (a combo, two attackers, area damage), so each fighter has one
freeze that remembers the speeds from before the first hit:

```lua
-- StarterPlayerScripts/HitStop.luau
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local Feel = require(ReplicatedStorage.Feel)
local FeelCore = require(ReplicatedStorage.FeelCore)

type Hold = { freeze: FeelCore.Freeze, speeds: { [AnimationTrack]: number } }
local holds: { [Humanoid]: Hold } = {}

local function freezeFighter(humanoid: Humanoid, seconds: number)
	local animator = humanoid:FindFirstChildOfClass("Animator")
	local hold = holds[humanoid]
	if not hold then
		local limits = { Max = Feel.HitStop.Max, Rest = Feel.HitStop.Rest }
		hold = { freeze = FeelCore.Freeze(limits), speeds = {} }
		holds[humanoid] = hold
	end
	if not animator or not hold.freeze.Hit(os.clock(), seconds) then
		return
	end
	for _, track in animator:GetPlayingAnimationTracks() do
		if hold.speeds[track] == nil then
			hold.speeds[track] = track.Speed
			track:AdjustSpeed(0)
		end
	end
end

local function thaw(hold: Hold)
	for track, speed in hold.speeds do
		if track.Speed == 0 then -- otherwise the game has set a new speed meanwhile
			track:AdjustSpeed(speed)
		end
	end
	table.clear(hold.speeds)
end

RunService.Heartbeat:Connect(function()
	for humanoid, hold in holds do
		if not hold.freeze.Active(os.clock()) then
			thaw(hold)
		end
		if not humanoid.Parent then
			holds[humanoid] = nil
		end
	end
end)

return function(seconds: number, ...: Humanoid)
	if not Feel.Settings.hitStop then
		return
	end
	for _, humanoid in { ... } do
		freezeFighter(humanoid, seconds)
	end
end
```

Use this one module everywhere: a second copy would remember the frozen speed 0. An overlapping
hit makes the pause longer, up to `HitStop.Max`; then the fighter moves for at least
`HitStop.Rest`. So a fast weapon cannot hold its target still for as long as it fires. Shots that
land faster than about five a second still look like a stutter and get no hit stop.

## Sound with variation

```lua
-- StarterPlayerScripts/PlayVaried.luau
local Feel = require(game:GetService("ReplicatedStorage").Feel)
local random = Random.new()
local last: { [{ Sound }]: number } = {}

-- Pass the same table of variants each time; a new one per call would forget the last choice.
return function(variants: { Sound }, parent: Instance)
	local index = random:NextInteger(1, #variants)
	if index == last[variants] then
		index = index % #variants + 1 -- never the same sample twice in a row
	end
	last[variants] = index
	local sound = variants[index]:Clone()
	sound.PlaybackSpeed = random:NextNumber(Feel.Pitch.Min, Feel.Pitch.Max)
	sound.Parent = parent
	sound:Play()
	sound.Ended:Once(function()
		sound:Destroy()
	end)
end
```

`PlaybackSpeed` does not replicate, so set it where the sound plays. Put effect sounds in a
`SoundGroup` so a volume slider can scale them all.

## Particles and rumble

- A burst at the point of contact: `ParticleEmitter:Emit(count)` on an emitter whose `Rate` is 0.
- `Drag` 10 brakes **harder** than `Drag` 1. The class reference can be read the other way round, as
  seconds until half the speed is gone. Work with speed × 2^(−Drag × seconds): at 10, half is gone
  after 0.1 s. The formula comes from a rebuild by users, so try two values side by side.
- Set `LightInfluence` yourself. It is 1 on an emitter inserted in Studio and 0 on one made with
  `Instance.new` (documented): the same burst glows when code makes it and is black in a dark room
  when copied from Studio. `Brightness` only works at 0.
- Rumble: a `HapticEffect` (`Type = Enum.HapticEffectType.GameplayCollision` or
  `GameplayExplosion`, parented to the workspace, then `:Play()`). It follows the player's own
  haptic setting; `HapticService:SetMotor` is the older way.

## Coyote time and jump buffer

`UserInputService.JumpRequest` fires on the client for every jump input, sometimes several times
for one press, so treat it as "jump wanted now". The character belongs to the player's client,
so `Humanoid:ChangeState` works from a `LocalScript` in `StarterCharacterScripts`:

```lua
-- StarterCharacterScripts/JumpHelp.client.luau
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")
local Feel = require(ReplicatedStorage.Feel)
local FeelCore = require(ReplicatedStorage.FeelCore)

local State = Enum.HumanoidStateType
local humanoid = script.Parent:WaitForChild("Humanoid")
local help = FeelCore.Jump({ Coyote = Feel.Jump.Coyote, Buffer = Feel.Jump.Buffer })
local grounded = { [State.Running] = true, [State.RunningNoPhysics] = true, [State.Landed] = true }

humanoid.StateChanged:Connect(function(_, new)
	if new == State.Jumping then
		help.Jumped(os.clock()) -- the default controls jump on their own on the ground
	end
end)

-- On the ground Roblox handles the press itself; in the air it would be lost.
UserInputService.JumpRequest:Connect(function()
	if humanoid:GetState() == State.Freefall then
		help.Press(os.clock())
	end
end)

RunService.Heartbeat:Connect(function()
	if help.Update(os.clock(), grounded[humanoid:GetState()] == true) == "jump" then
		humanoid:ChangeState(State.Jumping)
	end
end)
```

With the jump button held, Roblox's own controls jump again on every landing. That is the
engine's rule; leave it unless the user asks.

This code relies on `Humanoid` states. A game on the Character Controller Library moves without
them; there, build both windows into the jump ability and test them in Studio.

Variable jump height: when jump is released while the character still rises, reduce the upward
part of `HumanoidRootPart.AssemblyLinearVelocity` (about half), once per jump.

## Recording for the checker

`scripts/FeelTrace.luau` writes the recording that `feel-check.mjs` judges; `references/proof.md`
has the format. Copy it to `ReplicatedStorage` for the test and remove it afterwards. Call
`Trace.Frame` in the last render step, after the shake:

```lua
local trace = require(ReplicatedStorage.FeelTrace).new({ reducedMotion = false })
RunService:BindToRenderStep("FeelTrace", Enum.RenderPriority.Last.Value, function()
	trace.Frame(os.clock(), { speed = track.Speed, shake = angle, flash = flashOn, fov = fov })
end)
```

`angle` is the shake's own turn in degrees, not the camera's: the player turns that one too.

## Checks before reporting

- Nothing feel-related runs in a server `Script`.
- Every `BindToRenderStep` has a unique name, and every created `Highlight`, `Sound` clone and
  `HapticEffect` is destroyed when done.
- Two hits 50 ms apart: half a second later every animation runs at its old speed again.
- Ten hits in one second, on several targets: at most three flashes.
- One strong shake without touching the mouse: afterwards the view points where it did before.
- Hits every 50 ms for two seconds: no fighter stands still longer than `HitStop.Max`.
- With Reduce Motion on, no shake and no field-of-view punch; flashes still respect their switch.
- With `Feel.CameraMayMove` returning false, as in a headset: the same.
