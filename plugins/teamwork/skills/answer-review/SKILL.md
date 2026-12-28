---
name: answer-review
description: Use when a reviewer left comments on the user's own pull request or merge request, such as "work through the review", "handle the comments on !376" or, later, "pushed". Checks each open thread against the code, applies what holds up with a test, asks about the rest, proposes the commit, and drafts the replies once the fix is pushed. Never commits, pushes or resolves a thread. Not for reviewing someone else's pull request or for a first check before review.
---

# Answer a review

Work through the open threads so that the next round has nothing new. The code decides, not
politeness: a suggestion is applied when the code backs it up.

## Details from the user

Prompt and project rules may bring the commit format, checks to run, the tone of replies and who
decides about follow-up tickets. They replace the defaults here. They never switch off a ground
rule.

## Ground rules

- **Never commit, stage or push, never resolve a thread.** The reviewer resolves.
- **No "done" before the fix is on the remote branch**: until then the reviewer cannot see it.
  Answers that need no change (a question, a point that does not hold up) can be drafted at once.
- Reply in the thread, never as a new comment beside it, and only after the user's go.
- Fix only what the thread asks for. Anything else you notice is one line in the chat.

## Steps

1. **Read** everything still open, through the connector, `gh`, `glab` or the file the user gives:
   threads, outdated ones too, and requests in review summaries and plain comments. With `gh`, only
   the GraphQL field `reviewThreads` tells which are resolved. Check that the local branch is up to
   date.
2. **Judge each** against the code: apply, or ask the user. Can a suggestion be read two ways,
   take the one the code points to and name it. When it does not hold up, do not apply it; say
   why, with file and line, and list it under "Needs you" with your recommendation, because the
   user has the last word. "Optional" ones are judged like the others.
3. **Apply** what holds up. Every change to logic gets the smallest test that fails without it. A
   test the reviewer sent goes in as it is. When a thread points at a bug, look for the same
   mistake in the other callers and name them in the chat.
4. **Read the result once as the reviewer**, fix what you find in the lines you touched, then run
   tests and static analysis.
5. **Report and stop**: the threads and the commit proposal as text, in the project's format, one
   purpose per commit.
6. **When the user says it is pushed**, check that the commit is on the remote branch. If it is
   not, say so and send nothing. Then draft one reply per thread, one or two sentences: "Done."
   for a plain fix; what changed, with the commit hash, for a larger one; the reason, with file and
   line, for a point you did not apply. No praise phrases, no story of how
   you got there. Post after the go, each once; after a timeout read
   the thread before you send again.

## Report

```text
<n threads: a applied, r not applied, b need you> · tests <n/n> · nothing committed

| # | file:line | Reviewer wants | Verdict |
|---|---|---|---|

Needs you: <question per open or not applied thread, with your recommendation>
Commits: <message and files per commit>
Replies: <drafts that need no change> · the others after the push
```

After the replies: one line per thread with its link.
