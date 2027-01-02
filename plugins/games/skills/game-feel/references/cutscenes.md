# Cutscenes and camera moves

Numbers are **starting values** to tune unless marked *documented*.

## Leave it out?

Write one sentence: "After the scene the player knows …". No sentence, no scene. None either in a
fight, on a retry, in VR, or where players find the thing alone. Cheaper first: light, sound, or a
short look hint with control kept.

| Length | Start with |
|---|---|
| look hint in play | 1.5 to 3 s |
| arrival, boss, far door opening | 3 to 8 s |
| one shot | at least 1.5 s; with text as long as reading takes |
| back to the game's camera | 0.3 to 0.6 s |
| all time without control in the first five minutes | 20 s |

## Prepare

1. **The shots as data:** name, purpose, points, what the camera looks at, field of view, seconds,
   and the one picture that stands for it with reduced motion.
2. **The end state**, before any camera code: doors, loot, quest, music, interface, control. Never
   put these into a marker of the animation: a skip jumps over markers.
3. First only cuts between fixed cameras. Add moves once that is understood.
4. Load places, animations and sounds first, with a limit (5 s), then go on.

## Move the camera

- `createPath` spreads the way evenly by **length**. Equal steps of the curve's own parameter speed
  up between far points. `ease` on top starts and ends at rest. Chained tweens stop at every point.
- Guide place and gaze separately. No roll. Check the way for walls.
- **Before every cut, cancel the running move.** A tween left alive overwrites the next shot.
- **One clock** for camera, animation, sound and subtitles. Chains of waits drift apart.
- **Give control back** when the way back starts. Blend each frame to where the game's camera would
  be *now*, not to where it was.

## Every way out

Finish, skip, death, leaving and error call **one** cleanup that runs once: `createScene` takes
changes back in reverse, goes on when a step fails, then calls `finish(reason)`.

- Remember the old value before each change; do not reset to a guessed default.
- `finish` sets the whole end state: a skip at 0.1 s leaves the same world as watching.
- Register late loading with `undo` too: after the end it is taken back at once.
- After a death, no blend; the new character is a new object.
- **Skip works from the first frame.** Block movement, not the skip button. Holding for 0.5 s avoids
  slips; offer a single press too, because not everyone can hold.

## Several players

- For one player: play it only there; others see the figure stand with a sign.
- For all: the **server** sends the scene's name and a start time 0.75 s ahead. Each client
  computes its place from that clock.
- Late joiner: `joinScene` enters at the right second; with under 1.5 s left, only the end state.
- The server approves the start (near, alive, not too often), runs what has consequences, and
  lets go by itself after the length plus 5 s. A client's "skipped" or "finished" is a request: the
  server checks it against its own clock. "Seen" counts only after the scene really ran.
- Protect the figure on the server. In Roblox a `ForceField` only stops `TakeDamage`; code that
  sets `Health` directly goes through (*documented*).

## Directing

- **Who knows what,** before and after each shot? Nothing changed: drop the shot.
- **A reaction ends on a condition** (the eyes found the door), not after a fixed time.
- **Continuity:** hand, object, gaze, place and light match at the end of one shot and the start of
  the next. Stay on one side of the line between two figures. On the same subject change the angle
  by about 30 degrees (usual practice), or it looks like a fault.
- **Hold or cut?** A cut needs new information. Build both and ask somebody new: "What just
  happened?"

## Comfort and subtitles

- Reduced motion: one still picture per shot (`still`), cut or faded, a cut back, no shake. No
  scene in a headset.
- At most three flashes a second, **room lights** included.
- Subtitles can be turned on before the first scene and name the speaker; at most 40 characters a
  line, two lines (*documented*, Xbox guideline 104). Show them 1.5 s plus 0.05 s per character.
- They follow the player's text size. In Roblox `TextScaled` switches that off (*documented*); use
  `TextWrapped` and `AutomaticSize`.

## Per engine

From the documentation, not run. Roblox has its own file, `cutscenes-roblox.md`, with a module.

- **Browser:** in three.js `getPointAt(u)` goes by length, `getPoint(t)` does not. A hidden
  tab stops the frames: stop the clock too.
- **Godot:** `PathFollow3D.progress_ratio` goes by length. Return with `make_current()` on the
  game's camera. `seek()` skips events and sends no `animation_finished`: to skip, `stop()` and run
  your cleanup.
- **Unity:** Cinemachine shots that touch make a cut, overlapping ones a blend; the Brain takes over
  at the end. Use `Normalized` or `Distance` on the dolly; side damping pulls it off the way.
- **Unreal:** `When Finished` is `Restore State` by default, so the door closes again; use `Keep
  State`. The actor's own Restore State overrules it.

## Prove it

Record one run per way out and one with reduced motion, and run `feel-check.mjs`; `proof.md` has the
fields. Once, take a line out of `finish`: the check must turn red. Look at each shot's first,
middle and last picture, wide and on an upright phone. Two clients: one joins late, one leaves.
Whether the scene moves anyone, only people can say.
