# Cutscenes in Roblox

Read `cutscenes.md` first: when a scene is worth it, the ways out, several players, directing.

## Facts

- With `Scriptable`, nothing updates `Camera.Focus`: set it each frame, or far lights go missing
  (*documented*).
- The world loads around the character, not the camera. One look:
  `Player:RequestStreamAroundAsync(place, 5)` on the server; it promises nothing. A longer stay:
  `AddReplicationFocus(part)` on the server, and `RemoveReplicationFocus` at the end. Each one costs
  server time.
- Lock movement with an `InputContext` of `Priority` 2000 with `Sink` that binds those keys; skip is
  an action in it, with a button on the screen for phones. `Sink` only stops other `InputAction`s on
  the same keys. Roblox's own walking uses them only when
  `Workspace.PlayerScriptsUseInputActionSystem` is on, and a touch stick is no key. Otherwise
  remember `WalkSpeed` and the jump value of the `Humanoid`, set them to 0, and give them back with
  `scene.Undo`. Try it on a phone.
- Cancel a running tween of `FieldOfView` and set its base value before `Scene.Play`. Otherwise the
  scene remembers the middle of the punch and gives that back.

## The module

Needs `Feel` and `FeelCore` from `roblox.md`. Tested with stand-ins, **not in Studio**: look first
whether the view jumps when the game's camera takes over.

```lua
-- StarterPlayerScripts/Scene.luau
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local VRService = game:GetService("VRService")
local Feel = require(ReplicatedStorage.Feel)
local FeelCore = require(ReplicatedStorage.FeelCore)

-- Points: places of the camera as { x, y, z }. Every shot has a name of its own.
export type Shot = {
	Name: string,
	Seconds: number,
	Points: { { number } },
	LookAt: Vector3,
	Lens: number,
}

local CAMERA = Enum.RenderPriority.Camera.Value
local BACK = 0.4 -- seconds of the way back
local Scene = {}
local current: FeelCore.Scene? = nil
Scene.Shot = nil :: string? -- the shot on the screen, for the recorder below

-- Two steps are bound for good, so the way back starts in the very frame in which a scene ends.
-- SceneBack runs after the shake and is taken back before it: the game's camera never sees it.
type Blend = { from: CFrame, fromLens: number, lens: number, age: number }
local blend: Blend? = nil
local mixed: { before: CFrame, after: CFrame }? = nil

local function stopBlend()
	if blend then
		workspace.CurrentCamera.FieldOfView = blend.lens
		blend = nil
	end
end

RunService:BindToRenderStep("SceneBackUndo", CAMERA - 2, function()
	local camera = workspace.CurrentCamera
	if mixed and camera.CFrame == mixed.after then
		camera.CFrame = mixed.before
	end
	mixed = nil
end)

RunService:BindToRenderStep("SceneBack", CAMERA + 2, function(dt)
	if not blend then
		return
	end
	blend.age += dt
	if blend.age >= BACK then
		stopBlend()
		return
	end
	local camera = workspace.CurrentCamera
	local share = FeelCore.Ease(blend.age / BACK)
	local before = camera.CFrame
	camera.CFrame = blend.from:Lerp(before, share)
	camera.FieldOfView = blend.fromLens + (blend.lens - blend.fromLens) * share
	mixed = { before = before, after = camera.CFrame }
end)

-- `start` is a time of workspace:GetServerTimeNow(). `finish(reason)` sets the end state.
-- Returns the scene: End("skipped") skips it, Undo(task) adds a step to its cleanup.
function Scene.Play(shots: { Shot }, start: number, finish: (reason: string) -> ()): FeelCore.Scene
	if current then
		current.End("replaced")
	end
	local camera = workspace.CurrentCamera
	local cuts = FeelCore.Cuts({ Shots = shots, Still = not Feel.CameraMayMove() })
	local scene: FeelCore.Scene
	scene = FeelCore.Scene({
		Seconds = cuts.Seconds,
		Finish = function(reason)
			current, Scene.Shot = nil, nil
			local good, problem = pcall(finish, reason)
			if not good then
				table.insert(scene.Errors, tostring(problem))
			end
			for _, text in scene.Errors do
				warn("Scene: " .. text) -- caught errors would stay invisible otherwise
			end
		end,
	})
	current = scene
	if VRService.VREnabled then
		scene.End("skipped")
		return scene
	elseif not FeelCore.JoinScene(workspace:GetServerTimeNow(), start, cuts.Seconds).Play then
		scene.End("late")
		return scene
	end

	local byName = {}
	local taken = false
	local function takeCamera()
		taken = true
		for _, shot in shots do
			byName[shot.Name] = { shot = shot, path = FeelCore.Path({ Points = shot.Points }) }
		end
		stopBlend() -- the way back of the scene before this one
		local view, lens, kind = camera.CFrame, camera.FieldOfView, camera.CameraType
		local focus = camera.Focus
		scene.Undo(function()
			local from, fromLens = camera.CFrame, camera.FieldOfView
			local subject = camera.CameraSubject
			if not subject or not subject.Parent then -- the old character is gone
				local character = Players.LocalPlayer.Character
				camera.CameraSubject = character and character:FindFirstChildOfClass("Humanoid")
			end
			camera.CameraType = kind
			camera.CFrame, camera.FieldOfView, camera.Focus = view, lens, focus
			local reason = scene.Reason()
			if (reason == "finished" or reason == "skipped") and Feel.CameraMayMove() then
				blend = { from = from, fromLens = fromLens, lens = lens, age = 0 }
			end
		end)
	end

	local function draw(time: number)
		if time < 0 then
			return -- the time ahead of the start: the game's own camera stays
		end
		if not taken then
			takeCamera()
		end
		local now = cuts.At(time)
		Scene.Shot = now.Name
		local here = byName[now.Name]
		local place = Vector3.new(table.unpack(here.path.At(FeelCore.Ease(now.Share))))
		camera.CameraType = Enum.CameraType.Scriptable
		camera.CFrame = CFrame.lookAt(place, here.shot.LookAt)
		camera.Focus = CFrame.new(here.shot.LookAt)
		camera.FieldOfView = here.shot.Lens
	end

	local character = Players.LocalPlayer.Character
	local humanoid = character and character:FindFirstChildOfClass("Humanoid")
	if humanoid then
		local died = humanoid.Died:Connect(function()
			scene.End("died")
		end)
		scene.Undo(function()
			died:Disconnect()
		end)
	end
	scene.Undo(function()
		RunService:UnbindFromRenderStep("Scene")
	end)
	RunService:BindToRenderStep("Scene", CAMERA, function()
		scene.Step(os.clock(), workspace:GetServerTimeNow() - start, draw)
	end)
	return scene
end

return Scene
```

