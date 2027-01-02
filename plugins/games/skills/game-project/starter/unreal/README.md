# Starter for Unreal 5.8 and 5.9

A tiny finished game without a single binary file: collect embers, stay warm, win or freeze, start
again. WASD, arrow keys or the left stick move; R or the top button restarts.

**State:** the rules were compiled and tested with clang on a Mac. The Unreal part was written from
the documentation and has not been built yet. The first build on Windows may need a small repair.

| Folder | What it holds |
|---|---|
| `Source/Ember/Rules` | the rules in plain C++, in fixed steps, chance from a seed |
| `Source/Ember/Save` | save with version, upgrade steps and two files in turn |
| `Source/Ember/Play` | Unreal's side: game mode, named input, a display without assets |
| `Source/Ember/Tests` | the rules' cases, a save round trip, an upgrade from version 1 |
| `Config/DefaultGame.ini` | every number of the game |

## First steps

1. Copy the folder. Set `EngineAssociation` in `Ember.uproject` to the installed version.
2. Rename while it is small: replace `Ember`, `EMBER` in file names and contents.
3. Scan, build and test with the check script, then open the project.
4. Replace `EmberHUD` with a real scene. The rules stay as they are.

For scripts: `-EmberSeed=7` fixes the chance, and `-EmberPlaysAlone` plays one game through the Move
action and quits. Each ending writes a line that starts with `EMBER RESULT` into the log. Shipping
has the seed but no self-player.
