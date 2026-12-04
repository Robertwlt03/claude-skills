# BLUEPRINT.md template

One page: about 60 lines, never more than 100. Fill every part; leave out a section only when it
would say nothing. Write for the person who approves it and for whoever builds it later, neither
of whom has seen the conversation.

```markdown
# <Workflow name>: automation blueprint

**Verdict:** <one sentence: what to do, such as "a script run by hand from a checklist, no
schedule", "do not automate, cut step 3", or "a scheduled job with an approval step">
**Status:** draft, waiting for approval by <who>

## Today

| # | Step | Who or what | Input | Output | Minutes |
|---|---|---|---|---|---|
| 1 | <step> | <person, tool or system> | <what it needs> | <what it produces> | <n> |

Runs <how often>; about <minutes per run> minutes, <hours per year> hours a year. Goes wrong
when <the errors or misses the user named>.

## Cut first

- <step>: <cut, simplify or keep, and why>

## Options

| Option | Fits because | Against it | Build and upkeep |
|---|---|---|---|
| <the lightest that could work> | | | <hours, then per year> |
| <one heavier option> | | | |

**Chosen:** <option>, because <reason>. Pays off after <n weeks or months>, or: does not pay
off in time but removes <the error or risk>.

## Design

- **Trigger:** <schedule, event or a person starting it; where it runs>
- **Steps:** <numbered, each marked automatic or by a person>
- **Checkpoints:** <where a person looks and approves, and what they see>
- **Never unattended:** <the steps that send, pay, delete or publish, and what holds each one>
- **Limits:** <the written rule an automatic step stays within, such as which names or ages>
- **Access:** <accounts, tokens, hosts and rights it needs, and where they are kept>
- **When it fails:** <what it does (stop, retry once, leave things as they were), who is told
  and how, and how a missed run is noticed>
- **Owner and off switch:** <who looks after it, and how to stop it in one step>

## Before it is built

- <the assumptions to check and the open questions>
- First run: <dry run, or by hand next to the old way, until when>
- Look again: <a date to check that it still saves time and the workflow still exists>
```
