# Godot starter

Collect six lights before the shadow reaches you. It is this small on purpose: replace the rules and
keep the borders between the parts.

Written for Godot 4.8 in GDScript. It has not been run yet, because no Godot was installed where it
was written. The first run of the check is its first test.

1. Copy this folder, hidden files included. In `project.godot`, change `config/name` and
   `config/custom_user_dir_name`. The second one names the folder of the saves: after the first
   release, never change it again.
2. Run the check with `--minimum 22`. It imports the project, and Godot writes `.uid` files. Commit
   them together with the files they belong to.
3. Play: arrow keys, WASD or the left stick move, R, Enter or Start restarts.
4. Before the first export, put `tests/*` into the exclude filter of every preset.

| Folder | Holds | May use |
|---|---|---|
| `game/rules.gd` | rules, numbers, chance | nothing from the scene, no input, no clock |
| `game/save_file.gd` | the save and its upgrades | files |
| `game/main.gd`, `main.tscn` | input by name, picture, joins the parts | all of `game/` |
| `tests/` | the runner: rules, saves, real keys; one stored save per old version | everything |
