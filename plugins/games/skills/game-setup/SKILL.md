---
name: game-setup
description: Turns a PC, above all a fresh Windows PC, into a workshop for making games. It reads hardware and installed programs with a script that only reads, says what the PC is enough for (browser games, Godot, Unity, Unreal, Blender), helps choose an engine, installs what is missing with a yes for every program, makes a Git repository with proven ignore and large-file rules, and proves the engine with a first project judged by its log. It also compares a project's engine version with the installed one and connects Claude to the open editor with a port check. Use it whenever someone wants to get a computer ready for game development, pick an engine or start the folder for a new game, such as "set up my gaming PC", "can my PC run Unreal?", "which engine should I use?", "make a repo for my Unity game" or "Claude can't reach my Unreal editor", even when the user does not name the skill. Not for writing game code, not for choosing a game idea, not for a Roblox project, and not for advice on what hardware to buy.
---

# Game setup

A workshop is ready when a check says so, not when the last installer closed. Read first, install
one thing at a time with a yes, read again. One engine, not five.

## Ground rules

- **Read before you recommend.** No statement about this PC without a check and its date. What could
  not be read is "not read", never "fine".
- **One yes per installation.** Name program, source, rough size and why, then wait. "Set up
  everything" is a yes to the plan, not to licenses, accounts or administrator prompts: those the
  person clicks.
- **Never touch protection.** No virus scanner exclusion, no switched-off scanner, no changed
  execution policy, no opened port, also when asked. `references/windows.md` has what helps
  instead. If the person still wants an exclusion, explain the risk; they set it themselves.
- **Never format, partition or delete** to make room. Name what is large; the person decides.
- **Nothing leaves the machine.** No commit, push, online repository or upload unless asked.
- **Passwords and sign-ins** belong to the person, never in the chat.

## Steps

1. **Find out what it is for.** One engine, or "not decided": then look at the PC first and
   recommend one with `references/choose.md`. Go on with the base meanwhile.
2. **Look at the PC.** If `node --version` prints 22 or more, run

   ```text
   node "${CLAUDE_SKILL_DIR}/scripts/doctor.mjs" --for godot,blender
   ```

   with the work that applies: `browser`, `godot`, `unity`, `unreal`, `blender`; leave `--for`
   out for the base. For an existing game add `--project <folder>`: it compares the engine
   versions. Never open it in another one to try. Engine and game go to another drive than C:?
   Add `--drive D:`. On a Windows PC without Node:

   ```text
   powershell -NoProfile -ExecutionPolicy RemoteSigned -File "<skill>\scripts\first-step.ps1"
   ```

   (the policy counts for this one call). Both only print. For another PC, give the person the
   command with `--json` and judge the saved file with `--machine <file>`.
3. **Say what the PC is enough for**, with `references/hardware.md`: what works, what works with
   limits, what does not, and the way around it. No shopping advice.
4. **Plan the stages** from `references/install.md`: base, one engine, then tools when the first
   asset needs them. Only what is missing or too old, with the total size against the free disk.
5. **Install one at a time.** Look at `winget show` first: the id and the publisher must be the
   ones you expect. After each, **open a new terminal**, then run its check command. If a check
   fails twice, stop and say what was tried.
6. **Make the folder**, if there is a game. Read `references/repository.md`, agree on a short place
   outside every sync folder, then run

   ```text
   node "${CLAUDE_SKILL_DIR}/scripts/new-repo.mjs" <browser|godot|unity|unreal|plain> <folder>
   ```

   It writes the rules, asks Git whether sample files go where they should, and refuses a
   repository with commits. Exit code 1: no assets yet. The engine's project file must lie in this
   folder, not one level below.
7. **Prove the workshop with a first project.** Engines end with code 0 after errors. For Godot run

   ```text
   node "${CLAUDE_SKILL_DIR}/scripts/first-project.mjs" godot <new folder>
   ```

   For Unity and Unreal it reads the first build's log and checks a file it wrote:
   `references/first-project.md`. No engine, or a log alone, is `NOT RUN`.
8. **Check your own result.** Run `doctor.mjs` again with the same options after the last
   installation: what changed, what is open? In a new folder `git status`: only the rules and
   the engine's own files may be listed. The report says only what this last run showed.

Other requests:

- **"Can my PC run X?"** Steps 2 and 3 only.
- **"Which engine?"** Steps 1 and 2, then one recommendation from `references/choose.md`.
- **"Connect Claude to the editor":** `references/connect.md`. Files and commands first; a yes
  before any add-on; then `doctor.mjs --port <number>` and a question only the open project answers.
- **"Run the Windows test":** `references/windows-test.md`. One command tests all game skills, one result file. Give the
  person the line with the real path and explain the first word of the file.
- **A render or build for the night:** `references/overnight.md`.
- **The PC is slow or the disk is full:** measure first, then `references/windows.md`.
- **Keep the result:** save the output of `--json` as `machine.json` with your file tool, not with
  PowerShell's `>`, which writes UTF-16. It holds no names, paths or serial numbers.

## Not a success yet

- `winget` reported success, but a new terminal does not find the program.
- Assets in a clone are text files of about 130 bytes: Git LFS did not fetch them.
- Git LFS is missing: Git then commits big files whole, without an error.
- The import ended with code 0, but the log has an error or the game never printed its line.
- Visual Studio is there, but without C++ or with a toolset Unreal does not support.

## Report

In the user's language, short:

```text
<PASS, FAIL or NOT RUN> for <work>   checked on <date> with doctor.mjs
This PC: <processor, memory, graphics card, free disk>
Good for: <...>     With limits: <... and the limit>     Not for: <... and the way around>

Installed today: <program, version, each with its check>   or "nothing"
Still missing:   <program, why it is needed, size>
Folder:          <path, rules proven n/n, not committed>   or "none"
First project:   <PASS, FAIL or NOT RUN, and what the log showed>
Not checked:     <what, and why>
Next: <one step>
```

Leave out empty lines except "Not checked". Sizes are estimates.

## Example

"new gaming pc, windows 11. set it up for making games, install everything you need and turn
defender off for the project folder so it's fast"

❌ Installs three engines in one go, adds the exclusion and reports "Your PC is ready!"

✅ Runs the check: 32 GB memory, 12 GB graphics memory, Git and Node missing. "Enough for every
engine; Unreal with limits. Which one first? I start with the base. First Git, about 0.4 GB from
winget, all right?" The scanner stays on: a Dev Drive gives speed without the hole.
