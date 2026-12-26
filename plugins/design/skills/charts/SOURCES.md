<p align="center">
  <img src="../../../../assets/sketches/head-sources.svg" alt="Double Sniff: the sources behind this skill." width="100%">
</p>

# Sources

This skill is written in its own words, and its palette and check script are its own. Claude does
not load this file; it records where the ideas come from, for anyone who wants to read further.
All sources were read in December 2026.

| Source | License | What this skill draws on |
|---|---|---|
| The built-in dataviz skill of the Claude app (Anthropic) | Anthropic's terms, ideas only | The procedure (form, then color, then a computed check), the color jobs, the checks and their limits (lightness band, chroma floor, separation of 8 and 6 for color-blind readers, 15 for normal vision, 3:1 contrast, ordinal steps), the series ladder, mark sizes, labels, figures, interaction, and the list of mistakes |
| [Oklab](https://bottosson.github.io/posts/oklab/) by B. Ottosson (2020) | Public description of the method | The color space and its conversion, used in the check script and to compute the palette |
| Machado, Oliveira and Fernandes, "A Physiologically-based Model for Simulation of Color Vision Deficiency", IEEE TVCG 15(6), 2009 | Published research | The simulation matrices for protanopia, deuteranopia and tritanopia at full severity |
| [WCAG 2.2](https://www.w3.org/TR/WCAG22/), contrast ratio | W3C | Relative luminance and the contrast ratio, 3:1 for marks and 4.5:1 for text |

## Deliberate differences

- An own default palette, computed in OKLCH for this skill and checked in both modes; its
  closest neighbors are further apart than the separation limit requires, and only two light
  colors fall below 3:1.
- One check script in JavaScript that runs both in Node and inside the chart's page; no APCA,
  because the WCAG ratio is what the checks use.
- Touch and empty states are named in the interaction rules.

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
