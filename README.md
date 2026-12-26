<p align="center">
  <img src="assets/header.svg" alt="Double Sniff. Claude skills that check their own work. A dog whose ears are curly braces." width="100%">
</p>

# Double Sniff: Claude skills that check their own work

34 Claude Code skills for code review, lean code, pull requests, design and writing. They tell Claude to read before it
writes, to put its own result to the test, and to say plainly what it could not check.

## Start in one minute

<p align="center">
  <img src="assets/sketches/start.svg" alt="Three steps: 1, add Double Sniff to Claude Code. 2, install one plugin. 3, ask in your own words, such as: check my change." width="100%">
</p>

In Claude Code, add Double Sniff and install the first plugin:

```text
/plugin marketplace add Robertwlt03/double-sniff-claude-skills
```

```text
/plugin install workflow@double-sniff
```

Then change some code and ask: **"Check my change before I push it."**

## Why two sniffs

<p align="center">
  <img src="assets/sketches/two-sniffs.svg" alt="Why two sniffs: Claude reads your code and rules before it writes, does only what you asked, then checks its own result. What it finds goes back into the work. At the end it tells you what is done, what needs you and what it could not check." width="100%">
</p>

## What you get back

A real answer from a test run on a small billing project with planted mistakes. Claude fixed what was clear and asked
about the one point that was not its call:

> **Review: 1 open point**<br>
> ✅ 4 fixed, ⚠️ 1 needs you, ➖ 2 minor, left. Tests 6/6 ✓, nothing committed
>
> | | Where | Problem | Result |
> |---|---|---|---|
> | ✅ | `billing.py:23` | `page_count` rounded down: 7 invoices at page size 3 gave 2 pages, so the last page was lost | Now rounds up, plus tests for 5 invoices and for none |
> | ✅ | `billing.py:14` | `TotalCalculator` class only wrapped a loop, and nothing else uses it | Replaced with `sum(...)`, class removed |
> | ⚠️ | `billing.py:11` | `amount: float` gives rounding errors | Switch amounts to `Decimal`? |
>
> I broke each of the 4 fixes on purpose and the tests failed every time. Not checked: linter, formatter and type
> checker.

<sub>Shortened: three of the seven rows, and the longest cells and the closing note cut.</sub>

## Pick your skills

Install only the plugins you need. Claude picks the right skill by itself when your request fits.

<p align="center">
  <img src="assets/sketches/plugins.svg" alt="Which plugin do you need? Code: workflow. Tickets and pull requests with others: teamwork. Pages, charts, slides and videos: design. Texts: writing. Games: games." width="100%">
</p>

### Code

Plan it, write it lean, check it. Start here.

```text
/plugin install workflow@double-sniff
```

| Skill | What it does |
|---|---|
| [build-plan](plugins/workflow/skills/build-plan/SKILL.md) | Turns a piece of work into a PLAN.md of small tasks, each with a brief a fresh session can carry out alone. |
| [skill-benchmark](plugins/workflow/skills/skill-benchmark/SKILL.md) | Measures whether a skill really helps, with and without it, and finds out why when it does not. |
| [automation-blueprint](plugins/workflow/skills/automation-blueprint/SKILL.md) | Works out whether and how to automate a recurring chore, with the math, on one page you approve. |
| [lean-code](plugins/workflow/skills/lean-code/SKILL.md) | Fixes bugs at the root and writes only the code a task needs, without cutting validation, security or tests. |
| [review-until-clean](plugins/workflow/skills/review-until-clean/SKILL.md) | Reviews your finished change, one round for a small one and several for a risky one, breaks it on purpose to test the tests, and fixes what it confirms. |
| [skill-audit](plugins/workflow/skills/skill-audit/SKILL.md) | Reads someone else's skill or plugin before you install it, runs nothing, and ends with a verdict. |

### Teamwork

From a branch that grew too big to an answered review.

```text
/plugin install teamwork@double-sniff
```

