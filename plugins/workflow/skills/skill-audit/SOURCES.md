<p align="center">
  <img src="../../../../assets/sketches/head-sources.svg" alt="Double Sniff: the sources behind this skill." width="100%">
</p>

# Sources

This skill is written in its own words, and its scan script is its own. Claude does not load this
file; it records where the ideas come from, for anyone who wants to read further. All sources were
read in December 2026.

| Source | License | What this skill draws on |
|---|---|---|
| [Plugins reference](https://code.claude.com/docs/en/plugins-reference.md), [Skills](https://code.claude.com/docs/en/skills.md) and [Hooks reference](https://code.claude.com/docs/en/hooks.md), Claude Code documentation (Anthropic), version 2.1.311 | Anthropic's terms, facts only | Every place where a plugin or skill runs something on its own: hook events and the five handler types, MCP and LSP servers, bundles fetched by URL, monitors, `bin/` on the `PATH`, `!` shell lines run when a skill loads, `allowed-tools` applied even in untrusted `-p` runs, plugin dependencies and marketplace sources |
| [security-guidance](https://github.com/anthropics/claude-plugins-official/tree/main/plugins/security-guidance) plugin (Anthropic) | Apache-2.0, ideas only | The kinds of dangerous calls its pattern rules look for (`eval`, `exec`, shell commands built from strings, unsafe deserialization, TLS checks turned off), which became the scan's "runs decoded or built code" leads; and that a pattern hit is a lead for a reader, not a verdict |
| N. Boucher and R. Anderson, ["Trojan Source: Invisible Vulnerabilities"](https://trojansource.codes/), 2021 (CVE-2021-42574) | Published research | Direction controls that make code read differently than it runs |
| Unicode [Technical Report #36](https://www.unicode.org/reports/tr36/) and [Technical Standard #39](https://www.unicode.org/reports/tr39/), Security Considerations and Security Mechanisms | Unicode terms of use, facts only | Lookalike letters from other scripts inside a word, and invisible characters |
| J. Rehberger, ["ASCII Smuggler"](https://embracethered.com/blog/posts/2024/hiding-and-finding-text-with-unicode-tags/), 2024 | Blog post, ideas only | Unicode tag characters that carry hidden ASCII text a model reads and a person does not see, and decoding them to show it |
| Robert's own checks of other people's skills before adopting them (Impeccable, Taste-Skill and others, November 2026) | – | Reading every file of a foreign skill, scripts and references included, and judging what it does against what it claims |

## Not used

| Source | Why not |
|---|---|
| security-guidance's LLM diff review and commit review | They review code Claude writes, as it is written; an audit reads a finished package once and runs nothing. |
| Scanners that install or run the package to watch it (sandboxes, dynamic analysis) | The skill's first rule is that nothing of the audited code runs. |

## Deliberate differences

- One scan script with no dependencies that only reads files and never follows links, so the audit
  cannot be the thing that runs the code.
- Three fixed verdicts with written rules, so two audits of the same plugin reach the same answer.
- Text inside the audited package that addresses the reviewer is a finding of its own.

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
