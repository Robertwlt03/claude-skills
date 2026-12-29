# House rules of Double Sniff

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
- Graphics: the logo and the banner in `assets/`, all other drawings in `assets/sketches/`; never
  replace them with generated pictures
- A new drawing keeps the banner's style: flat shapes, even ink lines without wobble (`#16130F`),
  white, lime `#D8F24A` for the main point, coral `#FF6B57` for one accent, lettering in JetBrains
  Mono (SIL OFL) as outlines, one claim per picture, not too symmetrical, and everything it says in
  the `alt` text too
- Pages for people open with their picture from `assets/sketches/head-*.svg` and a real `#` title,
  say the most important thing first, and end with the footer. This file has no pictures, because
  Claude loads it in every session
- The README shows checked code first and design later. At most two memes, drawn here, never
  someone else's picture. What is long belongs in `docs/`: `scope.md`, `results.md`,
  `example-review.md`
- Every number in the README has its row in `docs/results.md`, with model and number of runs, and
  bad results stay in. A job a new skill covers changes its row in `docs/scope.md`
- What a script or a skill can do to someone's machine stands in `SECURITY.md`; a new script or a
  new outside tool gets its row there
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
- A release is a tag `vX.Y.Z` that matches `CHANGELOG.md`. Each plugin counts its own version.
- A release whose users have to do something opens with "Before you update".
