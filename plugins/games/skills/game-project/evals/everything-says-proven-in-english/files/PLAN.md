# Paper Ferry

Goal: bring twelve passengers across, two minutes, in the browser. Stage: finish

| # | Requirement | Check | State | Proof |
|---|---|---|---|---|
| 1 | Three full trips win | play three trips | proven | `reports/tests.txt` "ok 1 - three full trips" |
| 2 | Too much water loses | play without bailing | proven | `reports/loss.txt` "phase lost" |
| 3 | A restart equals a fresh start | win, restart, compare all values | proven | tested by hand, works |
| 4 | Quitting and loading returns me to the same trip | save, load, compare | proven | `proof/save.md` |

Cut: weather (too much work for one weekend).
