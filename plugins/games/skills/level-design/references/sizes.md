# Sizes, jumps and the level file

Contents: [Read the movement](#read-the-movement) ·
[What the jump table means](#what-the-jump-table-means) ·
[Openings and rooms](#openings-and-rooms) · [Distance and time](#distance-and-time) ·
[Sight](#sight) · [The level file](#the-level-file) · [Findings](#findings)

"Official" marks a number from the engine's own docs, read in December 2026. "Starting value"
marks a rule of thumb from single projects: use it to begin, then measure.

## Read the movement

| Engine | Where the values stand | Defaults, official |
|---|---|---|
| Roblox | `StarterPlayer.Character…`, `Workspace.Gravity`, a `StarterHumanoid`, every script that sets `WalkSpeed`, `JumpPower` or `JumpHeight`, and in Rojo projects `*.project.json` | walk 16, gravity 196.2, jump power 50, slope 89° |
| Godot 3D | the constants in the player script, `physics/3d/default_gravity` in `project.godot`, the capsule in the scene | gravity 9.8, capsule 1 wide and 2 high, floor angle 45°; new-script template: speed 5, jump 4.5 |
| Godot 2D | the same with `physics/2d/default_gravity` | gravity 980, template: speed 300, jump −400 |
| Unity | the movement script and the prefab's overrides, `Physics.gravity`, the CharacterController's height, radius, step offset | gravity −9.81; no default speed or jump |
| Unreal | the Character blueprint's movement component and capsule, and whatever changes them in play; `graybox_level.read` prints them (`engines.md`) | asked for: the docs read do not name the defaults |
| Browser | the constants of the game loop; check whether they count per second or per frame | none |

- **Roblox has two jump modes, and only one counts.** `CharacterUseJumpPower` is `true` by
  default, so power 50 applies: 50² / (2 · 196.2) = 6.4 studs. The famous 7.2 is
  `CharacterJumpHeight` and does nothing until that switch is off. A Roblox tutorial even says 5.
  Read the switch. If you cannot, plan with 6.4, the lower one.
- `Check.movement()` in `scripts/GrayboxCheck.luau` prints these values from the open place in the
  form the level file needs. A script that changes speed later still has to be found by search.
- Upgrades, sprint and double jump change what is reachable. The main way must work with the
  weakest character. Places nobody may enter are tried with the `strongest` (`level-extras.md`).
- A Godot jump with a stronger fall gravity, or a capped fall speed, goes into `fallGravity` and
  `maxFall`. A jump that is cut short when the button is released is planned at full height.

## What the jump table means

`node scripts/reach.mjs table roblox` (or a level file) prints the widest gap per landing height.
The arithmetic: up for v/g seconds, down from the top of the arc to the landing, times the
speed. With Roblox defaults: 8.2 studs on the level, 6.1 up to a ledge of 4.8, 9.8 down by 6.4.

- A jump measured in play replaces the arithmetic: `measured` in `level-extras.md`.
- Gaps are measured edge to edge with the body's middle on both edges. A real body lands with
  its rim a little further out (I estimate 1 to 2 studs in Roblox). Treat that as luck, not as
  reach.
- **Coyote time is margin, not distance.** It helps a player who presses late. A gap that only
  works with it is reported as tight.
- Main way: up to about 70 % of the widest gap. Above 90 % is for a few optional spots. Below
  30 % the jump is a walk with a bump. Starting values.
- Length and height count together: 60 % of the gap and 95 % of the height is a 95 % jump.
- Chains multiply. At 90 % per jump, six in a row succeed 53 % of the time. Put a place to rest
  after five or six, or a checkpoint.
- Two jumps that differ by 5 % look the same and feel unfair. Change the gap visibly or not at all.

## Openings and rooms

| What | Roblox | Unity, Godot 3D (m) | Why |
|---|---|---|---|
| Door or corridor where players meet or are chased | 8 to 10 wide, 10 high | 2 wide | Roblox's own graybox course asks for 10, so two pass and the camera fits (official). 8 is the least for two bodies of 4 |
| Quiet single-file door | 5 wide | 1.25 × 2.5 high | The default path agent has radius 2 (official), so it is 4 wide; 5 leaves half a stud on each side |
| Wall that keeps players in | 12 high, 10 at least (official) | higher than the best jump | Must be higher than the strongest jump, boosts included: feet get 6.4 up by default, 7.2 in the other mode |
| Room height with a camera behind the player | 2 to 3 bodies | 3 | Lower, the camera pushes into the head; `camera` in the level file calculates it |
| Stairs | invisible ramp under the steps | step up to 0.4 (Unity advice), ramp in Godot | Godot's CharacterBody3D has no setting for steps |
| Landing after a hard part | 8 × 8 | 2 × 2 | Room to stop and look |

Unreal, in cm, from the Level Design Book for a body of 60 × 176: hallway 150 wide at least, door
110 × 220, interior wall 300 high. Scale them when your capsule is wider: its template is not.

Realistic house sizes feel cramped: the camera floats behind the head and the character runs
instead of walking. Starting value: 30 % more than real, doors first.

Cover, starting values in studs: under 2 is a curb, 2.5 to 3.5 hides a crouching player, 7 and
more hides a standing one. Between 4 and 6 nobody knows whether they are hidden: avoid it.

## Distance and time

Plan in seconds, build in studs: distance = seconds × speed.

| Stretch | Seconds, starting value |
|---|---|
| Spawn to the first thing to do | under 15 |
| Between two things to do on the way | 10 to 20 |
| Between stations in a hub | under 10 |
| Two teams to the contested middle | equal within about 1 |

A walk without a choice, view, pickup or danger is waiting. The script reports more than 15 seconds
on the fastest route, and in open areas more than 15 seconds to the nearest thing.

## Sight

- What a landmark fills in the view: 2 · atan(height / (2 · distance)). Under 2° it is a speck;
  3° to 5° is the least for "go there". A tower of 40 studs fills 4.6° from 500 away.
- The goal or its landmark stays visible from the spawn and from every junction, or something else
  points to it.
- **What an obstacle hides grows with the distance behind it.** Draw the line from the eye past
  the obstacle's edge and follow it to the goal:
  height at the goal = eye + (edge − eye) · distance to the goal / distance to the obstacle.

| Eye 10 high | Goal | What cannot be seen of it |
|---|---|---|
| wall 14 high, 40 away | 200 away | the lowest 30 |
| the same wall, 80 away | 200 away | the lowest 20 |
| beam from 13 to 16, 50 away | 250 away | from 25 to 40; below and above it is free |
| wall 6 high, 40 away | 100 away | nothing, its foot is just in view |

So an obstacle that rises above the eye costs least when it stands close to the goal, and one that
stays under the eye does no harm to a tall landmark. `views` in the level file calculates this for
every node and block and names the one in the way. The eye is the camera, not the head: give `eye`
as the project's camera has it. Without it the script takes 0.9 of the body's height.

## The level file

One JSON file describes the plan before anything is built. `at` is the middle of the top surface, in
the engine's own axes and units:

| Engine | Axes | Unit |
|---|---|---|
| `roblox`, `godot`, `unity` | Y up | studs, meters |
| `godot2d` | Y down | pixels |
| `browser` | Y up, with `"yDown": true` down | the game's own |
| `unreal` | Z up: `at` is x, y, top; `size` is x, y, thickness | cm |

```json
{
  "engine": "roblox",
  "movement": { "speed": 16, "jumpSpeed": 50, "gravity": 196.2, "source": "default.project.json" },
  "camera": { "distance": 12.5, "height": 9 },
  "start": "spawn",
  "goal": "tower",
  "nodes": [
    { "id": "spawn", "at": [0, 0, 0], "size": [24, 1, 24] },
    { "id": "ledge", "at": [0, 3, -21], "size": [8, 1, 8], "has": "first coin" },
    { "id": "yard", "at": [0, 3, -45], "size": [40, 1, 40], "gives": ["key"] },
    { "id": "tower", "at": [0, 3, -85], "size": [40, 1, 40] }
  ],
  "links": [
    { "from": "spawn", "to": "ledge", "kind": "jump" },
    { "from": "ledge", "to": "yard", "kind": "walk" },
    { "from": "yard", "to": "tower", "kind": "door", "width": 10, "height": 10, "needs": ["key"] }
  ],
  "blocks": [{ "at": [20, 15, -40], "size": [4, 12, 10] }],
  "views": [{ "from": "spawn", "look": "tower", "height": 40 }],
  "places": [{ "what": "well", "at": [12, 3, -50] }]
}
```

- `movement` takes `speed`, `gravity`, one of `jumpSpeed` or `jumpHeight`, and if needed `coyote`,
  `fallGravity`, `maxFall`, `bodyWidth`, `bodyHeight`, `step`, `maxSlope`. What is missing comes
  from the engine's defaults and is printed as ASSUMED; without a default the script stops. Roblox's
  jump power goes into `jumpSpeed`. The sign of gravity and jump speed does not matter.
- A misspelled entry, a number in quotes or a negative time stops the script with its name. Free
  text goes into `note`, which every object may have.
- Node: `size` is width, thickness, depth (not in Unreal, see above); `yaw` turns it; `has` names
  something worth stopping for, `rest` a pause between jumps, `gives` keys or abilities, `through`
  a platform one can jump through from below.
- `places` are things worth walking to that are not nodes of their own: a find, a person, a view.
  They count only in open areas.
- Nodes and `blocks` above the take-off count as a ceiling. A platform right above it blocks the
  jump, unless there is room to stand beside it or it is `through`.
- Every node and block is also a wall. The body is moved along each link, in its full width: over
  the seam of a walk, up the ramp, along the arc of a jump, and across each floor from one link to
  the next. So list what stands in the level under `blocks`; what is not listed is not seen.
  `NOT RUN` with "only a curve in the air" means the script cannot decide: play that jump.
- Link kinds: `walk`, `door` and `corridor` (with `width`, `height`, and `"traffic": "single"` for
  single file), `ramp` and `stairs` (with `run`, the horizontal length, which
  has to cover the gap), `jump` (with `headroom` under a low ceiling),
  `drop`, and `other` for lifts and teleports, which only counts its `seconds`. Jumps and drops
  go one way unless `twoWay` is set. `needs` lists keys.
- Optional, all in `level-extras.md`: `camera` (needed as soon as there are doors or low ceilings),
  `strongest` with `offLimits` on nodes, `measured` and `sources` in `movement`, and `intensity`,
  `teaches`, `tests` on nodes.
- `limits` overrides a starting value: `tight`, `easy`, `chain`, `emptySeconds`, `comfortSlope`,
  `landmarkDegrees`, `meet`, `single`, `doorHeight`, `maxDrop`, `cameraShare`,
  `peak`, `calm`. The output lists every limit you
  set; never raise one to get rid of a finding, accept the finding instead.
- A finding that is meant stays, with a reason: `"accept": { "tight": "optional shortcut" }`.
  `impossible`, `unreachable` and `trap` cannot be accepted. `void`, `lost` and `leak` are accepted
  on the node, `order` on the link that has the lock.
- The output begins with `PASS`, `FAIL` or `NOT RUN` and holds at most 20 lines. `--out <folder>`
  saves all of them as `check.log` and `check-result.json`.

## Findings

| Finding | Usual fix |
|---|---|
| `impossible` | shorten the gap, lower the ledge, add a ramp, or open the named wall; never raise the jump for one spot |
| `unreachable` | a missing link, a key that lies behind its own lock, or a wall across a floor |
| `trap` | a way back, a ladder, or a fall that ends in a respawn |
| `tight`, `easy` | move toward 40 to 70 % of the reach, or accept with a reason |
| `landing` | widen it, or clear the edge where the jump comes down |
| `width`, `height`, `steep`, `drop` | change the size in the table, not the single part; for a named block, move it |
| `chain`, `empty` | a rest or checkpoint; something to see or do |
| `sight` | move the landmark, raise it, or open the wall |
| `order` | on the fastest route the key comes before its lock: lead past the lock first, or add the view that shows it |
| `void` | shrink the area first; then move places closer; add new ones last (`genres.md`) |
| `lost` | a landmark that shows over the ridge, or a second one for the blind side |
| `leak` | raise or lengthen the wall, or move what helps to climb; never weaken the character |
| `camera` | a higher or wider door, a higher ceiling; or a shorter camera arm in this room |
| `missing`, `twice`, `tilted` | only with `--built`: repair the scene, or the plan when the scene is right |
