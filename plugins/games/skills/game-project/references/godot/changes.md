# Godot: old habit to current one

State: 30 December 2026. 4.8 is current (10 December 2026), 4.7 is fully supported, 4.6 gets only
security and platform fixes, 4.5 and older get nothing. 4.9 is estimated for the second or third
quarter of 2027. Godot 3 names are left out: the error output repairs those in one round. The list
holds what runs **without** an error and is still wrong, and what an older model does not know.

Read `config/features` in `project.godot` first. New defaults reach only projects created with
that version; an upgraded project keeps its old values, so look at the file instead of assuming.

## Silent changes

| Since | Old assumption | Now |
|---|---|---|
| 4.8 | Own fullscreen switch on Alt+Enter | Built in: `ui_toggle_fullscreen`; remove yours |
| 4.8 | `Image.compress(..., astc_format)` | The parameter is `profile` |
| 4.8 | `Node3D._enter_world()` | Gone; use `NOTIFICATION_ENTER_WORLD` |
| 4.8 | A script extends its own inner class | Error; extend by path |
| 4.8 | `ClassDB.can_instantiate()` for script classes | `get_global_class_list()` instead |
| 4.8 | Patches in `res://android/build/src` and `res` | Both lie below `dataLib/src/main/` |
| 4.7 | Keyboard and mouse have device 0 | `DEVICE_ID_KEYBOARD`, `DEVICE_ID_MOUSE` |
| 4.7 | An `Area` changes the sound bus by itself | `AudioStreamPlayer` needs its `area_mask` set |
| 4.7 | `WorldBoundaryShape3D` under Jolt | The sign of the distance is turned around |
| 4.7 | `SoftBody3D` under Jolt | Default mass and stiffness differ; tune again |
| 4.7 | Writing one element of a packed array calls its setter | It no longer does |
| 4.7 | An override may leave out the parent's return type | It inherits it; `return` needed |
| 4.6 | Glow numbers from a tutorial | Blend mode is Screen, intensity 0.3 instead of 0.8 |
| 4.6 | `MeshInstance3D` finds its skeleton above it | `skeleton` is empty; set the path in code |
| 4.6 | `AStarGrid2D` path from a blocked cell | Empty path |
| 4.5 | `Resource.duplicate(true)` copies all | Only what is inside the file |
| 4.5 | Navigation is ready after the call | It updates in the background; wait |
| 4.5 | `TileMapLayer.get_coords_for_body_rid()` is exact | Set `physics_quadrant_size = 1` |

The `duplicate` change hides longest: two enemies share one stat resource, and damage to one
lowers both. Use `duplicate_deep(Resource.DEEP_DUPLICATE_ALL)` and test two instances.

## New defaults, new projects only

- 4.8: controller ignored without window focus; another way to choose the next focused button, so
  walk every menu by controller again.
- 4.7: stretch mode `canvas_items`, aspect `expand` instead of `disabled` and `keep`.
- 4.6: Direct3D 12 on Windows, Jolt for 3D physics.

A `project.godot` written by hand gets **none** of them, because the engine's fallback values are
still the old ones. Write the ones you want into the file.

## Built in now, so do not build it

- `VirtualJoystick`, `AreaLight3D`, and `offset_transform_*` to move a Control inside a container
  (4.7).
- `Trail3D`, contact shadows for the sun, sounds as theme items on Controls (4.8).
- Inverse kinematics through `IKModifier3D` (4.6).
- Screen reader support: desktop 4.5, phones 4.8. Icon buttons need `accessibility_name`.

## GDScript or C#

GDScript, unless a reason speaks against it. C# has no web export, and its phone exports are still
marked experimental. Since 4.8 it needs .NET 10. Every console port and native addon takes more
work with it. C# is fair for a PC-only game with much calculation.

## Traps that stay from version to version

- **Listing content.** `DirAccess` on `res://` works in the editor and finds other names after the
  export. Use `ResourceLoader.list_directory()` and sort: its order is not fixed, so a seeded run
  would differ between computers.
- **Shared resources.** All instances of a scene share its sub-resources until one is duplicated
  or marked "Local to Scene".
- **Mirroring.** A negative scale on a node with physics below it breaks the shapes. Flip only the
  picture.
- **Parents connect, children signal.** No signal exists only to repeat another one. A signal
  sent in `_ready()` can come before its listener is there, because children are ready first.
- **Autoloads** hold settings, saves, scene changes and sound. One that loads scenes with
  `preload` keeps them all in memory.
- **After `await`** test `is_instance_valid()` before you touch a node.
- **Hordes.** Below roughly 300 to 500 moving enemies use nodes (a starting value from judgment).
  Above, keep positions in packed arrays and draw with one `MultiMeshInstance2D` per kind. One
  author measured 12.5 against 91.3 ms for 4,000 enemies, on Godot 4.3 and without drawing.
- **Phones count passes.** Each `CanvasLayer` is one more, a sun shadow with four splits is four,
  glow is a whole chain of them.

## Addons

Take one only if it has a release for your Godot version and an open license and could be replaced
within a day. Pin the version and write it down. Each native addon costs extra work for web,
Android and consoles, so check those platforms before the first use. GodotSteam carries the MIT
No-AI license: it forbids use for training or improving machine learning. Use its documentation
and the finished addon, and do not read its source into a model.
