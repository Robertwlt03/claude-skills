# The full review

Two phases, a mutation check and a doubt pass, then the report. The ground rules in `SKILL.md`
hold throughout. Paths such as `references/security.md` are relative to the skill's folder.

## Phase 1: review rounds

At most four rounds. Each round runs these four steps, in this order:

1. **Tests and checks.** Run what CI runs: tests, formatter in check mode, linter, type checker,
   build. Find the commands in the CI workflow first, then `CLAUDE.md`, the README, `Makefile`,
   `package.json`, `composer.json` or `pyproject.toml`. A linter passing is not the tests passing,
   and the tests passing is not the build passing; run each. A warning in code the change touched is a finding;
   older ones elsewhere are one line in the report.
2. **Inspect every changed file**, not only the one that seems to matter. Use an IDE inspection
   when one is connected (a JetBrains IDE's MCP server reports problems per file), otherwise the
   strictest local equivalent: the compiler or type checker with warnings as errors, `php -l`,
   `python3 -W error -m py_compile`, `tsc --noEmit`, and name the missing IDE inspection in the
   report. Fix errors, and the warnings, duplicated code and needless complexity the change brought
   in.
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

Fix the confirmed findings, then run all three again, until all three come back clean in the same
run. Stop after the second repeat and report what is left.

## Mutation check

Once the passes are clean, test the tests as `references/mutation-check.md` describes: break the
new code on purpose in 5 to 15 places, one at a time, run the related tests, and put each line back
at once. A break no test notices is a gap: add the smallest test that catches it. Nothing of a
break may stay behind.

## Doubt pass

Before you report, assume one problem is still hidden and look for it once more. For every function
the change touched, run it with the one input you are least sure about, and answer two questions:

- Does its name, docstring, test or the README promise something the code does not do?
- Which caller breaks if it fails, and does that caller learn that it failed?

A confirmed problem is fixed and gets one more round of Phase 1. When the four rounds are used up,
fix it with its test, run every check once, and name it in the report. The doubt pass runs once.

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
- Mutation check: <caught n of m, gaps closed; or why it was skipped>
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

✅ Round 1 runs `average([])`, sees the crash, fixes it with a test. Round 2 finds that this fix
changed `total([])` from `0.0` to `0`. Round 3 is clean, and the bug pass finds the lost last page.
