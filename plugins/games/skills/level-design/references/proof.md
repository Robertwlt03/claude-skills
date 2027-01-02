# Proving that a level works, in any engine

Contents: [The proofs](#the-proofs) · [Measure the jump](#measure-the-jump) ·
[Path](#path) · [Bot](#bot) · [Open areas](#open-areas) ·
[Browser games](#browser-games) · [Generated levels](#generated-levels) ·
[What people must test](#what-people-must-test)

## The proofs

| Proof | Finds | Does not find |
|---|---|---|
| Plan: `reach.mjs check` | impossible jumps, listed walls in the way, narrow doors, locked-in keys, empty ways | anything that was built differently |
| The same with `--built` | pieces that are missing, doubled, moved or leaning | pieces the reader could not measure; it names them |
| The same with `measured` | jumps the engine makes shorter or lower than the formula | a player who presses late |
| Path in the engine | walls in the way, holes, steps the character cannot climb | late jumps, sliding, cameras |
| Bot with the real controls | ledges that catch, jumps that need perfect timing, falls | boredom, confusion, unfairness |

No path: broken. Path, but the bot fails: suspicious, look at the place. The bot arrives: possible.
Only people can say whether it is good.

## Measure the jump

On a long, level floor with nothing above it: run at full speed, jump with the button held until the
top, land, run on. At least three jumps in one recording. The game prints one line per **physics
step**: `JUMPLOG <seconds> <x> <up> <z> <1 on the ground, 0 in the air>`. `up` grows upward, so a 2D
game prints the negative y, and 0 for z. Save the output and run

```sh
node scripts/jump-log.mjs log.txt level.json
```

It prints the `measured` entry from the shortest jump, or says why there is none: too few jumps, no
run-up, samples too far apart, a speed other than in the level file. Roblox does all of it with
`Walker.measure` (`roblox.md`). The lines below are from the documentation, not yet run; take them
out again afterward.

```gdscript
# Godot: at the end of _physics_process, after move_and_slide()
var seconds := float(Engine.get_physics_frames()) / Engine.physics_ticks_per_second
var at := global_position # in 2D print -at.y for up and 0 for z
print("JUMPLOG %f %f %f %f %d" % [seconds, at.x, at.y, at.z, int(is_on_floor())])
```

```csharp
// Unity: right after CharacterController.Move, here called body. Invariant: a German system would
// write commas into the numbers.
Vector3 at = transform.position;
Debug.Log(System.FormattableString.Invariant(
    $"JUMPLOG {Time.time} {at.x} {at.y} {at.z} {(body.isGrounded ? 1 : 0)}"));
```

```js
// Browser, at the end of each fixed step; `down` is the y of the canvas
console.log(`JUMPLOG ${seconds} ${player.x} ${-player.down} 0 ${player.grounded ? 1 : 0}`);
```

Unreal: a log line in the character's Tick with the actor's location (Z is up) and
`IsMovingOnGround()` of its movement component.

## Path

- **A path counts only when its end is at the goal.** Every engine here can return a path that stops
  at the nearest reachable point and call it success.
- Ask from the spawn to the goal, then once per leg. The leg that fails names the place.
- The agent's size must be the character's size. Defaults do not match.
- Test the test: close a door, ask again, and expect "no path". A check that never fails
  checks nothing.

## Bot

The bot reads the position and presses inputs. It never sets a position, a velocity or a node.

```text
every physics step:
    if close to the current stop and on the ground: take the next stop
    if the next stop is a jump: press jump after `delay` seconds, hold, release
    press the direction toward the current stop
    fail "stuck"  when the distance has not shrunk by half a body for 2 seconds
    fail "fell"   when below the lowest stop by three bodies
    fail "late"   when the whole route takes longer than its limit
```

- Stuck means no progress toward the stop. Low speed is no sign: a body sliding along a wall is
  fast.
- Run it with 0.03, 0.1 and 0.2 seconds of delay. People react late; a level that passes only
  without delay is too tight.
- Print one line with the result, the place and the time, and end with exit code 1 on failure.

## Open areas

A single route proves little where players walk anywhere. In addition to the script's `void` and
`lost` findings, walk a grid in the engine:

- Every 5 m (starting value), cast a ray down, ask for a path from the spawn to that spot and back.
  Report four lists: no floor, no way there, no way back, fine. "No way back" is the hole players
  get stuck in.
- Count spots on purpose out of reach separately, or the list is read once and then ignored.
- Drop the character on 50 random spots that count as fine and let it fall for 2 seconds: below
  the floor means a hole in the collision. Use a fixed seed, so a repaired spot is tested again.
- Measure the frame time from the highest viewpoint, where most of the area is drawn.

## Browser games

- Speed and gravity stand in the loop. Per-frame values depend on the frame rate: 5 px per frame
  is 300 px per second at 60 Hz and 720 at 144 Hz. If the game has no fixed step, say that jumps
  differ per screen; it is the first thing to fix.
- Bot: load the level's own update function in Node with a fixed step and feed it key states. If
  the logic hangs on the page, send key events in a browser test instead.
- On a canvas and in Phaser, Y grows downward: put `"yDown": true` into the level file, or every
  climb is calculated as a fall. The script reminds you as long as the entry is missing.
- A tile level is checked with the same script: one node per platform, in tiles or in pixels, but
  not mixed.

## Generated levels

- Generate a description first (rooms, links, keys), check it, and only then build it.
- Place keys by removing each locked door and searching from the start: the key must lie in what is
  still reachable. `reach.mjs` checks the same with `gives` and `needs`.
- A pure tree of rooms sends players back the same way. Add 10 to 20 % extra links; starting value.
- Cap the retries, print how many were needed, and stop with an error. Endless retries hide a rule
  that can never be met.
- Save the seed and the generator's version. Check a few hundred seeds, not one: count how many
  fail, and look at the shortest and the longest route.

## What people must test

Put these into the report as open: whether the way is understood without words, whether deaths
feel fair, whether somebody gets lost, how long a first run takes. Three people who have never
seen the level, no hints, and note where they stop. The place where they stop is the finding,
not their explanation.
