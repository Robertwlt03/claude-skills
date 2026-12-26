<p align="center">
  <img src="../../../../assets/sketches/head-sources.svg" alt="Double Sniff: the sources behind this skill." width="100%">
</p>

# Sources

This skill is written in its own words. Claude does not load this file; it records where the
ideas come from, for anyone who wants to read further. All sources were read in November and
December 2026.

| Source | License | What this skill draws on |
|---|---|---|
| [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | MIT | The order of the checks by impact, many single checks for accessibility, touch, layout, forms and navigation (among them `dvh`, toast timing, required and optional marks, a z-index scale), and the idea of notes per stack (its stack guidelines, version 2.15.0) |
| Official docs of Svelte, Vue, React Native, Flutter, Jetpack Compose, Angular CDK and SwiftUI | – | The API names in the stack notes, checked against each project's docs in November 2026 |
| [impeccable](https://github.com/pbakaus/impeccable), its polish, audit, harden, clarify, operate, typeset and animate guides | Apache-2.0 | Polish as refinement, not redesign; fixing at the narrowest level; P0 to P3 priorities; checking the rendered result; zoom and reflow, high contrast mode, clipped popovers, interrupted gestures, offline and permission states, kinds of empty state, plurals, nested radii, hover that moves a child, reading the final diff |
| [Emil Kowalski's skills](https://github.com/emilkowalski/skills), emil-design-eng | MIT | When to animate, easing curves, durations, press feedback, origin-aware popovers, reduced motion; the before, after and why table |
| [Web Interface Guidelines](https://github.com/vercel-labs/web-interface-guidelines) by Vercel, its command and AGENTS rule sets | MIT | Focus, forms, paste, ellipsis, tabular numbers, `translate="no"`, touch and hover details; `color-scheme` and `theme-color`, `inputmode` and spellcheck, Enter and input-method composition, `overscroll-behavior`, `scroll-margin-top`, skeletons, titles per view |
| [WCAG 2.2](https://www.w3.org/TR/WCAG22/) | W3C | Contrast ratios and how to compute them, target size, focus not obscured, resize text, reflow, label in name |
| accessibility-audit, an earlier skill by Robert Walter (retired) | MIT | Measuring contrast from computed colors and quoting both colors with the ratio |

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
