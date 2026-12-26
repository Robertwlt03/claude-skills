<p align="center">
  <img src="../../../../assets/sketches/head-sources.svg" alt="Double Sniff: the sources behind this skill." width="100%">
</p>

# Sources

This skill is written in its own words; its deck template and check script are its own. Claude
does not load this file; it records where the ideas come from, for anyone who wants to read
further. All sources were read in December 2026.

| Source | License | What this skill draws on |
|---|---|---|
| Michael Alley, the assertion-evidence approach ([Penn State](https://writing.engr.psu.edu/research.html), *The Craft of Scientific Presentations*) | Published method and book; ideas only | Slide titles as full sentences that state the claim, at most two lines, with visual evidence under them instead of bullets |
| Barbara Minto, *The Pyramid Principle* | Book; ideas only | The answer first for an audience that decides, a few grouped reasons under it, and the situation, complication and resolution order for an audience that needs the context first |
| Nancy Duarte, *Resonate* and *slide:ology* | Books; ideas only | Starting from the audience and what should change for them, one main idea per talk, and the slide as something glanced at while the speaker talks |
| The built-in pptx skill of the Claude app (Anthropic) | Apache 2.0, per its LICENSE.txt; ideas only | One message per slide, the pyramid as a common shape, matching the deck to a live talk or a pre-read, about 1.5 to 2 minutes per slide, notes in the notes field and never on the slide |
| [frontend-slides](https://github.com/zarazhangrui/frontend-slides) by Zara Zhang | MIT | A fixed 16:9 stage scaled as a whole, never reflowed; checking every slide at 1280 × 720 and on a phone for overflow; never putting the brief's own words on a slide |
| [keynot](https://github.com/shawnzam/keynot) by shawnzam | MIT | Read for comparison: a single-file deck with keyboard navigation and a print block for one slide per PDF page; one job per slide |
| [reveal.js](https://revealjs.com) speaker notes | MIT | `<aside class="notes">` as the place for a slide's notes |
| MDN Web Docs, [container queries](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_containment/Container_queries) | CC BY-SA 2.5, by Mozilla Contributors | Container units, so the slide's type scales with the slide instead of the window |
| [WCAG 2.2](https://www.w3.org/TR/WCAG22/), contrast and non-text content | W3C | 4.5:1 for text, 3:1 for chart marks, alt text and accessible names for charts |

The speaking pace of about 130 words per minute and the fifth of the slot left free are common
rules of thumb for talks, not taken from one source.

## Deliberate differences

- The storyline comes before any design: no style presets, palettes or motifs to pick, unlike
  the pptx skill and frontend-slides; one quiet layout whose tokens a brand or a dark room changes.
- A script reads the finished deck back (titles in order, words per slide, notes, alt text, time
  against the slot) and an in-page check finds overflow, instead of judging length by eye.
- Missing data shows as a visible placeholder and in the report; nothing is estimated to fill
  a chart.
- No animations, no deployment to a hosting service, no export step beyond the browser's print.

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
