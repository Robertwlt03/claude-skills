# Godot: prove the check on this computer once

**Nobody has done this yet:** the check met only stored logs, never a Godot. So the first run also
tests the check and the starter. Do it before you trust the first PASS, and again after a new Godot
version. Work on a **copy** of `starter/godot` outside the project.

## Before

1. `godot_console --version` answers with 4.8 or the version you use. On a Mac it is the program
   inside `Godot.app`. Not installed: stop and ask the person, never install it yourself.
2. No editor has the copy open.

## Four runs

`<check>` is `node "<skill>/scripts/godot-check.mjs" <copy> --minimum 22 --limit 60`. Undo each
change before the next run. Read the exit code right after, in PowerShell with `$LASTEXITCODE`.

| Run | Change first | Must end with |
|---|---|---|
| passes | nothing | 0 |
| fails | in `game/rules.gd`: `PLAYER_SPEED: float = 90.0` becomes `PLAYER_SPEED: float = 0.0` | 1 |
| misspelled call | in `tests/run.gd`: `await _test_keys()` becomes `await _test_kyes()` | 1 |
| misspelled file | rename `tests/run.tscn` to `tests/rum.tscn` | 2 |

Expected lines, in this order:

```text
PASS  <copy>  25/25

FAIL  <copy>
a simple player wins most runs: 0 of 20

FAIL  <copy>
the tests never reached CHECKS DONE

NOT RUN  <copy>
not run: no tests: neither tests/run.tscn nor gdUnit4 nor GUT is there
```

25 are the 22 checks of the starter plus files, import and run. The misspelled call leaves a scene
without a working script. Godot keeps it open and says nothing, so `tests hung and was stopped after
60 s` may come as well. That is why the time limit is there.

With gdUnit4 or GUT in the real project, add a fifth run: a test folder without a test. Both can end
with success there; `--minimum` must turn it into FAIL.

## If a run ends differently

- **PASS with a fault in it:** do not use the check here. Keep `reports/godot-check/godot-check.log`,
  say in the report that Godot results are unproven, and read the log yourself.
- **FAIL without a fault:** read the first error in the log. An error of the starter is repaired in
  the copy and named in the report. A line you can explain goes into `--allow`, never a whole class
  of lines.
- **NOT RUN at once:** the program was not found. Pass `--godot <file>`, on Windows the one whose
  name ends in `_console.exe`.
- **Another wording:** then the log format changed. Compare it with the release notes.

## Write it down

One line in the project's `STATUS.md`:

```text
Check proven: <date>, godot-check, Godot <version>, <system>: pass 0, fail 1, misspelled 1 and 2
```

Seen for real so far:

| Date | System | Godot | pass | fail | call | file |
|---|---|---|---|---|---|---|
| | Windows 11 | not run yet | | | | |
