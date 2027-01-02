# Platformer, 2D and 3D

The controller is the product. The market is hard: by How To Market A Game's count, 3 new 2D
platformers reached 1,000 Steam reviews in 2025, and 8 of roughly 1,390 in 3D. Look for a movement
nobody else has. Numbers are judgment unless a source is named.

## Players expect

- The jump leaves on the press, and its height follows how long the button is held.
- Late and early presses count; corners and edges help instead of killing.
- Back in control within a second of dying, without a menu.
- In 3D: a shadow straight below the character, and a camera that never hides the landing.

## Loop

- **Minute:** read the gap, jump, land, next one.
- **Session:** a level, with one optional hard route.
- **Week:** times, ghosts, collectibles that ask for mastery.

## Smallest fun version

One gray room, one signature move, five obstacles, instant restart. Hand it over with no goal: if
nobody plays around in the empty room, change the move, not the level.

## Build order

1. Controller in a test room, all values in one file, with the measured jump shown on screen.
2. Camera. In 3D before any level, because it decides how far a jump may go.
3. Checkpoint and restart.
4. Three obstacles that each ask something different of the signature move.
5. Jump envelope script and the first replay (see Checks).
6. Levels: teach the move safely, ask for it, combine it, break the rhythm.
7. Collectibles, times, ghosts. Art last; it must not move a collision edge.

The controller is frozen before step 6. Plan for waste: Neon White shipped over 100 levels and threw
away about twice as many; one went through more than 50 versions.

| | First version | Demo | Release |
|---|---|---|---|
| Levels | 1–3 rooms | 8–12 | 30–60 short ones |
| Obstacle types | 5 | 8 | 15–20 |
| Play time | 5 min | 25 min | 3–6 h |

## Starting values

**2D, from Celeste's published code** (320×180 pixels, tiles of 8): run 90 px/s, reached at 1,000
px/s²; gravity 900, fall capped at 160; jump −105 with +40 sideways, held for up to 0.2 s; jump
after leaving a ledge 0.1 s; dash 240 px/s for 0.15 s, cooldown 0.2 s; corners forgiven by 4 px.
Calculated: a full jump rises about 3.5 tiles. Below a speed of 40, gravity halves while jump is
held. Scale all values together by tile size, never one alone.

**3D:** run 6–8 m/s, jump 2–2.5 m high with its peak after 0.35–0.4 s, falling gravity 1.5–2 times
rising, late and early press 0.1–0.15 s, camera 5–7 m away.

Set height and time to the peak, and let code derive the rest:

```text
gravity_up   = 2 * height / time_to_peak^2
jump_speed   = gravity_up * time_to_peak
air_time     = time_to_peak + sqrt(2 * height / gravity_fall)
flat_gap_max = run_speed * air_time
2.2 m, 0.38 s, fall x1.75, run 7 m/s  ->  30.5 m/s2, 11.6 m/s, 0.67 s, 4.7 m
```

Godot's 3D script template (5 m/s, jump 4.5) gives about 1 m of height and 0.9 s in the air at
normal gravity. It floats; replace it first.

## Checks

| Check | Fails when | Prove it once |
|---|---|---|
| Measured jump height and air time against the formula | over 3 % apart | fall at half speed |
| Every required gap against the envelope | over 90 % of it, 75 % in first levels | widen one gap |
| Replay per level | goal not reached | lower jump speed by 30 % |
| Same replay at 30 to 240 Hz | other end, or height 1 % apart | use frame time twice |
| Required jumps, presses shifted up to 100 ms, 200 tries | under 70 % | early-press window 0 |
| Death to control | over 1 s | add a 1 s fade |
| Camera: landing spot on screen at take-off | missing | turn the camera 90° in one area |

- Adding gravity first and moving afterwards, as most templates do, loses about 4 % of this jump at
  60 steps a second. Move by the average of old and new speed, or measure and correct.
- The envelope script reads the game's own value file.
- A press just inside the forgiveness window jumps, one just outside does not, and neither gives a
  second jump in the air.
- Hold jump through a restart and through the pause menu: the character must not hop afterwards.
- On moving platforms, test the jump at the turning points.
- A replay proves that one way exists, not that the level is fair.

## Biggest trap

**Tuning levels and controller at the same time.** A slightly higher jump repairs level 9 and opens
shortcuts in levels 2 to 8 that nobody sees until release. Freeze first, then build; a later change
needs the envelope script over all levels and a list of what moved.

Second: a pure 2D platformer without its own verb. Merge the movement with a stronger promise.

## Engine

**Godot** by default: quick to start, good at 2D, levels are text an agent can read.

- **Unity** for 3D, or if the team knows it.
- **Unreal** if the third-person template with its Platforming variant (dash, wall jump) is already
  close to the idea. Forgiveness rules are still yours to write.
- **Browser** for a small one shared by link; **Roblox** for an obstacle course with friends.
