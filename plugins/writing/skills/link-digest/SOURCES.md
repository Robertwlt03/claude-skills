<p align="center">
  <img src="../../../../assets/sketches/head-sources.svg" alt="Double Sniff: the sources behind this skill." width="100%">
</p>

# Sources

This skill is written in its own words. Claude does not load this file; it records where the
ideas come from, for anyone who wants to read further. All sources were read in December 2026.

| Source | License | What this skill draws on |
|---|---|---|
| [digest](https://github.com/anthropics/knowledge-work-plugins/tree/main/enterprise-search/skills/digest) in Anthropic's knowledge-work-plugins | Apache-2.0 | Grouping by topic instead of by where an item came from; a line that says what was scanned; never failing silently on a source that could not be reached |
| [knowledge-synthesis](https://github.com/anthropics/knowledge-work-plugins/tree/main/enterprise-search/skills/knowledge-synthesis) in the same repository | Apache-2.0 | Merging duplicates while keeping every source; not merging items that share a topic but differ; every statement traceable to its source |
| [source-management](https://github.com/anthropics/knowledge-work-plugins/tree/main/enterprise-search/skills/source-management) in the same repository | Apache-2.0 | After a rate limit, carrying on with the other items and trying again at the end |
| [internal-comms](https://github.com/anthropics/skills/tree/main/skills/internal-comms), its newsletter example, in Anthropic's skills | Apache-2.0 | One or two sentences per item, each with its link, in a few groups |
| [Fabric](https://github.com/danielmiessler/fabric) by Daniel Miessler, the patterns `create_newsletter_entry`, `create_micro_summary` and `label_and_rate` | MIT | Leading with the page's main fact in a calm, outside voice without promotional words; hard length limits per item; not starting items the same way; labels from a fixed list |
| [Readability](https://github.com/mozilla/readability) by Mozilla | Apache-2.0 | Reading the main text, not menus and related posts; treating a page with too little text as unreadable instead of summarizing its boilerplate |
| [ClearURLs Rules](https://github.com/ClearURLs/Rules) | LGPL-3.0 | The idea of stripping tracking parameters and unwrapping redirect links before comparing addresses; the short list here is written anew, not copied |
| [Netscape Bookmark File Format](https://learn.microsoft.com/en-us/previous-versions/windows/internet-explorer/ie-developer/platform-apis/aa753582(v=vs.85)), Microsoft documentation | Cited, not copied | How a bookmarks export marks folders, links and dates |
| [RFC 3986](https://www.rfc-editor.org/rfc/rfc3986), section 6, and [RFC 6596](https://www.rfc-editor.org/rfc/rfc6596) | IETF Trust, citation permitted | Normalizing addresses before comparing them; the canonical link of a page |
| [RFC 9110](https://www.rfc-editor.org/rfc/rfc9110), section 15, [RFC 6585](https://www.rfc-editor.org/rfc/rfc6585) and [RFC 7725](https://www.rfc-editor.org/rfc/rfc7725) | IETF Trust, citation permitted | What the status codes 401, 402, 403, 404, 410, 429 and 451 mean |
| [Paywalled content](https://developers.google.com/search/docs/appearance/structured-data/paywalled-content), Google Search documentation | Cited, not copied | `isAccessibleForFree: false` as a marker of a paywall |

## Deliberate differences

- No connectors, time windows or mentions of the user: the input is the links the user gives.
- No ratings, scores, tiers or popularity, because the skill has no data for them and would have
  to make them up.
- No links to tools, companies or accounts that a page mentions but does not link, because they
  would be guesses.
- No first-person newsletter voice: the digest is for the user, not for publishing.
- No archive copies or the user's cookies to get past a failed link unless the user asks: the
  link is labeled instead.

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
