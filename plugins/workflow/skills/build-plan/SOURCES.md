<p align="center">
  <img src="../../../../assets/sketches/head-sources.svg" alt="Double Sniff: the sources behind this skill." width="100%">
</p>

# Sources

This skill is written in its own words. Claude does not load this file; it records where the
ideas come from, for anyone who wants to read further. All sources were read in December 2026.

| Source | License | What this skill draws on |
|---|---|---|
| [Superpowers](https://github.com/obra/superpowers) by Jesse Vincent: brainstorming, writing-plans, executing-plans, subagent-driven-development | MIT | Reading the project before asking, questions only when the answer changes the build, building nothing before the plan, a plan written for a builder who has not seen the conversation, tasks as the smallest unit with its own check, a test first inside each task, what one task produces and the next one uses, no vague lines, a plan shorter than the code, a self-check for coverage and consistency, one fresh session per task |
| [Spec Kit](https://github.com/github/spec-kit) by GitHub | MIT | A cap on questions with options and a recommendation, assumptions written down instead of asked, decisions with their reason and alternatives, tasks marked as able to run side by side only when they touch different files and wait on nothing, a file per task, a check across goal, decisions and tasks |
| Robert's own way of working: plan thoroughly, then build each small task in a fresh session that reads only the plan and the files it needs | – | The purpose of the plan: cheap, separate sessions per task, and a progress list each session ticks |
| [skills](https://github.com/mattpocock/skills) by Matt Pocock: to-tickets | MIT | Slices a user can try instead of layers |

## Deliberate differences

- No design document before the plan and no separate spec, plan and task files: one PLAN.md
  holds goal, decisions, assumptions and tasks, so a fresh session reads one file.
- At most one round of up to three questions, instead of one question at a time until
  everything is clear.
- The skill only plans. Carrying out the tasks, with subagents or in the same session, is left
  to the user's fresh sessions.
- No minute estimates per step and no commit after every step: a task's size is judged by what a
  fresh session can finish, and committing is the user's call.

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
