# Techniques and starting values

Values are starting points to tune by playing. Where a value comes from a shipped game, the source
is named in `SOURCES.md`.

## Response

- From input to a visible change: under about 100 ms feels immediate; players notice delays from
  around 85 ms. Start the animation, sound or movement in the same frame as the input.
- Never wait for a server or a long animation before the first sign of the action: show the start
  (a wind-up, a sound) at once, and let the result follow.

## Forgiveness (platformers and anything with timing)

| Technique | What it does | Start with |
|---|---|---|
| Coyote time | A jump still works shortly after walking off a ledge | 100 ms (Celeste) |
| Jump buffer | A jump pressed shortly before landing happens on landing | 80 to 150 ms |
| Variable jump height | Holding jump keeps rising, letting go cuts the jump | rising lasts up to 200 ms (Celeste) |
| Apex hang | Gravity halves near the top of a jump while jump is held | half gravity while vertical speed is small (Celeste) |
| Corner correction | A jump that clips a ledge corner by a few pixels is nudged past it | 4 px at 320×180 (Celeste) |
| Generous hit boxes | The player's hurt box is a little smaller, enemy hit boxes a little larger | a few percent |

Name a forgiveness change in the report: it changes timing the player may have learned.

## Feedback layers

| Layer | How | Start with |
|---|---|---|
| Hit stop | Freeze attacker and target (animation, movement, effects) for a moment on impact | 50 to 100 ms for light hits, up to about 250 ms for heavy ones |
| Flash | Tint the hit target white or a hit color, then fade | about 100 ms |
| Squash and stretch | Stretch along the motion when jumping, squash on landing, keep the volume | 10 to 20 percent, back in 0.1 to 0.2 s |
| Recoil and knockback | Push the attacker back a little when firing, the target away when hit | small, eased out |
| Particles | A short burst at the point of contact, in the direction of the hit | a handful, short lived |
| Sound | One of several samples, pitch varied slightly each time | 3 or more variants, pitch ±5 to 10 % |
| Camera shake | See below | trauma, not raw shake |
| Field-of-view punch | Widen the view briefly for speed or a blast | a few degrees, eased back |
| Rumble | Short controller vibration on hits and landings | short, scaled by the platform's own setting |

Use easing that starts fast and settles (ease-out, back, elastic for pickups); ease-in only for
the wind-up before an action.

## Camera shake with trauma

Events add trauma, a number from 0 to 1, instead of shaking the camera directly. Each frame:

1. Trauma decays linearly (start with about 1 per second, so a full hit fades in a second).
2. Shake = trauma² (or trauma³ for a softer start).
3. Offsets come from smooth noise (Perlin or simplex), one channel per axis, sampled at a moving
   time, never from a fresh random number each frame, which jitters.
4. Offset = maximum × shake × noise: in 2D a few pixels of movement and a little roll; in 3D
   mostly rotation (a degree or two of yaw, pitch, roll), which cannot push the camera into walls.
5. Apply the offset after the camera has done its own work this frame, and never let it build
   up in the camera's real position.

## Accessibility

- No more than three flashes in any one second over a large part of the screen, and none in
  saturated red (WCAG 2.3.1). Repeated hits share one flash, they do not start a new one each.
- A switch or slider for shake, flashes and hit stop; reduced motion from the platform turns
  shake and large movement off and keeps short fades.
- Every sound the player must react to has a visible cue (an indicator, a direction marker).

## Browser games (canvas and JavaScript)

- Read `matchMedia("(prefers-reduced-motion: reduce)")` once and listen for changes.
- Drive everything from one `requestAnimationFrame` loop with the frame's time step; timers for
  coyote time and buffers count down by that step, not with `setTimeout`.
- Shake: offset the drawing with `ctx.translate` and `ctx.rotate` inside `save()` and `restore()`
  each frame.
- Sound: `AudioBufferSourceNode.playbackRate` for pitch variation; start audio only after the
  first user input.
- Rumble: `navigator.getGamepads()[i].vibrationActuator` where it exists.

## Godot

- Tweens with `create_tween()`, timers counted in `_physics_process(delta)`.
- Shake by setting `Camera2D.offset` and `rotation` (or the 3D camera's rotation) from
  `FastNoiseLite`, reset each frame.
- Hit stop by pausing the involved nodes or their `AnimationPlayer`s, not `Engine.time_scale` for
  the whole game, unless the whole game should pause.

## Unity

- Tweens with the project's tween library or a small coroutine with an easing curve.
- Shake through a Cinemachine impulse source or an offset applied in `LateUpdate`.
- Hit stop by pausing the involved animators (`Animator.speed = 0`) for a short real-time delay;
  `Time.timeScale` only for a deliberate whole-game freeze.
