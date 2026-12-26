<p align="center">
  <img src="../../../../assets/sketches/head-sources.svg" alt="Double Sniff: the sources behind this skill." width="100%">
</p>

# Sources

This skill is written in its own words. Claude does not load this file; it records where the
ideas come from, for anyone who wants to read further. All sources were read in December 2026.

| Source | License | What this skill draws on |
|---|---|---|
| [Caveman](https://github.com/JuliusBrussee/caveman) by Julius Brussee, its main skill | Apache-2.0 and MIT | The answer first, no ceremony (no announcing, recap or closing offer), every negation and number kept, payload word for word, the cases that are never shortened (security, irreversible steps, ordered steps, questions, a confused reader), a check before sending |
| [Plain Language Guidelines](https://digital.gov/guides/plain-language) of the US federal government (formerly plainlanguage.gov) | Public domain (US government work) | Writing for the reader, the main point first, one idea per sentence, active voice, verbs instead of hidden verbs, words that add nothing, doubled words, lists and tables only where they help |
| [Google developer documentation style guide](https://developers.google.com/style/highlights), its highlights and tone pages | CC BY 4.0 | Conversational without slang, no "please note", no "simply" or "easy", sentence case, code in code format, no exclamation marks |
| text-polish, an earlier skill by Robert Walter (retired) | MIT | Keeping every fact, number and promise, adding none |

## Deliberate differences

- No telegraphic mode and no intensity levels as in Caveman: full sentences stay, because the
  texts are read by people who were not in the conversation, and Caveman's own measurement shows
  little gain over a plain "answer concisely" from fragments alone.
- Texts that are kept or sent follow the same rules instead of being exempt, with the
  conventions of the place they go.
- Editing other people's texts is not part of this skill.
- The `writing` plugin also ships the rules as an output style, because a short chat answer
  rarely triggers a skill; the style applies them to every answer once it is switched on.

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
