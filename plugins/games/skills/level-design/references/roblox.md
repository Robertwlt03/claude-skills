# Building and checking in Roblox

Contents: [The four modules](#the-four-modules) · [Build](#build) ·
[Read the check](#read-the-check) · [Walk it](#walk-it) · [Spawn and falls](#spawn-and-falls) ·
[Collisions and dressing](#collisions-and-dressing) · [Trigger zones](#trigger-zones) ·
[Streaming](#streaming) · [Parts and performance](#parts-and-performance) · [Light](#light)

## The four modules

Copy them from `scripts/` into the project: as ModuleScripts in one folder of ServerStorage, or
through Rojo. `Walker` goes to ReplicatedStorage while you test and is removed before publishing.

| Module | What it does | Runs in |
|---|---|---|
| `GrayboxKit` | floor, platform, wall with doors, ramp, stairs, spawn; all sizes in `Kit.Sizes` | edit mode |
| `GrayboxBuild` | builds named chunks, again and again, keeping chunks a person edited | edit mode |
| `GrayboxCheck` | reads the built level and prints findings; prints the movement values | edit mode |
| `Walker` | walks the route with real key presses, and measures the jump | playtest, client |

With Studio's MCP server connected, `execute_luau` runs the calls below (`datamodel_type` Edit for
the first three, Client for the walker), `start_stop_play` starts the test, `get_console_output`
reads the result and `screen_capture` shows the view from the spawn. Without it, give the user the
calls for the command bar and say which results you are waiting for.

`require` keeps the first version it loaded. After a change to a module, require a fresh copy:
`require(module:Clone())`.

## Build

```luau
local tools = game:GetService("ServerStorage").Graybox
local Kit = require(tools.GrayboxKit:Clone())
local Build = require(tools.GrayboxBuild:Clone())

local function at(x: number, y: number, z: number, yaw: number?): CFrame
	return CFrame.new(x, y, z) * CFrame.Angles(0, math.rad(yaw or 0), 0)
end

Build.run({
	Name = "Level1",
	DryRun = true, -- look at the list first, then run it again without this line
	Chunks = {
		{
			Name = "Hall",
			Make = function(chunk)
				Kit.floor(chunk, "Floor", at(0, 0, 0), 60, 60)
				Kit.wall(chunk, "North", at(0, 0, -29.5), 60, { { Offset = 0 } })
				Kit.spawn(chunk, "Spawn", at(0, 0, 20))
				local length = Kit.stairs(chunk, "Up", at(20, 0, 10), 8, 6)
				Kit.platform(chunk, "Balcony", at(20, 6, 10 - length - 4))
			end,
		},
	},
})
```

- One chunk per room or stage. A failing chunk leaves the others standing.
- `unchanged`, `replaced`, `built`, `failed`, or `kept`. `kept` means a person edited or deleted
  that chunk; the script leaves it alone. Tell the user which chunks were kept, and rebuild one only
  when they say so.
- **What it notices:** anything added, lost, moved, turned, resized, renamed, tagged or given an
  attribute, and the properties listed under `WATCHED` in the script: looks, shape, collision,
  collision group, pictures, lights, script text where it may read it. **What it does not notice:**
  every other property, such as the settings of particles, constraints or prompts. Work like that
  belongs outside the chunks, or its property on the list.
- Change a size in `Kit.Sizes`, not in a part. Snap positions to a grid: Roblox's
  graybox course moves in steps of 5 studs and turns by 90 degrees (official).
- Undo takes back a run in one step where the caller has plugin rights; the script says when not.
  In a team session, undo also depends on what others did in between, so save a version first.
- Walls that meet must not run into each other: let two walls take the full length and the other
  two fit between them (60 and 58 for a wall 1 thick).
- For repeated pieces a designer will tune by hand, Roblox has the ProceduralModel class. Read
  its docs before you use it.
- Terrain renders up to about 2 studs above the voxel you filled (one author's measurement). Place
  parts on it with a raycast, not with the number you filled.

## Read the check

`require(tools.GrayboxCheck:Clone()).report(workspace.Level1)`

| Finding | Meaning |
|---|---|
| `LOOSE` | not anchored |
| `OVERLAP` | two solid parts deeper than 0.05 in each other: flicker, or a chunk built twice |
| `FLOATING` | no contact, over any number of parts, with a floor or platform of the kit |
| `CRACK` | 0.05 to 1 stud between two walkways: feet and wheels catch there |
| `DOOR` | a body of the needed width does not fit upright, or something other than a walkway stands within 2 studs before or behind the opening; names the part in the way |
| `SPAWN` | none there, or something solid within 8 studs above it |
| `BUDGET` | more parts than planned |

Read the `note:` lines too. Parts built by hand carry no attributes, so doors and floating parts
are only checked after you mark them: `GrayboxDoor` ("meet" or "single") on an invisible part that
fills the opening, `GrayboxSupport` on parts that may hang in the air, `GrayboxWalk` on walkways.
Only blocks and WedgeParts are measured exactly; every other shape counts as its box. Terrain is
left out.

## Walk it

In a playtest on the client:

```luau
local Walker = require(game:GetService("ReplicatedStorage").Walker)
Walker.walk(Vector3.new(0, 0, -120)) -- finds a path and walks it

Walker.follow(Walker.body(), { -- jumps: one stop at the edge, the next with Jump on the far side
	{ Position = Vector3.new(0, 0, -11) },
	{ Position = Vector3.new(0, 3, -20), Jump = true },
}, { Delay = 0.1 })

-- Three jumps on a level floor, there and back: needs about 45 studs in this direction
Walker.measure(Walker.body(), Vector3.new(0, 0, -1))
```

- `MEASURED` prints the jump's height and distance for `measured` in the level file, and the speed
  it ran. Another speed than in the file means a script changes it. `NOT MEASURED` names the reason.
  Not yet run in Studio; the logic was tested in a small stand-in world.
- `REACHED` or `FAILED` with the place and the reason: `stuck`, `fell`, `no full path`, `the path
  ends 40 studs before the goal`, `not done after 180 s`.
- Run every route three times: with `Delay` 0.03, 0.1 and 0.2 seconds. If only the first works,
  the jump is too tight for people.
- Do long levels leg by leg. A path request fails beyond 3,000 studs in a straight line or 20,000
  nodes (official), and with streaming the client only knows the parts near the character.
- "No path" and you cannot see why: switch on **Navigation mesh** in Studio's visualization options
  (official). The colored areas show where a character can walk, and where they break off.
- Pathfinding avoids jumps where it can. For an obby, write the stops yourself from the level file.
- Never test by setting positions or with `MoveTo` alone. `MoveTo` also gives up after 8 seconds
  without an error (official).
- The walker turns the camera, so W leads to the next stop. A game with its own controls or camera
  needs its own `Body` table: the six functions at the top of the file, and `Done` if something
  has to be put back at the end. The built-in one gives the camera back after every walk and
  works with R15 and R6.

## Spawn and falls

- `SpawnLocation` flat on the ground, 8 studs of air above, facing the way. Several spawns stand
  so far apart that one attacker cannot see them all.
- The default force field lasts 10 seconds (official). It protects from damage, not from being
  pushed or trapped.
- `Workspace.FallenPartsDestroyHeight` is −500 by default. From a level at height 0 that is a fall
  of more than two seconds, plus 5 seconds of `Players.RespawnTime`. Catch falls yourself 20 to
  40 studs below the lowest walkway of each zone: compare the character's height on the server; a
  thin touch part misses fast bodies. One limit for the whole map breaks as soon as one zone lies
  deeper.
- Bring a fallen player back to the last safe floor. Moving, vanishing and deadly floors are not
  safe floors.

## Collisions and dressing

- Graybox parts are the collision. Decoration goes into its own folder with `Anchored = true` and
  `CanCollide`, `CanTouch` and `CanQuery` all `false`. `CanQuery` only counts once `CanCollide` is
  off (official).
- Prove it: `Check.collision(level)` before and after decorating returns the same text, or the
  route has to be walked again.
- When a mesh replaces a gray part, keep the gray part as an invisible collider, or set the mesh's
  `CollisionFidelity` to Box or Hull.
- Air above a walkway: body 5 and jump 6.4 make 11.4 studs, so 12 is free of bumps. On a ramp
  measure from its high end. Doors are the exception; nobody has to jump in them.
- Collision groups are registered on `workspace` (`RegisterCollisionGroup`,
  `CollisionGroupSetCollidable`); the PhysicsService way is deprecated.

## Trigger zones

A zone that opens a door, starts music or a scene flickers when somebody stands on its edge.

- Enter at the edge, leave only some studs **outside** it. 4 studs is a starting value.
- Compare positions with a box on the server about four times a second. `Touched` and `TouchEnded`
  fire for every limb and on every step.
- A fast body can cross a small zone between two checks: make the zone longer than speed × 0.25 s.
- A dead, leaving or teleported player has left the zone too. Prove it: stand on the edge for ten
  seconds and walk back and forth; the log shows one entry.

```luau
-- `inside` is the last answer for this player; `place` is the HumanoidRootPart's position.
local LEAVE = 4 -- studs beyond the edge
local function isIn(zone: BasePart, place: Vector3, inside: boolean): boolean
	local away = zone.CFrame:PointToObjectSpace(place)
	local half = zone.Size / 2 + Vector3.one * (if inside then LEAVE else 0)
	return math.abs(away.X) <= half.X and math.abs(away.Y) <= half.Y and math.abs(away.Z) <= half.Z
end
```

## Streaming

New places stream by default, and scripts cannot switch it (official).

- Recommended in the docs: `ModelStreamingBehavior` Improved, `StreamOutBehavior` Opportunistic,
  `StreamingIntegrityMode` PauseOutsideLoadedArea. Leave `StreamingMinRadius` at 64 and keep
  `StreamingTargetRadius` (default 1024) larger.
- A landmark beyond the target radius is not there. Give its model a `LevelOfDetail` for the
  distance, or bring it closer. Group in Models, not Folders.
- `Atomic` for things that make no sense in halves (a bridge, a puzzle), `Persistent` for very few.
- Before a teleport, call `Player:RequestStreamAroundAsync(position)`, then check that there is
  floor. The call promises nothing.
- The world loads around the **character**, not the camera (official). A camera that shows a far
  place for longer needs an anchored part there and `Player:AddReplicationFocus(part)`, called on
  the server, then `RemoveReplicationFocus(part)`. Each one costs the server about as much as one
  more player moving there, so remove it on every way out, death and leaving too.
- Client scripts wait for level parts; a missing part is normal, not an error.

## Parts and performance

- Set the budget before you decorate. Starting values: 2,000 to 5,000 parts for a hub, up to 10,000
  for a large zone. One author's levels ended at three to seven times the plan, so measure.
- Roblox gives an example of a budget, not a limit: fewer than 1,000 draw calls and 1,000,000
  triangles in view on the chosen weakest device. Read both in the render stats (Shift+F2 on
  one Roblox page, Ctrl+Shift+F2 on another: try both) from the spawn and from the busiest place.
- Reuse few meshes and materials: identical ones are drawn together. Many different ones cost more
  than many copies.
- A build loop over hundreds of parts pauses with `task.wait()` between chunks.

## Light

Before you judge a picture, let the brightness settle: after a change of light or a jump from dark
to bright, the first pictures can be too bright or too dark (seen in one project, not in the
documentation). Hold the camera still, wait until two pictures look the same, and compare only
those.

Light comes after the route is proven. Then: the way brighter than the side, the goal brightest,
one color per zone. Look at the darkest spot at the lowest graphics level; if the edge of the
walkway cannot be seen there, the jump is unfair.
