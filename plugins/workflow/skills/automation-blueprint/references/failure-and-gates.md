# Failure handling and human gates

Pick the patterns the workflow needs; a blueprint names each one it uses in a line, not a
chapter.

## Steps that never run unattended

A step is gated when its effect reaches other people, money or data that cannot come back:

| Kind | Examples | Gate |
|---|---|---|
| Sends | Mails, chat posts, messages to customers, invitations | A person approves the drafts or the list before sending |
| Pays | Transfers, purchases, refunds, subscription changes | A person approves each one; the automation only prepares it |
| Deletes | Files, database rows or whole databases, branches, accounts | A dry run lists what would go, then approval or a narrow rule |
| Publishes | Releases, website changes, posts, shared documents | A person approves the final version |

A narrow rule can replace approval for a step that repeats with the same shape every time and
can be undone or is harmless when wrong. It is written down and checked by the automation
before it acts, for example "only databases named `preview_pr_<n>` whose pull request was closed
more than 7 days ago". The first runs stay on approval anyway, until the dry-run lists have
matched what the person would have chosen a few times in a row.

A status note to the user themselves (a mail to their own inbox, a line in their own log) is
not a send to other people and needs no gate.

## The gate itself

- Show the person what will happen, not that something will: the recipients and the text, the
  amounts, the names and sizes of what goes.
- Make approving one action, such as a click, a reply or running one command, and make doing
  nothing safe: no answer means nothing happens.
- Keep the gate where the person already is (their inbox, a chat they read, a pull request)
  instead of a new tool they must remember to open.

## When a run fails

- **Stop, do not guess.** On missing or odd input (an empty export, a changed column, ten times
  the usual number of items) the run stops before any effect and says why. A sanity limit
  ("more than 20 reminders: stop and ask") catches a broken filter.
- **Safe to run twice.** A rerun after a crash must not send, pay or delete twice: check what was
  already done, or record each finished item before the next one.
- **Retry once, then tell.** A short network failure gets one retry; anything else goes to the
  owner with the error and what was and was not done.
- **Leave things as they were.** When a step fails halfway, the run undoes its own partial work
  or says exactly which part is done.

## When a run does not happen

The quiet failure is the run that never started: the computer was asleep, a token expired, the
schedule was deleted. Plan one of these:

- A short note on every run, so a missing note is noticed.
- A check that alarms when the last success is older than the interval plus a margin.
- The person who did it by hand keeps a reminder for the first weeks.
