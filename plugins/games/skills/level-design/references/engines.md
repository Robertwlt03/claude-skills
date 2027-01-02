# Building in gray in Godot, Unity and Unreal

Contents: [The round trip](#the-round-trip) · [What the builders do](#what-the-builders-do) ·
[Godot](#godot) · [Unity](#unity) · [Unreal](#unreal)

The three builders in `scripts/engines/` were written from the documentation. They have not yet
run in any engine. So first build a level of two boxes, read it back,
and compare with `--built`. If that fails, repair the copy in the project and report it.

## The round trip

1. `reach.mjs check level.json` passes.
2. The builder makes one box per node and per entry under `blocks`.
3. Ramps, stairs, door frames and decoration are added in a scene of their own around it.
4. The reader writes `built.json`: what stands there now.
5. `node reach.mjs check level.json --built built.json` checks the measured level. `moved` lines are
   information: a person may have improved something. Then take the new numbers into the plan.
6. Plant a fault once: move one platform out of reach, read again, expect `FAIL`, move it back.

## What the builders do

- They stop when a person has changed the built boxes. There is no switch to overrule that: ask,
  then build under a new name. They notice place, size, turn, added or missing pieces and things
  hung on a box. They do **not** notice a changed material, name, script value or tag: a rebuild
  loses those, so look before you build again.
- They measure what the character stands on: the collider, in Unreal the cube itself. Anything that
  is not a single box is listed under `NOT MEASURED`; do not report it as checked.
- A copy made by hand turns up as `extra` or `twice`. Extra boxes count as blocks.
- They build no ramps: `run` in the level file says how long one must be. A leaning box outside the
  plan is named as not checked.
- 2D levels are built in the project's own format (tile map, JSON, scene). Write the level file from
  it with a few lines of code, never by retyping.

## Godot

Copy `graybox.gd` into the project, here `tools/`.

```sh
godot --headless --path . --script tools/graybox.gd -- build levels/one.json res://one_gray.tscn
godot --headless --path . --script tools/graybox.gd -- read res://one_gray.tscn built.json
```

- Put the gray scene into the level as an instance and work around it, not in it.
- The template character: speed 5, jump 4.5, gravity 9.8, so it jumps 1.03 m high and 4.6 m far.
  In 2D: 82 px high and 245 px far.
- `CharacterBody3D` has no setting for steps. A capsule can slide over a low edge (by geometry up to
  about 0.15 m with a radius of 0.5), a box shape over none. Put a ramp shape under stairs. Floors
  steeper than `floor_max_angle` (45°) count as walls.
- `NavigationMesh` agent defaults: height 1.5, radius 0.5, climb 0.25, slope 45°. The default
  capsule is 2 high, so a path can lead through a door the character does not fit. Set the height.
- `NavigationAgent3D` gives a path to the nearest point for an unreachable target, and
  `navigation_finished` still fires. Use `is_target_reachable()`, or compare `get_final_position()`
  with the target. An empty path right after loading often means the map has not synchronized: wait
  until `NavigationServer3D.map_get_iteration_id(map)` is above 0. `map_force_update` is deprecated.
- Bot: a scene that calls `Input.action_press` and `Input.action_release` with the project's own
  action names, started with
  `godot --headless --fixed-fps 60 --quit-after 7200 res://tests/walk.tscn`. `get_tree().quit(1)`
  reports the failure. `--quit-after` counts frames and is no failure by itself: print a result line
  and treat a run without one as failed.

## Unity

Copy `GrayboxLevel.cs` into an `Editor` folder; the prefab's folder must exist. Each call
is one line:

```text
Unity -batchmode -quit -projectPath . -executeMethod GrayboxLevel.Build
      -grayboxLevel levels/one.json -grayboxPrefab Assets/Levels/One.prefab
Unity -batchmode -quit -projectPath . -executeMethod GrayboxLevel.Read
      -grayboxPrefab Assets/Levels/One.prefab -grayboxBuilt built.json
```

- Close the editor first: a project opens only once. Read the log, not only the exit code.
- There are no movement defaults. Read the script, then the overrides of prefab and scene: the
  number in the code is often not the one in the game.
- The reader sees the prefab. Overrides made on the instance in a scene are not in it: apply them
  first, or say that they were not measured.
- `NavMesh.CalculatePath` returns `true` for a partial path (official). Require
  `path.status == NavMeshPathStatus.PathComplete`.
- CharacterController: step offset 0.1 to 0.4 (official advice). Higher steps are walls.
- Bot: a Play Mode test that feeds the project's input layer, with a time limit in the test.

## Unreal

Copy `graybox_level.py` to `Content/Python`, open the level, then in the Python console:

```python
import graybox_level
graybox_level.build(r"C:\game\levels\one.json")
graybox_level.read(r"C:\game\levels\one.json", r"C:\game\built.json",
                   "/Game/Hero/BP_Hero.BP_Hero_C")
```

- Sizes are in cm and Z points up, also in the level file. A door of 2 is 2 cm.
- The third argument adds speed, jump, step height, slope and capsule from the character's defaults.
  Abilities, sprint and code that change them in play still have to be found by search.
- With World Partition, unloaded regions are not in the list of actors: load them first, or pieces
  count as missing.
- The commandlet `-run=pythonscript` loads no level by itself (official); load it in the script
  first.
- Path: `find_path_to_location_synchronously` with the character as context. Require `is_valid()`,
  not `is_partial()`, **and** the last path point at the goal: old reports name wrong answers from
  `is_partial()`. Build navigation before you ask.
- Bot: inject the project's own input action on the Enhanced Input subsystem
  (`inject_input_for_action`). Calling `Jump()` or setting the location tests something else.
- The jump table assumes full speed in the air. With little air control or braking while falling,
  record a standing and a running jump (`proof.md`) and plan with the shorter.
