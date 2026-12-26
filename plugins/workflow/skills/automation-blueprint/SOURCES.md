<p align="center">
  <img src="../../../../assets/sketches/head-sources.svg" alt="Double Sniff: the sources behind this skill." width="100%">
</p>

# Sources

This skill is written in its own words. Claude does not load this file; it records where the
ideas come from, for anyone who wants to read further. All sources were read in December 2026.

| Source | License | What this skill draws on |
|---|---|---|
| Claude Code documentation: [hooks](https://code.claude.com/docs/en/hooks), [scheduled cloud tasks](https://code.claude.com/docs/en/routines), [scheduled tasks and loops](https://code.claude.com/docs/en/scheduled-tasks), [headless runs](https://code.claude.com/docs/en/headless), [GitHub Actions](https://code.claude.com/docs/en/github-actions), [skills](https://code.claude.com/docs/en/skills) | No license stated; read, not copied | What each Claude Code option can and cannot do: hooks fire on Claude's own events and have no clock, cloud tasks run at most hourly from a fresh copy without local files, desktop tasks need the computer on, loops need an open session, headless runs deny what would need approval |
| [Process optimization and process documentation](https://github.com/anthropics/knowledge-work-plugins/tree/main/operations/skills) in Anthropic's knowledge-work plugins | Apache-2.0 | Mapping today's steps with owner, handoffs and time; cutting before automating; a before and after view |
| [workflow-automator](https://github.com/eddiebelaval/squire) in squire by Eddie Belaval | MIT | Weighing frequency and rule-following against build time; a spec with trigger, steps and error handling per step; people kept in the loop for critical decisions |
| [audit](https://github.com/vxcozy/architect-system) in architect-system | MIT | An auditor that analyzes and proposes but never builds; confirming the map with the user before judging |
| [automation-audit-ops](https://github.com/affaan-m/ECC) in ECC | MIT | Read-only first; never calling an automation live because a file mentions it |
| [brainstorming](https://github.com/obra/superpowers) in Superpowers by Jesse Vincent | MIT | No building before the user approves a written design |
| [Eliminating Toil](https://sre.google/sre-book/eliminating-toil/) and [The Evolution of Automation at Google](https://sre.google/sre-book/automation-at-google/), Google SRE book | CC BY-NC-ND 4.0, cited, not adapted | What makes work worth automating; the ladder from manual to scripts to automation that runs alone; automation that fails at scale when an empty input is read as "everything", hence the sanity limit and the stop on odd input |
| [Is It Worth the Time?](https://xkcd.com/1205/), xkcd 1205 by Randall Munroe | CC BY-NC 2.5, cited, not copied | Weighing how often and how much is saved against the time spent automating |
| [Do-nothing scripting](https://blog.danslimmon.com/2019/07/15/do-nothing-scripting-the-key-to-gradual-automation/) by Dan Slimmon | No license stated; the idea only | A script that walks a person through each step and waits, then automates one step at a time |
| [Building effective agents](https://www.anthropic.com/engineering/building-effective-agents), Anthropic | No license stated; the idea only | The simplest solution first, which may be no agent; human checkpoints and stopping conditions |
| Question every requirement, delete, simplify, speed up, then automate, as reported from Walter Isaacson's biography *Elon Musk* (2023) | Cited, not quoted | Cutting and simplifying before automating |

## Deliberate differences

- One page and one verdict instead of a scored list of many opportunities: the user brings one
  workflow and wants to know what to do with it.
- At most one round of up to three questions, instead of an interview one question at a time.
- The ladder runs from cutting the work and a checklist up to a service of its own, and puts a
  tool already in use below new Claude Code automation.
- Hard gates for sending, paying, deleting and publishing, where some models prefer checkpoints
  over gates: the cost of a wrong unattended send or delete is the case this skill guards.
- Nothing is built, scheduled or connected, not even a first prototype.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../../../assets/sketches/footer-dark.svg">
  <img src="../../../../assets/sketches/footer-light.svg" alt="Double Sniff. Copyright 2026 Robert Walter. Free and open source, AGPL-3.0-or-later. Not affiliated with Anthropic." width="100%">
</picture>

<p align="center"><sub>
  <a href="../../../../README.md">Overview</a> ·
  <a href="../../../../CONTRIBUTING.md">Contributing</a> ·
  <a href="../../../../SECURITY.md">Security</a> ·
  <a href="../../../../CODE_OF_CONDUCT.md">Code of conduct</a> ·
  <a href="../../../../CHANGELOG.md">Changelog</a> ·
  <a href="../../../../LICENSE">License</a>
</sub></p>
