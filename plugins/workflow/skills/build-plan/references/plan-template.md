# PLAN.md template

Fill every part; leave out a section only when it would say nothing (a plan without decisions
has no "Decisions" section). Write for a builder who has not seen the conversation.

```markdown
# <Name of the work> plan

**Goal:** <one sentence: what exists when this is done, and for whom>
**Done when:** <what the user can see or run when everything is finished>
**Not part of this:** <what someone might expect but is left out>

## Rules for every task

- <constraints that hold everywhere: language and versions, the project's own rules, style,
  what must not change>
- Work on one task only. Read this plan's header and that task, then only the files it names.
- When the task's check passes, tick it under Progress and add a line for any decision you had
  to make that the brief did not settle. When tasks run side by side, the main session ticks.

## Decisions

- <decision> — <why> — <what else was considered>

## Assumptions

- <what was decided without the user, and what would change if it is wrong>

## Files

| File | Task | Role |
|---|---|---|
| `<path>` | <n> | <new or changed, and what it is for> |

## Tasks

### Task 1: <a deliverable, in a few words>

- **Needs:** <earlier tasks, or "nothing">
- **Can run alongside:** <other tasks, or "none">
- **Read:** `<files the builder must read first>`
- **Change:** `<files to create or change>`
- **Brief:** <what to build, in a few sentences: exact names, signatures, values and texts; what
  it takes from earlier tasks and what later tasks will use>
- **Check:** `<command>` shows <expected result>, or <what to look at, and what it should show>

### Task 2: …

## Progress

- [ ] Task 1: <deliverable>
- [ ] Task 2: <deliverable>
```

## Notes

- A task's "Read" list is what makes a fresh session cheap: name the few files it needs, not the
  whole folder.
- A test that belongs to a task is part of that task's brief and comes before the code.
- For work that is not code (a game level, a document, a design), the check is something to look
  at or try, with what it should show.
- When the plan changes later, change PLAN.md first, then the code.
