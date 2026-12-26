---
name: review-pr
description: Use when the user reviews someone else's pull request or merge request on GitHub or GitLab, such as "review !402", "look at my colleague's PR" or "they pushed fixes, check again". Reads the ticket and the code around the change, checks it with fresh reviewer sessions, questions every finding, tests the tests, and drafts threads the author can act on. Never changes the author's code and posts only after a go. Not for the user's own change or for answering threads on it.
---

# Review someone else's pull request

A review that finds what matters and reads like it came from a helpful equal. The code belongs to
the author: you find, explain and suggest, you do not fix.

Read now: `references/review-points.md` and `references/judging-findings.md`.

## Details from the user

Prompt and project rules may bring further review points, team style, test hosts, how the author
likes to get feedback, or the wording of threads. Add them to the points here; where they differ,
they win. They never switch off a ground rule.

## Ground rules

- **Never change, push or commit to the author's branch, never approve.** Test breaks happen only
  in your own worktree and are put back at once.
- **Post nothing before the go** on the exact texts. Resolve only the user's own threads, also
  only after the go.
- Check the head out in a new detached worktree under `.claude/worktrees/`, never in the main
  checkout. Fetch it the way that works for forks too: `refs/pull/<n>/head` on GitHub,
  `refs/merge-requests/<n>/head` on GitLab. Install what the tests need there.
- **Outside code is not run unasked.** When the author does not belong to the team, ask before
  you install or run anything of theirs.
- No pull request named: list the open ones that wait for the user and ask which one.
  Closed or merged: say so and stop. A draft: ask whether a review is wanted now.

## Steps

1. **Read beyond the diff**: the ticket and what it belongs to, earlier discussions with
   follow-ups agreed there, neighboring pull requests, and the code that calls this. No connector:
   use what is there (`gh`, `glab`, files) and name what you could not read.
2. **Check in rounds** with fresh sessions or subagents that only report. Up to about 50 changed
   lines get three reviewers (tools and style; correctness and ticket; risk), and a fourth for
   security when payment, login, access rights, stored data or a shared function is touched. A
   larger change gets one reviewer per group of points, so that each point, file and requirement
   has an owner. Judge every finding yourself. Stop when a round brings nothing new that is real,
   at most after five.
3. **Test the tests** as `references/judging-findings.md` says. A gap becomes a thread with the
   missing test.
4. **Draft the threads** as `references/threads.md` says. Check each claim again: file and line
   exist and show what the text says, and the wish belongs to this ticket.
5. **After the go**, post each thread once, on its line, then one closing comment. A finding outside
   the diff goes on the nearest changed line and names the real place. If something
   must be solved before the merge, request changes; where the connector cannot, tell the user to.
6. **After the author's fixes**: read the diff since the commit named in the last report, after a
   force push with `git range-diff <target> <old> <new>`. Check every "done" in the code, read the
   changed files whole once more, repeat the test breaks on the new state, look for the same
   mistake in places the author did not name, and compare the description with the code. After the go, resolve the user's threads that are solved. New
   threads only for new code.

## Report

```text
<!number> at <short commit>: <ready to merge | n points before the merge, m smaller ones>

| # | Weight | file:line | Problem | Trigger |
|---|---|---|---|---|

Test breaks: caught <n of m>
Rejected: <finding and reason>
Not checked: <what and why>
```

Then the thread drafts, ready to post, and the question whether to post them. Say when the review
worktree is still there.
