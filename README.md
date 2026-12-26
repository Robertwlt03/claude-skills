<p align="center">
  <img src="assets/banner-readme.svg" alt="claude-skills: Skills that teach Claude how you work." width="100%">
</p>

Skills for Claude Code that turn a way of working into steps Claude follows on its own. A skill is a short Markdown
file: Claude reads its one-line description all the time and loads the full instructions only when a task matches.
The collection grows one skill at a time, each one tried on real work before it lands here.

## <img src="assets/icons/features.svg" height="33" align="absmiddle" alt="">What it does

| Skill | Plugin | What it does |
|---|---|---|
| [build-plan](plugins/workflow/skills/build-plan/SKILL.md) | workflow | Turns a piece of work into a PLAN.md of small tasks, each with a brief a fresh session can carry out alone. |
| [skill-benchmark](plugins/workflow/skills/skill-benchmark/SKILL.md) | workflow | Measures whether a skill really helps, with and without it, and finds out why when it does not. |
| [automation-blueprint](plugins/workflow/skills/automation-blueprint/SKILL.md) | workflow | Works out whether and how to automate a recurring chore, with the math, on one page you approve. |
| [lean-code](plugins/workflow/skills/lean-code/SKILL.md) | workflow | Fixes bugs at the root and writes only the code a task needs, without cutting validation, security or tests. |
| [review-until-clean](plugins/workflow/skills/review-until-clean/SKILL.md) | workflow | Reviews your finished change, one round for a small one and several for a risky one, breaks it on purpose to test the tests, and fixes what it confirms. |
| [skill-audit](plugins/workflow/skills/skill-audit/SKILL.md) | workflow | Reads someone else's skill or plugin before you install it, runs nothing, and ends with a verdict. |
| [split-changes](plugins/teamwork/skills/split-changes/SKILL.md) | teamwork | Splits a branch that grew too big into small ones and proves that nothing got lost. |
| [ticket-batch](plugins/teamwork/skills/ticket-batch/SKILL.md) | teamwork | Works on three to five tickets at once from one main chat and tests them with you. You start it by hand. |
| [ship-pr](plugins/teamwork/skills/ship-pr/SKILL.md) | teamwork | Proposes the commits and writes the description of a pull request, in your team's format. |
| [review-pr](plugins/teamwork/skills/review-pr/SKILL.md) | teamwork | Reviews someone else's pull request, proves each finding, and drafts threads for you to post. |
| [answer-review](plugins/teamwork/skills/answer-review/SKILL.md) | teamwork | Works through the comments on your own pull request and drafts the replies. |
| [test-page](plugins/teamwork/skills/test-page/SKILL.md) | teamwork | Tries a page out in the browser, from a smoke test to a reproduced bug. Real data is read only. |
| [doc-screenshots](plugins/teamwork/skills/doc-screenshots/SKILL.md) | teamwork | Makes screenshots for a guide in one look, with numbered marks and no personal data. |
| [persona-jury](plugins/teamwork/skills/persona-jury/SKILL.md) | teamwork | Prepares a hard decision with about ten independent personas and a jury. You start it by hand. |
| [chat-housekeeping](plugins/teamwork/skills/chat-housekeeping/SKILL.md) | teamwork | Sums up a chat, tidies the sidebar, or measures the time spent on a task. |
| [learn-from-chat](plugins/teamwork/skills/learn-from-chat/SKILL.md) | teamwork | Keeps what a chat taught as a tested rule, in the place where it will be read. |
| [artifact-page](plugins/design/skills/artifact-page/SKILL.md) | design | Builds a Claude Artifact with its own look, a theme toggle and read-aloud. |
| [ui-polish](plugins/design/skills/ui-polish/SKILL.md) | design | Finishes an existing interface without a redesign and shows before and after. |
| [design-direction](plugins/design/skills/design-direction/SKILL.md) | design | Finds a look for a new page from the world of its audience instead of the usual template, then builds it. |
| [charts](plugins/design/skills/charts/SKILL.md) | design | Picks the right chart for the data, checks its colors with a script, and works in light and dark. |
| [diagram](plugins/design/skills/diagram/SKILL.md) | design | Draws one claim per diagram, as SVG or Mermaid, with every arrow labeled. |
| [brand-kit](plugins/design/skills/brand-kit/SKILL.md) | design | Turns one brand color into checked color tokens, type and logo rules every later page can use. |
| [local-business-site](plugins/design/skills/local-business-site/SKILL.md) | design | Builds a fast website for a shop, practice or club, and invents no fact that is missing. |
| [image-prompts](plugins/design/skills/image-prompts/SKILL.md) | design | Writes prompts for image generators, worded for the one you use. |
| [explainer-video](plugins/design/skills/explainer-video/SKILL.md) | design | Makes a short explainer video on your own computer, script first. |
| [social-carousel](plugins/design/skills/social-carousel/SKILL.md) | design | Makes carousels for Instagram and LinkedIn as finished images. |
| [slide-story](plugins/design/skills/slide-story/SKILL.md) | design | Builds a presentation whose titles alone tell the story, with notes and a time check. |
| [plain-writing](plugins/writing/skills/plain-writing/SKILL.md) | writing | Writes texts you keep or send in plain language: the point first, every fact kept. |
| [conversion-copy](plugins/writing/skills/conversion-copy/SKILL.md) | writing | Writes copy that makes a reader act, with every claim backed or left open. |
| [legal-pages-de](plugins/writing/skills/legal-pages-de/SKILL.md) | writing | Drafts or checks the Impressum and privacy policy of a German website for your lawyer. |
| [topic-scan](plugins/writing/skills/topic-scan/SKILL.md) | writing | Researches a topic, a market or competitors and writes a sourced brief you can decide on. |
| [link-digest](plugins/writing/skills/link-digest/SKILL.md) | writing | Reads a pile of links and sorts them into a short digest. |
| [game-feel](plugins/games/skills/game-feel/SKILL.md) | games | Finds where a game's actions feel flat and adds feel: response at once, feedback in motion, sound, camera, particles and rumble scaled to how often the action happens, weight through hit stop, and forgiveness such as coyote time and jump buffering, all from one table of values, with switches for shake and flashes and the player's reduced-motion setting respected. Worked-out code for Roblox in Luau, notes for browser games, Godot and Unity. |
| [roblox-starter](plugins/games/skills/roblox-starter/SKILL.md) | games | Sets up a new Roblox game as a file-based project an AI agent can work on with the current stack: it reads Roblox's own guidance for code agents first, then creates a Rojo project with pinned tools, strict Luau, player data saved safely, remotes checked on the server, input through the Input Action System, a settings menu that honors the player's accessibility settings, tests and CI, a project CLAUDE.md, and the connection to Studio's MCP server. |

