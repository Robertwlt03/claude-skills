# Browser: prove the check on this computer once

A check nobody saw fail proves nothing. Do this before you trust the first PASS on a new computer,
after a new major version of Node or the browser, and after a change to the check. It takes two
minutes, on a **copy** of `starter/browser` outside the project.

## Before

`node --version` shows 22 or later. Chrome or Edge is installed, or `--chrome <path>` names it.
Without one the check says `no Chrome or Edge found` and ends with 2: stop there and ask the person.

## Three runs

`<check>` is `node "<skill>/scripts/browser-check.mjs" <copy>`. Read the exit code right after each
run, in PowerShell with `$LASTEXITCODE`.

| Run | Change first | Command | Must end with |
|---|---|---|---|
| passes | nothing | `<check>` | 0 |
| fails | in `platform/input.js`: `'ArrowRight', 'KeyD'` becomes `'KeyD'` | `<check>` | 1 |
| misspelled | nothing; the name is wrong | `<check> --only contrl` | 2 |

Expected lines, in this order. Numbers may grow with the starter, the words may not change:

```text
PASS  <copy>  21/21

FAIL  <copy>  15/21
control right: player.x should go up: 160 without, 160 with it

NOT RUN  <copy>  0/0
only 0 tests found, at least 1 expected
```

The dead key also breaks five later checks. That is right: the simulated player needs it.

Then look at `.check/won.png` and `.check/phone.png` of the first run. The pictures must show the
field, not one color.

## If a run ends differently

- The fault is not found: the check is broken here. Do not use its PASS. Say so in the report.
- `the browser did not answer in time`: close nothing of the person's. Try the other browser with
  `--chrome`, then a folder with a short path.
- `graphics:` in the log names software: fine for rules and keys, never for speed or looks.

## Write it down

One line in the project's `STATUS.md`:

```text
Check proven: <date>, browser-check, <browser version>, Node <version>, <system>: pass 0, fail 1, misspelled 2
```

Seen for real so far:

| Date | System | Browser and Node | pass | fail | misspelled |
|---|---|---|---|---|---|
| 2027-01-01 | macOS 27.2.1 | Chrome 159.0.8154.113, Node 26.13.1 | 0, 21/21 | 1, 15/21 | 2, 0/0 |
| | Windows 11 | not run yet | | | |
