<p align="center">
  <img src="assets/sketches/head-security.svg" alt="Double Sniff security: what runs on your machine, and how to report a problem." width="100%">
</p>

# Security

The packs contain no hooks, no MCP servers and nothing that starts by itself. Skills are text that Claude follows.
13 small scripts run only when a skill calls them.

**Found a security problem?** Please do not open a public issue. [Report it in private](#report-a-problem).

## What runs on your machine

Claude Code asks before it runs a command, unless you allowed that kind of command before.

| Script | Pack, skill | What it does | Starts | Writes |
|---|---|---|---|---|
| `scan.mjs` | workflow, `skill-audit` | Lists what a skill could do, without running it | – | – |
| `active_time.py` | teamwork, `chat-housekeeping` | Reads the times in your chat transcripts under `~/.claude` | – | – |
| `check-palette.mjs` | design, `charts` | Measures chart colors | – | – |
| `contrast.mjs` | design, `social-carousel` | Measures text contrast | – | – |
| `tells.sh` | design, `design-direction` | Searches built pages for stock patterns | `grep` | – |
| `check-site.mjs` | design, `local-business-site` | Checks a finished page | – | – |
| `deck-check.mjs` | design, `slide-story` | Checks a finished slide deck | – | – |
| `brand-tokens.mjs` | design, `brand-kit` | Works out and checks brand colors | – | `brand.css` and a copy of itself in your project |
| `scroll-stills.mjs` | design, `design-direction` | Photographs a page while scrolling | Chrome | Pictures |
| `render.mjs` | design, `social-carousel` | Turns slides into pictures and a PDF | Chrome | Pictures, PDF |
| `render.mjs` | design, `explainer-video` | Turns a page into a video | Chrome, ffmpeg | Pictures, video |
| `cut-out.swift` | design, `design-direction` | Cuts a subject out of a photo, on a Mac | – | One picture |
| `render-queue.sh` | design, `design-direction` | **Runs every command in the job file it is given** | Those commands | What they write |

None of the scripts sends anything over the network. A page opened in Chrome can still load what it links to, such as a
font or a library.

### Other software a skill may use

| Software | Skill | Asks first? |
|---|---|---|
| mflux and a picture model (5.3 GB), or a Hugging Face server that gets your prompt | `image-prompts` | Yes |
| Blender (about 360 MB) | `design-direction` | Yes |
| GSAP, an animation library | `design-direction` | Yes, before it is installed. In a single page it is a link to jsDelivr |
| Rokit, Rojo and other Roblox tools | `roblox-starter` | **Not stated in the skill.** It installs them to check the new project |

## What it does to your files

Commit or make a copy before you start.

| Skill | What it touches | How to get back |
|---|---|---|
| `lean-code`, `code-cleanup`, `ui-polish` | Edit files in your project | Git |
| `review-until-clean` | Fixes files, and breaks lines on purpose to test your tests | It works from a copy outside the project and names that folder in the chat |
| `split-changes` | Creates a stash and one worktree for each part, after you agree to the split | The named stash stays until you remove it |
| `ticket-batch` | Starts chats, each with its own worktree, and uses stashes | Named stashes. It starts only by hand |
| `review-pr` | Checks out the pull request in its own worktree and may break lines there | Your own checkout stays as it is |

Most skills are told not to commit or push unless you ask. That is an instruction, not a lock. For a lock, protect the
branch on your Git server.

`/plugin uninstall` removes a pack. Edits, stashes, worktrees and lines you put into `CLAUDE.md` stay.

## Check it yourself

Each skill is a text file you can read: `plugins/<pack>/skills/<skill>/SKILL.md`. I wrote the tables above by reading
my own files. Nobody else has audited them.

## Report a problem

Write to **robertwalter2003@proton.me** with the subject `Security: Double Sniff`. If you see **Report a vulnerability**
under **Security** in this repository, you can use that instead. Only the maintainer reads either.

Say what an attacker could do, how to repeat it, and which version you used. A small example helps most. An instruction in
a skill that makes Claude do something its user did not ask for counts too.

- You get an answer as soon as possible, usually within seven days.
- Once the problem is confirmed, a fix is released as soon as it is ready, and the release notes name it.
- If you like, you are credited for the report.

## Supported versions

Only the newest release gets security fixes. Please check that the problem still exists there.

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