## <img src="assets/icons/install.svg" height="33" align="absmiddle" alt="">Install

New here? Start with `workflow`.

In Claude Code, add this repository as a marketplace and install the plugins you want:

```text
/plugin marketplace add Robertwlt03/claude-skills
```

```text
/plugin install workflow@robertwlt03
```

```text
/plugin install teamwork@robertwlt03
```

```text
/plugin install design@robertwlt03
```

```text
/plugin install writing@robertwlt03
```

```text
/plugin install games@robertwlt03
```

`/plugin marketplace update robertwlt03` fetches new versions. In a shell, the same commands work without the slash,
such as `claude plugin marketplace add Robertwlt03/claude-skills`.

Most skills need nothing else. Checks and renderings use Node 18 or newer (22 for videos), a Chrome-based browser and, for
videos, ffmpeg; measuring time needs Python 3.11. Without them the skill says what it could not check.

## <img src="assets/icons/use.svg" height="33" align="absmiddle" alt="">Use

Claude starts a skill by itself when a task matches its description. Ask in your own words, such as "check my change
before I push it", "design a landing page for my bakery" or "polish the settings page", or call a skill by name:

```text
/workflow:review-until-clean
```

```text
/teamwork:ship-pr
```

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

Each skill brings everything it needs in its own folder and relies on no other skill. Where a tool helps, such as a
JetBrains IDE's MCP server for inspections, it is used when it is there, and the report says what had to do without it.

## <img src="assets/icons/how.svg" height="33" align="absmiddle" alt="">How it works

```text
.claude-plugin/marketplace.json      the marketplace: its name and its plugins
plugins/<plugin>/.claude-plugin/     the plugin's manifest: name, version, description
plugins/<plugin>/skills/<skill>/     one folder per skill
    SKILL.md                         the description that decides when it runs, then the steps
    references/                      longer material, loaded only when a step needs it
    SOURCES.md                       where its ideas come from, for people; Claude never loads it
```

Every skill states its defaults instead of asking, checks its own result before it reports, and answers in a fixed
shape. A check of this repository's own makes sure every skill sits where Claude Code finds it, with a name that
matches its folder and a description within Claude's limit.

## <img src="assets/icons/contribute.svg" height="33" align="absmiddle" alt="">Contribute

Ideas and fixes are welcome as issues or pull requests; the
[contributing guide](https://github.com/Robertwlt03/.github/blob/main/CONTRIBUTING.md) explains how. Before a pull
request, run the checks that CI runs:

```bash
pip install git+https://github.com/Robertwlt03/check-pipeline@v0.1.0
```

```bash
check-pipeline
```

## <img src="assets/icons/license.svg" height="33" align="absmiddle" alt="">License

[AGPL-3.0-or-later](LICENSE), Copyright (C) 2026 Robert Walter. Whoever shares a changed
version, or runs one as a service for others, publishes its source code under the same license.
A community project, not affiliated with Anthropic.

<p align="center">
  <img src="assets/banner-footer.svg" alt="claude-skills, free and open source by Robert Walter" width="480">
</p>
