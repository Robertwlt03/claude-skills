---
name: skill-benchmark
description: Measures whether a skill really helps, with Claude Code's own eval runner against a clean baseline, and finds out why it does not where it falls short. It checks that the eval suite loads before anything costs money, makes every grader check one thing the judge can actually see, states the cost before each run, runs every case with and without the plugin, and reads the results by cause (the skill did not trigger, its steps were skipped, the skill is wrong, the grader is wrong, or noise), then fixes the skill or the grader and runs only the affected cases again, never loosening a grader just to make it pass. Use it whenever a skill or plugin should be tested, benchmarked or compared with the baseline, or an eval suite written or repaired, such as "benchmark the skill", "run the evals", "does this skill beat the baseline" or "why does this eval fail", even when the user does not name the skill. Not for testing application code, and not for reviewing a skill's text without running it.
---

# Skill benchmark

A skill earns its place only if Claude does better with it than without it. `claude plugin eval`
measures exactly that: each case runs in a fresh, isolated `claude -p` with no user settings,
CLAUDE.md files, other plugins, memory or MCP servers, once with the plugin and once without, and
judges every run with its graders. This skill uses it well: a suite that loads, graders that test
something real, and failures read by their cause instead of by their score.

## Ground rules

- **Free checks before paid runs.** Load the suite with a cost ceiling of zero first; fix every
  load error before a single run starts.
- **Cost up front.** Before a paid run, say roughly what it costs (cases × runs × 2 arms, plus
  three judge calls per judged grader per run) and run the smallest set that answers the
  question: one run per case to find problems, the default three runs to confirm a change.
- **A grader tests the task, not the run.** Change a grader only when it is wrong (it checks
  something the case never asked for, or something the judge cannot see), and name every such
  change in the report. Never weaken what the user's task really requires to turn a FAIL into a
  PASS.
- **One change at a time.** Change the skill or a grader, then rerun only the cases it touches,
  so each result says what that change did.
- **The user's models.** Run the agent and the judge on the models the user names; without a
  choice, pin both in the command and say which (a capable judge, not the smallest model).
- **Nothing leaves the machine** unless the user asks: run with `--no-publish`, and commit nothing.
  Run setup scripts (`--scaffold`) only for cases the user or their project wrote.

## Steps

1. **Find the suite**: the plugin's `evals/` folders, the cases in them, and what each case is
   for. Read `references/eval-format.md` now.
2. **Load it for free**:
   `claude plugin eval <plugin> --ablation none --no-publish --max-cost-usd 0 --trust-plugin`.
   Fix every file it rejects (an unknown `focus` value, an unknown key, a `case.yaml` that is not
   one YAML object).
3. **Check the graders** against `references/eval-format.md`: each checks one thing; it looks
   where the evidence is (the final answer, one file's content, the list of created files, or
   the run's trace); exact strings and things that must be absent use `regex`, not a judge; and
   one `tool_used` grader on `Skill`, marked `arm: with-only`, shows whether the skill triggered.
   Fix what fails; a grader the judge cannot decide (it would need the file before the change)
   is rewritten into something checkable.
4. **Run** with the cost said first:
   `claude plugin eval <plugin> --case "<glob>" --runs 1 --model <agent> --judge-model <judge>`
   `--scaffold --allow-tools Bash Write Edit --no-publish --json <file> -j 4`, adding the tools
   the cases need. Use `--runs 3` (the default) to confirm.
5. **Read the results** in the JSON: the score with and without the plugin and their difference
   per case, and every grader that failed in the run with the plugin. Give each failure one
   cause, as `references/diagnosis.md` describes, from the judge's explanation and votes and the
   run's trace.
6. **Fix by cause**, then rerun only the affected cases with the same settings.
7. **Report** in the user's language, in the shape below.

## Report

```text
<status line: n cases, with x.xx against y.yy without (Δ +z.zz), what is still open>

| Case | With | Without | Δ | Note |
|---|---|---|---|---|
| date-picker | 0.67 | 0.67 | 0 | "rest unchanged" undecidable from the final file; rewritten as regex |

Changed: <skill changes and grader changes, each with its reason>
Cost: <list-price estimate of all runs> | Models: <agent and judge>
```

## Example

❌ Running a 20-case suite at three runs on the first try, finding that half the cases fail to
load, then turning every failing grader into a softer sentence until the score is 1.0.

✅ A free load that finds two `focus: output` graders and one broken `case.yaml`, fixed in a
minute; one run per case shows the skill never triggers on short questions, so the description
gets the user's phrasing; a judge that split 2 to 1 on "the rest is unchanged" gets a `regex`
grader instead; the confirming run at three runs shows Δ +0.35, and the report lists both changes.
