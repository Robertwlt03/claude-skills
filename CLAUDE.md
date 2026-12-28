<p align="center">
  <img src="assets/sketches/head-rules.svg" alt="Double Sniff house rules: what every skill here keeps to." width="100%">
</p>

## Toolchain

- Markdown and JSON: skills, their plugins and the marketplace Claude Code reads.
- Python 3.13 or newer only for `scripts/check_skills.py`, a step of check-pipeline.
- Lines at most 100 characters (`.editorconfig`); a skill's description may run longer.

## Commands

- All checks, as CI runs them: `check-pipeline` (check-pipeline.toml)
- Claude Code's own validation: `claude plugin validate .` and `claude plugin validate plugins/<plugin>`
- Try a skill before publishing: `claude plugin marketplace add ./` in a test session

## Hard rules

- English everywhere; a skill reports in the user's language.
- One skill at a time, built and tried together with Robert before it lands.
- A skill's folder name, its `name` and the README's table agree; its description says what it
  does, when to use it, and what it is not for.
- Every skill ends by checking its own result and says what it could not check. That is what the
  name Double Sniff promises; a skill without such a step does not land.
- A skill never commits, pushes, sends or publishes unless its user asks; it says so in its rules.
- A skill is self-contained: no references to other skills or plugins, whose wording can change;
  what it needs from them it says in its own words, in its `references/`.
- A skill is tested against a clean baseline with `claude plugin eval`: every run is isolated
  from anyone's own settings, CLAUDE.md files, plugins and MCP servers, and each case also runs
  without the plugin.
- Nothing internal: no company links, names of private documents or people beyond Robert.
- A skill names the sources of its ideas, with their licenses, in its `SOURCES.md`.

## Where things go

- Marketplace: `.claude-plugin/marketplace.json`; plugin manifests: `plugins/<plugin>/.claude-plugin/`
- Skills: `plugins/<plugin>/skills/<skill>/SKILL.md`, longer material in its `references/`, its
  sources in `SOURCES.md` (for people; Claude never loads it)
- Graphics: the logo and header in `assets/`, the pen drawings on paper in `assets/sketches/`; never
  replace them with generated banners
- A new drawing keeps the style: dotted paper `#FFFDF4`, ink `#16130F`, lime `#D8F24A` for the main
  point, coral `#FF6B57` for one accent, lettering in Patrick Hand (SIL OFL) as outlines, one claim
  per picture, and everything it says in the `alt` text too
- Real results of a skill, never mocked up, in `assets/examples/`; the caption says how they came about
- The picture people see when they share the link: `assets/social-preview.png`, uploaded by hand under
  Settings, Social preview
- The dog is always the logo's: same face, eyes open, tongue out. The glint in its eyes has the
  color of what is behind it
- Files Claude loads (`SKILL.md`, `references/`) stay free of pictures: they cost tokens and help
  nobody there

## Before every commit

Run `check-pipeline` and `claude plugin validate`, add a line to `CHANGELOG.md` for anything a
user notices, and raise the plugin's `version` in its `plugin.json` with it.

## Git

- Commit messages follow Conventional Commits (`feat:`, `fix:`, `docs:` …).
- A release is a tag `vX.Y.Z` that matches `CHANGELOG.md` and the plugin versions.

<p align="center">
  <img src="assets/sketches/footer.svg" alt="Double Sniff. Copyright 2026 Robert Walter. Free and open source, AGPL-3.0-or-later. Not affiliated with Anthropic." width="100%">
</p>

<p align="center"><sub>
  <a href="README.md">Overview</a> ·
  <a href="CONTRIBUTING.md">Contributing</a> ·
  <a href="SECURITY.md">Security</a> ·
  <a href="CODE_OF_CONDUCT.md">Code of conduct</a> ·
  <a href="CHANGELOG.md">Changelog</a> ·
  <a href="LICENSE">License</a>
</sub></p>
