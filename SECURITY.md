<p align="center">
  <img src="assets/sketches/head-security.svg" alt="Double Sniff security: what runs on your machine, and how to report a problem." width="100%">
</p>

# Security

The packs contain no hooks, no MCP servers and nothing that starts by itself. Skills are text that Claude follows.
The small scripts below run only when a skill calls them.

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
| `play-check.mjs` | games, `game-slice` | Plays a small browser game without a browser. **Runs the game file and the players file it is given** | – | Only with `--out`: a log and a result in that folder |
| `page-check.mjs` | games, `game-slice` | Plays a browser game with real keys and touch. **Runs the game file and the players file it is given**; the page cannot look up internet addresses | Chrome or Edge with a throwaway profile | Pictures, a log and a result in `page-check/` beside the game, or where you say, replacing its own older ones |
| `browser-check.mjs` | games, `game-project` | Plays a browser game with real key presses. **Runs the project's own code and tests**; the page itself cannot reach the internet | Chrome or Edge with a throwaway profile, a server on your own computer only | `.check/` in the project |
| `serve.mjs` | games, `game-project` | Shows a browser game on your own computer only, until you stop it | – | – |
| `godot-check.mjs` | games, `game-project` | Judges a Godot project by its log. **Runs the project's own code and tests** | Godot, the finished game | `reports/godot-check/` in the project; Godot writes its own import files |
| `unity-check.mjs` | games, `game-project` | Judges a Unity project by its reports. **Runs the project's own code and tests** | Unity's command line tool, the finished game | `Logs/unity-check/` in the project, and a build where you say, replaced only with `--force` |
| `unreal-check.mjs` | games, `game-project` | Judges an Unreal project by its reports. **Runs the project's own code and tests** | Unreal's build tools, the finished game | `Saved/Checks/` in the project. Old packages stay there and fill the disk until you delete them |
| `plan-check.mjs` | games, `game-project` | Checks that every proof in a plan is there and belongs to the present game | – | `.check/plan/` in the project |
| `best-build.mjs` | games, `game-project` | Keeps a copy of the last good version. `back` only shows its plan. **`back --yes` replaces game files and takes out added ones**, never follows links, and undoes itself if a step fails | – | `.best/` in the project; the undone version lies in `.best/undone-<time>/` |
| `doctor.mjs`, `first-step.ps1` | games, `game-setup` | Read a PC's hardware and program versions. With `--port`, the first also tries whether an editor answers on your own computer. Print no user names, paths or serial numbers. The second is started with the policy `RemoteSigned` for that one call | Installed programs, only to ask for their version | – |
| `new-repo.mjs` | games, `game-setup` | Makes a folder a Git repository with rules for large files and tests them. Never commits | `git`, `git lfs` | `.git`, `.gitignore`, `.gitattributes` in the folder you name; replaces rules only with `--force` |
| `first-project.mjs` | games, `game-setup` | Makes a small Godot project and proves that it runs. With `read`, judges a log of Unity or Unreal and looks at the time and size of one built file | Godot; nothing with `read` | Only the new folder; replaces nothing. Nothing with `read` |
| `windows-test.ps1`, `windows-test.mjs` | games, `game-setup` | Test a Windows PC and **run the tests of all game skills**. Started with the policy `RemoteSigned` for that one call | PowerShell, every `*.test.mjs` of this pack and what those start (Git, Chrome or Edge, Lune), Godot, and other programs only to ask for their version | One text file on the desktop, without user or PC name, and a small project in the temp folder, which stays. The tests delete only their own temp folders |
| `asset-check.mjs`, `license-check.mjs` | games, `game-assets` | Measure pictures and sounds, and compare them with the license list | ffmpeg, only with `--ffmpeg` | A result and a log in `checks/`; credits only where you say; with `--seal`, approvals in the license list |
| `overview.mjs` | games, `game-assets` | Builds a page to look at pictures and listen to sounds | – | One page where you say, replaced only with `--force` |
| `make-starter.mjs` | games, `game-assets` | Draws simple icons and tiles and computes simple sounds | – | The export folder, the license list and `checks/starter/` |
| `make-sheet.mjs` | games, `game-assets` | Joins single pictures into one sheet with a list of its frames | – | The sheet, its list and `checks/sheet/` |
| `clean-picture.mjs` | games, `game-assets` | Repairs a generated sprite; the original stays | ffmpeg, only with `--ffmpeg` | One picture or the slices of a sheet, and `checks/clean/` |
| `findings-check.mjs` | games, `game-playtest` | Compares findings with the notes they quote | – | A result and a log beside the findings |
| `form-report.mjs`, `codes-check.mjs` | games, `game-playtest` | Count form answers and check sorted comments. Hide names and addresses in the columns marked private | – | Reports, a result and a log beside the answers |
| `video-sheets.mjs` | games, `game-playtest` | Cuts a recording into picture sheets and measures still, black and silent stretches. Refuses web addresses and playlists. **Sends nothing itself, but a sheet that the AI opens is sent to the AI service** | `ffmpeg`, `ffprobe`, or the programs named in `FFMPEG` and `FFPROBE` | Sheets, a list and a result in the folder you name; replaces its own only with `--force` |
| `picture-test.mjs` | games, `game-launch` | Calculates and judges tests of store pictures | – | `judge` writes a result and a log in `launch-check/picture-test`, or where you say, replacing its own older ones |
| `countdown.mjs`, `store-check.mjs` | games, `game-launch` | Count back from a release date, and check a store page | – | A result and a log in `launch-check/`, or where you say |
| `steam-build-check.mjs` | games, `game-launch` | Reads the Steam build scripts and the game files before an upload, with the scripts and settings beside them and one folder up. Never logs in, uploads or prints a password | – | A result and a log |
| `reach.mjs` | games, `level-design` | Calculates jumps, checks a level file and the level that was built | – | Only with `--out`: a log and a result in that folder |
| `plan.mjs`, `starter.mjs`, `jump-log.mjs` | games, `level-design` | Draw a level's plan, write a first level file, and read recorded jumps | – | One drawing, replacing only its own; one new level file, never replaced; nothing |
| `graybox.gd`, `GrayboxLevel.cs`, `graybox_level.py` | games, `level-design` | Build gray boxes from a level file, or read them back | Run in Godot, Unity or Unreal | The scene, prefab or actors they made themselves. They stop when a person has changed them |
| `ui-check.mjs`, `ui-dump.js` | games, `game-ui` | Measure a game's interface; the second runs inside the page | – | A result and a log beside the measured file, or where you say |
| `ui-wiring.mjs` | games, `game-ui` | Searches a project for labels and windows that nothing fills or opens | – | Only with `--out` |
| `ui-measure.mjs` | games, `game-ui` | Measures a page at every screen size. **Runs the page and the `--state` code it is given; the page can reach the internet** | Chrome or Edge with a throwaway profile, ended and deleted on every exit, and a server on your own computer only | `ui-measure/` |
| `feel-scan.mjs`, `feel-check.mjs` | games, `game-feel` | Search code for actions without feedback, and judge a recording of the running game or of a cutscene | – | Only with `--out`: a result and a log, replacing older ones |
| `model-manifest.mjs`, `kit-check.mjs` | games, `game-model` | Compare an exported model with what an engine imported, and test a kit's pieces | – | A list beside the model, replaced only with `--replace`; results in `checks/` |
| `sprite-check.mjs`, `glb-check.mjs` | games, `game-animation` | Measure drawn animation and 3D clips | – | A report where you say |
| `fall-check.mjs` | games, `game-animation` | Measures a recorded fall | – | A report where you say, over a foreign file only with `--force` |
| `make-textures.mjs`, `preview.mjs` | games, `game-effects` | Compute particle pictures, and build a page that plays effects. The page loads nothing from the internet | – | Pictures or one page where you say, replaced only with `--force` |
| `effect-check.mjs` | games, `game-effects` | Judges effect descriptions and their pictures | – | Only with `--json`: a report |
| `scan.mjs` | games, `roblox-check` | Lists remotes and suspicious places in Luau code and in places saved as XML | – | – |
| `new-game.mjs` | games, `roblox-starter` | Writes a new Roblox project from its template | – | Only a new or empty folder; replaces nothing |
| `check-game.mjs` | games, `roblox-starter` | Checks a Roblox project. **Runs the project's own tests** | Rojo, StyLua, selene, luau-lsp, Lune | `build/` in the project |
| `build-mark.mjs` | games, `roblox-starter` | Shows whether Studio runs the code on the disk | – | `build/BuildMark.txt`; nothing with `--seen` |
| `audit-file.luau`, `audit-place.luau` | games, `roblox-check` | Look through a saved or an open place without changing it | Run in Lune or Studio | – |
| `check_model.py`, `compare_outline.py` | games, `game-model` | Measure a 3D model | Run in Blender | A report, if you name a file |
| `check_set.py`, `bend_test.py` | games, `game-model` | Measure whether models fit together and how a figure bends | Run in Blender | Reports and pictures in the folder you name |
| `make_lods.py`, `bake.py` | games, `game-model` | Make simpler versions of a model, and bake its surface into pictures | Run in Blender | Models and pictures where you say, replaced only with `--replace`; old results of their own are cleared |
| `build_….py`, `preview.py`, `render_turntable.py` | games, `game-model` | Build the example models and draw them | Run in Blender | Models and pictures. They replace a file only with `--replace` |
| `make_examples.py`, `check_clip.py`, `pose_strip.py` | games, `game-animation` | Compute, measure and draw animation clips | – | Clips, a report or a picture, where you say |
| `blender_clip.py` | games, `game-animation` | Moves clips between Blender and other formats | Runs in Blender | Only the files you name |
| `….luau` | games: `level-design`, `game-ui`, `game-animation` | Build, measure or play things in Roblox Studio | Run in Studio | Changes to the open place. The level builder touches only its own folder |

