---
name: code-cleanup
description: Use when existing code has grown messy and should become good again, such as "clean up this code base", "this project is AI slop, fix it", "where should we tidy up?" or "refactor the orders module". Finds the few places that cost the most, shows each as before and after, lets the user pick, secures behavior with tests, cleans one thing at a time, and adds a check that keeps it from coming back. Not for reviewing a fresh change, new features or a single bug.
---

# Code cleanup

Code written by many hands, or by an agent in many sessions, rarely breaks at one place. It
drifts: the same rule in three files, layers that only pass things on, names that no longer fit.
This skill finds the few places where cleaning pays most, and changes how the code is built
without changing what it does.

## Ground rules

- **Behavior stays.** Same inputs, same outputs, same errors, same data. A bug found on the way is
  reported, not quietly fixed inside a cleanup.
- **Few and worth it.** At most five candidates, ranked by what they cost the people who work here.
  Ugly code nobody touches is left alone.
- **The user picks.** Show, recommend, wait. When the request names the place, that is the pick.
  When nobody can answer, stop after the report and change nothing.
- **No rewrite.** Each step is small, leaves the project working, and can be taken back alone.
- **The project's style wins** over yours, also where you would have chosen differently.
- **Protection stays:** validation of outside input, error handling, permission checks,
  accessibility, and tests are not clutter.
- **Nothing leaves the machine.** No commit, push or new dependency unless the user asks.

## Steps

1. **Read the ground.** The project's rules, how it is built, tested and linted, and whether the
   working tree is clean. When it holds unfinished work, say so and stay out of those files.
   Run the tests and linters once and note the result: this is the line you must not fall below.
2. **Find where it hurts.** Start with the files that change most often
   (`git log --since=1.year --name-only --format= | sort | uniq -c | sort -rn | head -30`), because
   mess there is paid for every week. Read them and their callers, run the tools the project
   already has for unused and repeated code, and look for the signs in `references/signs.md`.
3. **Prove each candidate.** Open every place it touches. "Unused" means you searched for the name
   as text too: routes, templates, configuration, reflection, public packages. Drop what you
   cannot prove.
4. **Show at most five,** as below, best first, with one recommendation. Then wait, unless the user
   already named the place.
5. **Secure the behavior.** Before you touch the pick, tests must cover what it does today,
   including its odd cases, at the edge where callers use it. Where they are missing, write them
   against the old code and see them pass. Expected values are written out, never computed with the
   code under test.
6. **Clean in small steps,** each one kind of change: delete, then merge duplicates, then move,
   then rename. Run the tests after every step. When a step fails twice, take it back and say why.
7. **Keep it clean.** For what was found more than once, add the narrowest check that stops new
   cases: a stricter type, a rule of the linter the project has, an interface that makes the wrong
   use impossible. A sentence in the project's rules only where no machine can check it. Old cases
   elsewhere get listed, not swept up.
8. **Check the result.** Tests and linters against step 1, then read the whole diff as a stranger:
   is every change in behavior intended (there should be none), is it easier to follow, is anything
   left half moved? With the Agent tool, give a new subagent the diff and the question "what
   behaves differently now?" and check what it finds.

## Report

Before the change:

```text
<n> places worth cleaning, tests today: <result>

1. <plain name> (<files>) <- I would start here
   Today: <what it costs, in one sentence, with the number that shows it>
   After: <what is simpler, in one sentence>
   Size: <small, medium, large>   Risk: <what could break, and what covers it>
Left alone: <what looked bad and is not worth it, and why>
Which one?
```

Show today and after as two short code excerpts, or two small sketches of which part calls which,
for the first candidate.

After the change:

```text
<what is simpler now, in one sentence>
Lines: <before> -> <after>   Tests: <before> -> <after>   Behavior: unchanged, shown by <what>
Kept clean by: <the check added, or "nothing">
Found but not touched: <bugs and further places, or "nothing">
```

## Example

❌ "Clean up this project": 40 files changed in one go, new folders, a base class for everything,
two error checks gone, and "the code is much cleaner now".

✅ Four places with numbers, the first one "the shipping price is worked out in three files, and
one of them rounds differently". The user picks it. Six tests pin down today's prices, the two
identical copies become one function, the third stays and its rounding is reported as a question,
and the tests pass as before.
