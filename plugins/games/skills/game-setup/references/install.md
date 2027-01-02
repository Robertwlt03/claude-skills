# Installing in stages

Versions and ids were read on 29 December 2026 in the public winget repository and on the makers'
pages. Newer is normal: look it up, do not refuse it. Sizes are rough estimates unless marked.
**All Windows commands here are from the documentation, not yet run on Windows.**

```powershell
winget show --id Git.Git -e        # right publisher, right version?
winget install --id Git.Git -e     # one by one; the person confirms license and prompts
```

Then a **new terminal**, then the check. `winget` missing: the person installs "App Installer" from
the Microsoft Store.

## Stage 1: base, for everyone

| Program | winget id | Check | Size |
|---|---|---|---|
| Graphics driver | none: NVIDIA, AMD or Intel | `nvidia-smi` | 1 GB |
| Git for Windows | `Git.Git` | `git --version` | 0.4 GB |
| Git LFS | `GitHub.GitLFS` | `git lfs version` | small |
| Node.js LTS | `OpenJS.NodeJS.LTS` | `node --version` | 0.1 GB |

- **Graphics driver:** an old one causes crashes that look like bugs in the engine.
- **Git:** 2.50.1 or newer. It closed seven security holes in July 2025.
- **Git LFS:** 3.7.1 or newer (CVE-2025-26625), then once `git lfs install`.
- **Node:** the LTS line is 26. Line 22 still works here and ends on 30 April 2027.

Useful, when the need is there: GitHub CLI `GitHub.cli` (then `gh auth login`, done by the person),
PowerShell 7 `Microsoft.PowerShell`, Python `Python.Python.3.14` (local AI tools often want
`Python.Python.3.13`), FFmpeg `Gyan.FFmpeg` (this build is GPL: do not ship it inside a game).

Claude Code runs natively on Windows and needs no WSL. Installed through winget it does **not**
update itself, through its own installer it does.

## Stage 2: one engine

| Engine | Source | Check | Size |
|---|---|---|---|
| Browser | npm, per project | `npm view <package> version` | small |
| Godot 4.8 | `GodotEngine.GodotEngine` | `godot_console --version` | 0.1 GB |
| Unity 6.7 | `Unity.CLI` | `unity editors -i` | 10 to 25 GB |
| Unreal 5.8, 5.9 | `EpicGames.EpicGamesLauncher` | the editor starts | 60 to 120 GB |

- **Browser:** pin exact versions in the project.
- **Godot:** only the console program prints to the terminal. To build a game it also needs the
  export templates in exactly its version, a download of 1.3 GB inside the editor.
- **Unity:** `unity install lts` after the CLI. Modules for phones and the web can only be added to
  editors that the CLI or the Hub installed.
- **Unreal:** installing needs much more free space than the finished engine.
- **Godot with C#** is another package (`GodotEngine.GodotEngine.Mono`) without web export.
- **Unity license:** the person signs in and accepts. Personal is free below 200,000 dollars of
  revenue and funding in twelve months.
- **A running project decides its engine version,** not this list. Read it from
  `ProjectSettings/ProjectVersion.txt`, the `.uproject` or `project.godot` and install that one.
  `doctor.mjs --project <folder>` compares both. On a mismatch install the project's version beside
  the other one; an upgrade is a decision of its own, with a commit and a copy before it.

### Unreal with C++

Visual Studio Community (`Microsoft.VisualStudio.Community`): 2026 from 18.0, or 2022 from 17.14.
Free for one person, also for games that are sold.

- Workloads, chosen by the person in the installer: Desktop development with C++, Game development
  with C++, .NET desktop development, .NET Multi-platform App UI development.
- Toolset **14.50**, at least 14.44.35211. 14.51 is not supported by Unreal 5.9. From
  Visual Studio 18.10 on, 14.50 is an extra component:
  `Microsoft.VisualStudio.Component.VC.14.50.18.0.x86.x64`.
- `doctor.mjs --for unreal` looks for the compiler and the toolset, and for the engine only in
  `Program Files\Epic Games`. An engine somewhere else counts as missing; ask before installing.
  A project with Blueprints only does not need Visual Studio; say so when the check names it as
  missing.

## Stage 3: when the first asset needs it

| Need | Program | winget id |
|---|---|---|
| 3D | Blender | `BlenderFoundation.Blender` |
| Pixel art | Pixelorama | `OramaInteractive.Pixelorama` |
| Painting | Krita | `KDE.Krita` |
| 2D levels | Tiled | `Tiled.Tiled` |
| Sound cutting | Audacity | `Audacity.Audacity` |
| Recording | OBS Studio | `OBSProject.OBSStudio` |

The Blender id goes to the newest version (5.3.1). The long-term version 5.2 comes from blender.org.
Blender is not on PATH after installing. It lies in
`C:\Program Files\Blender Foundation\Blender <version>\blender.exe`; `doctor.mjs` looks there.

## Afterwards

```powershell
winget export -o setup.json     # the list, to repeat it on the next PC
```

Update tools between two milestones, never in the middle of one: branch, update, full test, merge.
An engine is updated per project, not per PC.
