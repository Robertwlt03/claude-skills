<p align="center">
  <img src="../../../../assets/sketches/head-sources.svg" alt="Double Sniff: the sources behind this skill." width="100%">
</p>

# Sources

This skill is written in its own words. Claude does not load this file; it records where the
ideas come from, for anyone who wants to read further. All sources were read in December 2026.

| Source | License | What this skill draws on |
|---|---|---|
| [mattpocock/skills](https://github.com/mattpocock/skills), improve-codebase-architecture, and its author's video on cleaning up a generated code base | MIT | Starting from the files that change most, the question what happens if a module is deleted, candidates with before and after of which the user picks one |
| [cursor/plugins](https://github.com/cursor/plugins), deslop and the code quality review | MIT | Casts that hide a contract, special cases in unrelated flows, logic in the wrong layer, half-applied moves, style unlike the file |
| [cloudflare/oxlint-config](https://github.com/cloudflare/oxlint-config) | Apache-2.0 | A passing baseline first, then one rule at a time |
| "All Code Is Slop (Except Mine)", talk by Lauren Tan, AI Engineer | – | Turning a repeated correction into a type, a lint rule or a safer interface before writing another sentence |
| "The Senior Engineer's 12 Laws of AI Coding", Kantan Coding | – | Tests that never borrow the helpers of the code they test |
| John Ousterhout, *A Philosophy of Software Design*, by way of the video above | – | Parts that hide much behind a small interface |

<p align="center">
  <img src="../../../../assets/sketches/footer.svg" alt="Double Sniff. Copyright 2026 Robert Walter. Free and open source, AGPL-3.0-or-later. Not affiliated with Anthropic." width="100%">
</p>

<p align="center"><sub>
  <a href="../../../../README.md">Overview</a> ·
  <a href="../../../../CONTRIBUTING.md">Contributing</a> ·
  <a href="../../../../SECURITY.md">Security</a> ·
  <a href="../../../../CODE_OF_CONDUCT.md">Code of conduct</a> ·
  <a href="../../../../CHANGELOG.md">Changelog</a> ·
  <a href="../../../../LICENSE">License</a>
</sub></p>