Use it on the client, after the server has approved the start:

```lua
-- startScene is a RemoteEvent. Its server sends workspace:GetServerTimeNow() + 0.75 as the start.
-- shots and endState are your own tables by scene name, skipAction is the InputAction for skip.
startScene.OnClientEvent:Connect(function(name: string, start: number)
	local scene = Scene.Play(shots[name], start, endState[name])
	sceneInput.Enabled = true -- the InputContext that blocks the movement keys
	local skip = skipAction.Pressed:Connect(function()
		scene.End("skipped")
	end)
	scene.Undo(function()
		skip:Disconnect()
		sceneInput.Enabled = false
	end)
end)
```

`endState[name]` sets what this player sees: bars, music, the quest line. Doors, loot and progress
are set by the server at the scene's end by its own clock, whatever the client reports.

## Record it for the checker

For the test only. Call it right after `Scene.Play`, with a `FeelTrace` (see `roblox.md`) whose
header has `scene` as `proof.md` describes. `state()` reads the end state back from the game.

```lua
-- StarterPlayerScripts/SceneTrace.luau
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local Feel = require(ReplicatedStorage.Feel)
local Scene = require(script.Parent.Scene)

return function(scene, trace, subject: BasePart, state: () -> { [string]: any })
	local shot, told = nil, false
	local function list(v: Vector3)
		return { v.X, v.Y, v.Z } -- a Vector3 itself does not survive JSON
	end
	RunService:BindToRenderStep("SceneTrace", Enum.RenderPriority.Last.Value, function()
		local camera = workspace.CurrentCamera
		local reason = scene.Reason()
		local ended = reason ~= "" and not told
		-- After a skip or the end the camera blends back, so a jump there is a fault and no cut.
		local blends = (reason == "finished" or reason == "skipped") and Feel.CameraMayMove()
		local back = ended and shot ~= nil and not blends
		local running = Scene.Shot
		trace.Frame(os.clock(), {
			cam = list(camera.CFrame.Position),
			look = list(camera.CFrame.LookVector),
			lens = camera.FieldOfView,
			subject = if running then list(subject.Position) else false,
			cut = if back or (running and running ~= shot) then true else nil,
			ended = if ended then reason else nil,
			state = state(),
		})
		shot, told = running, told or ended
	end)
end
```

Add `flash`, `lights` and `hidden`, or name the first two in `without`.

## Checks

- Streaming on and the goal beyond the target radius: is the place there when the camera arrives?
- Die in the middle, and leave in the middle: the camera follows the new character, and the server
  has removed the replication focus and the protection.
- A second client joins in the middle; the server's log shows the same end for both.
