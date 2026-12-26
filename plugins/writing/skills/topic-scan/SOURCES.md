<p align="center">
  <img src="../../../../assets/sketches/head-sources.svg" alt="Double Sniff: the sources behind this skill." width="100%">
</p>

# Sources

This skill is written in its own words. Claude does not load this file; it records where the
ideas come from, for anyone who wants to read further. All sources were read in December 2026.

| Source | License | What this skill draws on |
|---|---|---|
| competitor-research, an earlier skill by Robert Walter (retired) | MIT | Fixing the competitor list before research; home, pricing and product page per competitor; the default dimensions; a dated source for every claim; primary sources for prices; *unconfirmed* and *may be outdated* marks; "not found" instead of invented numbers; public information only; the closing count of claims, sources and unconfirmed ones |
| feedback-analysis, an earlier skill by Robert Walter (retired) | MIT | Counting review themes with code over every item instead of an impression, a stated base, themes that add up to it, short quotes in the original language with personal data removed |
| The built-in deep-research skill of the Claude app, with its researcher and report-writer notes (Anthropic) | Anthropic's terms, ideas only | Short varied queries; opening pages rather than citing snippets; stopping when new pages repeat old ones; speculation versus confirmed fact; contradictions noted, not silently resolved; gaps as a finding; answer first; no claim without a source in the final text |
| [competitor-profiling](https://github.com/coreyhaines31/marketingskills/tree/main/skills/competitor-profiling) in marketingskills by Corey Haines | MIT | Observed, inferred and implication kept apart; "not observed" is not "absent"; no stated motives; dated snapshots; pages as untrusted input with embedded instructions reported |
| [customer-research](https://github.com/coreyhaines31/marketingskills/tree/main/skills/customer-research) in marketingskills by Corey Haines | MIT | The bias of reviewers and support forums; weighting recent sources |
| [competitive-brief](https://github.com/anthropics/knowledge-work-plugins/tree/main/marketing/skills/competitive-brief) in Anthropic's knowledge-work-plugins | Apache-2.0 | Primary and secondary source groups for competitors; job postings as a signal; the date of the research on the brief |
| [competitive-intelligence](https://github.com/anthropics/knowledge-work-plugins/tree/main/sales/skills/competitive-intelligence) in Anthropic's knowledge-work-plugins | Apache-2.0 | Separating facts from interpretation; stating sample sizes before conclusions; third-party text as data, never instructions |
| [deep-research](https://github.com/199-biotechnologies/claude-deep-research-skill) by 199 Biotechnologies | MIT (stated in its README) | Claim-level checking before delivery; independence of sources rather than their count; assumptions stated up front |
| [ECC](https://github.com/affaan-m/ECC) by Affaan Mustafa: market-research | MIT | Searching for the case against the answer |

## Deliberate differences

- A brief of one or two screens with the answer first, not a long narrative report: the reader
  has a decision to make. No sub-agents, report folders, HTML or PDF output.
- No battlecards, objection handling, messaging matrices or content-gap audits; those are for
  sales and marketing work that follows a scan.
- No connectors, CRM data, scraping or SEO services: web search, page reading and the user's own
  files only.
- Facts, figures, estimates and opinions as four labels instead of a confidence scale, because a
  label says what kind of claim it is, and a scale invites guessing.
- Reviews are counted only when the scan reads many; theme rules from the retired
  feedback-analysis skill are kept short and focused on competitors' reviews.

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
