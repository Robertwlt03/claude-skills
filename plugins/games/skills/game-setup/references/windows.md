# Working safely and quickly on Windows

**Commands on this page are from the documentation, not yet run on Windows.** Everything marked
"administrator" the person runs in a window they opened as administrator.

## No sandbox

Claude Code has no sandbox on native Windows; WSL 2 has one, but engines, graphics card and game
windows live on the Windows side, and WSL is slow on Windows files. So the limits come from
elsewhere:

- A Windows account of its own for building games, without private files and without administrator
  rights. Worth it as soon as jobs run unattended.
- Git before every session: a clean state is the way back.
- Narrow permission rules. With Git installed there are two shell tools, Bash and PowerShell. A rule
  that forbids something in one does not cover the other: write it for both, and treat neither as a
  wall.
- No saved store, bank or publisher password in that account's browser.
- Add-ons for engines, MCP servers and ComfyUI nodes run with all rights of the account. Read them
  first, take few.

## The virus scanner stays on

Never add, propose as the quick fix, or script an exclusion. Microsoft's own list of what not to
exclude contains most of what guides for developers recommend: `C:\Users`, temp folders, program
folders, types such as `.exe`, `.dll`, `.js`, `.py`, `.png`, and programs such as `bash.exe`,
`dotnet.exe` and `msbuild.exe`. A poisoned npm package or asset would then run unseen.

What gives speed without that:

1. **Measure.** Is it the scanner at all? Task Manager during a build shows who uses processor and
   disk. Often it is a full disk, a hard disk instead of an SSD, or a sync folder.
2. **Dev Drive.** A volume for projects, package caches and build output. The scanner looks at files
   there a little later instead of while they are opened. Needs Windows 11 (build 22621.2338 or
   newer), 50 GB, 8 GB memory (16 better) and administrator rights. Created under Settings, System,
   Storage, Advanced storage settings, Disks & volumes.
   - Created as a virtual disk file (VHDX) nothing existing is touched. **Formatting an existing
     volume erases it.** That step belongs to the person, never to the agent.
   - C: and USB disks cannot become one. Programs, Visual Studio and engines stay on C:.
   - It uses the file system ReFS. No statement by Epic or Unity about that was found: try one
     project there before moving all.
3. If a measured build is still slow, describe the risk of excluding only that project's generated
   folder (`DerivedDataCache`, `Library`). The person decides and does it themselves.

## Long paths

Windows ends many paths at 260 characters, and engines nest deep. Two switches, both administrator:

```powershell
New-ItemProperty -Path "HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem" `
  -Name "LongPathsEnabled" -Value 1 -PropertyType DWORD -Force
git config --system core.longpaths true
```

A restart may be needed. Each program must support it too, so a short place such as `D:\g\name`
helps more than the switches. Only offer them when a path error really appeared.

## Locked files

Windows does not let go of files that an editor, a running game, a sync service or the scanner has
open. `EBUSY`, `EPERM` or "being used by another process" means: someone has it, not: try harder.

1. Close the game and the editor the normal way, with unsaved work saved by the person.
2. Try again up to five times with a pause of a second or two.
3. Still locked: say which file and who probably holds it. Never end an editor by force; only end
   processes you started, by their own number.

One writer at a time: an agent that changes a scene file while the editor has it open loses, because
the editor writes its own version over it on the next save.

## Scripts that come from a Mac

- PowerShell 5.1, the one on every PC, does not know `&&`. Separate calls, or PowerShell 7.
- Its `>` writes UTF-16. Let the program write its file itself.
- No `chmod`, `sed`, `jq`, `open` or `/tmp`. Small helpers in Node run on both systems.
- Node does not start `.cmd` and `.bat` files such as `npm` without a shell.
- `python` may be a placeholder that only points to the Microsoft Store. `py -3 --version` tells.
- `Player.png` and `player.png` are the same file here and two files on a Linux server. Names in
  lower case avoid it.

## Disk full

Builds need air: about 100 GB free before a large Unreal build, 20 GB before others (judgment).
Show the largest generated folders with their size (`Library`, `DerivedDataCache`, `Saved`, old
builds, package caches), say what each costs when it is made again, and let the person choose.