| Skill | What it does |
|---|---|
| [split-changes](plugins/teamwork/skills/split-changes/SKILL.md) | Splits a branch that grew too big into small ones and proves that nothing got lost. |
| [ticket-batch](plugins/teamwork/skills/ticket-batch/SKILL.md) | Works on three to five tickets at once from one main chat and tests them with you. You start it by hand. |
| [ship-pr](plugins/teamwork/skills/ship-pr/SKILL.md) | Proposes the commits and writes the description of a pull request, in your team's format. |
| [review-pr](plugins/teamwork/skills/review-pr/SKILL.md) | Reviews someone else's pull request, proves each finding, and drafts threads for you to post. |
| [answer-review](plugins/teamwork/skills/answer-review/SKILL.md) | Works through the comments on your own pull request and drafts the replies. |
| [test-page](plugins/teamwork/skills/test-page/SKILL.md) | Tries a page out in the browser, from a smoke test to a reproduced bug. Real data is read only. |
| [doc-screenshots](plugins/teamwork/skills/doc-screenshots/SKILL.md) | Makes screenshots for a guide in one look, with numbered marks and no personal data. |
| [persona-jury](plugins/teamwork/skills/persona-jury/SKILL.md) | Prepares a hard decision with about ten independent personas and a jury. You start it by hand. |
| [chat-housekeeping](plugins/teamwork/skills/chat-housekeeping/SKILL.md) | Sums up a chat, tidies the sidebar, or measures the time spent on a task. |
| [learn-from-chat](plugins/teamwork/skills/learn-from-chat/SKILL.md) | Keeps what a chat taught as a tested rule, in the place where it will be read. |

### Design

Pages, charts, slides and videos that look made for their subject.

```text
/plugin install design@double-sniff
```

| Skill | What it does |
|---|---|
| [artifact-page](plugins/design/skills/artifact-page/SKILL.md) | Builds a Claude Artifact with its own look, a theme toggle and read-aloud. |
| [ui-polish](plugins/design/skills/ui-polish/SKILL.md) | Finishes an existing interface without a redesign and shows before and after. |
| [design-direction](plugins/design/skills/design-direction/SKILL.md) | Finds a look for a new page from the world of its audience instead of the usual template, then builds it. |
| [charts](plugins/design/skills/charts/SKILL.md) | Picks the right chart for the data, checks its colors with a script, and works in light and dark. |
| [diagram](plugins/design/skills/diagram/SKILL.md) | Draws one claim per diagram, as SVG or Mermaid, with every arrow labeled. |
| [brand-kit](plugins/design/skills/brand-kit/SKILL.md) | Turns one brand color into checked color tokens, type and logo rules every later page can use. |
| [local-business-site](plugins/design/skills/local-business-site/SKILL.md) | Builds a fast website for a shop, practice or club, and invents no fact that is missing. |
| [image-prompts](plugins/design/skills/image-prompts/SKILL.md) | Writes prompts for image generators, worded for the one you use. |
| [explainer-video](plugins/design/skills/explainer-video/SKILL.md) | Makes a short explainer video on your own computer, script first. |
| [social-carousel](plugins/design/skills/social-carousel/SKILL.md) | Makes carousels for Instagram and LinkedIn as finished images. |
| [slide-story](plugins/design/skills/slide-story/SKILL.md) | Builds a presentation whose titles alone tell the story, with notes and a time check. |

### Writing

Texts that get to the point and invent nothing.

```text
/plugin install writing@double-sniff
```

| Skill | What it does |
|---|---|
| [plain-writing](plugins/writing/skills/plain-writing/SKILL.md) | Writes texts you keep or send in plain language: the point first, every fact kept. |
| [conversion-copy](plugins/writing/skills/conversion-copy/SKILL.md) | Writes copy that makes a reader act, with every claim backed or left open. |
| [legal-pages-de](plugins/writing/skills/legal-pages-de/SKILL.md) | Drafts or checks the Impressum and privacy policy of a German website for your lawyer. |
| [topic-scan](plugins/writing/skills/topic-scan/SKILL.md) | Researches a topic, a market or competitors and writes a sourced brief you can decide on. |
| [link-digest](plugins/writing/skills/link-digest/SKILL.md) | Reads a pile of links and sorts them into a short digest. |

