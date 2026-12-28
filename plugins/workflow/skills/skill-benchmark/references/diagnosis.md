# Reading a failure by its cause

For every grader that failed in the run with the plugin, find which of these it is. The judge's
explanation, its three votes and the run's trace usually settle it.

| Cause | How it shows | What to change |
|---|---|---|
| The skill did not trigger | The `tool_used: Skill` indicator failed; the trace has no call to the skill | The skill's description: add the user's phrasing and the situation, keep it within 1024 characters |
| The skill triggered but its steps were skipped | The skill loaded, but the trace shows no read of its references, or the run stopped right after writing | Put the rules that matter where they are read before the work (in the skill itself, before "write the file"), name the references to read, turn a long checklist into a script the run executes |
| The skill is wrong or incomplete | The run followed the skill and still failed the grader | The skill's text: the missing rule, a clearer one, or a contradiction between two rules |
| The grader is wrong | It checks something the case never asked for, contradicts the skill's sound rule, or needs evidence the judge cannot see | The grader: its claim, its `focus`, or its type (often `regex`) |
| The comparison is unfair | The run without the plugin names the problem in its answer, but fails because it edited no file or lacks the skill's own report format | The case: ask for the fix in the prompt, or grade finding and fixing apart; mark graders for the skill's own format `arm: with-only` |
| The judge is unsure | Votes split 2 to 1, or the same output passes in one run and fails in another | A more concrete criterion; a stronger judge model; more runs |
| Noise | Fails once, passes on the rerun with nothing changed | Nothing; confirm with three runs |

Also compare the arms: a grader that fails with the plugin and passes without it points at the
skill; one that fails in both arms points at the case or the grader as often as at the skill.

## Rules for the fix

- Write down the cause before you change anything.
- A grader change is allowed only for the "grader is wrong" and "judge is unsure" causes, and its
  claim stays as strict as the task.
- After a skill change, rerun the cases it can affect, including ones that passed, to catch
  what the change broke.
- Stop when the difference with and without the plugin is stable across two rounds; report what
  is still open instead of chasing every last grader.
