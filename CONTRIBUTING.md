<p align="center">
  <img src="assets/sketches/head-contributing.svg" alt="Double Sniff contributing guide: how a change gets in." width="100%">
</p>

# Contributing

Thank you for helping. What I ask for depends on how big your change is.

## How big is your change?

| Change | What I ask for |
|---|---|
| A typo or a clearer example | A pull request. No issue, no test run |
| A fix to a skill | A pull request with one test case that shows the problem |
| A new skill | An issue first. New skills are built and tried together with the maintainer, one at a time |

A test run costs money, because it uses Claude. You do not have to pay for it: write "please run the tests" in the pull
request, and the maintainer runs them.

## Prove a skill wrong

The most useful thing you can send is a task where plain Claude does better than one of my skills. Open an issue with the
request you typed, the skill, the model and both answers. Leave out private data. If it holds up, it goes into the
[results](docs/results.md).

These skills have no stored test result yet, so a first report counts the most: `code-cleanup`, `ui-polish`, `brand-kit`,
`image-prompts`, `explainer-video`, `social-carousel`, `link-digest`, `game-feel`, `roblox-starter`,
`game-slice`, `level-design`, `game-model`, `game-animation`, `game-ui`, `roblox-check`,
`game-setup`, `game-project`, `game-assets`, `game-playtest`, `game-launch` and `game-effects`.

## Send a pull request

1. Branch from `main`, named after the kind of change: `feat/short-topic`, `fix/short-topic`, `docs/short-topic`.
2. Write commits as [Conventional Commits](https://www.conventionalcommits.org), such as
   `fix(lean-code): keep the check for empty input`.
3. Run the checks below and fill in the template.

## Run the checks

You need Python 3.13 or newer. The pull request runs the first check again.

```bash
pip install git+https://github.com/Robertwlt03/check-pipeline@v0.1.0
```

```bash
check-pipeline
```

```bash
claude plugin validate .
```

## Test a skill

A test case is a folder in the skill's `evals/`: a request, the files it needs, and what must be true at the end. This runs
one case with and without the skill, once each:

```bash
claude plugin eval plugins/workflow --case finished-feature-before-commit --runs 1 \
  --no-publish --max-cost-usd 5 --scaffold --allow-tools Bash Write Edit
```

`--scaffold` runs the case's own setup script on your computer, so use it only for cases you have read. My short reviews
cost about $0.50 a run, full ones up to $2.40.

## What every skill keeps to

- It ends by checking its own result and says what it could not check. That is the second look.
- Its description says when to use it, what it does and what it is not for.
- It never commits, pushes, sends or publishes anything unless its user asks.
- It works on its own, without another skill, and names its sources in `SOURCES.md`.

And every change: American English, a line in [CHANGELOG.md](CHANGELOG.md) for anything a user notices, and no passwords,
tokens or private data, not even in a test. [CLAUDE.md](CLAUDE.md) has all the rules, for people and for Claude.

## Bugs, ideas and trouble

Open an issue for a bug or an idea. A security problem never goes into an issue; see [SECURITY.md](SECURITY.md).
Please treat each other as the [code of conduct](CODE_OF_CONDUCT.md) describes.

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
