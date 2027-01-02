---
name: game-project
description: Takes a working prototype or a decided game idea to a finished build in the browser, Godot, Unity, Unreal, Roblox or a smaller engine. It settles stage, genre and engine, lays the base every game needs (versioned saves, settings, named input, text keys, sound, crash reports with consent), has one agent build and a second one play without seeing the code, accepts a requirement only with a fresh proof from the running build, undoes changes that made play worse, measures what one finished level costs before making more, and ends by playing the packaged game with an old save. Use it whenever a game should grow past its prototype, be repaired, updated or finished, such as "turn my prototype into a full game", "add saves and settings to my game", "the economy breaks after an hour" or "is this build ready?", even when the user does not name the skill. Not for a first prototype, store pages and marketing, evaluating test sessions with people, or setting up and auditing Roblox code.
---

# Game project

## Ground rules

- **The running build decides,** not exit code 0 or a nice picture: read log and state.
- **Builder and player are two agents.** The player never sees the code.
- **Only people judge fun.**
- **Keep what is there:** layout, `PLAN.md`, engine version, art.
- **Explain terms** like build.
- **Nothing leaves the machine or gets installed** unless the user asks: no commit,
  push, upload, account or package.

Decide alone and note it: names, files, tests, tuning, order. **Ask first:** the save format once
players have saves; online play; a new framework, plugin or engine version; deleting content;
anything that costs money or sends data.

## 1. Settle three things

**Stage.** Start the game, then name it.

| You find | Stage | Leave it when |
|---|---|---|
| decided idea or rough prototype | base | win, loss, restart, save, quit and load work |
| base stands, content rough | finished piece | one piece is final, a second one timed |
| cost per piece known | content | it can be played from start to end |
| nothing new planned | finish | the packaged game passes step 5 |
| players have it | update | saves of every released version load |

**Engine:** from `project.godot`, `ProjectSettings/ProjectVersion.txt`, `*.uproject`,
`default.project.json` or `package.json`. Without a project, the genre file names a default; the
user's wish and an installed engine win. A version newer than these files: look it up.

**Genre.** From `references/genres/` take the file for what the player does most.

## 2. Load at most four more files

`<engine>` is `browser`, `godot`, `unity` or `unreal`. `references/roblox.md` replaces the engine
files for Roblox. Others: `references/more-engines.md` and
`references/platforms/{fortnite,minecraft,vr}.md`. In all files
`<skill>` is `${CLAUDE_SKILL_DIR}`.

| Stage | Files under `references/` |
|---|---|
| check never ran on this computer: a separate agent | `<engine>/loop.md`, `<engine>/first-run.md` |
| base | `<engine>/loop.md`, `<engine>/changes.md`, `shared/base-systems.md`, genre |
| finished piece | `<engine>/loop.md`, genre, `shared/first-minutes.md`, `shared/production.md` |
| content | `<engine>/loop.md`, genre, `shared/production.md`, `shared/balance.md` |
| finish | `<engine>/loop.md`, `<engine>/ship.md`, `shared/performance.md`, one topic |
| update | `<engine>/loop.md`, `<engine>/ship.md`, `shared/base-systems.md` |

A topic takes a free place or replaces the row's last file: `shared/online.md`,
`shared/phone.md`, `shared/console-ready.md`, `unreal/systems.md`. Small request: loop file, one
topic, steps 4 to 6.

## 3. Write the requirement list

In `PLAN.md`, before building; each line is what a player notices:

```text
Goal: <what the player does, how long, on what device>   Stage: <stage>
| # | Requirement | Check | State | Proof |
| 7 | Quitting in room 3 returns me to room 3 | quit, start | proven | <log> "pass  save" |
Cut: <what is out, and why>      Decisions: <date, choice, reason>
```

States: `open`, `never run` (only written), `built` (it ran), `proven`. **At most one line is
`never run`:** if the game cannot start, stop or do only independent work. Only the running game
makes a line `proven`: name the file the check wrote, quote the test's whole name. Own pictures
and logs go into `proof/`, with `build <id>`. Touching a feature sets it back to `built`. Mark
your own lines "assumed".

`STATUS.md`, at most 30 lines: done, open, next, how to run, `Best build:` (id, check, replay),
`Tried:` (change, both numbers).

## 4. Build, play, repair

1. Take one requirement, search for existing code, build it with rules apart from display and
   values in a data file. A moved prototype first plays the same seeded run as before.
2. Run the engine's check from `loop.md`. Without a script, delete the old report first.
3. Read back positions, sizes, references, and the state around each control. Press real input,
   not the function behind it. Close the first screen with a real pointer and touch, in the
   game's own camera mode, never by code.
4. Break each new check once on purpose, see it fail, then restore.
5. When a group of requirements stands, start the **player**, a separate agent, with start
   command, goal, controls and the command that prints the state; no code, no list, no hints. It
   wins, loses, restarts, compares all values with a fresh start, starts twice, holds a key across
   every screen change, and reports actions, values, hesitations.
6. Confirm reports before repairing. Save the solved run as a replay.
7. `node "${CLAUDE_SKILL_DIR}/scripts/plan-check.mjs" <project>`: false proofs and a second
   `never run` line fail. Look at "not run" yourself.
8. All proven? `node "${CLAUDE_SKILL_DIR}/scripts/best-build.mjs" keep <project> --result
   <check-result.json>`. Then one **improvement round:** change one thing at the player's earliest
   hesitation, replay this route and another. Not better, or the other worse: `back <project>`
   lists the files it replaces or removes. Show them and **ask**; after a yes add `--yes`, check
   again. Two rounds without gain: wrong cause.

Without a second agent, play from the goal alone; call it weaker. After three failed repairs
of one fault, ask or shrink the feature.

## 5. Before the word "finished"

Package the game and use the package:

- outside the project folder, play to the end, lose, restart, quit, and load a save from every
  released version;
- play every level, wave or variant twice to its end; name those you could not;
- table in `PLAN.md`: each feature by keyboard and mouse, touch, controller: what you saw, "not
  offered" or "not tried";
- try 30, 60, 144 and 240 Hz, and no network;
- run `plan-check.mjs` with `--finished`.

## 6. Check your own result

Is every claim backed by a run **after** the last change? Did the check find all expected tests? Is
anything `never run`, an input cell empty, something cut back in? Correct it, run again, and report
in the user's language, empty lines kept:

```text
<game>, stage <stage>, build <version>      Start it: <command or file>
Proven in the build:   <n of m requirements; the command that shows it>
Found and repaired:    <fault, cause>
Improved:              <change, both routes before and after, kept?>
Open or not checked:   <what, and why>
Played by an agent:    <wins, losses, restart equal? or "no, because">
Judged by people:      not yet
Needs your decision:   <one or two questions>
Next:                  <one step>
```
