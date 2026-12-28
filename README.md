<p align="center">
  <img src="assets/header.svg" alt="Double Sniff. Claude skills that check their own work. A dog whose ears are curly braces." width="100%">
</p>

# Make Claude check its work before it says "done"

Double Sniff is a free set of 35 skills for Claude Code: for code, teamwork, web pages, slides, texts and games. They
make Claude look first, do the work, check the result, and tell you what it could not check.

<p align="center">
  <img src="assets/examples/eight-pages.webp" alt="Eight real pages, built by Claude, one for each kind of page: a table lamp, a honey shop, a bakery, a barbell gym, an energy dashboard, a puzzle game, an anime and a magazine article." width="100%">
</p>

Eight kinds of pages, and none looks like the next. Before Claude draws anything, it asks what kind of page this is:
a game may be 3D, a shop needs photographs, an anime is drawn, a tool stays calm.

| Page | Kind | Try this |
|---|---|---|
| [Dusk](assets/examples/lamp) | A product, a table lamp | Turn the ring: the lamp dims from 400 lumens to 2. |
| [Four Fields](assets/examples/honey) | An online shop | Add a few jars, and watch the total. |
| [Krume](assets/examples/bakery) | A local business | It knows whether it is open, and which day you can pick up. |
| [Twenty Kilo](assets/examples/gym) | A gym with a timetable | Set a weight, and the right plates slide on the bar. |
| [Wattle](assets/examples/app) | Software and its [dashboard](assets/examples/app/dashboard.html) | Mark an alert as solved, and the counts follow. |
| [Tidewright](assets/examples/tide) | A game, in 3D | Scroll down to the seabed, then play the level. Of 48 ways to build, one is right. |
| [Rank F: Echo](assets/examples/anime) | An anime, drawn in 2D | Play the opening, then swing the broken sword. It works once. |
| [Interval](assets/examples/magazine) | A magazine article | Scroll, and the tide comes in through the channels. |

