---
name: build-plan
description: Use when the user asks for a plan or wants work broken down before it is built, such as "plan the CSV export" or "break this feature into tasks", and before any task too large for one session. Reads the project, asks at most three questions, and writes PLAN.md as small tasks, each with a brief and a check a fresh session can work from. Not for a quick fix, for building the tasks or for reviewing finished code.
---

# Build plan

A plan pays for itself when each task can be built in a fresh session that reads only its brief
and the files it names: that session spends no tokens on the history, and a mistake stays inside
one task. So the plan is written for a capable builder who has never seen this conversation.
Every decision the builder cannot make alone (files, names, values, the check that proves a task
done) is in the plan; nothing is left as "TBD".

## Ground rules

- **Plan, do not build.** Reading, searching and running read-only commands are fine. Writing
  product code, scaffolding, installing dependencies or creating projects is not; the plan is the
  deliverable. Build only when the user asks for it afterwards.
- **Read before you ask.** Look at the project (its `CLAUDE.md`, README, manifests, the code the
  work touches) and the user's material first. Never ask what the files already answer.
- **One round of questions, at most three.** Ask only what changes what gets built and that
  nothing in the request or the project decides. Put them in one message, each with two or three
  options, a recommendation and one line on why it matters, most important first. Everything else
  you decide yourself and write down as an assumption the user can overturn. When the user says
  to decide alone, or nothing is open, ask nothing.
- **Real values, no placeholders.** Names, paths, signatures, numbers and texts the task depends
  on are written out. "Handle edge cases", "add validation as needed" and "TBD" are not tasks.
- **The plan is shorter than the work.** A brief says what to build and how to know it works; it
  does not contain the finished code, only the few lines the builder could not get right alone
  (a signature, a formula, an exact text).
- **Nothing leaves the machine** unless the user asks: no commit, push, release or message.

## Steps

1. **Read what is there**: the request and the user's files, the project's rules and structure,
   the code and data the work touches, and what similar work in the project looks like.
2. **Frame it** in a few lines: the goal in one sentence, what "done" looks like from the user's
   side, what is not part of it, and the constraints that hold everywhere (from the user, the
   project's rules, the platform).
3. **Ask, if anything is open** (ground rules). Then stop and wait for the answers; the plan comes
   in the next turn.
4. **Decide the approach.** Where there are real alternatives, weigh two or three briefly and
   pick one. Record each decision as "decision, why, what else was considered".
5. **Cut it into tasks.** A task is the smallest piece with its own check: one deliverable that
   can be tested or looked at on its own, small enough for one fresh session (as a guide, a few
   files and under an hour of work). Fold setup and configuration into the task that needs them.
   Prefer a task that delivers one thin path a user can try, through every layer it needs, over one
   task per layer, and put the riskiest assumption first. A change that touches every caller goes
   in three stages: add the new form, move the callers over, remove the old form.
   Order the tasks by what they depend on. Two tasks may run side by side only when they touch
   different files and neither needs the other's result. Where the project has tests, a task's
   test comes first, in the same task.
6. **Write PLAN.md** following `references/plan-template.md`, in the project's root unless the
   user or the project names another place, in the language of the project's documentation.
   A PLAN.md with open tasks is updated when it is the same work; otherwise leave it alone, use
   another file name and say so.
7. **Check the plan** before you hand it over, and fix what fails:
   - Every part of the goal and "done" has a task; no task serves something nobody asked for.
   - Names and interfaces agree across tasks: what one task produces is what the next one uses.
   - Every brief stands alone: a builder with only the brief and its listed files could do it.
   - Every task has a check with a command or a concrete thing to look at, and what it shows.
   - No placeholder, no vague step, no code beyond what the builder could not write alone.
8. **Report** in the user's language, in the shape below.

## Report

```text
<path to PLAN.md>: <n> tasks, <which can run side by side>
Assumptions to check: <the ones that would change the plan most, or "none">
Start task 1 in a fresh session with: Read PLAN.md and do task 1 only.
```

Then one line on what the plan leaves out on purpose.

## Example

❌ A plan with five headings ("Setup", "Backend", "Frontend", "Testing", "Polish"), each with
"implement the logic" and "handle edge cases", questions asked one by one over six turns, and a
first task that already wrote half the code.

✅ One message with two questions (export format: CSV or Excel, recommended CSV; dates in local
time or UTC, recommended local time), then a PLAN.md of three tasks: `export --csv` for all
orders, from the command to the file, with its test; the `--since` filter on top of it; the README
section. The first one can be tried on its own. Each brief names its files, the exact
option names and the command that proves it, and the report says how to start task 1.
