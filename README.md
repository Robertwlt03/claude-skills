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
| [artifact-page](plugins/design/skills/artifact-page/SKILL.md) | design | Builds or reworks a page published as a Claude Artifact: its own look from color and type tokens in both themes, a toggle for Auto, light and dark that the viewer's browser remembers, read-aloud in a Claude voice for the whole page or one section, phone width, and one check before it is published. |
| [ui-polish](plugins/design/skills/ui-polish/SKILL.md) | design | Polishes an existing interface without redesigning it: looks at the rendered result at phone and desktop width, in both themes, by keyboard and with reduced motion, checks it in order of impact from accessibility to performance, fixes each confirmed problem at the narrowest level, proves the fix, and reports a table of before, after and why. Copy follows the interface's language. |
| [design-direction](plugins/design/skills/design-direction/SKILL.md) | design | Sets the look of a new interface before it is built: decides what the surface is for, names the look its category always ships so it can be avoided, drafts three directions from the audience's own world and commits to the strongest, writes it down as tokens and one signature move, builds it with full commitment and its own drawn assets, and has a fresh reviewer judge the result. |
| [charts](plugins/design/skills/charts/SKILL.md) | design | Turns data into charts, figures and dashboards that are right by construction in any medium: the form from the data's job (sometimes a single number), color by the job it does and checked with a script instead of by eye, one axis, thin marks, a legend and selective labels, hover and a table view, and dark mode as its own palette. Brings its own checked default palette. |
| [diagram](plugins/design/skills/diagram/SKILL.md) | design | Draws diagrams that show how something works (a flow, an architecture, a sequence, a state machine, a timeline, or what differs between two options) as hand-written inline SVG for pages and artifacts or as Mermaid for READMEs: one claim per figure, every arrow labeled, shapes on a grid with room for their text, color from the page or the renderer so it reads in light and dark, a caption and an accessible name, and a check in both themes. |
| [brand-kit](plugins/design/skills/brand-kit/SKILL.md) | design | Writes a brand's basics down once so every later page and chart can use them: color tokens for light and dark from one brand color or the colors a project uses (brand ramp, neutrals, success, warning, danger, info), every text and control pair checked for contrast by a script, typefaces with fallbacks, logo rules and a few voice rules, delivered as a W3C design token file, CSS built from it and a short BRAND.md. |
| [local-business-site](plugins/design/skills/local-business-site/SKILL.md) | design | Builds a small, fast website for a local business (shop, practice, craftsman, restaurant, club) from your facts: hours with holidays, address with directions, phone and booking first, a typed placeholder for every missing fact instead of an invented one, schema.org JSON-LD that matches the visible text, the same name, address and phone everywhere, phone width, WCAG 2.2 AA, nothing loaded from other hosts by default, and links to the legal pages without writing them. |
| [image-prompts](plugins/design/skills/image-prompts/SKILL.md) | design | Writes prompts for image generators (Midjourney, GPT Image, Gemini, Flux, Stable Diffusion and others) from the image's purpose and a brand: subject, composition, framing, light, style, color, aspect ratio and the exact text in the image, worded the way each generator reads it, one shared style block and the tool's seeds or references for a series, a described look instead of living artists, real people or trademarks, and an alt text per image. It generates and sends nothing unless asked. |
| [explainer-video](plugins/design/skills/explainer-video/SKILL.md) | design | Makes a short explainer video (30 to 120 seconds) for a product, a feature or an idea: a spoken script with a time per scene first, then a storyboard, one idea and readable on-screen text per scene for muted viewing, calm motion with a reduced-motion cut, the format and safe zone per channel, rendered on your own Mac from one HTML page through headless Chrome and ffmpeg, and stills checked by eye. Voice-over only when asked; no invented facts. |
| [social-carousel](plugins/design/skills/social-carousel/SKILL.md) | design | Makes swipeable carousels for Instagram, LinkedIn and similar platforms from a topic or a text: a first slide that makes people swipe, one idea per slide and one next step at the end, the platform's current size, large type with 4.5:1 contrast and safe margins in the user's brand, one PNG per slide and a PDF for LinkedIn rendered with headless Chrome and looked at before it is done, a caption and alt text per slide, every figure from the user's material, and nothing posted. |
| [slide-story](plugins/design/skills/slide-story/SKILL.md) | design | Builds a presentation that tells one story, as a self-contained HTML deck or the format you name: it starts from the audience and the one thing they should do or know afterwards, writes the slide titles first as full statements that carry the argument read alone, gives each slide one message proved by a number, chart, picture or quote instead of bullets, writes speaker notes, marks missing data instead of inventing it, checks the deck against the time slot with a script, and looks at every rendered slide. |
| [plain-writing](plugins/writing/skills/plain-writing/SKILL.md) | writing | Writes everything Claude says or puts on paper in plain, complete language: the answer first, no announcing, recap or closing offer, every fact and condition kept, short active sentences, terms explained for a reader who was not there, structure only where it helps, and code and errors word for word. For answers, reports, status updates, README sections, commit and pull request texts and mails. |
| [conversion-copy](plugins/writing/skills/conversion-copy/SKILL.md) | writing | Writes copy that should make a reader act (landing, product and pricing pages, sign-up blocks, calls to action) for one audience, channel and action: benefits first with features as proof, every claim from the brief or a visible placeholder instead of an invented number or quote, no hype, urgency and prices only as true as the brief, buttons that say what happens, counted length limits, and claims with legal weight flagged for review. |
| [legal-pages-de](plugins/writing/skills/legal-pages-de/SKILL.md) | writing | Drafts the Impressum, the privacy policy and the note on cookies and consent of a German website from the facts you give and the services its code really loads: current law (DDG, TDDDG, GDPR, MStV), one part per service and none for services the site does not use, a typed placeholder for every missing fact instead of a guess, and a report that says it is no legal advice and lists what a lawyer should check. |
| [topic-scan](plugins/writing/skills/topic-scan/SKILL.md) | writing | Researches a topic, a market or competitors on the web and writes a short brief to decide on: the question and scope fixed first, pages read rather than search snippets, every claim with its source, publication date and read date, primary sources first, facts, estimates and opinions kept apart, contradictions and gaps named instead of smoothed over, no number filled in from memory, review themes counted, and an ending that says what it means for your question. |
| [link-digest](plugins/writing/skills/link-digest/SKILL.md) | writing | Turns a pile of links (pasted URLs, a bookmarks export, a reading list, saved pages) into a short digest sorted by topic: it opens and reads every link instead of guessing from its URL or title, gives each page one or two plain sentences, merges duplicates, marks links it could not reach or that need a login or sit behind a paywall, and never invents content. |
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

On plainly worded coding tasks Claude often goes straight to work without loading a skill. To have `lean-code` and
`review-until-clean` used every time, add these lines to your `CLAUDE.md`:

```text
Before the first code change of a task, load the skill workflow:lean-code and follow it.
Before you call a code task done, load the skill workflow:review-until-clean and follow it.
```

`plain-writing` covers texts you keep or send. To shape every answer, switch on the output style of the same plugin:

```text
/output-style writing:plain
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
