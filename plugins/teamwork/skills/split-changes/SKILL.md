---
name: split-changes
description: Use when a branch or ticket has grown too big for one pull request or merge request, such as "split this branch into small PRs" or "this MR is too big, break it up". Proposes which changed file goes to which part and in which order they merge, waits for the OK, then builds one worktree and branch per part, checks that each runs alone and compares all of them with the original. Never commits or pushes. Not for planning work that is not built yet.
---

# Split changes

Turn all changes of a branch into small branches. Each starts from the target branch, does one
thing, runs on its own and is safe to merge.

## Details from the user

Prompt and project rules may name the target branch, the tracker and its tasks, who decides about
new tickets, checks to run, and files that belong together. They replace the defaults here. They
never switch off a ground rule.

## Ground rules

- **Never commit, stage, push or upload.** The user does that.
- **Create nothing before the user confirms the split**: no stash, worktree or branch.
- Every changed file goes to exactly one part or is listed as shared.
- Get the saved state back with `git stash apply`, never with `git stash pop`.
- Never create a ticket. Look for one that already covers the part, or write a proposal as text.

## Steps

1. **Find out** the branch, its ticket, the ticket's tasks if the tracker is connected, and all
   changes. Fetch the target, because the local branch may be behind, then take everything since
   the merge base: `git diff --no-renames $(git merge-base origin/<target> HEAD)`, plus the untracked files.
2. **Propose** a table `Part | Files | Needs | Merge order`, with everything unclear as one
   question below it. A changed signature stays with its callers, a new constant with its users;
   config, migrations and tests go with the part that needs them. A part that
   needs another one is built on top of it, and "Needs" says so. Advise against the split only
   when most parts would need each other.
3. **Stop** and wait for the OK. When the user only wants the plan, end here. When they already
   gave the split and the go, check it for gaps and continue.
4. **Save the full state, only if `git status --porcelain` prints something**:
   `git stash push --include-untracked -m "<branch> full state"`, then `git stash apply --index`,
   so the checkout looks as before. With a clean tree skip both: the branch holds the work, and
   `apply` would bring back an older, unrelated stash.
5. **Build** one worktree per part under `.claude/worktrees/<part>`, its branch new from
   `origin/<target>` with `--no-track`. Carry the changes over as a patch
   (`git diff --binary --no-renames <merge base> -- <files>`, then `git apply --3way`, then
   `git restore --staged .`) and copy the untracked files. Never copy a whole tracked file: that
   undoes what the target gained since. A part that needs another one gets that part's changes
   first, and the report says which lines belong to which.
6. **Check each branch**: install what the tests need first, because a new worktree has no ignored
   files such as `vendor/` or `.env`. Then syntax, static analysis and tests of what it touches,
   and whether anything it needs is missing.
7. **Shared files**: check with `git merge-file -p` that the versions fit, with the target's file
   as base and the line endings of all three made equal first. Name each conflict.
8. **Compare**: in a temporary worktree at the merge base, apply the patch of each part (its
   diff against `origin/<target>`, a shared piece once) and copy its new files. The result must
   equal the full state, nothing missing or extra; whole files would carry in what the target gained. Remove that worktree.

## Report

```text
| Part | Branch | Files | Checks | Notes |
|---|---|---|---|---|

Shared files: <file and merge result, or "none">
Compared with the full state: <complete, or what differs>
Merge order: <order, or "any">
```

Then one line: the changes in the worktrees are not committed, and the named stash stays until the
user drops it.
