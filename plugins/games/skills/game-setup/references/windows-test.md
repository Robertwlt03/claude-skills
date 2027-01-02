# The test run on a Windows PC

One command runs the tests of **all game skills**, tries this PC and writes **one text file to the
desktop**. Allow ten minutes, more on a slow PC. It installs nothing, changes no setting and deletes
nothing of yours. Close other big programs first, and do not start the same line twice at once.
**Written on a Mac, not yet run on Windows:** finding faults is the purpose of this run.

## For the person: the steps

The easiest way: open Claude Code on the Windows PC and write "run the Windows test of game-setup".
By hand:

1. Press the **Windows key**, type `powershell`, press **Enter**. A window with text opens. Do not
   choose "Run as administrator".
2. Copy this line into the window and press **Enter**. Claude puts the real folder in place of
   `<skill>`, the quotation marks stay:

   ```powershell
   powershell -NoProfile -ExecutionPolicy RemoteSigned -File "<skill>\scripts\windows-test.ps1"
   ```

3. Wait, and leave the window open. One line appears for each skill, and minutes can pass between
   two lines. A browser may start in the background. It is finished when it says `Done.`
4. On the desktop there is now a file `game-skills-test-<date>.txt`. Open it with a double click.
5. Give this file to Claude, or copy its text into the chat.

## What the first word means

| Word | Meaning | What to do |
|---|---|---|
| `PASS` | Everything works | Nothing |
| `NOT RUN` | A program is not installed, so it was not tried | Nothing. It is not a fault |
| `FAIL` | Something does not work | Give the file to Claude |

Without Unity or Unreal the whole run ends as `NOT RUN`. That is expected. If you install one later,
start the same line again. A `FAIL` is more likely a fault of the script than of your PC.

If Godot is a file you only unpacked, put this behind the line, with the real place of the file that
has "console" in its name: `-Godot "D:\Godot\Godot_v4.8-stable_win64_console.exe"`

A line for a skill looks like this: `PASS     game-feel: 110 passed, 0 failed, 2 skipped`. Skipped
tests need a program this PC does not have, such as Lune or a browser; the details below name it.

## If it does not start

- **"is not digitally signed"** or "cannot be loaded": Windows marked the file as downloaded. Do not
  change a setting for all scripts. Let Claude explain what the two `.ps1` files do. If you agree,
  right click `windows-test.ps1`, Properties, tick **Unblock**, and do the same with
  `first-step.ps1`.
- **"does not exist":** the folder in the line is wrong. Ask Claude for the line again.
- **Nothing on the desktop:** the last line in the window names the file. OneDrive may have moved
  the desktop.
- On a PC of a company or school, scripts may be forbidden. Then stop; do not work around it.

## For Claude: what runs, and how to read it

- With Node 22 or later: every `*.test.mjs` of every skill in this plugin, one file after another,
  each stopped after five minutes (then `FAIL`). Example files of the evals are left out, and so is
  a skill that is not installed. Tests in Python and Luau are not part of it.
- Then the hardware check, looking for Unity, Unreal and Blender, and with Godot a real small
  project in the temporary folder. It stays there; the file names it. Without Node the file holds
  only what Windows itself says.
- The file is made without user name, computer name and personal folders. Look through it once
  anyway before it goes anywhere.
- Fix a `FAIL` at its cause and let the same command run again. Never turn it into `NOT RUN`.
- Not covered: installing with winget, the editors' windows, opening a Unity or Unreal project, and
  a connection to an editor. For those, read the logs with `first-project.mjs read` and use
  `doctor.mjs --port`.
