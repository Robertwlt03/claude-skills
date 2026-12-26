<p align="center">
  <img src="assets/sketches/head-contributing.svg" alt="Double Sniff contributing guide: how a change gets in." width="100%">
</p>

Thank you for helping. A typo, a better example or a whole new skill: every size of change is welcome.

## From idea to merge

<p align="center">
  <img src="assets/sketches/contribute.svg" alt="The way of a change: 1, issue, agree on the idea first. 2, branch from main. 3, commits in small steps. 4, pull request, merged once the checks are green." width="100%">
</p>

1. **Issue first** for anything bigger than a small fix, so nobody builds something that is not wanted.
2. **A branch from `main`**, named after the kind of change: `feat/short-topic`, `fix/short-topic`, `docs/short-topic`.
3. **Commits** in [Conventional Commits](https://www.conventionalcommits.org): a kind, maybe a part in brackets,
   then what changed, such as `fix(lean-code): keep the check for empty input`.
4. **A pull request** that fills in the template. It is merged as one squashed commit once the checks are green.

## Run the checks

The pull request runs the same ones:

```bash
pip install git+https://github.com/Robertwlt03/check-pipeline@v0.1.0
```

```bash
check-pipeline
```

## A new or changed skill

- It ends by checking its own result and says what it could not check. That is the second sniff.
- Its description says when to use it, what it does and what it is not for.
- It never commits, pushes, sends or publishes anything unless its user asks.
- It works on its own, without another skill, and names its sources in `SOURCES.md`.
- It comes with test cases, tried with and without the skill. The pull request says how that went.

[CLAUDE.md](CLAUDE.md) has all the rules, for people and for Claude.

## What every change keeps

- American English in texts, code and commits.
- A line in [CHANGELOG.md](CHANGELOG.md) for anything a user notices.
- No passwords, tokens or private data, not even in a test.

## Bugs, ideas and trouble

Open an issue for a bug or an idea. A security problem never goes into an issue; see [SECURITY.md](SECURITY.md).
We treat each other as the [code of conduct](CODE_OF_CONDUCT.md) describes.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/sketches/footer-dark.svg">
  <img src="assets/sketches/footer-light.svg" alt="Double Sniff. Copyright 2026 Robert Walter. Free and open source, AGPL-3.0-or-later. Not affiliated with Anthropic." width="100%">
</picture>

<p align="center"><sub>
  <a href="README.md">Overview</a> ·
  <a href="CONTRIBUTING.md">Contributing</a> ·
  <a href="SECURITY.md">Security</a> ·
  <a href="CODE_OF_CONDUCT.md">Code of conduct</a> ·
  <a href="CHANGELOG.md">Changelog</a> ·
  <a href="LICENSE">License</a>
</sub></p>
