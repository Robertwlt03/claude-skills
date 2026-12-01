---
name: review-until-clean
description: Reviews finished code in rounds until a round finds no new blocking problem, then in three focused passes for bugs, performance and maintainability (readable code, current for the versions in use) and a last doubt pass, fixing every confirmed finding on the way, proving the result, and reporting it as a short table of what was fixed and what needs the user. Each round runs the tests and checks, inspects every changed file, looks for code that should not exist, and reviews the change against the task for correctness, silent failures, tests and security. Use it whenever a coding task looks done and before saying so, committing, pushing or opening a pull request, and whenever the user asks to review their own changes before they commit or push them, such as "review what I changed before I push", "run the review rounds" or "make sure this is really clean", even when they do not name the skill. Not for someone else's pull request that should stay unchanged, and not for a single lint run.
---

# Review until clean

Finished code goes through two phases before anyone calls it done. One review pass misses what
the fix for its own finding broke, so Phase 1 runs in rounds. Broad reviews skim, so Phase 2
looks again with a single goal at a time. A last doubt pass assumes one problem is still hidden
and checks for it. Code changes only for findings that are confirmed, and the work ends with fresh
proof and a report the user can read at a glance.

## Ground rules

- **Scope** is everything this task changed: `git diff` against where the work started, plus the
  new files `git status` lists. Read every changed function whole, and its callers. Look outside
  the change only for a named risk, and say what you checked there.
- **Nothing leaves the machine** while you review: no commit, push, upload, release or message.
  The user sees the result as a whole first and decides when it goes out.
- **A finding is confirmed before it is fixed.** Restate it precisely, trace whether real input
  can reach it, and reproduce it: run the code, or write the test that fails. Models tend to see
  bugs that are not there; this step is what keeps a review honest.
- **Unwritten intent is not a reason to stop.** When code does the opposite of what its name,
  docstring, tests or the task plainly say (an `is_adult(age)` that turns away exactly 18, a
  `last_n(items, n)` that returns one item too few), that is the bug: fix it, test it, and name
  the reading you chose in the report, so the user can turn it around in one line. Ask before
  fixing only when written sources contradict each other, or when the fix would change stored
  data or an interface that other code depends on. A question in place of a fix leaves the bug in;
  and if your own recommendation would be the fix, that is the reading to apply.
- **Only blocking findings keep the loop going**: confirmed bugs, broken checks, security
  problems, data loss, and code that clearly should not exist. A crash or a wrong result is a bug
  also when it needs a rare input that real data can contain, such as an empty file or list.
  Everything smaller goes on the minor list in the report and is fixed only where it costs a line.
  Without this rule, every fresh look finds something and the loop never ends.
- **The docs of the version in use, not memory.** For every library or language API the change
  adds or that you flag, open its official documentation for the version the project names,
  online whenever you can fetch pages, and name the page in the report. Memory is often a version
  off, and a local run on another version proves nothing about this one.
- **Your own reasons are claims, not evidence.** "Kept it simple on purpose" does not make a
  finding smaller; the code and the tests decide.
- **Missing or failing tools are reported, never skipped silently.** When an inspection, linter
  or test runner is not there or breaks, say so at once, do the closest check you can, and name
  it in the report.

## Phase 1: review rounds

At most four rounds. Each round runs these four steps, in this order:

1. **Tests and checks.** Run what CI runs: tests, formatter in check mode, linter, type checker,
   build. Find the commands in the CI workflow first, then `CLAUDE.md`, the README, `Makefile`,
   `package.json`, `composer.json` or `pyproject.toml`. A linter passing is not the tests passing,
   and the tests passing is not the build passing; run each. Warnings count as findings.
