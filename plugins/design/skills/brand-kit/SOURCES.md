<p align="center">
  <img src="../../../../assets/sketches/head-sources.svg" alt="Double Sniff: the sources behind this skill." width="100%">
</p>

# Sources

This skill is written in its own words, and its script is its own. Claude does not load this
file; it records where the ideas come from, for anyone who wants to read further. All sources
were read in December 2026.

| Source | License | What this skill draws on |
|---|---|---|
| `color-palette` and `design-tokens`, two retired skills by Robert Walter | MIT | Ramps of eleven steps in OKLCH with calmer ends, neutrals in the brand's hue, semantic ramps, dark mode as other steps, the role names, the contrast pairs and their floors, fixing a pair by moving a step, and taking colors from a project (sources, near-duplicates, most used wins) |
| [Design Tokens Format Module 2025.10](https://www.designtokens.org/tr/2025.10/format/), [Color Module](https://www.designtokens.org/tr/2025.10/color/) and [Resolver Module](https://www.designtokens.org/tr/2025.10/resolver/), W3C Design Tokens Community Group | W3C Community Final Specification Agreement | The token file: `$value`, `$type`, `$description`, groups, references in braces, the color object with `colorSpace`, `components` and `hex`, naming rules, and themes as resolver contexts |
| [Oklab](https://bottosson.github.io/posts/oklab/) by B. Ottosson (2020) | Public description of the method | The color space and its conversion both ways, used to build the ramps |
| [WCAG 2.2](https://www.w3.org/TR/WCAG22/), contrast ratio, non-text contrast | W3C | Relative luminance, the ratio, 4.5:1 for text and 3:1 for large text and controls |
| [brand-guidelines](https://github.com/anthropics/skills/tree/main/skills/brand-guidelines) and [theme-factory](https://github.com/anthropics/skills/tree/main/skills/theme-factory) (Anthropic) | Apache-2.0 | Colors and faces named by role, a heading face and a body face with fallbacks, contrast kept when a theme is applied; none of their values |
| [Mailchimp Content Style Guide](https://styleguide.mailchimp.com/voice-and-tone/), voice and tone | CC BY-NC 4.0, ideas only | That voice stays the same while tone changes with the situation |

## Deliberate differences

- One script builds the ramps, checks every pair in both themes and writes the CSS only when all
  pass, so the CSS can never disagree with the token file.
- The brand color is never changed; a failing role moves to another step instead.
- One token file with both themes as groups; the split into resolver files is described for
  tools that need it, not done by default.
- Logo rules (clear space measured in the logo itself, smallest size, backgrounds, never) are
  general practice written for this skill; no logo guideline of another brand is copied, and
  the skill never draws a logo.
- No spacing, radius or shadow tokens: the kit stays at what a brand needs everywhere.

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
