<p align="center">
  <img src="../../../../assets/sketches/head-sources.svg" alt="Double Sniff: the sources behind this skill." width="100%">
</p>

# Sources

This skill is written in its own words. Claude does not load this file; it records where the
ideas come from, for anyone who wants to read further. All sources were read in November 2026.

| Source | License | What this skill draws on |
|---|---|---|
| Robert's own review workflow (two phases, rounds capped at four, focused passes for bugs, performance and maintainability) | – | The overall shape: rounds, then single-goal passes, a report per round and pass |
| [ponytail](https://github.com/DietrichGebert/ponytail) by Dietrich Gebert, its review and audit skills | MIT | The ladder from "needed at all?" down to the smallest code, the signs of extra code, the list of what never to cut |
| Claude Code's built-in `/code-review` prompt (Anthropic) | Anthropic's terms, ideas only | Reading a change from several angles, confirming each candidate before it counts, keeping pre-existing problems and linter output out, one finding for a repeated mistake, unchanged lines of a touched function in scope |
| [code-review](https://github.com/anthropics/claude-plugins-official/tree/main/plugins/code-review) and [feature-dev](https://github.com/anthropics/claude-plugins-official/tree/main/plugins/feature-dev) (Anthropic) | Apache-2.0 | Checking against every `CLAUDE.md` on the way to a changed file, quoting the broken rule, rules switched off on purpose are no finding |
| [pr-review-toolkit](https://github.com/anthropics/claude-plugins-official/tree/main/plugins/pr-review-toolkit) (Anthropic): silent-failure-hunter, pr-test-analyzer, comment-analyzer, type-design-analyzer, code-reviewer | Apache-2.0 | The shapes of silent failures, reviewing the change's own tests, comments whose claims are checked, invariants of new types, races and leaked resources |
| [code-simplifier](https://github.com/anthropics/claude-plugins-official/tree/main/plugins/code-simplifier) (Anthropic) | Apache-2.0 | Clarity over brevity: a shorter form that reads worse is no cut |
| [security-guidance](https://github.com/anthropics/claude-plugins-official/tree/main/plugins/security-guidance) (Anthropic) | Apache-2.0 | The kinds of security holes to follow data into, the sibling check, claims in comments, the list of what is not a security finding |
| claude-security (Anthropic) | Proprietary, ideas only | Confirming a security finding by reach, impact and the defense on the way |
| [Superpowers](https://github.com/obra/superpowers) by Jesse Vincent: requesting-code-review, verification-before-completion, systematic-debugging, test-driven-development | MIT | Checking the change item by item against the task, fresh proof before any claim, a failing test before each fix, stopping after repeated failed fixes, a reviewer that only reads |

## Deliberate differences

- Phase 2 repeats at most twice instead of "until a pass comes back clean": a cap keeps the
  review finite, and the report names what is left.
- Candidates are confirmed before they count, instead of passing half-believed ones on: a loop
  that fixes what it finds needs precision more than recall.
- No scores or tag words for findings: the report table says the same in fewer words.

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
