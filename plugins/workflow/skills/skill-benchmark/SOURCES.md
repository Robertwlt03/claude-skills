<p align="center">
  <img src="../../../../assets/sketches/head-sources.svg" alt="Double Sniff: the sources behind this skill." width="100%">
</p>

# Sources

This skill is written in its own words. Claude does not load this file; it records where the
ideas come from, for anyone who wants to read further. All sources were read in December 2026.

| Source | License | What this skill draws on |
|---|---|---|
| [Test plugins with evals](https://code.claude.com/docs/en/plugin-evals.md), Claude Code documentation (Anthropic), and `claude plugin eval --help` in version 2.1.311 | Anthropic's terms, facts only | The runner, its isolation, the comparison with and without the plugin, the file format, grader types and where each looks, the flags, cost and the advice on noisy judges |
| skill-creator (Anthropic), its benchmarking and evaluation guidance | Anthropic's terms, ideas only | Comparing a skill with a baseline over several runs, looking at failures one by one before changing the skill |
| Robert's own benchmark rounds for the skills in this repository (December 2026) | – | The causes of failure and their fixes: a skill that does not trigger on short questions, steps skipped after the file is written, graders the judge cannot decide, a judge that splits, the setup that is broken in both arms |

## Deliberate differences

- Built on `claude plugin eval` instead of hand-written `claude -p` runs: the runner isolates
  each run more completely than settings flags can, and its three judge votes per grader are
  steadier than a single judge.
- A free load check and a cost estimate before every paid run, and a rule against loosening
  graders to reach a score.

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
