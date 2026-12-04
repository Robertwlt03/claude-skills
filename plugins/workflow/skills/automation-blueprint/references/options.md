# Options, from lightest to heaviest

Stop at the first rung that removes the pain. Each rung up costs more to build, more to keep
running, and more when it goes wrong unseen.

## The ladder

| # | Option | Fits when | Watch out |
|---|---|---|---|
| 0 | Cut or change the work | A step has no reader, a tool already in use can do it, or it can run less often | Ask who would miss it before cutting |
| 1 | Checklist | Rare, or needs judgment each time; the pain is forgetting a step | Only helps if it lives where the work starts |
| 2 | Feature of a tool already in use (the accounting tool's reminders, the mail rules, the CI's own cleanup) | The tool already holds the data and offers it | Less control over wording and timing |
| 3 | Script run by hand, step by step | The steps are known but some are hard to automate; a script that prints each manual step and waits works today and grows one automated step at a time | Someone still starts it |
| 4 | Script run by hand | The steps are fixed and the input is clean; a person decides when | Breaks quietly when the input format changes |
| 5 | Scheduled job on a machine (cron, launchd, Task Scheduler, a CI schedule) | Fixed steps on a fixed rhythm, no judgment needed | Runs only while the machine is on; needs a failure alert |
| 6 | Claude Code skill or command | The steps need reading, judgment or writing text, and a person starts them | Same as a script run by hand, plus the model's cost and variance |
| 7 | Scheduled Claude Code task | Judgment is needed on a fixed rhythm with no one starting it | See the facts below; gate every send, pay, delete and publish |
| 8 | No-code flow (Zapier, Make, n8n and the like) | Several web services pass data to each other on an event | Another account and its costs; logic hidden from version control |
| 9 | A service of its own | Many people or systems depend on it | Hosting, monitoring and an owner for years |

## What Claude Code's options can and cannot do

Checked against Claude Code 2.1.311 and its documentation in December 2026; features change, so
check the version in use before the blueprint relies on a detail.

- **Hooks** run automatically at points in Claude's own work: before or after a tool call, when
  a prompt is sent, when a session starts or ends, when Claude stops, and more. The model does not
  decide whether they run, and some (before a tool call, on a prompt) can block. They suit guards
  and checks around what Claude does, such as formatting every file Claude edits. They have no
  clock: a hook never starts a weekly job. A hook that crashes or times out does not block, so a
  hard "never" belongs in the permission rules, with the hook as a second line.
- **Skills and slash commands** hold the steps and the knowledge; a person or Claude starts them,
  and Claude follows them with judgment rather than to the letter. The right rung when the work
  needs judgment and a person is there anyway.
- **Headless runs** (`claude -p "…"`) let a scheduled job on a machine or a CI pipeline start
  Claude with a prompt. The job's scheduler is the trigger, the exit code says whether it worked,
  and the run gets only the tools it is allowed; an action that would need approval is denied,
  since nobody is there to approve it.
- **Loops in a session** (`/loop`) repeat a prompt only while that session is open and idle, and
  skip what they miss; good for watching something for an afternoon, not for a weekly chore.
- **Scheduled tasks in the desktop app** run on the user's computer with access to its files,
  but only while the computer is on and the app is running.
- **Scheduled cloud tasks (routines)** run a Claude agent in the cloud on a schedule (at most
  once an hour), once at a set time, on an API call or on GitHub events, and keep running when
  the user's computer is off. Each run starts from a fresh copy of the chosen repositories with
  the account's connectors and a limited network; it cannot reach local files, servers added only
  on the user's computer, or a host in a private network. It acts under the user's identity and
  decides on its own which actions to allow, stopping only where a rule says to ask. Treat it as
  unattended for every send, pay, delete and publish.
- **CI with Claude (such as the GitHub action)** runs on repository events or a schedule on the
  CI's machines, with an API key or token as a secret; good when the work lives in the repository
  and should end in a pull request a person reviews. Scheduled runs in a quiet public repository
  can be switched off by the platform after a while.

## The math

```text
hours saved a year   = minutes per run × runs a year / 60
cost in the first year = hours to build + hours of upkeep a year
pays off after       = hours to build / (hours saved a year − hours of upkeep a year)
```

When upkeep is as large as the time saved or larger, it never pays off in time; only an
error it removes can justify it.

Rough guide for hours to build, for someone who knows the tools: checklist under 1, script by
hand 1 to 4, scheduled job 2 to 8, no-code flow 2 to 8, scheduled Claude task 1 to 4 plus the
gates, a service of its own 40 and more. Upkeep is at least an hour a year for anything that runs
on its own, more when it touches other services whose formats change.

Something that pays off only after more than a year is rarely worth it unless it removes an
error that costs more than the time: a missed reminder, a full disk, a wrong transfer. Name that
error and its cost when it carries the verdict.
