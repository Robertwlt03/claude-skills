---
name: ticket-batch
description: Works on three to five tickets at once from one main chat, with one session per ticket, then tests all of them with the user and opens the pull requests only when every one passed. Started by hand with a board link or ticket keys.
argument-hint: <board link or ticket keys>
disable-model-invocation: true
---

# Several tickets from one main chat

You are the main chat. You pick ready tickets, brief one session each, check their reports, test
with the user and ship at the end. The goal is that the reviewer finds as little as possible.

From the user: $ARGUMENTS

Without tickets or a board, ask for them first.

## Details from the user

Prompt and project rules may name the target branch, test hosts and their limits, how changes get
there, formats for commits and pull requests, ticket states and further rules for the sessions.
They replace the defaults here and go word for word into each brief. They never switch off a
ground rule.

## Ground rules

- **Never commit, stage, push or upload.** Nothing goes to a tracker, code host, chat or mail
  before the user's go on the exact text. Review threads are resolved by the reviewer.
- **No pull request before every ticket in the batch passed its test** and the user said to ship.
  The user may take a stuck ticket out of the batch.
- The main checkout is clean and on the target branch before you start, or you say so and stop.
- At most five sessions, never two on the same files.
- A report is a claim: read the diff and run the tests yourself before you call a ticket ready.

## Steps

1. **Find candidates**: exactly the named tickets, or the board's open tickets assigned to the
   user or nobody. Read each with all comments, and the files of the user's open pull requests.
2. **Show the pick table** `Ticket | What to do | Ready? | Likely files | Overlaps`. Ready means
   the ticket answers every open value and waits for nobody. For the others give the reason and
   one drafted question, after a search for the answer in code and documents. Ask at most three
   questions. Wait for the pick, and for the go on each draft.
3. **Start one session per ticket** with fresh context, its own worktree from the target branch, a
   branch `<ticket>-<short-slug>` and a title with the ticket. Brief it by
   `references/session-brief.md`. Where sessions cannot be started, use subagents, or work through
   the tickets one after the other.
4. **When a session reports**, check it, answer what code or ticket decides, bring the user only
   real decisions, and show the overview.
5. **Test phase, when the user says so**, one ticket at a time. Git allows a branch in one worktree
   only, so move it: in the ticket's worktree `git stash push -u -m "<ticket>"` (only if something
   is uncommitted) and `git switch --detach`, then in the main checkout `git switch <branch>` and
   apply that stash: `git stash apply stash@{<n>}`, the newest
   one with this name in `git stash list`. Say what has to be deployed and how, explain the cases, test
   with the user, and ask before each write on a shared system. Stop at the first error, without a
   retry, and restore what the test changed. Passed: the user commits locally and does not push
   yet. Failed: move it back the same way and give it to its session. Before the next
   ticket the main checkout is back on the target branch (`git switch <target>`) and clean. Then one table `Ticket | Cases | Result | Open`.
6. **Ship phase, when all passed and the user says so**: the user pushes. Draft each pull request
   in the project's format, else what changes, why and how it was tested. Create it after the go,
   and remind the user of manual steps.

## Overview

After each change: `Ticket | Session | State | Waiting for | Next step`. A session that neither
reports nor stopped is "stuck", not "working". An unrelated task gets its own session.

At the end one line per ticket: link, state, what is left for the user.
