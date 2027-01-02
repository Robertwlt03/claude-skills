# Techniques and starting values

Contents: response, forgiveness, feedback layers, camera shake, accessibility, then one section per
engine: browser and Unreal. `roblox.md`, `godot.md` and `unity.md` cover the others.

Values are starting points to tune by playing. Those marked Celeste come from that game's code; all
others are judgment.

## Response

- From input to a visible change: under about 100 ms feels immediate. Start the animation, sound or
  movement in the same frame as the input.
- Never wait for a server or a long animation before the first sign of the action: show the start
  (a wind-up, a sound) at once, and let the result follow.
- A long animation gives control back at a fixed frame before it ends; the rest plays only if the
  player does nothing.

## Forgiveness (platformers and anything with timing)

| Technique | What it does | Start with |
|---|---|---|
| Coyote time | A jump still works shortly after walking off a ledge | 100 ms (Celeste) |
| Jump buffer | A jump pressed shortly before landing happens on landing | 80 to 150 ms |
| Variable jump height | Holding jump rises on, letting go cuts it | up to 200 ms (Celeste) |
| Corner correction | A jump that clips a corner is nudged past it | 4 px at 320×180 (Celeste) |
| Generous hit areas | Player easier to miss, enemies easier to hit | a few percent |

Name a forgiveness change in the report: it changes timing the player may have learned.

Apex hang is not in the table on purpose. Celeste halves gravity near the top of a jump while jump
is held, but that changes the arc and with it which ledges can be reached. Suggest it, and add it
only when the user agrees.

Two faults that pass a quick look: a held button that jumps again on every landing (the buffer
must store the press, not the state of the key), and a jump that works twice because using the
coyote window or the buffer did not clear it.

## Feedback layers

| Layer | How | Start with |
|---|---|---|
| Hit stop | Freeze attacker and target on impact | light 50 to 100 ms, heavy up to about 250 |
| Flash | Tint the hit target white or a hit color, then fade | about 100 ms |
| Squash and stretch | Stretch in flight, squash on landing | 10 to 20 %, 0.1 to 0.2 s |
| Recoil, knockback | Push the shooter back a little, the target away | small, eased out |
| Particles | A burst at the contact point, along the hit | a handful, short lived |
| Sound | One of several samples, no repeat, pitch varied | 3 or more, ±5 to 10 % |
| Camera shake | See below | trauma, not raw shake |
| Field-of-view punch | Widen the view briefly for speed or a blast | a few degrees, eased back |
| Rumble | Controller vibration on hits and landings | short, scaled by the player's setting |

Hit stop needs two things that are easy to miss. Input is still read and buffered while it runs, or
it swallows the next press. And the speed from before the **first** hit is what comes back, also
when a second hit lands during the pause. A chain of hits also needs an end: cap it at 0.25 s and
let the game run for at least 0.1 s before the next freeze.

Use easing that starts fast and settles (ease-out, back, elastic for pickups); ease-in only for
the wind-up before an action.

## Camera shake with trauma

Events add trauma, a number from 0 to 1, instead of shaking the camera directly. Each frame:

1. Trauma decays linearly (start with about 1 per second, so a full hit fades in a second).
2. Shake = trauma² (or trauma³ for a softer start).
3. Offsets come from smooth noise (Perlin or simplex), one channel per axis, sampled at a moving
   time, never from a fresh random number each frame, which jitters. Give the channels different,
   non-whole offsets: gradient noise is 0 at whole numbers, so channels at 1, 2 and 3 all stop
   at the same instant. Count the time yourself instead of using the computer's clock, whose
   large values lose the fraction in 32-bit noise.
4. Offset = maximum × shake × noise: in 2D a few pixels of movement and a little roll; in 3D
   mostly rotation (a degree or two of yaw, pitch, roll), which cannot push the camera into walls.
5. Apply the offset after the camera has done its own work this frame, and never let it build
   up in the camera's real position: take the last offset back before the camera reads its own
   position or direction again.

## Accessibility

- No more than three flashes in any one second (WCAG 2.3.1; it exempts small areas, this skill
  does not). Leave at least 0.34 s between two flash starts, counted for the whole screen; hits
  in between get no flash of their own. Large flashes in saturated red: none, a stricter rule of
  this skill.
- A switch or slider for shake, flashes and hit stop, named `shake`, `flashes` and `hitStop` in the
  settings, beside `reducedMotion`. Reduced motion from the platform turns
  shake, view punches and large movement off and keeps small squash and short fades. A headset
  turns every camera effect off. One function answers "may the camera move?" for all of them.
- Every sound the player must react to has a visible cue (an indicator, a direction marker).

## Browser games (canvas and JavaScript)

