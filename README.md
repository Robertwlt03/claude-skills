<p align="center">
  <img src="assets/header.svg" alt="Double Sniff. Claude skills that check their own work." width="100%">
</p>

<p align="center">
  <a href="https://github.com/Robertwlt03/double-sniff-claude-skills/actions"><img src="https://img.shields.io/github/actions/workflow/status/Robertwlt03/double-sniff-claude-skills/ci.yml?branch=main&amp;label=checks&amp;style=flat-square&amp;labelColor=45413A&amp;color=D8F24A" alt="Open the checks of the main branch"></a>
  <a href="https://github.com/Robertwlt03/double-sniff-claude-skills/releases"><img src="https://img.shields.io/github/v/release/Robertwlt03/double-sniff-claude-skills?label=release&amp;style=flat-square&amp;labelColor=45413A&amp;color=D8F24A" alt="Open the releases"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-AGPL--3.0-D8F24A?style=flat-square&amp;labelColor=45413A" alt="Open the license, AGPL-3.0"></a>
</p>

# Make Claude check its work before it says "done"

Claude can say "done" without having checked. Double Sniff is a free set of 35 skills against that, for developers who
work with Claude Code. I built it for my own daily work, and I use it mostly for code.

A skill is a set of instructions for one kind of job. These tell Claude to check the result, fix what it finds, and say what
it could not check.

<p align="center">
  <img src="assets/sketches/two-buttons.svg" alt="A sweating computer cannot decide between two buttons: run the tests, or say they pass." width="480">
</p>

Tests that nobody ran look just like tests that passed. The code skills tell Claude to run them. To get
them, you install one pack, `workflow`.

<p align="center"><b><a href="#start">Start</a></b> · <a href="docs/scope.md">Can it do that?</a> · <a href="#what-i-know-and-what-i-dont">What I know and what I don't</a></p>

## Code: mistakes get fixed, not just listed

A list of mistakes still leaves you the work. `review-until-clean` tells Claude to fix them and to write tests.

To try it, I built a small notes app with three security mistakes that its tests did not catch: an SQL injection in the
search, a way to read other people's notes, and a way to read files outside the attachments folder. Then I asked Claude to
check it before the commit, twice without a skill and twice with it (version 0.7.0, full review).

| | Without a skill | `review-until-clean` |
|---|---|---|
| Found | 3 of 3 | 3 of 3 |
| Fixed, with a new test | 0 of 3 | 3 of 3 |
| Cost | $0.62 to $0.69 | $1.45 to $1.57 |
| Time | 44 to 54 s | 153 to 185 s |

**Claude found the same three mistakes both ways.** The skill also fixed them and wrote tests without a second request, and
left 2 to 4 open points for me. On an easier project, Claude fixed everything without a skill in one of two runs.

At the end you get a short report. This excerpt from the first run is translated and shortened. Its last line is an extra
finding, not one of my three:

```text
11 fixed, 2 need you, 5 minor left
Tests 13/13, nothing committed

fixed + test  notes.py:43  SQL injection
fixed + test  notes.py:36  other people's notes
fixed + test  notes.py:49  files outside the folder
needs you     notes.py:49  attachments: no owner check
```

[Both answers in full](docs/example-review.md) ·
[Test project](plugins/workflow/skills/review-until-clean/evals/security-and-silent-failures) ·
[All results, good and bad](docs/results.md)

