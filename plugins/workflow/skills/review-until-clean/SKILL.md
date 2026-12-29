---
name: review-until-clean
description: Use for every review of the user's own changes, such as "review the change before I commit it", "check this before I push" or "make sure this is clean", and whenever a coding task looks done, before you say so. Reviews a small change once and a risky one in rounds, breaks the new code on purpose to test the tests, fixes confirmed findings and reports a short table. Not for someone else's pull request or a single lint run.
---

# Review until clean

Finished code is reviewed before anyone calls it done, as deep as its risk asks for: one careful
round for a small change, rounds and single-goal passes for a risky one. Code changes only for
findings that are confirmed, and the work ends with fresh proof and a report the user can read at
a glance.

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
- **Rules in the user's prompt are project rules.** They replace the defaults here, never a ground
  rule. Never change local config (ports, `.env`, launch settings) to make a check run; ask first.
- **Only findings wanted?** When the user says "just tell me" or "change nothing", run the same
  checks except the deliberate breaks, fix, format and add nothing in any phase, and report every
  finding as a ⚠️ row.
- **Your own reasons are claims, not evidence.** "Kept it simple on purpose" does not make a
  finding smaller; the code and the tests decide.
- **Missing or failing tools are reported, never skipped silently.** When an inspection, linter
  or test runner is not there or breaks, say so at once, do the closest check you can, and name
  it in the report.

## Choose the depth first

- **Short** is the default.
- **Full** when a mistake would be costly or hard to undo: payments and charges, permissions and
  login, a migration or a new format of stored data, deleting, an interface other systems use.
  Also for more than about 150 changed lines of product code, and when the user asks for rounds or
  a thorough review. That code merely contains an amount or a date is no reason.

A short review is one round, done by you without a subagent:

1. Run what CI runs: tests, formatter in check mode, linter, type checker. Inspect every changed
   file with the connected IDE, else with the strictest local check, such as `php -l` or
   `tsc --noEmit`.
2. Read the diff once against the task: every item done, wrong results and crashes on empty and
   edge input, callers, the same mistake elsewhere, code that can go, names, outdated idioms.
   Look up only an API you are not sure of; the rule about docs above is for the full review.
3. Test the tests. Copy the file you will break to a folder outside the project and name the copy
   in the chat, so the user can restore it if the review stops halfway. Break the riskiest new
   line once, run the tests, put the line back at once, and compare the file with the copy: they
   must be equal. When no test noticed, add the test. Break further lines only in the same way.
4. After a fix, run the checks again and read the fix. Turn to the full review when you find
   one of the risks above, or a second real bug.

A full review follows `references/full-review.md` from start to end. Read it only then.

## Report of a short review

```text
## Review: <clean | n open points>
✅ <n> fixed · ⚠️ <n> need you · ➖ <n> minor, left · tests <passed>/<total> ✓ · nothing committed

| | <Where> | <Problem> | <Result> |
|---|---|---|---|
| ✅ | `file:line` | <what went wrong, for which input> | <the fix> + test |
| ⚠️ | `file:line` | <what goes wrong> | <your recommendation as a yes-or-no question> |
| ➖ | `file:line` | <the point> | <why it is left> |

<Short review>: <checks and results, language version> · <breaks on purpose: caught n of m, all put back> · <not checked: IDE inspection, linter, docs, git, whatever was missing>
```

Every finding is one row, tidied names and minor points too, with about ten words per cell. Nothing
else follows: no list of details, no second summary. The last line always says whether an IDE inspection ran. Leave out counts that are zero, and the table
when nothing was found. Every word, the labels in angle brackets included, is in the user's
language.
