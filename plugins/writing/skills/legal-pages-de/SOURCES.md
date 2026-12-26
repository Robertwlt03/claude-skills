<p align="center">
  <img src="../../../../assets/sketches/head-sources.svg" alt="Double Sniff: the sources behind this skill." width="100%">
</p>

# Sources

This skill is written in its own words. Claude does not load this file; it records where the
ideas come from, for anyone who wants to read further. All sources were read in December 2026.

## The law

| Source | License | What this skill draws on |
|---|---|---|
| [§ 5 DDG](https://www.gesetze-im-internet.de/ddg/__5.html) and [§ 33 DDG](https://www.gesetze-im-internet.de/ddg/__33.html), gesetze-im-internet.de | Official work, not protected by copyright (§ 5 UrhG) | The items of the Impressum, easy to find and always available, the fines, the date the DDG replaced the TMG |
| [§§ 25 and 26 TDDDG](https://www.gesetze-im-internet.de/ttdsg/__25.html) and the [EinwV](https://www.gesetze-im-internet.de/einwv/BJNR0200B0025.html) | Official work | Consent for storage and access in the visitor's device, its two exceptions, consent management services being voluntary |
| [§§ 36 and 37 VSBG](https://www.gesetze-im-internet.de/vsbg/__36.html) and [Regulation (EU) 2024/3228](https://eur-lex.europa.eu/eli/reg/2024/3228/oj/eng) | Official works; EUR-Lex reuse under Commission Decision 2011/833/EU | The statement on consumer dispute resolution and its size limit; the end of the EU dispute resolution platform and its link |
| [GDPR](https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng), Articles 6, 7, 13, 21, 28, 37 and 77, and [§ 38 BDSG](https://www.gesetze-im-internet.de/bdsg_2018/__38.html) | Official works | What a privacy policy must say, the separate notice of the right to object, the data protection officer |
| [Medienstaatsvertrag](https://www.die-medienanstalten.de/service/rechtsgrundlagen/medienstaatsvertrag/), § 18 | Official work | Name and address for every non-private site, the person responsible for editorial content |
| [Implementing decision on the EU-US Data Privacy Framework](https://eur-lex.europa.eu/eli/dec_impl/2023/1795/oj/eng) and the [appeal C-703/25 P](https://eur-lex.europa.eu/eli/C/2025/6610/oj/eng) | Official works | Transfers to certified US companies and the pending appeal |
| [BFSG](https://www.gesetze-im-internet.de/bfsg/) and the European Parliament's [legislative train on the Digital Omnibus](https://www.europarl.europa.eu/legislative-train/spotlight-JD26/file-digital-package) | Official works | The accessibility information for shops, and the cookie proposal that is not law yet |
| [DSK guidance for providers of digital services](https://www.datenschutzkonferenz-online.de/orientierungshilfen.html) (OH Digitale Dienste, version 1.2, November 2024) | Official guidance, ideas only | Nothing before consent, reject as easy as accept, purposes named, withdrawal as easy as consent |
| Guidelines on transparency under the GDPR (WP260 rev.01, endorsed by the EDPB) | Official guidance, ideas only | Plain language, concrete purposes, no vague "may" |
| [§ 356a BGB](https://www.gesetze-im-internet.de/bgb/__356a.html) | Official work | The withdrawal button for online contracts since June 2026 |

## Skills and templates

| Source | License | What this skill draws on |
|---|---|---|
| privacy-check, an earlier skill by Robert Walter (retired) | MIT | Typed placeholders that can be searched, the classes of personal data, "not legal advice" as a ground rule |
| [legal-impressum](https://github.com/dirnbauer/typo3-skills/tree/main/skills/legal-impressum) in dirnbauer/typo3-skills | CC BY-SA 4.0 (skill text), ideas only | Never inventing register numbers or VAT IDs, notes on replaced laws (TMG, the closed dispute platform), material per jurisdiction loaded only when needed |
| [impressum-pflicht-und-pruefung](https://github.com/ThomasMoreAI/legal-skills-open) in ThomasMoreAI/legal-skills-open | Apache-2.0 | Asking for legal form, editorial content, chamber and register before drafting; the privacy policy as its own page |
| [legal plugin](https://github.com/anthropics/knowledge-work-plugins/tree/main/legal) in anthropics/knowledge-work-plugins | Apache-2.0 | "No legal advice" near the top, a fixed report that ends with what needs further review, unknown instead of guessed |
| legal-audit, in a collection of skills on German law by [waldo-van-der-code](https://github.com/waldo-van-der-code) | MIT | Searching the site's code for third-party services so the policy covers only what is used |
| [cookie-banner](https://github.com/Argimlas/skills) in Argimlas/skills | MIT | Sorting storage into strictly necessary and needing consent |
| [basecamp/policies](https://github.com/basecamp/policies) | CC BY 4.0 | Plain headings, one part per kind of data |

## Read, not used

| Source | License | Why not |
|---|---|---|
| privacy-notice-generator in lawve-ai/awesome-legal-skills | Unclear (the repository says CC BY-NC-ND 4.0, the skill AGPL-3.0) | The license is unclear, so nothing is taken from it |
| Automattic/legalmattic | CC BY-SA 4.0 | Written for US and global services, not German pages |
| julianhandl/dsgvo-generator-at-de, epiphyt/impressum | GPL-3.0, GPL-2.0 | Code generators, last changed before the DDG (the first); ideas covered by the sources above |
| Commercial generators (eRecht24, Datenschutz-Generator) | Proprietary | Their terms allow no reuse |

## Deliberate differences

- No full template to copy: the pages are written from the facts and the code each time, so no
  clause appears for a service the site does not use.
- No questions before drafting by default: gaps become typed placeholders and the report lists
  them, so the user gets a draft at once and fills in what is missing.
- No disclaimer on links and content in the Impressum, unlike most generators.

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