Claude Code also has its own `/code-review`. [How they differ](#how-this-differs-from-claude-codes-own-commands)

## Start

The skills come in five packs. A pack is a Claude Code plugin: several skills that you install together. For code you need
only `workflow`, plus [Claude Code](https://code.claude.com/docs/en/quickstart) and an account for it, such as a paid Claude
plan.

**Before you start:** skills edit files, so copy your folder or commit first. Most are told not to commit or push unless you
ask, but that is an instruction, not a lock. `/plugin uninstall` removes a pack, but not its edits.
[What runs on your machine](SECURITY.md#what-runs-on-your-machine)

Start Claude Code and type this into the chat. It only tells Claude Code where to find the packs:

```text
/plugin marketplace add Robertwlt03/double-sniff-claude-skills
```

Now install the pack for code:

```text
/plugin install workflow@double-sniff
```

When your next change is finished, call the review. The name of the pack comes first, then the skill:

```text
/workflow:review-until-clean
```

Claude is told to choose how deep it looks. A **short review** is one round and the default. A **full review** repeats until
a round finds no new serious problem, at most four times. It is meant for risky changes, such as payments, logins or stored
data. You can also ask for a full review, or add "change nothing" to get findings only.

Call the code skills by name, because Claude may not start them on its own. With four packs installed, it started none in 18
plain coding runs (Sonnet 5.6). With only `workflow`, it loaded `lean-code` in 6 of 6 runs (Opus 5.5).

<details>
<summary><b>Optional: two lines that ask Claude to start the code skills</b></summary>

Put them into `CLAUDE.md`, a text file in your project folder that Claude reads at the start of every chat. If there is
none, create it.

```text
Before the first code change of a task, load the skill workflow:lean-code and follow it.
Before you call a code task done, load the skill workflow:review-until-clean and follow it.
```

With four packs installed, Claude loaded the skills in 0 of 18 plain coding runs without the lines. When it got the lines at
the start of the session, it loaded them in 18 of 18 (Sonnet 5.6, six tasks, three runs each). A start hook passed the lines
in; I have not tested them in a `CLAUDE.md` file.

**Already use another pack?** Skip these lines and call `/workflow:review-until-clean` yourself. The pack's other skills can
still load on their own. I have not tested it beside other packs. Uninstalling the pack does not remove the lines.

</details>

## How it works: read first, check after

The name is the method: Claude looks once before the work and once after it. Without a first look at your code and your
rules, a fix can land in the wrong place. The second look is the one that is easy to skip, so the skills ask for it every
time.

<p align="center">
  <img src="assets/sketches/two-sniffs.svg" alt="How it works. First, read: your code, your rules, the cause. Then do the work, only what you asked for. After that, check: run it, look again, try to break it. Found something? Back to work. Then it tells you what is done, what needs you and what it could not check." width="640">
</p>

## How this differs from Claude Code's own commands

Claude Code already comes with commands for similar jobs, and you install nothing for them. My skills put the weight
elsewhere:

- **Review:** `/code-review` finds bugs, and fixes them with `--fix`. `review-until-clean` also tests your tests: it breaks a
  line on purpose for a moment, to see whether they notice.
- **Less code:** `/simplify` cleans up afterwards. `lean-code` goes for the smallest change first.
- **Pull request:** `/ship` opens it, reviews the change and watches it. `ship-pr` drafts it all, and you push.

Before it breaks a line, `review-until-clean` is told to keep a copy. I have not run the short review with that step yet. I
have also not measured whether my skills or the built-in commands do better.

## What the other packs do

The other four packs are optional. Add `teamwork` when others review your code; texts, pages and games are extras. You
install them the same way:

```text
/plugin install teamwork@double-sniff
```

For another pack, put its name in place of `teamwork`. After that, just ask for what you need:

| Pack | You want | Then say |
|---|---|---|
| `teamwork` | a big branch split | "Split this branch into parts." |
| `writing` | a clear message or an ad | "Write a status update from my notes." |
| `design` | a page or slides | "Build a landing page for our gym." |
| `games` | a game that feels better | "The sword hit feels flat." |

### Teamwork: split a big branch without losing a file

A branch that grew too big is hard to review. In the `teamwork` pack, `split-changes` cuts it into small ones and
checks that nothing got lost.

To test it, I told Claude which file goes into which branch and left out `src/total.php` on purpose. Without the skill, the
file stayed behind and the tests failed. With the skill, Claude noticed the gap, took the file along, and the tests passed.
One run each.

### Texts: only promises you can prove

An ad should sell, but not promise what you cannot prove. In the `writing` pack, `conversion-copy` tells Claude to use only
what your notes back up, and to list what it left out.

I asked for a shop text for an olive oil that says "good for the heart". My notes only had a lab value.

- Without a skill: "Olive oil polyphenols help protect blood fats from oxidative stress."
- With `conversion-copy`: "Measured polyphenol content: 420 mg/kg."

The first is a health promise, and Claude told me to check it. The second is a fact from my notes. With the skill, Claude
left the promise out and said which lab value is missing.

The quotes are translated from German, and the stored comparison is one run each. In two later runs with the skill, Claude
again left the promise out, but once did not say why, and never named the legal check. On a landing page and on search ads,
it did just as well without the skill.
[Test case](plugins/writing/skills/conversion-copy/evals/shop-sale-in-german) · [All results](docs/results.md)

### Pages and slides: Claude looks before you do

A page can be finished in the code and broken on the screen. So `design-direction`, for new pages, and `ui-polish`, for
existing ones, tell Claude to look at it on a phone and a desktop, in light and dark, and to try it with the keyboard. For a
shop, practice or club there is `local-business-site`; for slides, `slide-story`.

These six pages were made with the `design` skills. The shops and products are invented:

<p align="center">
  <img src="assets/examples/gallery.webp" alt="Six example pages. Large: Dusk, a table lamp. Around it: Krume, a bakery; Twenty Kilo, a gym; Echo, a drawn anime; Wattle, a dashboard for buildings; Tidewright, a 3D puzzle." width="100%">
</p>

The bread, the gym and the anime pictures were made with AI, the lamp is a Blender render. A person asked for changes.
[All eight, with the facts Claude got and the photo credits](assets/examples)

### Games: hits you can feel

A hit can be right in the code and still feel like nothing, because no sound, movement or pause answers it. In the
`games` pack, `game-feel` looks for such places in a game and adds what is missing.

The skill has code for Roblox and notes for browser games, Godot and Unity. It is not measured yet.

## All 35 skills

Also inside: fix a bug, clean up messy code, answer review comments, draw charts, research a topic.

<details>
<summary><b>Open the list</b></summary>

### workflow

| Skill | What it does |
|---|---|
| [build-plan](plugins/workflow/skills/build-plan/SKILL.md) | Turns a piece of work into a PLAN.md of small tasks, each clear enough to build in a new chat. |
| [skill-benchmark](plugins/workflow/skills/skill-benchmark/SKILL.md) | Measures whether a skill really helps, with and without it, and finds out why when it does not. |
| [automation-blueprint](plugins/workflow/skills/automation-blueprint/SKILL.md) | Works out whether a recurring chore is worth automating, and how, on one page you approve. |
| [lean-code](plugins/workflow/skills/lean-code/SKILL.md) | Fixes bugs at the root and writes only the code a task needs. Validation, security and tests stay. |
| [review-until-clean](plugins/workflow/skills/review-until-clean/SKILL.md) | Reviews your finished change, fixes what it confirms, and breaks new code on purpose to see whether the tests notice. |
| [code-cleanup](plugins/workflow/skills/code-cleanup/SKILL.md) | Turns messy or generated code back into good code: a few places worth it, you pick, tests first, behavior unchanged. |
| [skill-audit](plugins/workflow/skills/skill-audit/SKILL.md) | Reads someone else's skill or plugin before you install it, runs nothing, and ends with a verdict. |

### teamwork

| Skill | What it does |
|---|---|
| [split-changes](plugins/teamwork/skills/split-changes/SKILL.md) | Splits a branch that grew too big into small ones and checks that nothing got lost. |
| [ticket-batch](plugins/teamwork/skills/ticket-batch/SKILL.md) | Works on three to five tickets at the same time and tests them with you. You start it by hand. |
| [ship-pr](plugins/teamwork/skills/ship-pr/SKILL.md) | Proposes the commits and writes the description of a pull request, in your team's format. |
| [review-pr](plugins/teamwork/skills/review-pr/SKILL.md) | Reviews someone else's pull request, proves each finding, and drafts threads for you to post. |
| [answer-review](plugins/teamwork/skills/answer-review/SKILL.md) | Works through the comments on your own pull request and drafts the replies. |
| [test-page](plugins/teamwork/skills/test-page/SKILL.md) | Tries a page out in the browser, from a quick check to a reproduced bug. Real data is read only. |
| [doc-screenshots](plugins/teamwork/skills/doc-screenshots/SKILL.md) | Makes screenshots for a guide, all in the same style, with numbered marks and no personal data. |
| [persona-jury](plugins/teamwork/skills/persona-jury/SKILL.md) | Prepares a hard decision with about ten independent personas and a jury. You start it by hand. |
| [chat-housekeeping](plugins/teamwork/skills/chat-housekeeping/SKILL.md) | Sums up a chat, tidies the sidebar, or measures the time spent on a task. |
| [learn-from-chat](plugins/teamwork/skills/learn-from-chat/SKILL.md) | Keeps what a chat taught as a tested rule, in the place where it will be read. |

### writing

| Skill | What it does |
|---|---|
| [plain-writing](plugins/writing/skills/plain-writing/SKILL.md) | Writes texts you keep or send in plain language: the point first, every fact kept. |
| [conversion-copy](plugins/writing/skills/conversion-copy/SKILL.md) | Writes copy that makes a reader act, with every claim backed or left open. |
| [legal-pages-de](plugins/writing/skills/legal-pages-de/SKILL.md) | Drafts or checks the Impressum and privacy policy of a German website for your lawyer. |
| [topic-scan](plugins/writing/skills/topic-scan/SKILL.md) | Researches a topic, a market or competitors and writes a sourced brief you can decide on. |
| [link-digest](plugins/writing/skills/link-digest/SKILL.md) | Reads a pile of links and sorts them into a short digest. |

### design

| Skill | What it does |
|---|---|
| [artifact-page](plugins/design/skills/artifact-page/SKILL.md) | Builds a Claude Artifact with its own look, a theme toggle and read-aloud. |
| [ui-polish](plugins/design/skills/ui-polish/SKILL.md) | Finishes an existing interface without a redesign and shows before and after. |
| [design-direction](plugins/design/skills/design-direction/SKILL.md) | Finds a look for a new page from the world of its audience instead of the usual template, then builds it. |
| [charts](plugins/design/skills/charts/SKILL.md) | Picks the right chart for the data, checks its colors with a script, and works in light and dark. |
| [diagram](plugins/design/skills/diagram/SKILL.md) | Draws one claim per diagram, as SVG or Mermaid, with every arrow labeled. |
| [brand-kit](plugins/design/skills/brand-kit/SKILL.md) | Turns one brand color into checked color tokens, type and logo rules every later page can use. |
| [local-business-site](plugins/design/skills/local-business-site/SKILL.md) | Builds a fast website for a shop, practice or club, and is told to leave missing facts open. |
| [image-prompts](plugins/design/skills/image-prompts/SKILL.md) | Writes prompts for image generators, worded for the one you use, and makes the picture when you ask. |
| [explainer-video](plugins/design/skills/explainer-video/SKILL.md) | Makes a short explainer video on your own computer, script first. |
| [social-carousel](plugins/design/skills/social-carousel/SKILL.md) | Makes carousels for Instagram and LinkedIn as finished images. |
| [slide-story](plugins/design/skills/slide-story/SKILL.md) | Builds a presentation whose titles alone tell the story, with notes and a time check. |

### games

| Skill | What it does |
|---|---|
| [game-feel](plugins/games/skills/game-feel/SKILL.md) | Finds where a game's actions feel flat and adds response, motion, sound and weight. |
| [roblox-starter](plugins/games/skills/roblox-starter/SKILL.md) | Sets up a new Roblox game as a file-based project an AI agent can work on. |

</details>

Not covered yet: production outages, live database changes, deployment. [Full list](docs/scope.md)

<a id="when-plain-claude-is-enough"></a>

## What I know and what I don't

Late in the day, "it works" is easy to believe. That is why these skills ask Claude to say what it ran and what it could not
check.

<p align="center">
  <img src="assets/sketches/handshake.svg" alt="The epic handshake meme. Two strong arms clasp hands: me at 5 pm and my AI. What unites them: It works. Nobody ran it." width="480">
</p>

The same should go for this page, so here is what my tests show and what they do not:

- **Not proven:** that these skills solve more tasks than plain Claude, that is, Claude without a skill.
- **For small, clear tasks, plain Claude is enough.** It solved 12 of 12 runs (Opus 5.6). So did Claude with `lean-code`. For
  a quick look, use `/code-review`.
- **Harder tasks:** plain Claude solved 8 of 16, my first `lean-code` only 6 (Sonnet 5.6). I changed it after seeing these
  tasks. It then reached 10, which is no independent proof.
- **Not measured:** large projects. 20 of the 35 skills have no stored comparison with plain Claude.
- **Who tested:** one developer, who also wrote the skills and the tasks. Double Sniff is new.

[All results, including where a skill did worse](docs/results.md)

### What the extra check costs

The second look takes time and money. These are averages per run on small tasks, with 18 runs in each row (Sonnet 5.6):

| | Solved | Cost | Time |
|---|---|---|---|
| Without a skill | 17 of 18 | $0.25 | 27 s |
| `lean-code` | 17 of 18 | $0.28 | 29 s |
| `lean-code` and a full review | 18 of 18 | $0.84 | 131 s |

One more solved run out of 18 can be chance. The full review cost more than three times as much as plain Claude and took
almost five times as long.

The short review is cheaper. In a separate test on four small tasks (Opus 5.6), `lean-code` with a short review cost $0.29
and took 41 s per run, plain Claude $0.21 and 28 s. Both solved 12 of 12, so there the skills only added cost.

**Use it when a missed mistake would cost more than the wait. [Start](#start) with your next change.**

<p align="center">
  <img src="assets/sketches/footer.svg" alt="Double Sniff. Copyright 2026 Robert Walter. Free and open source, AGPL-3.0-or-later. Not affiliated with Anthropic." width="100%">
</p>

<p align="center"><a href="CONTRIBUTING.md">Contributing</a> · <a href="CONTRIBUTING.md#prove-a-skill-wrong">Prove a skill wrong</a> · <a href="SECURITY.md">Security</a> · <a href="CODE_OF_CONDUCT.md">Code of conduct</a> · <a href="CHANGELOG.md">Changelog</a> · <a href="LICENSE">License</a></p>
