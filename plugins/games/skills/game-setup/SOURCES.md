# Sources

This skill is written in its own words. Claude does not load this file; it records where the facts
come from, for anyone who wants to read further. Read between 29 December 2026 and 1 January 2027.
"Notes" means: read for earlier research notes in December 2026, not opened again for this skill.

| Source | License | What this skill draws on |
|---|---|---|
| [Win32_VideoController](https://learn.microsoft.com/en-us/windows/win32/cimwin32prov/win32-videocontroller), Microsoft | See its site, linked, not copied | `AdapterRAM` is a 32-bit number |
| [Maximum path length](https://learn.microsoft.com/en-us/windows/win32/fileio/maximum-file-path-limitation), Microsoft | See its site | 260 characters, the registry value and its command, programs must support it |
| [Dev Drive](https://learn.microsoft.com/en-us/windows/dev-drive/), Microsoft, 13 November 2026 | See its site | Requirements, what belongs on it, later scanning, formatting erases |
| [Exclusions to avoid](https://learn.microsoft.com/en-us/defender-endpoint/defender-endpoint-exclusions-common-mistakes), Microsoft, 5 December 2026 | See its site | Folders, file types and programs never to exclude |
| [Powercfg options](https://learn.microsoft.com/en-us/windows-hardware/design/device-experiences/powercfg-command-line-options), Microsoft | See its site | Commands and minutes as the unit |
| [Hardware for Unreal](https://dev.epicgames.com/documentation/unreal-engine/hardware-and-software-specifications-for-unreal-engine), Epic Games | See its site | 32 GB memory and 8 GB graphics memory recommended |
| [Visual Studio for Unreal](https://dev.epicgames.com/documentation/en-us/unreal-engine/setting-up-visual-studio-development-environment-for-cplusplus-projects-in-unreal-engine), Epic Games | See its site | Versions, workloads, toolset 14.50 recommended, 14.44.35211 the least, no 14.51 |
| [Unity 6.7 requirements](https://docs.unity.com/en-us/engine/6000.7/manual/get-started/install-and-upgrade/getting-started-installing-unity/system-requirements) | Unity terms, linked, not copied | 8 GB memory as the least |
| [Unity CLI](https://docs.unity.com/en-us/unity-cli/use-unity-cli) | Unity terms | `unity install lts`, `unity editors -i`, modules only for its own editors |
| [Godot and version control](https://docs.godotengine.org/en/stable/tutorials/best_practices/version_control_systems.html) | CC BY 3.0 | Ignored files, LFS before the first commit, passwords in `export_presets.cfg` before 4.1 |
| [github/gitignore](https://github.com/github/gitignore), Unity and Unreal templates | CC0-1.0 | Names of generated folders; compared, not copied |
| [About Git LFS](https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-git-large-file-storage) and [its billing](https://docs.github.com/en/billing/concepts/product-billing/git-lfs), GitHub | CC BY 4.0, facts only | Not for GitHub Pages, 2 GB a file, 10 GiB storage and downloads, every version counts |
| [actions/checkout](https://github.com/actions/checkout) | MIT | LFS files are not fetched unless `lfs: true` |
| [Git vulnerabilities, July 2025](https://github.blog/open-source/git/git-security-vulnerabilities-announced-6/), GitHub | See its site | Seven holes, fixed in 2.50.1 |
| [CVE-2025-26625](https://github.com/git-lfs/git-lfs/security/advisories/GHSA-6pvw-g552-53c5), Git LFS | See its site | Fixed in 3.7.1 |
| [Godot: command line](https://docs.godotengine.org/en/stable/tutorials/editor/command_line_tutorial.html), [external editor](https://docs.godotengine.org/en/stable/tutorials/editor/external_editor.html), [requirements](https://docs.godotengine.org/en/stable/about/system_requirements.html), [web](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html) and [iOS export](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_ios.html) | CC BY 3.0, facts only | `--import`, `--headless`, `--quit-after`; ports 6005 and 6006; 4 and 8 GB memory; no C# on the web; iOS only from a Mac |
| [Godot's console wrapper](https://github.com/godotengine/godot/blob/4.8-stable/platform/windows/console_wrapper_windows.cpp) | MIT, read, not copied | It starts the `.exe` beside it and passes on its exit code |
| [Things that exit 0 in Godot](https://forum.godotengine.org/t/things-that-exit-0-in-godot-4-headless-even-though-they-failed-measured-reproducible/145990) (notes) | Forum post of one user | Import is silent about broken scripts since 4.5; ask for a line the game prints |
| [Console tools for Godot](https://godotengine.org/article/godot-foundation-receives-donation-of-console-porting-technology-from-w4-games), 4 December 2026 | See its site | PlayStation 5 and Xbox Series, licensed developers, "sometime in 2027" |
| [Unreal MCP](https://dev.epicgames.com/documentation/en-us/unreal-engine/unreal-mcp-in-unreal-editor), Epic Games | See its site | Port 8000, All Toolsets, client config, no sign-in, experimental |
| [Unreal license change log](https://www.unrealengine.com/eula-change-log/unreal) (search excerpt; the page refused the request) | See its site | The notice needed for the free 1,000,000 dollars, update of 10 December 2026 |
| [Unity CLI instead of the MCP server](https://docs.unity.com/en-us/unity-cli/replace-mcp-server-unity-cli), [commands](https://docs.unity.com/en-us/unity-cli/reference/editor-project-commands), [log files](https://docs.unity.com/en-us/engine/6000.7/manual/get-started/project-configuration/log-files) (the last as search excerpt) | Unity terms, linked, not copied | `unity pipeline install`, `unity status`, Unity 6.0 or later, place of `Editor.log` |
| [Unity terms](https://unity.com/legal/terms-of-service), 16 November 2026, and [Unity Personal](https://unity.com/products/unity-personal) | Unity terms | Agents only through the CLI or an interface Unity names; below 200,000 dollars |
| [Unity pricing](https://unity.com/products/pricing-updates) (notes) | See its site | Console builds need the paid plan |
| [Roblox Studio MCP](https://create.roblox.com/docs/studio/mcp) and [Studio setup](https://create.roblox.com/docs/studio/setup) | CC BY 4.0, facts only | No port, the green light; memory and Windows version |
| [godot-ai](https://github.com/hi-godot/godot-ai) | MIT, page read, code not opened | Ports 8642 and 9500, usage data and its switch |
| [Execution policies](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/about/about_execution_policies), Microsoft | See its site | `RemoteSigned` for one call, files marked as downloaded, group policy wins |
| [Claude Code: MCP](https://code.claude.com/docs/en/mcp), Anthropic | See its site | Scopes, `claude mcp list` and its states |
| [Game Studios: setup-engine](https://github.com/Donchitos/Claude-Code-Game-Studios) and [opencode-gamedev-studio](https://github.com/M1dwix/opencode-gamedev-studio) (notes) | MIT, nothing copied | Ideas only: choosing an engine, comparing versions, reading the import log, a page for a port that does not answer |
| [Claude Code: setup](https://code.claude.com/docs/en/setup) and [tools reference](https://code.claude.com/docs/en/tools-reference), Anthropic | See its site | No sandbox on native Windows, no automatic update through winget, time limits of commands |
| [Node.js release schedule](https://github.com/nodejs/Release/blob/main/schedule.json) | MIT | LTS line 26, end of 22 |
| [Python versions](https://devguide.python.org/versions/) | See its site | 3.10 has ended, 3.11 is the oldest with fixes |
| [nvidia-smi](https://docs.nvidia.com/deploy/nvidia-smi/index.html), NVIDIA | See its site | Power limit in watts, allowed range, administrator rights |
| [microsoft/winget-pkgs](https://github.com/microsoft/winget-pkgs/tree/master/manifests) (notes) | MIT | Program ids and versions; Blender 5.2 has no id of its own; `godot_console` |
| [Godot 4.8 release](https://github.com/godotengine/godot/releases/tag/4.8-stable) (notes) | MIT | Download sizes of engine and templates |
| [Hunyuan3D 2.1 license](https://raw.githubusercontent.com/Tencent-Hunyuan/Hunyuan3D-2.1/main/LICENSE) (notes) | Its own license | Excludes the European Union |
| [Visual Studio Community](https://visualstudio.microsoft.com/vs/community/) and [Unity terms](https://unity.com/legal/terms-of-service) (notes) | See their sites | Free for one person; Personal below 200,000 dollars |
| Porcelain Line, project files and work log of a Roblox horror game by FWJ Studios, published as a free package; read as research notes, 2 January 2027 | None stated, ideas only, nothing copied | One project's experience: the editor closed at night and three parts were written without a run; decisions listed with their price if wrong. The rules in "When the editor closes" are this skill's own |

## Tried here, on a Mac on 1 January 2027

- `git add` without the LFS filter stores the whole file, prints no warning and ends with 0 (Git
  2.54.0).
- With `core.ignorecase=false`, `Wall.FBX` does not match `*.fbx` in `.gitattributes`; with `true`
  it does.

- All tests of `scripts/`. `first-project.mjs` ran with a stand-in for Godot, not with Godot.
- `windows-test.mjs` ran on a Mac from start to end and wrote its file.

## Judgment, no source

- The order of `references/choose.md` and its prices. Ask before every add-on.

- The table of memory, graphics memory and disk in `references/hardware.md`, apart from the two
  figures named there. Sizes of installations, apart from the Godot downloads.
- Free disk before builds, 80 % power, 20 GB kept free on the system drive, the limits of the watchdog, five tries on a locked file,
  one percent as the trial.
- The advice for separate Windows accounts, short paths and lower-case names.

## Not verified

- No command was run on Windows. `first-step.ps1` and `windows-test.ps1` were read and checked by a
  test for words that are not allowed in them; no PowerShell ran them, not even for their syntax.
- The small Godot project was never opened in a real Godot.
- The lines that end a Unity or Unreal log are not documented by their makers. "Exiting batchmode
  successfully now" and "(Engine Initialization) Total time" were found in search excerpts of bug
  reports and forums; "[Project] Loading completed in", "Success - 0 error(s)" and the lines of the
  Unreal build tool are from general knowledge.
- Port 9876 of both Blender add-ons comes from third-party guides; Blender's own page was not read.
- The folder `WinGet\Links` as the place of Godot's commands is from general knowledge.
- No editor was connected to an agent.
- `Get-Partition` and `Get-PhysicalDisk` name the disk below a drive letter; whether that works
  without administrator rights was not tried. Without an answer the result is "could not be read".
- Which files a Unity or Unreal build writes last, and whether the `.exe` keeps an old date, is from
  general knowledge.
- "Build Finished, Result: Failure." and the other lines of failure were written by hand.
- No official figure for the disk space of Unity 6.7, Unreal 5.9 or Visual Studio 2026 was found.
- No statement of Epic or Unity about the file system ReFS was found.
- Blender's page of requirements refused the request; its figures are therefore not quoted.

The code in `scripts/` is my own and contains nothing copied from these sources.