To open them, [download this repository](https://github.com/Robertwlt03/double-sniff-claude-skills/archive/refs/heads/main.zip),
unpack it and open the `index.html` of a page. The game loads its 3D library from the web; offline it shows still
pictures instead.

<sub>None of them is a first try. A person looked at earlier versions, called them playful and choppy, and asked for calm,
real pictures and smooth motion. What those rounds taught is now part of the `design` skills. The businesses are made up;
the Wadden Sea in the magazine is real, and its sources are listed there. The lamp is rendered in Blender and the game is
drawn live, both by code Claude wrote. Some pictures were made with AI, which each page says. Photographs: Wikimedia
Commons, credited on each page; the island in the pictures above is Neuwerk by
[Ralf Roletschek](https://commons.wikimedia.org/wiki/File:13-09-29-nordfriesisches-wattenmeer-RalfR-15.jpg),
[CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0), cropped.</sub>

**New here?** A *skill* is a set of instructions Claude follows for one kind of job. A *plugin* is a pack of skills you
install with one line. You need [Claude Code](https://code.claude.com/docs), nothing else to start.

## It checks code, too

You ask: *"Check my change before I push it."* In a test project with mistakes hidden in it, this
came back:

> **4 fixed, 1 needs you, 2 minor points only noted**
>
> ✅ **Fixed:** the last page of invoices was lost. Tests added.<br>
> ✅ **Fixed:** a class nobody needed is gone.<br>
> ⚠️ **Needs you:** money is stored in a way that can be off by a cent. Change it?<br>
> ➖ **Not checked:** the code style tools.
>
> *Claude then broke each of the 4 fixes on purpose. The tests failed every time, so they really protect the code.*

<sub>Shortened and put into plainer words. Two of the four fixes are shown.</sub>

## Start in one minute

<p align="center">
  <img src="assets/sketches/start.svg" alt="Three steps: 1, add Double Sniff to Claude Code. 2, install one plugin. 3, ask in your own words, such as: check my change." width="100%">
</p>

1. Open Claude Code, copy this line with the copy button, paste it and press Enter:

   ```text
   /plugin marketplace add Robertwlt03/double-sniff-claude-skills
   ```

2. Install the first plugin the same way:

   ```text
   /plugin install workflow@double-sniff
   ```

3. Change some code, then ask: **"Check my change before I push it."**

**You don't write code?** In step 2, take `design@double-sniff` for pages and slides, or `writing@double-sniff` for texts
and ask: **"Write an email that moves our meeting to Friday."**

Claude picks a skill by itself when your request fits. To be sure, call it by name: `/workflow:review-until-clean`.

## How it works

One sniff before the work, one after it.

<p align="center">
  <img src="assets/sketches/two-sniffs.svg" alt="Why two sniffs? You ask. First sniff, read: your code, your rules, the real cause. Then Claude does the work, only what you asked for. Second sniff, check: run it, look again, try to break it. What it finds goes back into the work. Then it tells you what is done, what needs you and what it could not check." width="100%">
</p>

## Does it help?

Claude solved the same small tasks with and without `lean-code`:

<p align="center">
  <img src="assets/sketches/measured.svg" alt="lean-code measured on our own small tasks. Hard tasks solved, Sonnet 5.6: 8 of 16 without the skill, 10 of 16 with it. How well the code reads, rated blind by another Claude: 7.5 of 10 without, 8.4 with it. Clear tasks, Opus 5.6: 12 of 12 either way. Small tasks and few runs: a hint, not a proof." width="100%">
</p>

A clear task cost $0.22 with the skill and $0.21 without. A review with `review-until-clean` adds about 7 cents.

On a landing page the gap was smaller: with and without `design-direction`, Opus 5.6 built a good-looking page, and an
automatic rating scored both the same. With the skill, the booking form was on the first screen and missing details
were marked on the page. It cost $3.45 instead of $1.96, with one run each.

<sub>Hard tasks ran on Sonnet 5.6, clear ones on Opus 5.6. Another Claude rated the code without knowing which was
which. These are our own runs, and their tasks are not in this repository yet. Every skill brings other test cases in
its `evals/` folder.</sub>

## Pick your skills

<p align="center">
  <img src="assets/sketches/plugins.svg" alt="What are you working on? Write code: the plugin workflow, start here. Work together on pull requests and tickets: teamwork. Make pages, slides and videos look good: design. Write clear and honest texts: writing. Build games: games." width="100%">
</p>

Install only what you need. Open a line to see its skills:

<details>
<summary><b>Code</b>: plan it, write it, check it. Start here (7 skills)</summary>

```text
/plugin install workflow@double-sniff
```

| Skill | What it does |
|---|---|
| [build-plan](plugins/workflow/skills/build-plan/SKILL.md) | Turns a piece of work into a PLAN.md of small tasks, each clear enough to build in a new chat. |
| [skill-benchmark](plugins/workflow/skills/skill-benchmark/SKILL.md) | Measures whether a skill really helps, with and without it, and finds out why when it does not. |
| [automation-blueprint](plugins/workflow/skills/automation-blueprint/SKILL.md) | Works out whether a recurring chore is worth automating, and how, on one page you approve. |
| [lean-code](plugins/workflow/skills/lean-code/SKILL.md) | Fixes bugs at the root and writes only the code a task needs. Validation, security and tests stay. |
| [review-until-clean](plugins/workflow/skills/review-until-clean/SKILL.md) | Reviews your finished change, fixes what it confirms, then breaks each fix on purpose to see whether the tests notice. |
| [code-cleanup](plugins/workflow/skills/code-cleanup/SKILL.md) | Turns messy or generated code back into good code: a few places worth it, you pick, tests first, behavior unchanged. |
| [skill-audit](plugins/workflow/skills/skill-audit/SKILL.md) | Reads someone else's skill or plugin before you install it, runs nothing, and ends with a verdict. |

</details>

<details>
<summary><b>Teamwork</b>: from tickets to an answered review (10 skills)</summary>

```text
/plugin install teamwork@double-sniff
```

| Skill | What it does |
|---|---|
| [split-changes](plugins/teamwork/skills/split-changes/SKILL.md) | Splits a branch that grew too big into small ones and proves that nothing got lost. |
| [ticket-batch](plugins/teamwork/skills/ticket-batch/SKILL.md) | Works on three to five tickets at the same time and tests them with you. You start it by hand. |
| [ship-pr](plugins/teamwork/skills/ship-pr/SKILL.md) | Proposes the commits and writes the description of a pull request, in your team's format. |
| [review-pr](plugins/teamwork/skills/review-pr/SKILL.md) | Reviews someone else's pull request, proves each finding, and drafts threads for you to post. |
| [answer-review](plugins/teamwork/skills/answer-review/SKILL.md) | Works through the comments on your own pull request and drafts the replies. |
| [test-page](plugins/teamwork/skills/test-page/SKILL.md) | Tries a page out in the browser, from a quick check to a reproduced bug. Real data is read only. |
| [doc-screenshots](plugins/teamwork/skills/doc-screenshots/SKILL.md) | Makes screenshots for a guide, all in the same style, with numbered marks and no personal data. |
| [persona-jury](plugins/teamwork/skills/persona-jury/SKILL.md) | Prepares a hard decision with about ten independent personas and a jury. You start it by hand. |
| [chat-housekeeping](plugins/teamwork/skills/chat-housekeeping/SKILL.md) | Sums up a chat, tidies the sidebar, or measures the time spent on a task. |
| [learn-from-chat](plugins/teamwork/skills/learn-from-chat/SKILL.md) | Keeps what a chat taught as a tested rule, in the place where it will be read. |

</details>

<details>
<summary><b>Design</b>: pages, charts, slides and videos made for their subject (11 skills)</summary>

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
| [image-prompts](plugins/design/skills/image-prompts/SKILL.md) | Writes prompts for image generators, worded for the one you use, and makes the picture when you ask. |
| [explainer-video](plugins/design/skills/explainer-video/SKILL.md) | Makes a short explainer video on your own computer, script first. |
| [social-carousel](plugins/design/skills/social-carousel/SKILL.md) | Makes carousels for Instagram and LinkedIn as finished images. |
| [slide-story](plugins/design/skills/slide-story/SKILL.md) | Builds a presentation whose titles alone tell the story, with notes and a time check. |

</details>

<details>
<summary><b>Writing</b>: texts that get to the point and invent nothing (5 skills)</summary>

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

</details>

<details>
<summary><b>Games</b>: a better feel, and a clean start for Roblox (2 skills)</summary>

```text
/plugin install games@double-sniff
```

| Skill | What it does |
|---|---|
| [game-feel](plugins/games/skills/game-feel/SKILL.md) | Finds where a game's actions feel flat and adds response, motion, sound and weight. |
| [roblox-starter](plugins/games/skills/roblox-starter/SKILL.md) | Sets up a new Roblox game as a file-based project an AI agent can work on. |

</details>

## Is it safe?

- **You stay in charge.** No skill commits, pushes or sends anything on its own. A Claude Artifact you ask for is
  published on claude.ai, where only you can see it.
- **You can read everything.** A skill is a text file. Some bring a small script for checks or pictures, which runs on
  your computer; none of these scripts downloads or uploads anything. Research skills such as `topic-scan` have Claude
  open web pages.
- **It stays small.** A plugin adds only the short descriptions of its skills to a chat, roughly 500 to 1,200 tokens.
  The full text loads when a skill is used.
- **It is free.** Claude's work with the skills counts toward your plan, like any other chat.
- **It is easy to remove:** type `/plugin uninstall` and pick the plugin.

## Good to know

<details>
<summary><b>Use the coding skills every time, shape every answer, add your team's rules</b></summary>

To have `lean-code` and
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

Each skill brings everything it needs in its own folder and relies on no other skill. Only its short
description is always loaded; the full instructions load when a task fits.

</details>

## Contribute

Ideas and fixes are welcome as issues or pull requests. [CONTRIBUTING.md](CONTRIBUTING.md) shows the way from an idea to
a merged change, and [SECURITY.md](SECURITY.md) how to report a problem in private.

## License

[AGPL-3.0-or-later](LICENSE), Copyright (C) 2026 Robert Walter. Whoever shares a changed
version, or runs one as a service for others, publishes its source code under the same license.
A community project, not affiliated with Anthropic.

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
