# Roblox (Luau)

Feel runs on the client: in a `LocalScript` (or a `Script` with `RunContext` set to `Client`)
under `StarterPlayerScripts` or the character. The server validates hits and tells the other
players with a `RemoteEvent`, or an `UnreliableRemoteEvent` for effects that may be dropped.
Players typically have 100 to 300 ms of network latency, so the player who acted sees the effect
at once, before the server answers.

## One tuning module

`ReplicatedStorage/Feel.luau` holds every value and the switches, so code never hard-codes them:

```lua
local GuiService = game:GetService("GuiService")

local Feel = {
	Shake = { Strength = 1, Decay = 1, MaxAngle = math.rad(2), Speed = 18 },
	HitStop = { Light = 0.08, Heavy = 0.2 },
	Flash = { Duration = 0.1, Color = Color3.new(1, 1, 1) },
	Pitch = { Min = 0.92, Max = 1.08 },
	Coyote = 0.1,
	JumpBuffer = 0.1,
	-- Switches a settings menu can change; Reduce Motion turns movement off.
	ShakeEnabled = true,
	FlashEnabled = true,
	HitStopEnabled = true,
}

function Feel.MotionAllowed(): boolean
	return not GuiService.ReducedMotionEnabled
end

return Feel
```

`GuiService.ReducedMotionEnabled` is the player's "Reduce Motion" setting; listen with
`GuiService:GetPropertyChangedSignal("ReducedMotionEnabled")` if a cached value is used.
Roblox has no flash setting of its own, so the game offers the switch.

## Camera shake with trauma

Bind after the default camera (`Enum.RenderPriority.Camera.Value + 1`), add the offset to the
camera's CFrame for this frame only, and let the default camera set it fresh next frame:

```lua
local RunService = game:GetService("RunService")
local Feel = require(game:GetService("ReplicatedStorage").Feel)

local camera = workspace.CurrentCamera
local trauma = 0

local Shake = {}

function Shake.Add(amount: number)
	trauma = math.min(1, trauma + amount)
end

RunService:BindToRenderStep("FeelShake", Enum.RenderPriority.Camera.Value + 1, function(dt)
	trauma = math.max(0, trauma - Feel.Shake.Decay * dt)
	if trauma == 0 or not Feel.ShakeEnabled or not Feel.MotionAllowed() then
		return
	end
	local shake = trauma * trauma * Feel.Shake.Strength
	local t = os.clock() * Feel.Shake.Speed
	local yaw = Feel.Shake.MaxAngle * shake * math.noise(t, 1)
	local pitch = Feel.Shake.MaxAngle * shake * math.noise(t, 2)
	local roll = Feel.Shake.MaxAngle * shake * math.noise(t, 3)
	camera.CFrame *= CFrame.Angles(pitch, yaw, roll)
end)

return Shake
```

This relies on the default camera setting the CFrame fresh every frame. With a `Scriptable`
camera, keep the base CFrame in your own variable and set `camera.CFrame = base * shakeOffset`,
or the shake adds up frame after frame. Shake by rotation, not position: it cannot push the
camera through a wall. For a positional kick
on the character's own camera, `Humanoid.CameraOffset` is the safe lever. A field-of-view punch
is a `TweenService` tween of `Camera.FieldOfView` a few degrees up and back (it stays within
1 to 120).

## Hit flash

A `Highlight` tweened from opaque to transparent, then destroyed. Destroy it: a client can show
at most 255 highlights, and disabled ones still count.

```lua
local TweenService = game:GetService("TweenService")
local Feel = require(game:GetService("ReplicatedStorage").Feel)

local function flash(model: Model)
	if not Feel.FlashEnabled then
		return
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

Repeated hits on the same target within a tenth of a second reuse the running flash instead of
starting a new one, so a fast combo never flashes more than three times a second.

## Hit stop

Roblox has no global time scale, so freeze what is involved: pause the attacker's and the
target's playing animation tracks with `AnimationTrack:AdjustSpeed(0)` and give each its old
speed back after the delay. Run it on every client that sees the hit; speed changes do not
replicate reliably.

```lua
local Feel = require(game:GetService("ReplicatedStorage").Feel)

local function hitStop(duration: number, ...: Humanoid)
	if not Feel.HitStopEnabled then
		return
	end
	local paused = {}
	for _, humanoid in { ... } do
		local animator = humanoid:FindFirstChildOfClass("Animator")
		if animator then
			for _, track in animator:GetPlayingAnimationTracks() do
				paused[track] = track.Speed
				track:AdjustSpeed(0)
			end
		end
	end
	task.delay(duration, function()
		for track, speed in paused do
			track:AdjustSpeed(speed)
		end
	end)
end
```

## Sound with variation

```lua
local Feel = require(game:GetService("ReplicatedStorage").Feel)
local random = Random.new()

local function playVaried(variants: { Sound }, parent: Instance)
	local sound = variants[random:NextInteger(1, #variants)]:Clone()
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
- Rumble: a `HapticEffect` (`Type = Enum.HapticEffectType.GameplayCollision` or
  `GameplayExplosion`, parented to the workspace, then `:Play()`). It follows the player's own
  haptic setting; `HapticService:SetMotor` is the older way.

## Coyote time and jump buffer

`UserInputService.JumpRequest` fires on the client for every jump input, sometimes several times
for one press, so treat it as "jump wanted now". The character belongs to the player's client,
so `Humanoid:ChangeState` works from a `LocalScript` in `StarterCharacterScripts`:

```lua
local UserInputService = game:GetService("UserInputService")
local Feel = require(game:GetService("ReplicatedStorage").Feel)

local humanoid = script.Parent:WaitForChild("Humanoid")
local leftGroundAt = -math.huge
local wantedJumpAt = -math.huge
local Jumping = Enum.HumanoidStateType.Jumping

humanoid.StateChanged:Connect(function(old, new)
	if new == Enum.HumanoidStateType.Freefall and old ~= Jumping then
		leftGroundAt = os.clock() -- walked off a ledge
	elseif new == Enum.HumanoidStateType.Landed or new == Enum.HumanoidStateType.Running then
		if os.clock() - wantedJumpAt <= Feel.JumpBuffer then
			wantedJumpAt = -math.huge
			humanoid:ChangeState(Jumping)
		end
	end
end)

UserInputService.JumpRequest:Connect(function()
	local state = humanoid:GetState()
	if state == Enum.HumanoidStateType.Freefall then
		if os.clock() - leftGroundAt <= Feel.Coyote then
			leftGroundAt = -math.huge
			humanoid:ChangeState(Jumping)
		else
			wantedJumpAt = os.clock()
		end
	end
end)
```

Variable jump height: when jump is released while the character still rises, reduce the upward
part of `HumanoidRootPart.AssemblyLinearVelocity` (about half), once per jump.

## Checks before reporting

- Nothing feel-related runs in a server `Script`.
- Every `BindToRenderStep` has a unique name, and every created `Highlight`, `Sound` clone and
  `HapticEffect` is destroyed when done.
- With Reduce Motion on, no shake and no field-of-view punch; flashes still respect their switch.