Next to some scripts lie their tests (`….test.mjs`, `test_….py`, `….test.luau`). Only `windows-test.mjs` starts tests.
Other files there are parts that the scripts above load, or code a skill copies into your game, such as
`settings.mjs` (saves settings in the player's browser) the recorders of `game-feel` (print to the console), the players of
`game-effects`, and `Ragdoll.luau` of `game-animation`. That last one switches joints, pushes characters and removes the bodies
of dead NPCs in your running game.

None of the scripts sends your data over the network. A page or a game they start can still load what it links to, such
as a font or a library, unless the table says otherwise.

### Other software a skill may use

| Software | Skill | Asks first? |
|---|---|---|
| mflux and a picture model (5.3 GB), or a Hugging Face server that gets your prompt | `image-prompts` | Yes |
| Blender (about 360 MB) | `design-direction`, `game-model`, `game-animation` | Yes |
| Git, Node, game engines, Visual Studio, Blender and other tools for games | `game-setup` | Yes, for every single program |
| GSAP, an animation library | `design-direction` | Yes, before it is installed. In a single page it is a link to jsDelivr |
| Rokit, Rojo and other Roblox tools | `roblox-starter` | It asks first, then installs them to check the new project |

## What it does to your files

Commit or make a copy before you start.

| Skill | What it touches | How to get back |
|---|---|---|
| `lean-code`, `code-cleanup`, `ui-polish` | Edit files in your project | Git |
| `review-until-clean` | Fixes files, and breaks lines on purpose to test your tests | It works from a copy outside the project and names that folder in the chat |
| `split-changes` | Creates a stash and one worktree for each part, after you agree to the split | The named stash stays until you remove it |
| `ticket-batch` | Starts chats, each with its own worktree, and uses stashes | Named stashes. It starts only by hand |
| `game-project` | `best-build.mjs back --yes` replaces game files and takes out added ones, after showing you the list | `.best/undone-<time>/` holds what it undid. Not after a power cut midway: then the files moved out lie there |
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
