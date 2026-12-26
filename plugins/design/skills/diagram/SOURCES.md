<p align="center">
  <img src="../../../../assets/sketches/head-sources.svg" alt="Double Sniff: the sources behind this skill." width="100%">
</p>

# Sources

This skill is written in its own words; its template and color values are its own. Claude does
not load this file; it records where the ideas come from, for anyone who wants to read further.
All sources were read in December 2026.

| Source | License | What this skill draws on |
|---|---|---|
| The built-in artifact-diagramming skill of the Claude app (Anthropic) | Anthropic's terms, ideas only | Draw only when a picture beats a sentence; the mechanism rather than its name; comparisons that show the difference; labeled arrows; inline SVG sized by viewBox, themed with `currentColor`, with marker arrowheads, a grid, short labels, a figure with caption and `role="img"`, and nothing external inside |
| [Mermaid](https://mermaid.js.org) documentation (syntax, theming, accessibility) | MIT | Diagram types, theme precedence and why a fixed theme overrides the host, `accTitle` and `accDescr`, reserved words, and that unknown words break a diagram while misspelled settings are ignored |
| [C4 model](https://c4model.com) notation by Simon Brown | CC BY 4.0 | Levels of an architecture diagram, a title with type and scope, elements with name and job, one-way arrows labeled with intent and protocol, a key for every encoding |
| [GitHub Docs](https://docs.github.com), creating diagrams and theme-specific images | CC BY 4.0 | Mermaid blocks in Markdown, the `info` block that shows the version, and `<picture>` with `prefers-color-scheme` for images per theme |
| [Accessible Mermaid charts in GitHub Markdown](https://pulibrary.github.io/2023-03-29-accessible-mermaid), Princeton University Library (2023) | No license stated (site and repository checked); ideas only | GitHub adapts Mermaid to dark mode only while no theme is set |
| MDN Web Docs, [SVG in HTML](https://developer.mozilla.org/en-US/docs/Web/SVG/Guides/SVG_in_HTML) and [SVG as an image](https://developer.mozilla.org/en-US/docs/Web/SVG/Guides/SVG_as_an_image) | CC BY-SA 2.5, by Mozilla Contributors | `role="img"` with an accessible name, and that an SVG shown as an image runs no script, loads nothing external and does not see the page's styles |
| [WCAG 2.2](https://www.w3.org/TR/WCAG22/), contrast ratio | W3C | 3:1 for graphical marks, 4.5:1 for text, used to pick the accent colors |
| softaworks/agent-toolkit, [mermaid-diagrams](https://github.com/softaworks/agent-toolkit) skill | MIT | Read for comparison: one concept per diagram, splitting large ones, escaping special characters |
| Cocoon-AI, [architecture-diagram-generator](https://github.com/Cocoon-AI/architecture-diagram-generator) | MIT | Read for comparison: shared marker arrowheads, dashed boundaries for groups |
| [diagram-design](https://github.com/cathrynlavery/diagram-design) | MIT | Looking at the rendered picture and measuring overlaps |

## Deliberate differences

- One medium per place of reading, with Mermaid as the default for Markdown and hand-written SVG
  for pages; no diagram library at run time.
- No fixed color per component type, unlike the architecture generator above; one accent at most,
  computed to read on both grounds, and ink from the page.
- Concrete sizes instead of judgment: text room per character, a minimum rendered text size on a
  phone, and accents with their measured contrast.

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
