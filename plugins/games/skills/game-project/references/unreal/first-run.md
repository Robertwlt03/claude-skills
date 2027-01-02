# Unreal: prove the check on this computer once

**Nobody has done this yet:** the rules of the starter ran through a C++ compiler, the Unreal part
and the check never met an engine. So the first run also tests them. Do it before you trust the
first PASS, and again after a new engine version. Work on a **copy** of `starter/unreal` in a short path.

## Before

1. Read `<engine>\Engine\Build\Build.version` and set the version in the copy's `Ember.uproject`.
   No engine or no compiler: stop, both are the person's to install.
2. Close the editor. `node "<skill>/scripts/unreal-check.mjs" scan <copy>` passes without an engine.
3. `unreal-check.mjs build <copy>` must end with 0 first. Plan an hour or more for the first build
   and its shaders (judgment). Repairs to the starter belong into the copy and the report.

## Three runs

`<check>` is `node "<skill>/scripts/unreal-check.mjs" test <copy>`. Undo the change and build again
before the next run. Read the exit code right after, in PowerShell with `$LASTEXITCODE`.

| Run | Change first | Command | Must end with |
|---|---|---|---|
| passes | nothing | `<check>` | 0 |
| fails | in `Source/Ember/Rules/EmberRules.cpp`: `Unspent = 0.0;` is deleted; build | `<check>` | 1 |
| misspelled | nothing; the name is wrong | `<check> --filter Embr` | 1 or 2 |

Expected lines, in this order:

```text
PASS  unreal test  3/3

FAIL  unreal test  2/3
Ember.Rules
restart is a fresh start

unreal test  0/0
only 0 tests found, at least 1 expected
```

With the wrong name the check says FAIL if Unreal writes an empty report, NOT RUN if it writes none.
Which of the two happens is open: note it. PASS would be wrong, although the editor can end with 0.

## Look at the report once

The field names are not in Epic's documentation, so the check takes them from notes. Open
`Saved/Checks/test/unreal-check-report/index.json` of the failing run and compare:

- a list `tests`, each with `fullTestPath` and `state`;
- `state` is `Success` or `Fail`, skipped ones `NotRun` or `Skipped`;
- `entries`, with the message in `event.message` and its kind in `event.type`.

Another name: the check says `the report has no list of tests` or counts a test as failed. It does
not pass by mistake, but it is of no use until repaired.

## If a run ends differently

- **PASS with a fault in it:** was the copy built after the change? If so, do not use the check here,
  keep `Saved/Checks/test/`, and say in the report that Unreal results are unproven.
- **`the report is clean but the editor ended with code`:** read the end of `test.log`. A known
  harmless line goes into the `--accept` file with its reason.
- **`LNK1104`:** an editor still holds the file. Ask the person to close it.

## Write it down

One line in the project's `STATUS.md`:

```text
Check proven: <date>, unreal-check, Unreal <version>, <system>: pass 0, fail 1, misspelled <1 or 2>
```

Seen for real so far:

| Date | System | Unreal | pass | fail | misspelled | report fields as above |
|---|---|---|---|---|---|---|
| | Windows 11 | not run yet | | | | |
