---
name: ship-pr
description: Use when a finished change should become commits and a pull request or merge request, such as "propose the commits", "write the MR description" or "get this ready to ship". Groups the files into commits by purpose, given as text, and writes a short description of what changes, why and how it was tested, in the team's own format when there is one. Never commits or pushes, and saves the pull request only after a go. Not for checking the code or answering review threads.
---

# Ship a pull request

From a checked change to a pull request a reviewer understands at once. Do the parts the user asks
for; without a hint, both.

## Details from the user

Prompt and project rules may bring the commit format, the layout of the description with its
images and links, the target branch, title, labels, assignee, squash setting and the ticket's next
state. Use them exactly: a given layout is copied character for character. Without them use the
defaults here. They never switch off a ground rule.

## Ground rules

- **Never commit, stage or push.** Commits are proposals as text: message and whole files, not
  commands. The user commits.
- **Never change code**, and never open the pull request's edit form when a connector or command
  line can save: a form may hold unsaved text.
- **Create or save the pull request only after the go** on the text.
- Every claim comes from the diff, a test run or the ticket. What was not tested is said.
- No tool signature in the description ("Generated with …") unless the team's format has one.

## Commits

Read the project's format (its rules, else the last twenty commits), `git status`,
`git diff HEAD` and the untracked files.
Group the files by purpose:

```text
fix(cart): keep the voucher on retry

Refs: SHOP-12
```

Files: `src/Cart/Retry.php`, `tests/Cart/RetryTest.php`

- The block holds the message only, ready to copy; the files stand below it.
- One purpose per commit, whole files only. A file with two purposes goes to the commit it fits
  best, and the body names the other change.
- Default format: Conventional Commits, a subject of about 50 characters, a body only for a reason
  the diff does not show, the ticket from the branch name in the footer. No ticket, no line.
- Every changed file is in exactly one commit. Name files that look unintended (local config,
  debug output) instead of putting them in.

Asked only for commits, answer with the commits and those files, nothing more.

## Description

1. Layout: the one the user gives, else the repository's template (`.github/`, `docs/`,
   `.gitlab/merge_request_templates/`), else "What changes", "Why", "How it was tested", "Links". A few sentences for a
   reviewer who was not in the chat, by the names in the code. If a shared function changed, find
   its other callers, name them and say how they were tested. "After the merge" only for a real
   manual step. If it builds on another pull request, say which one merges first.
2. Screenshots before and after only for visible changes, without personal data.
3. Show the draft and wait for the go. Ask everything unclear in the same message.
4. After the go, check that the branch and its commits are on the remote. If not, stop until the
   user says it is pushed. Update the branch's pull request if there is one, else create it: with
   the connector, `gh pr create --head <branch>` or `glab mr create --push=false`, never with
   `--fill`, which can push. Read it back, and open each link and image once.

## Report

The drafts first. Then what is left for the user: commit and push (needed before the
pull request can be saved), reviewer, manual steps.
