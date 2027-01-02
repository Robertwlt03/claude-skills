# Godot: build, test, play, look

Written for Godot 4.8 (10 December 2026). The commands come from documentation and
source and are **not yet run on Windows**. Read the installed version first with
`godot_console --version`. Newer than 4.8: open its official upgrade page first.
`--doctool <folder>` writes the class reference of the installed version as XML. Search it,
never load it whole.

New game: copy `starter/godot/` and follow its README. Before the first PASS on a computer counts:
`first-run.md`.

## The one command

```powershell
node "<skill>/scripts/godot-check.mjs" C:\Games\mygame --minimum 12
```

It checks files for faults that appear only after the export, imports, runs the tests and runs the
main scene for 600 frames. All tests lie in `tests/`: your own runner `tests/run.tscn`, else
gdUnit4 or GUT. The totals count files, import and run too; `--minimum` counts only tests.
`--game <file>` also starts the exported program, `--ready <text>` changes the line your game must
print once it runs (`GAME READY`), `--allow <text>` accepts one error line you have
understood. Raise `--minimum` with every test. Git ignores `reports/`, `.check/` and `.best/`.

On Windows, use the program whose name ends in `_console.exe`. The plain one can return at once
and show nothing. winget installs both, as `godot` and `godot_console`.

## Exit code 0 proves nothing

| What you ran | What can really be true | What shows it |
|---|---|---|
| `--import` | A script does not compile; silent since 4.5 | A test that loads every script |
| A scene with a broken script | It runs as an empty node | `SCRIPT ERROR` in the log |
| A mistyped option | Godot ignores it; the scene may never run | A line the game must print |
| A test without `await` | It reports before the check is over | Compare the count of checks |
| gdUnit4 finding no test | It ends with success | The minimum |
| GUT on a Godot it does not fit | "All tests passed", own scripts broken | Errors in the log |
| A remote call to a wrong path | The error is in one side's log only | Read both logs |

False alarm: `--check-only` fails correct scripts that use an autoload, and a fresh
clone knows no `class_name` before the first import. Import first, and check scripts
from a running scene.

Both test tools can hang on an unsupported version: keep the time limit.

## Tests

On 30 December 2026 no tagged release of either named 4.8. Try gdUnit4 6.2.3, GUT
9.7.1, then a runner of your own. Run it as a **scene**, so autoloads and class names are live.
The check reads these lines:

```gdscript
func _check(title: String, is_good: bool, detail: String = "") -> void:
	_done += 1
	if not is_good:
		_failed += 1
	print("CHECK ok " + title if is_good else "CHECK FAIL %s: %s" % [title, detail])

# At the very end of the run:
#	print("CHECKS DONE %d" % _done)
#	get_tree().quit(1 if _failed > 0 else 0)
```

The least set for any game:

- Every script loads and every scene opens for ten physics steps.
- One test per control: state before, real key, state after.
- A scripted player wins; standing still loses; a restart equals a fresh start in every variable.
- Equal seeds give equal runs. Half a second of movement is the same at 30, 60, 144 and 240 steps.
- Save, load, a cut-off file, a file from a newer version, and one stored file per old version.
- Every content definition loads with valid id, scene and values.

Read damaged JSON with `JSON.new().parse()`: `JSON.parse_string()` logs an error and so fails the
check.

## Playing by input

- `Input.parse_input_event()` goes the way of a real key and reaches `_input()`.
  `Input.action_press()` only changes the polled state, so a menu never hears it. Send a key or
  button event, not an action event, and you test the key binding too.
- Call `Input.flush_buffered_events()` after it, then wait physics steps before reading the state.
- New 4.8 projects ignore the controller without window focus, which hits background tests.
- `--fixed-fps 30` cuts the tie to real time. A scripted player can run games overnight and
  find crashes and endless runs.

## Pictures

`--headless` draws nothing, so a headless screenshot is empty. This opens a window:

```powershell
godot_console --path C:\Games\mygame --scene res://game/main.tscn `
  --write-movie shots/f.png --fixed-fps 10 --quit-after 50 --resolution 1280x720
```

The path is relative to the project. The folder must exist and hold an empty `.gdignore`, or Godot
imports the pictures. Look at a series after
**every** feature: for one model, video of the running game lifted solved Godot tasks from 33.3 to
47.7 percent. The node tree decides; the picture supports. Set
`physics/common/physics_ticks_per_second` to 10 once: whatever jerks moves in the wrong callback
or lacks `reset_physics_interpolation()` after a jump.

## Files written as text

- Never invent `uid` or `unique_id`, and never copy one. Leave them out; Godot adds them.
- A script moves together with its `.uid` file. Commit `.uid` and `.import`, never `.godot/`.
- Connect signals in code, where the compiler sees them.
- One writer per scene: an open editor overwrites your change.
- Before renaming a variable, signal or node, search the old name in `.gd` **and** `.tscn`.

## Order of work

1. Switch on typed code, as the starter does: in `project.godot` under `[debug]`, set the
   `gdscript/warnings/` entries
   `untyped_declaration`, `unsafe_property_access`, `unsafe_method_access`, `unsafe_cast` and
   `unsafe_call_argument` to `2`. They are off by default; `2` means error.
2. Rules in a class without nodes, shown by a scene. Input by name; no `KEY_` in game code.
3. One small scene per task. In one study, working AI code fell from 80.4 percent on small
   projects to 5.7 on large ones.
4. Run the check, look at the series, tick off the requirement list.

Below about 10,000 lines add no extra layers (experience).
