<p align="center">
  <img src="../../../../assets/sketches/head-sources.svg" alt="Double Sniff: the sources behind this skill." width="100%">
</p>

# Sources

This skill is written in its own words. Claude does not load this file; it records where the
ideas come from, for anyone who wants to read further. All sources were read in December 2026.

| Source | License | What this skill draws on |
|---|---|---|
| [ponytail](https://github.com/DietrichGebert/ponytail) by Dietrich Gebert, its writing mode (version 4.9.0) | MIT | The ladder from "needed at all?" to the smallest code, understanding before shortening, the root cause in the shared function, the list of what never to cut, the one small check, the comment that marks a deliberate shortcut, code first and three lines after |
| [Karpathy guidelines](https://github.com/forrestchang/andrej-karpathy-skills) (andrej-karpathy-skills) | MIT | Changing only the lines the task needs, keeping the existing style, mentioning unrelated dead code instead of deleting it, removing what one's own change left unused, saying how success is checked before writing |
| Robert's own coding rules (his global `CLAUDE.md`) | – | Reusing what exists, standard library and native features first, the shortest working diff, no speculative abstractions, no duplicated code |
| [Superpowers](https://github.com/obra/superpowers) by Jesse Vincent: systematic-debugging; [skills](https://github.com/mattpocock/skills) by Matt Pocock: diagnosing-bugs | MIT | For bugs whose cause is not visible: a command that fails first, a few testable causes, stopping after failed fixes |

## Deliberate differences

- No mode that stays on in every session through a hook, as ponytail does: the skill loads only
  for code tasks, which costs nothing in sessions without code.
- No intensity levels (lite, full, ultra): one level, the one that keeps what protects.
- Fewer questions than the Karpathy guidelines: the skill takes the reading the code points to
  and names it, and asks only when two readings lead to different code.
- Reviewing finished code is not part of this skill; review-until-clean does it.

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
