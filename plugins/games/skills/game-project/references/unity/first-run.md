# Unity: prove the check on this computer once

**Nobody has done this yet:** the check met only stored reports, never a Unity. So the first run
also tests the check and the starter. Do it before you trust the first PASS, and again after a new editor
or Unity CLI version. Work in a **new empty project**, never in the person's game.

## Before

1. `unity test --help` answers, and the editor of the project's version is installed and has a
   license. If not, stop: installing and signing in are the person's steps.
2. Create the project and copy the starter in, as `starter/unity/README.md` says. Open it once so
   that the `.meta` files appear, then close the editor: two processes cannot hold one project.

## Three runs

`<check>` is `node "<skill>/scripts/unity-check.mjs" <copy>`. Undo each change before the next run.
Read the exit code right after, in PowerShell with `$LASTEXITCODE`.

| Run | Change first | Command | Must end with |
|---|---|---|---|
| passes | nothing | `<check> --minimum 17` | 0 |
| fails | in `Assets/Game/Runtime/GameInput.cs`: `AddBinding("<Keyboard>/r")` becomes `AddBinding("<Keyboard>/t")` | `<check>` | 1 |
| misspelled | nothing; the name is wrong | `<check> --filter NoSuchTest` | 2 |

Expected lines, in this order:

```text
PASS  Unity tests  17/17

FAIL  Unity tests  16/17
RStartsTheSameGameAgain

NOT RUN  Unity tests  0/0
EditMode: no test ran
PlayMode: no test ran
```

17 is counted from the starter's source: 15 in Edit Mode, 2 in Play Mode. Each value of `[Values]`
is a test of its own. In the misspelled run Unity may also write no report; then the lines say
`without a result`. Both are right, a PASS is not.

A fourth run shows the trap of skipped tests: put `[Ignore("trial")]` above one test. Unity calls
the run passed; the check must say `NOT RUN` and name the test.

## If a run ends differently

- **PASS with a fault in it:** do not use the check here. Keep `Logs/unity-check/`, say in the report
  that Unity results are unproven, and read the `.xml` files yourself: `result="Failed"`.
- **The key test fails without a fault:** the editor may have had no focus. `loop.md` names the two
  Input System settings.
- **`the project is open in an editor`:** ask the person to close it. Never end it yourself.
- **Compile errors in the starter:** the installed version is newer than the code. Repair the copy,
  keep the list, and name it in the report.
- **`the time limit ran out`:** the first import takes long. Repeat once with `--timeout 3600`.

## Write it down

One line in the project's `STATUS.md`:

```text
Check proven: <date>, unity-check, Unity <version>, CLI <version>, <system>: pass 0, fail 1, misspelled 2
```

Seen for real so far:

| Date | System | Unity and CLI | pass | fail | misspelled | ignored |
|---|---|---|---|---|---|---|
| | Windows 11 | not run yet | | | | |