2. **Inspect every changed file**, not only the one that seems to matter. Use an IDE inspection
   when one is connected (a JetBrains IDE's MCP server reports problems per file), otherwise the
   strictest local equivalent: the compiler or type checker with warnings as errors, `php -l`,
   `python3 -W error -m py_compile`, `tsc --noEmit`, and name the missing IDE inspection in the
   report. Fix errors and warnings, duplicated code and needlessly complex code.
3. **Look for code that should not exist.** Follow `references/over-engineering.md`.
4. **Review the change for correctness and security.** Follow `references/code-review.md`, which
   checks the change against the task, its error paths and its tests, and, wherever outside data
   enters, `references/security.md`. If you can start a subagent, let it do this review with
   fresh eyes, from the diff and the task's goal only, not from your reasoning; you then confirm
   what it reports.

Round 1 reviews the whole change. From round 2 on, steps 1 and 2 run in full again, while steps 3
and 4 cover what the previous round's fixes touched: is each finding really addressed, and did a
fix break something? This keeps the loop finite and still catches the fix that breaks a caller.

**Fixing:** the smallest change at the cause, blocking findings first, tests after each fix. A
bug fix gets a test that fails without the fix and passes with it; show both. A fix that changes
what a user sees is also checked where they see it: in the running app or a browser, whenever one
can start here; otherwise name the missing check in the report. If the same finding
survives two fixes, stop patching and question the approach instead.

A round without a new blocking finding ends Phase 1. If findings are still open after round four,
stop and decide each one openly: fix it with the smallest unblocking change, or leave it and say
why and what it costs. Nothing is dropped without a word.

## Phase 2: focused passes

Three passes over the whole change, one goal each, as `references/focused-passes.md` describes:
bugs, then performance, then maintainability, which includes code that explains itself without
comments and idioms that are current for the language and library versions the project uses. In
each pass, ignore everything outside its goal; asking for everything at once gets shallow answers
everywhere.

Fix the confirmed findings, then run the three passes again, until a pass comes back clean. Stop
after the second repeat and report what is left.

## Doubt pass

A review that stops once nothing obvious is left misses the quiet bugs. So before you report,
assume one problem is still hidden, and look for it once more. For every function the change
touched, answer each question in one line, from a run or from the code in front of you:

- What does it do with empty, missing or zero input, and with exactly one item?
- What happens at each boundary: the first and the last item, the limit itself, midnight?
- Does its name, docstring or test promise something the code does not do?
- What does it repeat inside a loop that stays the same between passes?
- Which caller breaks if it fails, and does that caller learn that it failed?

Any answer you are not sure of, check now: run the function with that input or write the test.
A confirmed problem goes through Phase 1 as one more round (the cap of four still holds). An
answer you could not check is named under "Covered". The doubt pass runs once and does not
restart itself.

## Before you report

Prove the end state in this turn: run the full test suite and every check from step 1 once more,
read the exit codes and counts, and quote them. Words like "should pass" are not proof. Go
through the list of what the task asked for (angle 1 in `references/code-review.md`; keep it
yourself when a subagent reviewed) once more: every item is done, or it is a ⚠️ row; passing
tests are not the same as the task being met. Check that nothing was committed or pushed, and leave no stray
files from your own runs behind.

## Report

The user does not watch the review; the report is all they see of it. It has two jobs: show at a
glance what was wrong, what you fixed and what still needs the user, and let them check that
"clean" means something. So it starts with a status line and a table, keeps every cell short,
and puts the evidence below in a few compact lines. Do not write paragraphs before the table;
details live in the code, the tests and the diff. Leave no line of "How it was checked" out, and
write "none" where there is nothing to say. Angle brackets mark what you fill in, the labels in
them included: write those in the user's language, as every other word of the report.

```
## Review: <clean | n open points>
✅ <n> fixed · ⚠️ <n> need you · ➖ <n> minor, left · tests <passed>/<total> ✓ · nothing committed

| | <Where> | <Problem> | <Result> |
|---|---|---|---|
| ✅ | `file:line` | <what went wrong, for which input> | <the fix> + test |
| ⚠️ | `file:line` | <what goes wrong> | <the decision you need; your recommendation> |
| ➖ | `file:line` | <the point; performance: fast, medium or slow> | <why it is left> |

**<Needs you>:** <one yes-or-no question per ⚠️ row; leave this line out when there is none>

**<How it was checked>**
- Rounds: R1 <n blocking → fixed, tests n/n> · R2 <no new blocking findings, tests n/n> · …
- Passes: bugs <clean | n> · performance <clean | n> · maintainability <clean | n> · doubt pass <what you checked last>
- Versions: <language and library versions the change was checked against, and the docs you read>
- Not available: <IDE inspection, linters, docs access and other tools that were missing or failed, and what you used instead>
- Rejected: <each candidate that did not hold up, once, with the reason>
- Covered: <every changed file, which steps ran on it, and what could not be checked>
- Proof: `<command>` → <result> · `git status` → nothing committed or pushed
```

Rules that keep it readable at a glance:

- **One row per finding**, fixed ones first. Problem and Result take a few words each, about ten
  at most: `average_invoice([])` crashes | returns 0.0 + test. Test names, commands and the story
  of how you found it belong under "How it was checked", not in the table.
- **Nothing between the table and "How it was checked"** except the "Needs you" line. A note that
  matters is a row of its own.
- **Leave out a count that is zero** in the status line.
- **Write the whole report in the language the user wrote in**, every label included: the
  heading, the status line and "How it was checked". A label left in English in a German report
  reads as a slip.
- A reading you chose where the intent was unwritten goes in its row's Result, in a few words.
  Findings still open after the round cap are ⚠️ rows.

When nothing at all was found, the table is replaced by "No findings in <n> rounds, three passes
and the doubt pass."

## Example

❌ "Tests pass, looks good." after one test run, while the fix from that run returned `0` where
callers expect `0.0`.

✅ Round 1 confirms an empty-list crash by running `average([])`, fixes it, and adds a test that
fails before and passes after. Round 2 re-reviews that fix and finds it changed `total([])` from
`0.0` to `0`; fixed and tested. Round 3 finds nothing new. The bug pass then finds the last page
missing when the count is not a multiple of the page size, and the repeated pass is clean. The
doubt pass then runs `average` with a single invoice and finds nothing new. The report shows
two ✅ rows and one ➖ naming note in the table, then the rounds, passes and the final test run.
