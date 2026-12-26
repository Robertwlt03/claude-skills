<p align="center">
  <img src="../../../../assets/sketches/head-sources.svg" alt="Double Sniff: the sources behind this skill." width="100%">
</p>

# Sources

This skill is written in its own words. Claude does not load this file; it records where the
ideas come from, for anyone who wants to read further. All sources were read in December 2026.

## Official guidance

| Source | License | What this skill draws on |
|---|---|---|
| [Local business structured data](https://developers.google.com/search/docs/appearance/structured-data/local-business), Google Search Central | CC BY 4.0 (text), ideas only | Required `name` and `address`, the recommended properties, the forms of `openingHoursSpecification` for closed days, past midnight, around the clock and dated exceptions |
| [General structured data guidelines](https://developers.google.com/search/docs/appearance/structured-data/sd-policies) and [review snippets](https://developers.google.com/search/docs/appearance/structured-data/review-snippet), with the [2019 note on self-serving reviews](https://developers.google.com/search/blog/2019/09/making-review-rich-results-more-helpful) | CC BY 4.0, ideas only | Markup only for what the page shows; no ratings a business gives itself |
| [Title links](https://developers.google.com/search/docs/appearance/title-link), [snippets](https://developers.google.com/search/docs/appearance/snippet) and the [Search Central updates](https://developers.google.com/search/updates) | CC BY 4.0, ideas only | Title and description from the page's facts; the FAQ rich result dropped in 2026 |
| [Business Profile guidelines](https://support.google.com/business/answer/3038177) | Google's terms, ideas only | The real-world name without keywords, a precise address, a direct phone line, special hours for holidays |
| [schema.org](https://schema.org/LocalBusiness), release 30.1, and its [notes on medical types](https://schema.org/docs/meddocs.html) | CC BY-SA 3.0, ideas only | The subtypes of `LocalBusiness`, `PostalAddress`, `GeoCoordinates`, `OpeningHoursSpecification`, the properties of restaurants, practices and clubs |
| [WCAG 2.2](https://www.w3.org/TR/WCAG22/) with the Understanding pages for [target size](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) and [consistent help](https://www.w3.org/WAI/WCAG22/Understanding/consistent-help.html), and technique [H64](https://www.w3.org/WAI/WCAG22/Techniques/html/H64) | W3C Document License | The AA criteria in `references/page.md`, the contrast formula, the title of a map frame |
| [Regional Court of Munich I, 3 O 17493/20](https://www.gesetze-bayern.de/Content/Document/Y-300-Z-BECKRS-B-2022-N-612), 20 January 2022 | Official decision, not protected by copyright | No fonts loaded from a font service |
| [Munich chamber of commerce (IHK) on data protection for websites](https://www.ihk-muenchen.de/ratgeber/recht/datenschutz/eu-datenschutz-grundverordnung/datenschutz-bei-webseiten/) and [Dr. Datenschutz on embedding maps](https://www.dr-datenschutz.de/wie-kann-google-maps-dsgvo-konform-eingebunden-werden/) | All rights reserved, ideas only | External fonts and maps need consent; a link or click-to-load instead of an embedded map |

## Skills and checklists

| Source | License | What this skill draws on |
|---|---|---|
| accessibility-audit, an earlier skill by Robert Walter (retired) | MIT | The WCAG 2.2 AA list, the contrast formula, target size, focus not hidden behind sticky headers, reflow at 320 px |
| design-tokens, an earlier skill by Robert Walter (retired) | MIT | Few colors as tokens, spacing on a 4 px base, colors from what the project already uses |
| [frontend-design](https://github.com/anthropics/skills/tree/main/skills/frontend-design) in anthropics/skills | Apache-2.0 | A look from the subject's own world and the marks of a generated page to avoid |
| [local-schema](https://github.com/garrettjsmith/localseoskills) in garrettjsmith/localseoskills | MIT | Markup that matches the business profile, one `@id` per location, service-area businesses without `address`; its template's self-made rating is the counter-example |
| [seo-local](https://github.com/AgriciDaniel/claude-seo) in AgriciDaniel/claude-seo | MIT | Storefront and service-area businesses told apart; name, address and phone visible and equal to the markup |
| [seo-local-business](https://github.com/jezweb/claude-skills) in jezweb/claude-skills | MIT | Collecting the facts before writing the head tags and the JSON-LD |
| [Front-End Checklist](https://github.com/thedaviddias/Front-End-Checklist) | MIT | The address in the markup equals the address on the page |
| [schema](https://github.com/coreyhaines31/marketingskills) in coreyhaines31/marketingskills | MIT | Checking which markup Google still uses before adding it |

## Read, not used

| Source | License | Why not |
|---|---|---|
| awesome-claude-skills lists (ComposioHQ, travisvn) | No license | Lists only; no skill for local businesses in them |
| Website builders and theme templates | Proprietary | Their terms allow no reuse, and they load fonts, maps and tracking by default |

## Deliberate differences

- No rating or review markup at all, unlike several local SEO templates.
- A missing fact stays out of the markup instead of being filled with an example value.
- A directions link instead of an embedded map, and system fonts instead of a font service, so
  the page needs no consent banner unless the owner adds something that does.
- A small script checks that the markup and the visible text agree, instead of trusting a
  checklist.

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
