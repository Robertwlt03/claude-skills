# Movement, camera and mercy time

Contents: ask first, speeding up and braking, jump arc, air control, sticks and aim, camera, mercy
time.

**Ask first.** Acceleration, gravity, top speed, dead zones and mercy time are rules: they decide
which gaps can be crossed and how hard the game is. Name the value, what changes for the player and
what has to be checked again (levels, records, online play), then wait for a yes. Camera smoothing
is not a rule, but tell the user, because it changes what is seen in time. Only repairs of
frame-rate errors need no yes, as long as the result at 60 frames stays the same.

The formulas stand, tested, in `scripts/feel-core.mjs` (names below) and `scripts/FeelCore.luau`
(same names with a capital). In other engines copy the formula, not the file. Numbers marked
Celeste come from its source code; all others are judgment.

## Speeding up and braking

`accelerate(speed, wish, { start, stop, turn }, dt)` uses three rates.

| Complaint | Look at | Start with |
|---|---|---|
| "heavy", "like mud" | `start`: time to top speed | 0.05 to 0.1 s on foot; Celeste 0.09 s |
| "slides", "like ice" | `stop`: time to stand | 0.05 to 0.1 s |
| "does not turn" | `turn` | one and a half to two times `start` |
| "twitchy", hard to place | `start` too high, or no small steps | half a stick gives half speed |

Rate = top speed / time. Vehicles and heavy characters want far longer times; there the slowness is
the point.

## Jump arc

Choose height and time to the top, and compute the rest with `jumpNumbers(height, seconds)`:
gravity = 2 × height / seconds², take-off speed = 2 × height / seconds.

- **Floaty:** shorten the time to the top, or fall faster than you rise: `fall(…, { fallFactor })`
  between 1.5 and 2. The jump gets shorter in time and in **distance**: every gap must be checked
  again.
- **Top fall speed** (`maxFall`): without one, long falls outrun the camera and can pass through
  thin floors.
- **Apex hang:** Celeste halves gravity while the jump is held and the speed is below 40 of its 105
  pixels a second.
- `fall` uses the mean speed of the frame. Adding the new speed times `dt` instead gives another
  height at 30 than at 144 frames, so a ledge can be reachable on one computer only.

## Air control

In the air use a share of the ground rates. Celeste: 0.65. At 0 a player cannot correct a mistake;
at 1 a jump has no commitment. Keep speed above the normal maximum (from a dash, a slope) in the
air: brake it gently instead of cutting it.

## Sticks and aim

- **Dead zone:** round, not per axis, and rescaled from its edge: `deadZone(x, y, inner, outer)`.
  A per-axis zone pulls slow diagonals onto the axes; without rescaling the smallest step is a
  jump. Inner 0.1 to 0.2, outer 0.95, because worn sticks do not reach 1. Check first whether the
  engine already applies one: twice is too much.
- **Flick:** read a press and a release within one frame, or quick taps get lost.
- **Aim help** is for sticks and touch, not for a mouse: slow the turn while the aim crosses a
  target, before pulling toward it. It changes fairness between players: ask, and give a switch.

## Camera

- **Same at every frame rate:** `smooth(value, target, halfLife, dt)`. `lerp(a, b, 0.1)` per frame
  is more than twice as fast at 144 as at 60 frames. To keep today's look at 60 frames with share
  `s`: halfLife = ln 2 / (−60 × ln(1 − s)); for 0.1 that is 0.11 s.
- **Window:** `cameraWindow(camera, target, half)` per axis. Small steps and jumps do not move the
  picture. Follow the height only on landing, or when the player leaves the window.
- **Look ahead** in the direction of travel, turned over slowly (half-life about 0.3 s), or each
  turn on the spot swings the view.
- **Order:** player moves, camera follows, shake is added last. A camera that reads the player
  before the move trembles by one frame.
- Move the camera in the same step as the player's picture: physics step with a drawn camera
  trembles unless the engine interpolates.
- With reduced motion: no look ahead, no zoom by speed, shorter distances; following stays.

## Mercy time

After a hit, the player cannot be hit again for a while (`createMercy`; 0.5 to 1.5 s). Without it
two overlapping enemies take two hearts at once.

- It starts with the hit that counted, and runs on the game clock, not through a pause.
- Falling into a pit and crushing usually ignore it; decide it, do not let it happen.
- **Show it without blinking.** The classic flicker of the figure is a flash many times a second.
  Use a steady half transparency or an outline, and end it with a clear change.
- The player may still act in it, or the next enemy waits at the end.

**Check:** run the formulas' tests. In the game: one jump at 30, 60 and 144 frames a second reaches
the same height; the camera needs the same time to settle; two enemies at once cost one hit.