### Games

For people who build games.

```text
/plugin install games@double-sniff
```

| Skill | What it does |
|---|---|
| [game-feel](plugins/games/skills/game-feel/SKILL.md) | Finds where a game's actions feel flat and adds response, motion, sound and weight. |
| [roblox-starter](plugins/games/skills/roblox-starter/SKILL.md) | Sets up a new Roblox game as a file-based project an AI agent can work on. |

## Does it help?

<p align="center">
  <img src="assets/sketches/measured.svg" alt="lean-code measured on our own small tasks. Hard tasks solved, Sonnet 5.6: 8 of 16 without the skill, 10 of 16 with it. How well the code reads, rated blind by another Claude: 7.5 of 10 without, 8.4 with it. Clear tasks, Opus 5.6: 12 of 12 either way." width="100%">
</p>

Hard tasks ran on Sonnet 5.6, clear ones on Opus 5.6; another Claude rated the code without knowing which was which.
A clear task cost $0.22 with the skill and $0.21 without. These are too few runs to prove more than that.
A review with `review-until-clean` adds about 7 cents to a clear task.

## Use

Claude starts a skill by itself when a task matches its description. Ask in your own words, such as "design a landing
page for my bakery" or "polish the settings page", or call a skill by name:

```text
/workflow:review-until-clean
```

<details>
<summary><b>Use the coding skills every time, shape every answer, add your team's rules</b></summary>

On plainly worded coding tasks Claude often goes straight to work without loading a skill. To have `lean-code` and
`review-until-clean` used every time, add these lines to your `CLAUDE.md`:

```text
Before the first code change of a task, load the skill workflow:lean-code and follow it.
Before you call a code task done, load the skill workflow:review-until-clean and follow it.
```

Two start only by hand, because they cost many tokens: `/teamwork:ticket-batch <board link or ticket keys>` and
`/teamwork:persona-jury <question>`.

`plain-writing` covers texts you keep or send. To shape every answer, switch on the output style of the same plugin:

```text
/output-style writing:plain
```

The `teamwork` skills hold the way of working, not your team's facts. Put those behind the request, and they replace
the defaults: formats, hosts and what is allowed there, layouts, links. That keeps a team's prompt library short:

```text
Propose the commits.

Details: type(scope): summary, scope is required. Footer: Refs: #<ticket>. Target branch: develop.
```

</details>

<details>
<summary><b>What it needs, and how to update</b></summary>

Most skills need nothing else. Checks and renderings use Node 18 or newer (22 for videos), a Chrome-based browser and,
for videos, ffmpeg; measuring time needs Python 3.11. Without them the skill says what it could not check.

`/plugin marketplace update double-sniff` fetches new versions. In a shell, the same commands work without the slash,
such as `claude plugin marketplace add Robertwlt03/double-sniff-claude-skills`.

</details>

<details>
<summary><b>How a skill is built</b></summary>

```text
.claude-plugin/marketplace.json      the marketplace: its name and its plugins
plugins/<plugin>/.claude-plugin/     the plugin's manifest: name, version, description
plugins/<plugin>/skills/<skill>/     one folder per skill
    SKILL.md                         the description that decides when it runs, then the steps
    references/                      longer material, loaded only when a step needs it
    SOURCES.md                       where its ideas come from, for people; Claude never loads it
```

Each skill brings everything it needs in its own folder and relies on no other skill. Only its one-line description
is always loaded; the full instructions load when a task fits.

</details>

## Contribute

Ideas and fixes are welcome as issues or pull requests. [CONTRIBUTING.md](CONTRIBUTING.md) shows the way from an idea to
a merged change, and [SECURITY.md](SECURITY.md) how to report a problem in private.

## License

[AGPL-3.0-or-later](LICENSE), Copyright (C) 2026 Robert Walter. Whoever shares a changed
version, or runs one as a service for others, publishes its source code under the same license.
A community project, not affiliated with Anthropic.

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
