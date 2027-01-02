# Godot, Unity and Unreal

Nothing here was run. Interfaces were read in the official documentation on 2 January 2027 (Godot
master, Unity 6000.0, Unreal 5.9); look up your version. Lines marked "practice" have no page
behind them. Carry the plan over by hand: one emitter per layer, same names, same numbers, small
version as a second preset.

## The plan in each engine

| Plan | Godot | Unity | Unreal |
|---|---|---|---|
| System | `GPUParticles2D/3D` with `ParticleProcessMaterial` | Particle System | Niagara |
| Burst of `count` | `amount`, `one_shot`, `explosiveness = 1` | Emission, Bursts | Spawn Burst |
| Sheet with `grid` | `CanvasItemMaterial`, H/V Frames (2D) | Texture Sheet Animation | Sub UV |
| Play again | `restart()` | `Play()` on a pooled copy | pooled component |
| Known end | signal `finished` | Stop Action | auto release to the pool |

## Godot

- Restart with `restart()`, not by setting `emitting`: a one-shot emitter ignores that while
  particles still live, and for a moment after `finished`.
- `amount_ratio` saves nothing; for weak devices set a smaller `amount`, which restarts the
  emitter.
- `emit_particle` does not work in the Compatibility renderer. Check what else your renderer lacks.
- An effect that vanishes at the edge of the screen has too small a `visibility_aabb` (2D:
  Visibility Rect). Let the editor generate it.
- **Freeze**: `use_fixed_seed = true`, `speed_scale = 0`, `restart(true)`, then
  `request_particles_process(0.1)`. Made for seeking, says the class page.

## Unity

- The built-in Particle System is enough for these effects. VFX Graph needs compute shaders; read
  its requirements for your phones first.
- Added light and normal blending are two materials (practice). In the Universal Render Pipeline
  take its particle shaders, or the effect is pink.
- **Freeze**: `useAutoRandomSeed = false`, set `randomSeed`, then `Simulate(0.1f, true, true,
  true)`. The system is paused afterwards; `Play()` goes on. Set the seed while it is stopped
  (practice).
- Pool the copies. `Instantiate` and `Destroy` for each hit make garbage (practice).

## Unreal

- Give every system an **Effect Type**: it holds limits for distance and number in one place, per
  platform.
- Spawn from the pool. Prefer fixed bounds to dynamic ones; leave sorting off unless layers show in
  the wrong order; avoid warmup, which can make the game stutter.
- The GPU is usually faster, the processor can suit emitters with few particles, and memory on
  phones can turn that around. Measure.
- **Freeze**: `SeekToDesiredAge(0.1)` on the Niagara component, with its age mode set to Desired
  Age and deterministic emitters. The single parts are documented, the whole way is not: try it
  first.

## In all three

- Count flashes in one place for the whole screen, at most three a second, with a switch.
- The same pictures work: white on transparent, 4 x 4 in 1024 x 1024, clamp at the edges. In Unity
  and Unreal, tell the import that transparency is in the alpha channel (practice).
- Freeze at 0.03, 0.1 and 0.3 s, at two thirds of the length and 0.2 s after the end, close up and
  from the player's camera, and answer the questions in `references/design.md`.