- Read `matchMedia("(prefers-reduced-motion: reduce)")` once and listen for changes.
- `keydown` repeats while a key is held: ignore it when `event.repeat` is true, or the jump buffer
  never runs out.
- Drive everything from one `requestAnimationFrame` loop with the frame's time step, never with
  `setTimeout`.
- Copy `scripts/feel-core.mjs` into the game and connect it in one module. The code below is run
  by the core's test. The settings object is the one the menu changes.

```js
// feel.js
import { createFlashGate, createFreeze, createTrauma, wobble } from "./feel-core.mjs";

const TUNING = { pixels: 6, roll: 0.02, speed: 5, hitStop: 0.08, trauma: 0.4, flash: 0.1 };
const still = matchMedia("(prefers-reduced-motion: reduce)");

export function createFeel(settings) { // { shake, flashes, hitStop, reducedMotion }
  const [freeze, trauma, gate] = [createFreeze(), createTrauma(), createFlashGate()];
  let now = 0; // real seconds without the pause menu
  let shake = 0;
  let flash = 0;
  return {
    hit() {
      if (settings.hitStop) freeze.hit(now, TUNING.hitStop);
      if (settings.flashes && gate.allow(now)) flash = TUNING.flash;
      trauma.add(TUNING.trauma);
    },
    // Once a frame, not while paused. Returns the seconds by which the game moves on.
    step(dt) {
      now += dt;
      shake = trauma.step(dt);
      flash = Math.max(0, flash - dt);
      return freeze.active(now) ? 0 : dt;
    },
    offset() { // for ctx.translate and ctx.rotate between save() and restore()
      const mayMove = settings.shake && !settings.reducedMotion && !still.matches;
      const strength = mayMove ? shake : 0;
      const along = (channel) => strength * wobble(now * TUNING.speed, channel);
      return { x: TUNING.pixels * along(1), y: TUNING.pixels * along(2),
        roll: TUNING.roll * along(3) };
    },
    light: () => flash / TUNING.flash,
  };
}
```

- Jump: one `createJump()`. Call `press(time)` in `keydown`, and once a frame
  `update(time, onGround)`, which answers `"jump"` when it is time. `time` adds up what
  `feel.step(dt)` returned, so a press made during the hit stop still counts after it.
- Sound: `AudioBufferSourceNode.playbackRate` for pitch variation; start audio only after the
  first user input.
- Rumble: `vibrationActuator?.playEffect("dual-rumble", …)` on the gamepad, where it exists. It
  returns a promise that can be rejected, for example in a hidden tab; catch it.
- VR: in three.js, `renderer.xr.isPresenting` blocks camera effects.

## Unreal

Written from the documentation of 5.9, not yet run. Read the project's engine version first.

- **Shake:** a `UCameraShakeBase` Blueprint with a Perlin pattern, mostly rotation, started with
  `ClientStartCameraShake(Class, Scale)` on the local player controller. Each call adds another
  shake: turn on **Single Instance** in the asset, or a fast weapon piles them up. `Scale` is where
  outcome strength times the player's setting goes; at 0 do not start it.
- **Hit stop:** `CustomTimeDilation` on attacker and target, a very small number and not 0, back
  to the stored value through a world timer. `SetGlobalTimeDilation` slows that timer as well, so
  a pause of 0.1 s lasts far longer; use it only for a deliberate slow motion and count real time.
- **Variable jump height is built in:** set `JumpMaxHoldTime` above 0 and call `StopJumping` when
  the button is released. If the release is not bound, every jump is a high one.
- **Coyote time is not built in.** Store the time in `OnWalkingOffLedge` and allow one jump within
  the window in `CanJumpInternal_Implementation`, in addition to the inherited answer. Raising
  `JumpMaxCount` to 2 instead gives every player a jump in mid-air. Test also that a held jump
  still reaches its full height and that it works for a client of a server.
- **Jump buffer:** store the press while falling, and jump in `Landed` or on the next update.
- **Flash:** a scalar parameter on a dynamic material instance, created once per mesh and reused,
  not a new instance per hit.
- **Rumble:** `ClientPlayForceFeedback` with a `Tag`, so that the next effect replaces the last.
- **Reduced motion:** this skill found no documented engine setting for it. Offer the switch in
  the game's own settings and read it in one function.
- **VR:** `UHeadMountedDisplayFunctionLibrary::IsHeadMountedDisplayEnabled()`, in the plugin XRBase,
  blocks every camera effect. Log its value once in the packaged game without a headset.
  Epic's guide for headsets also rules out field-of-view changes and motion blur.
- Effects belong on the machine that shows them: a dedicated server plays no shake, sound or
  Niagara effect.
