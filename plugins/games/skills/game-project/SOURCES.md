# Sources

This skill is written in its own words. Claude does not load this file; it records where the ideas
come from, for anyone who wants to read further. All sources were read between 28 December 2026 and
2 January 2027. "Notes" means: taken from research notes, not opened again while writing.

## Main file, base systems, balance, production

| Source | License | What this skill draws on |
|---|---|---|
| [GUI Agents for Continual Game Generation](https://arxiv.org/html/2605.28258), Huang et al., May 2026 | See the page, cited | Builder and player apart. 200 browser games: 52.2 % of the criteria with a coding agent, 66.8 % with a separate playing agent; on one model, self-checking in its place 58.7 instead of 72.3 %. Browser games only, graded by a model |
| [Off-the-Shelf Autonomous Agents for Game Playtesting](https://arxiv.org/html/2611.31570), Maniar and Banatt, November 2026 | See the page, cited | Playing agents found 43.8 to 64.6 % of 48 planted faults, so a clean report proves little; solved runs become replays without a model |
| The Agentic Indie: [25 November](https://agenticindie.substack.com/p/you-can-prompt-a-pretty-game-you), [measuring fun](https://agenticindie.substack.com/p/how-to-measure-fun-in-code), [920 tips](https://agenticindie.substack.com/p/920-tips-for-ai-agents), 2026 | None stated, linked, not copied | One developer's own numbers from one unreleased game: 23 to 45 %, 62 to 25 %, health plus 40 %, speed plus 8 %, the 2-point limit, the held key on 5 of 5 screens, 240 Hz, breaking a check on purpose |
| [gamedev-craft](https://github.com/ndragun92/gamedev-craft) | MIT | Presses shifted by 50, 100 and 150 ms, about 70 % at 100 ms, a data value without behavior, jump tools that do not save. Ideas only, no text or code. Timing numbers from its playtesting skill |
| [Value chains](https://lostgarden.com/2021/12/12/value-chains/), Daniel Cook, 2021 | None stated, linked, not copied | Every output needs a user; endless sources flood one-time sinks |
| [Game Balance Concepts](https://gamebalanceconcepts.wordpress.com/), Ian Schreiber, 2010 | CC BY 3.0 US | Err on the weak side, solving a counter table, rarely chosen is not always weak; own wording. Notes; the 25, 50, 25 example was calculated again |
| [Balancing multiplayer games](https://www.sirlin.net/articles/balancing-multiplayer-games-part-3-fairness), David Sirlin | See the site, linked, not copied | Empty "broken" first, then "useless"; new moves slightly strong. Notes |
| [Water finds a crack](https://www.designer-notes.com/?p=369), Soren Johnson, 2011 | See the site, linked, not copied | Players take the dull best way. Notes |
| [Prototypes and vertical slice](https://ltpf.ramiismail.com/prototypes-and-vertical-slice/), 2022, and [Ship or shrink](https://ltpf.ramiismail.com/ask-rami-ship-or-s-hr-ink/), 2026, Rami Ismail | See the site, linked, not copied | The second piece gives the estimate; a moved date needs a cut |
| [One-way doors](https://ltpf.ramiismail.com/one-way-doors/), 2023, and [75-20-5](https://ltpf.ramiismail.com/75-20-5/), 2026, Rami Ismail | See the site, linked, not copied | The yes or no page between stages (notes); peaks, build-up, background |
| [Simpocalypse, hours](https://gamedeveloper.com/business/how-much-time-does-it-take-to-make-an-indie-game---case-study-on-simpocalypse), 2021 | See the site, linked, not copied | 2,000 of 6,350 logged hours were development; settings, translation and release as work estimates forget |
| [Xbox guideline 105](https://docs.xbox.com/build/game-principles/accessibility/xag-deep-dives/xag-105-audio-accessibility) | See the site, linked, not copied | Six volume groups and mono |
| [Steam Cloud](https://partner.steamgames.com/doc/features/cloud) | See the site, linked, not copied | Small files, one path per account, no graphics settings |
| [§ 25 TDDDG](https://www.gesetze-im-internet.de/ttdsg/__25.html) | Official text | Consent for storing and reading on a device, and its two exceptions. Not legal advice |

## Plan check, best build, same run, improvement round, first run

Ideas taken from the public descriptions of two skill collections, read for a comparison on
January 1, 2027. No code, text or file format was taken over, and none of their code was opened.

- [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills),
  Apache-2.0, its game-loop skill and checkpoint page: remembering the best build, noticing a changed
  file, thinking again after two failures, throwing away a change that made play worse,
  keeping the person's own work out of an undo
- [Claude-Code-Game-Studios](https://github.com/Donchitos/Claude-Code-Game-Studios), MIT, its page on
  growing a prototype: playing the same seed before and after the move and stopping at a difference.
  Its note that a test tool ended with 0 without finding a test led to the misspelled test in
  `first-run.md`

Everything else there is this skill's own: the build id from the files' content, the rules for what
counts as proof, the undo that shows its plan first and lays the undone version aside, two routes per change, and the planted
faults. The numbers in the browser page come from a run on January 1, 2027; those of the other three
pages are counted from the starters and the wording of the scripts, **not from an engine**.

## Never run, first screen, every variant twice, anomalies

- Porcelain Line, project files and work log of a Roblox horror game by FWJ Studios, published as a
  free package, license none stated: ideas only, no code, text or picture taken. Read as research
  notes on 2 January 2027. It is **one** project built with an AI agent in about two and a half days,
  its log is an edited extract, and nothing of it was repeated for this skill. Lessons drawn from
  it: three parts written while the editor was closed; a first window that could not be clicked in
  the published game because the first-person camera held the mouse; harm 0.06 s after the warning;
  forcing rare states in Studio; 29 variants played in 57 rounds; clues drawn on faceless heads;
  a table of features and input devices that showed hints no device could use; the rules for
  spot-the-anomaly games; the first black picture and the covered window
- Advice from makers and testers in a game-making community, from research notes of 2 January 2027,
  license none stated, ideas only: openings of two minutes before the first own action were
  disliked, and one tester asked for 10 seconds; too much and too little explanation were both
  common complaints. Opinions, not measured
- A second free package on cutscenes, license none stated, ideas only, from the same notes: show an
  opening once, and offer it again after a loading failure
- Three flashes or below threshold, W3C,
  https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html, opened 2
  January 2027, facts only: at most three flashes in any second. Counting lamps in the room too is
  this skill's reading
- This skill's own: the rule of at most one line that was never run, and how `plan-check.mjs` treats
  it; 0.7 s as a start for the time to answer a warning

## Browser

- npm registry, versions of phaser, three, @babylonjs/core, vite, typescript, @playwright/test,
  electron, steamworks.js, steamworks-ffi-node, https://www.npmjs.com, read January 1, 2027:
  version table, last steamworks.js release August 2024
- Phaser migration skill v3 to v4,
  https://raw.githubusercontent.com/phaserjs/phaser/HEAD/skills/v3-to-v4-migration/SKILL.md, MIT,
  opened January 1, 2027: the Phaser table and the silent traps
- three.js Migration Guide, https://github.com/mrdoob/three.js/wiki/Migration-Guide, wiki license
  not checked, facts only, opened January 1, 2027: renames and removals with release numbers
- three.js notes for language models, https://threejs.org/docs/llms.txt, repository MIT, opened
  January 1, 2027: import map from another server, choice of renderer, TSL
- Vite 8 migration, https://vite.dev/guide/migration, MIT, opened January 1, 2027: Rolldown and
  Oxc, rolldownOptions
- Poki, Web engine, https://developers.poki.com/guide/web-engine, no license stated, facts only,
  opened January 1, 2027: 5 MB first and 8 MB in total
- Poki, Requirements and quality, https://developers.poki.com/guide/requirements-quality, facts
  only, opened January 1, 2027: no outside requests, playable when localStorage is restricted
- Poki, How we partner with you, https://developers.poki.com/guide/revenue-deal-types, facts only,
  opened January 1, 2027: web-exclusive and non-exclusive agreement
- Poki, Building web browser games 2026, https://poki.com/blog/building-web-browser-games-2026,
  facts only, opened January 1, 2027: about 68 % of players with WebGPU in June 2026
- Poki, What makes a high-quality browser game,
  https://poki.com/blog/what-makes-high-quality-browser-game, May 16, 2026, facts only: 72 % opened
  January 1, 2027; 40 to 6 MB and 50 % from notes of December 2026
- itch.io, HTML5 games, https://itch.io/docs/creators/html5, facts only, opened January 1, 2027:
  1,000 files, 500 MB, 200 MB per file, 240 characters, letter case
- CrazyGames, Technical requirements, https://docs.crazygames.com/requirements/technical/, facts
  only, opened January 1, 2027: 50, 20 and 250 MB, 1,500 files; relative paths from notes of
  December 2026
- YouTube Playables, Stability requirements,
  https://developers.google.com/youtube/gaming/playables/certification/requirements_stability,
  facts only, opened January 1, 2027: bundle, save and load limits
- Discord, Activities networking,
  https://docs.discord.com/developers/activities/development-guides/networking, facts only, opened
  January 1, 2027: no WebRTC; proxy from notes of December 2026
- web.dev, Storage for the web, https://web.dev/articles/storage-for-the-web, facts only, opened
  January 1, 2027: Safari clears storage after seven days of use without a visit
- Steamworks, Steam Overlay, https://partner.steamgames.com/doc/features/overlay, linked, not
  copied; the need for steady drawing from notes of December 2026
- BrowserGaming, WebGPU vs WebGL performance,
  https://browsergaming.com/guides/webgpu-vs-webgl-performance/, November 24, 2026, facts only,
  opened January 1, 2027: nine of ten games equal at 60 Hz, on one Mac
- BrowserGaming, three.js draw calls, https://browsergaming.com/guides/three-js-draw-calls/,
  December 11, 2026, facts only, opened January 1, 2027: 25 games, median 185, on one Mac
- BrowserGaming, Which three.js version AI writes,
  https://browsergaming.com/guides/latest-three-js-version-with-ai/, December 16, 2026, from notes
  of December 2026: npm view first, npm update stays within a 0.x minor version
- Anderson Mancini, blog, https://andersonmancini.dev/blog, 2026, from notes of December 2026: cold
  cache, compileAsync with camera and render target, saves with a spare copy that never overwrite a
  newer one
- WebGameBench, https://arxiv.org/abs/2605.17637, and WorldCoder-Bench,
  https://arxiv.org/abs/2606.01869, 2026, from notes of December 2026: test state instead of
  pictures, play to the end and restart
- OpenGame, https://arxiv.org/abs/2604.18394, 2026, from notes of December 2026: repair log, silent
  faults in puzzle and strategy games, limited repair rounds
- OpenFront, https://github.com/openfrontio/OpenFrontIO, AGPL-3.0, idea only, no code, from notes
  of December 2026: a check that rules use no page, clock or chance
- glTF Transform CLI, https://gltf-transform.dev/cli, MIT, from notes of December 2026: inspect
  first, optimize defaults do not suit every scene
- Khronos KTX Artist Guide, https://github.com/KhronosGroup/3D-Formats-Guidelines, license not
  checked, from notes of December 2026: KTX2 saves graphics memory rather than download
- mulberry32 by Tommy Ettinger, public domain: random generator in the starter
- Poki, revenue deal types, https://developers.poki.com/guide/revenue-deal-types

## Godot

- Godot 4.8 source: core/io/logger.cpp and logger.h, core/object/script_backtrace.cpp,
  main/main.cpp, modules/gdscript/gdscript.cpp, platform/windows/console_wrapper_windows.cpp,
  servers/display/display_server_headless.cpp, core/io/json.cpp,
  https://github.com/godotengine/godot/tree/4.8-stable, MIT: log format, exit codes, console
  program and its process job, headless input, JSON error line
- Godot 4.8 class reference (Input, ResourceLoader, DirAccess, ProjectSettings, FileAccess),
  https://github.com/godotengine/godot/tree/4.8-stable/doc/classes, MIT source, documentation CC BY
  3.0: parse_input_event against action_press, unordered list_directory, warning settings off by
  default, old fallback values for stretch
- Godot documentation, command line tutorial,
  https://docs.godotengine.org/en/stable/tutorials/editor/command_line_tutorial.html, CC BY 3.0:
  options, unknown options are ignored, doctool, write-movie
- Godot upgrade guides for 4.5, 4.6, 4.7 and 4.8,
  https://docs.godotengine.org/en/stable/tutorials/migrating/upgrading_to_godot_4.8.html, CC BY
  3.0: table of silent changes and new defaults
- Godot release policy, https://docs.godotengine.org/en/stable/about/release_policy.html, CC BY
  3.0: support state per version, estimate for 4.9
- Godot releases, https://github.com/godotengine/godot/releases: 4.8 of 10 December 2026
- Godot release pages 4.7 and 4.8, https://godotengine.org/releases/4.8/ and
  https://godotengine.org/releases/4.7/: AreaLight3D, offset transforms, Trail3D, contact shadows,
  UI sounds; screen readers on phones and inverse kinematics taken from research notes
- Godot documentation, exporting (projects, Windows, web, Android, iOS), data paths, project
  organization, https://docs.godotengine.org/en/stable/tutorials/export/exporting_projects.html, CC
  BY 3.0: include filter, credentials file, signing variables, AAB, equal keystore passwords,
  one-thread web default, user folder, case-sensitive pack
- Godot documentation, pipeline compilations,
  https://docs.godotengine.org/en/stable/tutorials/performance/pipeline_compilations.html, CC BY
  3.0: shader baker not with --headless, hidden copy of effects, counters Mesh and Surface
- Godot documentation, scene file format,
  https://docs.godotengine.org/en/stable/engine_details/file_formats/tscn.html, CC BY 3.0: uid and
  unique_id
- Things that exit 0 in Godot 4 headless even though they failed, Godot Forum, October 2026,
  https://forum.godotengine.org/t/things-that-exit-0-in-godot-4-headless-even-though-they-failed-measured-reproducible/145990,
  linked, not copied: false successes, false alarms and hanging tools, measured on 4.4.1 to 4.7.2
- gdUnit4 6.2.3, 1 November 2026, https://github.com/godot-gdunit-labs/gdUnit4, MIT: start options,
  supported versions, success when no test is found
- GUT 9.7.1, 10 July 2026, https://github.com/bitwes/Gut, MIT: start options, report format
- winget manifest GodotEngine 4.8,
  https://github.com/microsoft/winget-pkgs/tree/master/manifests/g/GodotEngine/GodotEngine/4.8:
  commands godot and godot_console
- JAMER (JamSet and JamBench), June 2026, https://arxiv.org/abs/2606.19830: 80.4 to 5.7 percent
  from small to large projects
- GameDevBench, February 2026, https://arxiv.org/html/2602.11103v1: 33.3 to 47.7 percent for Claude
  Sonnet 4.5 with visual feedback; that it was video comes from research notes
- Thousands of 2D enemies in plain GDScript, Godot Forum, November 2026,
  https://forum.godotengine.org/t/thousands-of-2d-enemies-in-plain-gdscript-flat-arrays-a-counting-sort-grid-and-multimesh/146378:
  12.5 against 91.3 ms, one author, Godot 4.3
- From Desktop Dreams to Mobile Reality, GodotCon, April 2026,
  https://talks.godotengine.org/godotcon-ams-2026/talk/TPMYXN/, from research notes: render passes
  on phones
- GodotSteam, exporting and shipping, https://godotsteam.com/tutorials/exporting_shipping/, and
  license https://codeberg.org/godotsteam/godotsteam/raw/branch/godot4/license.md, MIT NO-AI:
  normal templates, files to ship, steam_appid.txt, limit on machine learning
- Android, 16 KB page sizes, https://developer.android.com/guide/practices/page-sizes: updates from
  1 February 2027
- Godot Foundation receives console porting technology, 4 December 2026,
  https://godotengine.org/article/godot-foundation-receives-donation-of-console-porting-technology-from-w4-games:
  console plans
- Own judgment, labeled so or a working rule: 300 to 500 moving enemies as the limit for nodes,
  10,000 lines before extra layers (experience from notes), an addon replaceable within a day, the
  least test set
- Godot 4.8 source, core/debugger/remote_debugger_peer.cpp and core/io/stream_peer_tcp.cpp, MIT:
  why gdUnit4 prints two harmless error lines

## Unity

- Unity CLI: Editor and project commands,
  https://docs.unity.com/en-us/unity-cli/reference/editor-project-commands, 7 Dec 2026, Unity docs
  terms, linked, not copied. Supports: live commands, --wait, unity wait, exit codes 6, 8, 12, 14
- Unity CLI: Output formats and automation,
  https://docs.unity.com/en-us/unity-cli/reference/output-formats, 7 Dec 2026, Unity docs terms.
  Supports: exit codes, UNITY_CLI_DEPRECATIONS
- Unity CLI release notes December 2026,
  https://docs.unity.com/en-us/unity-cli/release-notes/2026/december, Unity docs terms. Supports:
  version 1.4.0 of 17 Dec 2026, exit codes 17 and 18, deprecated flat names, projects audit
- Unity CLI release notes October and November 2026,
  https://docs.unity.com/en-us/unity-cli/release-notes/2026/october and .../november, Unity docs
  terms. Supports: --log-file, --output, time limits in whole seconds, Android password variables,
  --android-debug-key
- Unity skills repository, build-run-test reference,
  https://github.com/Unity-Technologies/skills/blob/main/skills/unity-cli/references/build-run-test.md,
  read 1 Jan 2027, license not checked here, facts only, nothing copied. Supports: flags of unity
  test and unity build
- Use the Unity CLI, https://docs.unity.com/en-us/unity-cli/use-unity-cli, 3 Dec 2026, Unity docs
  terms. Supports: projects create, --no-cloud
- Unity CLI version control commands,
  https://docs.unity.com/en-us/unity-cli/reference/uvcs-commands, 3 Dec 2026, Unity docs terms.
  Supports: vcs diff, projects verify
- Unity CLI security and best practices, https://docs.unity.com/en-us/unity-cli/unity-cli-security,
  7 Dec 2026, Unity docs terms. Supports: runtime server switches, ENABLE_RUNTIME_PIPELINE, own
  commands instead of eval
- Define and name Unity CLI commands,
  https://docs.unity.com/en-us/unity-cli/command-name-conventions/define-command, 16 Nov 2026,
  Unity docs terms. Supports: the CliCommand attribute
- Pipeline package 1.2, command pages for build, runtime, capture, editor lifecycle and the index,
  https://docs.unity3d.com/Packages/com.unity.pipeline@1.2/manual/index.html, read 1 Jan 2027,
  Unity docs terms. Supports: false successes, simulate_key, simulate_pointer with Hits, old
  frames, command names
- Enter Play mode without domain reload,
  https://docs.unity.com/en-us/engine/6000.7/manual/programming-environment/code-reload-serialization/code-reload/code-reloading-editor/domain-reloading,
  12 Dec 2026, Unity docs terms. Supports: surviving static values, cleanup attributes, UAL codes
- Configuring how Unity enters Play mode,
  https://docs.unity.com/en-us/engine/6000.7/manual/programming-environment/code-reload-serialization/code-reload/code-reloading-editor/configurable-enter-play-mode,
  29 Oct 2026, Unity docs terms. Supports: the default and where the setting is
- EditorSettings.enterPlayModeOptions,
  https://docs.unity.com/en-us/engine/6000.7/script-reference/unityeditor/editorsettings/enterplaymodeoptions,
  1 Dec 2026, Unity docs terms. Supports: reading the setting in code
- Unity Test Framework: command-line reference,
  https://docs.unity.com/en-us/engine/6000.7/manual/programming-environment/test-framework-introduction/reference-command-line,
  2 Oct 2026, Unity docs terms. Supports: NUnit result format, -quit not supported, tests dropped
  by -runSynchronously
- Test Framework 1.4 API: EnterPlayMode,
  https://docs.unity3d.com/Packages/com.unity.test-framework@1.4/api/UnityEngine.TestTools.EnterPlayMode.html,
  Unity docs terms. Supports: the Play twice test
- NUnit test result XML format,
  https://docs.nunit.org/articles/nunit/technical-notes/usage/Test-Result-XML-Format.html, read 1
  Jan 2027, license not checked. Supports: the report reader and the fixtures
- Create a build from the command line,
  https://docs.unity.com/en-us/engine/6000.7/manual/building-and-publishing/build-command-line, 29
  Oct 2026, Unity docs terms. Supports: one process per platform
- Unity Editor command-line arguments,
  https://docs.unity.com/en-us/engine/6000.7/manual/unity-editor/command-line-arguments/editor,
  read 1 Jan 2027, Unity docs terms. Supports: one instance per project, -accept-apiupdate, -quit
  during tests
- New in Unity 6.7, https://docs.unity.com/en-us/engine/6000.7/manual/whats-new/unity67, read 1 Jan
  2027, Unity docs terms. Supports: most rows of the engine table
- Upgrade to Unity 6.7,
  https://docs.unity.com/en-us/engine/6000.7/manual/upgrade-guides/upgrade-guide-unity67, 9 Dec
  2026, Unity docs terms. Supports: package policy file, diagnostic data, runtime DLLs, themes, iOS
  16. The Netcode and navigation rows are from notes, which cite this page
- Steam in Unity 6.7, https://docs.unity.com/en-us/engine/6000.7/manual/platform-specific/steam, 9
  Dec 2026, Unity docs terms. Supports: Steam build profiles, UNITY_STEAM, Steamworks API package
  for every plan
- Input System 7.1 manual and reference (write tests, InputSettings and its enums),
  https://docs.unity.com/en-us/com.unity.inputsystem/7.1.0/manual/write-tests, 15 Dec 2026, Unity
  docs terms. Supports: the starter's input test
- Unity Terms of Service, https://unity.com/legal/terms-of-service, read 1 Jan 2027; the date 16
  Nov 2026 is from notes. Supports: the command line tool is the only interface named for agents
- Unity Asset Store terms, https://unity.com/legal/as-terms, 4 Dec 2024, taken from notes, not
  opened again. Supports: no bought assets as input to AI programs
- Unity 6.7 LTS announcement, https://unity.com/blog/unity-6.7-lts-is-now-available, and release
  page 6000.7.1f1, https://unity.com/releases/editor/whats-new/6000.7.1f1, taken from notes, not
  opened again. Supports: release dates, Dictionary serialization, the known Addressables issue
- Path to CoreCLR, 2026 upgrade guide,
  https://discussions.unity.com/t/path-to-coreclr-2026-upgrade-guide/1714279, and Unity 7 beta
  page, https://unity.com/releases/editor/beta, taken from notes, not opened again. Supports: what
  to avoid now for Unity 7, light brightness change
- Render Pipelines strategy for 2026, https://unity.com/topics/render-pipelines-strategy-for-2026,
  and The path to a single Render Pipeline in Unity 7,
  https://unity.com/topics/the-path-to-a-single-render-pipeline-in-unity-7, seen only as search
  excerpts on 1 Jan 2027; open before release. Supports: Built-in Render Pipeline deprecated, not
  available from 7.0
- UnityBench-Mini3D, https://arxiv.org/html/2610.35980v1, Oct 2026, taken from notes, not opened
  again. Supports: 77 tasks, scene building at 44.3 %, left-out work and wrong positions as main
  causes
- Unity-Handbook, static state page,
  https://github.com/MomSesImSpcl/Unity-Handbook/blob/HEAD/knowledge/coding/static-state.md, MIT,
  two copyright holders (see its license file), idea only. Supports: upgraded projects keep their
  Play setting, the question of what to decide alone
- AntiScriptableObjectArchitecture, https://github.com/cathei/AntiScriptableObjectArchitecture,
  license not checked, idea only, taken from notes. Supports: wiring events in C# instead of the
  Inspector
- mulberry32 by Tommy Ettinger, public domain. Supports: the starter's random generator
- Unity CLI release notes, https://docs.unity.com/en-us/unity-cli/release-notes/2026/october

## Unreal

- Opened for this piece on 1 January 2027: Epic, Run Automation Tests,
  https://dev.epicgames.com/documentation/en-us/unreal-engine/run-automation-tests-in-unreal-engine
  (linked, not copied): RunTest form, ReportExportPath, ResumeRunTest; states no exit codes
- Opened: Epic, Review Test Results,
  https://dev.epicgames.com/documentation/unreal-engine/review-test-results-in-unreal-engine : does
  not document the fields per test
- Opened: Epic, PSO precaching,
  https://dev.epicgames.com/documentation/en-us/unreal-engine/pso-precaching-for-unreal-engine :
  clearPSODriverCache, corelimit, validation levels, log text, loading screen, under a minute
- Opened: Epic, Build operations,
  https://dev.epicgames.com/documentation/en-us/unreal-engine/build-operations-cooking-packaging-deploying-and-running-projects-in-unreal-engine
  : BuildCookRun, project, clientconfig, Project Launcher log. The other flags come from notes
- Opened up to about half of the page: Epic, 5.9 release notes,
  https://dev.epicgames.com/documentation/en-us/unreal-engine/unreal-engine-5-9-release-notes :
  toolchain, Python 3.13.17, UE_LOGF, UE_VERSION, moved modules, SavePackage. The TIsArray and
  Lumen switch rows come from notes
- Opened: Epic, Enhanced Input,
  https://dev.epicgames.com/documentation/en-us/unreal-engine/enhanced-input-in-unreal-engine :
  Input.+key, InjectInputForAction
- Opened: Epic, Updating projects,
  https://dev.epicgames.com/documentation/en-us/unreal-engine/updating-projects-to-newer-versions-of-unreal-engine
  : work on a copy, no way back
- Opened: Epic, Steam subsystem,
  https://dev.epicgames.com/documentation/en-us/unreal-engine/online-subsystem-steam-interface-in-unreal-engine
  : app id 480, steam_appid.txt, ownership check
- Opened: Epic, Mover upgrade to 5.9,
  https://dev.epicgames.com/documentation/unreal-engine/upgrade-to-mover-plugin-5-9-in-unreal-engine
  : Experimental, changed network format and code
- Opened: Epic, 5.7 released,
  https://forums.unrealengine.com/t/unreal-engine-5-7-released/2673913.md : PCG and Substrate ready
  for production
- Opened: Tom Looman, PSO caching, https://tomlooman.com/unreal-engine-psocaching/ (updated 27
  October 2026, no license, own words only): recording steps, SM6 files. The 54.1 ms figure comes
  from notes
- Opened: Tom Looman, 5.8 highlights,
  https://tomlooman.com/unreal-engine-5-8-performance-highlights/ : Lumen Lite is the Medium
  setting, Beta
- Opened: unreal-5.9-skill, chongdashu, https://github.com/chongdashu/unreal-5.9-skill (MIT,
  pictures CC BY-NC): missing usage flag line, 16 materials, ReferencedSet.txt, two programs,
  TargetAllowList, path text not cooked. Ideas and facts only
- Opened: CraftBench-UE, https://arxiv.org/abs/2609.23142 : 10 paired tasks, 30.0 and 42.9 points
  more success in C++
- Opened: Game Developer, 23 November 2026,
  https://www.gamedeveloper.com/programming/unreal-engine-6-to-remove-blueprints-and-actor-gameplay-framework-from-the-beginning
  , and Digital Production, 2 December 2026,
  https://digitalproduction.com/2026/12/02/unreal-engine-6-blueprints-verse-scene-graph/ : Unreal 6
  without Blueprints and actor framework, Unreal 5 gets targeted updates. The date 'late 2027'
  comes from a search summary and the research notes
- From research notes of December 2026, not opened again: 5.9 released,
  https://forums.unrealengine.com/t/unreal-engine-5-9-released/2880274.md , and 5.8.4,
  https://forums.unrealengine.com/t/5-8-4-hotfix-released/2842775 (versions and dates)
- From research notes: Visual Studio setup,
  https://dev.epicgames.com/documentation/en-us/unreal-engine/setting-up-visual-studio-development-environment-for-cplusplus-projects-in-unreal-engine
  (compiler 14.50, 14.51 not supported)
- From research notes: GameEngineBench version 3, https://arxiv.org/html/2607.03525v3 (24 and 821
  of 1,210)
- From research notes: Hogan et al. 2022, https://ar5iv.labs.arxiv.org/html/2211.02013 (379 of 428
  findings in settings, 49 in C++)
- From research notes: Ari Arnbj&ouml;rnsson's Unreal notes,
  https://flassari.notion.site/My-Unreal-Engine-Notes-1a75e43f4014464984d4fae0617e5cef (no license,
  own words only): cooking, ConstructorHelpers, EndPlay, symbols, High and Epic levels
- From research notes: landelare, Unreal C++ Speedrun,
  https://landelare.github.io/2023/01/07/cpp-speedrun.html (no license, own words only): path text,
  Live Coding, structs in C++
- From research notes: Epic pages on Lumen performance, World Partition, Virtual Shadow Maps, CPU
  and memory, Common UI, editor Python, template variants and Unreal MCP at
  https://dev.epicgames.com/documentation/en-us/unreal-engine/ : budgets 4 and 8 ms, 128 m and 256
  m, 30 enemies at 5 per frame, ExecuteGraphInstance
- From research notes: toolset feedback,
  https://forums.unrealengine.com/t/feedback-after-using-modelcontextprotocol-toolsets-agentically/2731505
  (75,000 tokens, save_assets), and cook failure,
  https://forums.unrealengine.com/t/bug-report-modelcontextprotocol-plugin-causes-cook-failure-exitcode-1-when-editor-is-running/2735398
- From research notes: Puget Systems, 9 July 2026,
  https://www.pugetsystems.com/blog/2026/07/09/unreal-engine-mcp-hands-on-testing-ai-inside-the-editor/
  (city without PCG), and the counting game report, https://forums.unrealengine.com/t/2885384
  (self-player and hint)
- From research notes: The Broken Sky,
  https://github.com/witnesstodark/broken-sky/blob/main/docs/HISTORY.md (64 of 175 tasks for online
  play)
- From research notes: GASDocumentation, tranek, MIT, https://github.com/tranek/GASDocumentation
  (written for 5.3): PlayerState, clamping twice, cues, no predicted death
- From research notes: ChuanZi vault, guan0126, https://github.com/guan0126/ChuanZi-Codex-UE5 (code
  MIT, texts CC BY 4.0; credit it): three full test routes, plain English path. Reworded and
  shortened
- From research notes: Clair Obscur on Blueprint use,
  https://80.lv/articles/sandfall-interactive-used-ue5-blueprints-for-all-gameplay-systems-in-clair-obscur
  (secondary report)
- From research notes: Epic staff on patch size,
  https://forums.unrealengine.com/t/question-about-pak-files-chunking/2599297.md ; one user's CPU
  measurement,
  https://forums.unrealengine.com/t/large-performance-regression-in-ue5-cpu-performance/1524868?page=3
  (0.14 and 0.20 ms)
- From research notes: Game Animation Sample on Fab,
  https://www.fab.com/listings/880e319a-a59e-4ed2-b268-b32dac7fa016 (Allows usage with AI: No)
- SplitMix64 by Sebastiano Vigna, public domain: the random generator in the starter
- General engine knowledge without an opened source: a save leaves out values equal to the class
  default (the starter has a round-trip test for it), Core Redirects, row pointers, text patterns
  in build logs. Starter and script are my own; nothing comes from Epic's source or samples

## First minutes, performance, online, phones, consoles

- Android vitals, https://developer.android.com/games/optimize/vitals, opened 1 January 2027,
  linked, not copied: crash and freeze limits, memory limits for games from 15 February 2027, 90th
  percentile over 7 days, Android 13 and 16, bitmap limit, counting per player and day
- Slow sessions, https://developer.android.com/google/play/vitals/slow-session, opened 1 January
  2027: 25 % of frames at 50 ms, measured after the first minute
- Memory usage (anonymous RSS + swap),
  https://developer.android.com/google/play/vitals/memory-usage and
  https://developer.android.com/topic/performance/issues/memory-usage, opened 1 January 2027: what
  is counted, dumpsys meminfo as a quick breakdown
- Target API level, https://developer.android.com/google/play/requirements/target-sdk, opened 1
  January 2027: Android 16 (API 36) since 31 August 2026
- Touch target size, https://support.google.com/accessibility/android/answer/7101858, opened 1
  January 2027: 48 dp, about 9 mm, 8 dp apart
- Apple upcoming requirements, https://developer.apple.com/news/upcoming-requirements/, opened 1
  January 2027: Xcode 26 and iOS 26 SDK since 28 April 2026, iOS 13 minimum since 9 September 2026
- Capacitor 9 update guide, https://capacitorjs.com/docs/updating/9-0, opened 1 January 2027: Node
  24, Xcode 27, iOS 16, Android Studio 2026.1.4, minSdk 26, code shrinking in release builds, edge
  to edge
- CrazyGames technical requirements, https://docs.crazygames.com/requirements/technical/, opened 1
  January 2027, no license stated, linked only: interrupted audio on iOS, resume inside a touch,
  text selection
- Storage for the web, https://web.dev/articles/storage-for-the-web, opened 1 January 2027, facts
  only: Safari's seven-day limit and the exemption for home screen apps
- Andersen et al., CHI 2012, https://grail.cs.washington.edu/projects/game-abtesting/chi2012/,
  opened 1 January 2027: 45,000 players, eight tutorial designs, three games, up to 29 %
- George Fan's ten tutorial tips,
  https://gamedeveloper.com/design/gdc-2012-10-tutorial-tips-from-i-plants-vs-zombies-i-creator-george-fan,
  opened 1 January 2027, own words: eight words on screen, adaptive hints, messages that do not
  stop play
- The Agentic Indie, https://agenticindie.substack.com/p/920-tips-for-ai-agents, opened 1 January
  2027, no license stated, facts only: 613 against 2,506 rain drops at 60 and 240 Hz, held key
  acting on the next screen
- How Codex Mortis was made, https://ptech.pl/codex-mortis-jak-powstala-gra-ai/, 24 December 2026,
  opened 1 January 2027: architecture changed twice, enemy number sixteenfold
- Optimization of Secret of the Mimic on Switch,
  https://80.lv/articles/when-optimization-stops-working-inside-the-switch-port-of-secret-of-the-mimic-that-required-rewriting-the-engine,
  14 April 2026, from research notes, not reopened: nearly empty level between two levels lowers
  peak memory
- Steam Datagram Relay, https://partner.steamgames.com/doc/features/multiplayer/steamdatagramrelay,
  opened 1 January 2027: hidden IP addresses, conditions for players without Steam
- Steam leaderboards, https://partner.steamgames.com/doc/features/leaderboards, opened 1 January
  2027: clients can write unless the board is trusted
- Steam: retiring a game, https://partner.steamgames.com/doc/store/retire_app, opened 1 January
  2027: 90 days' notice for free-to-play games
- Unity status notice, https://status.unity.com/info_notices/362941, opened 1 January 2027: no new
  game servers since 1 April 2026
- Unity Multiplayer Play Mode 2.0,
  https://docs.unity3d.com/Packages/com.unity.multiplayer.playmode@2.0/manual/index.html, opened 1
  January 2027, linked, not copied: up to four players, Unity 6000.3 or newer
- Godot documentation, CC BY 3.0,
  https://docs.godotengine.org/en/stable/tutorials/networking/high_level_multiplayer.html and
  https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_dedicated_servers.html,
  opened 1 January 2027: untrusted clients, intent instead of result, internet permission on
  Android, headless server and own arguments
- Unreal network emulation,
  https://dev.epicgames.com/documentation/en-us/unreal-engine/using-network-emulation-in-unreal-engine,
  opened 1 January 2027, linked, not copied: 500 ms round trip and 10 % loss for tests
- clumsy 0.3, https://jagt.github.io/clumsy/, opened 1 January 2027: bad network on Windows, also
  on localhost
- Xbox top failing tests, version 3.0 of 6 August 2026,
  https://docs.xbox.com/publishing/certification/xr-top-failing, opened 1 January 2027: shares,
  menu, suspend and resolution tests
- Simplifying Xbox requirements, 11 December 2026,
  https://developer.microsoft.com/en-us/games/articles/2026/12/simplifying-xbox-requirements/,
  opened 1 January 2027: 40 to 24, console and Windows, all tested
- Xbox Wire, 2 December 2026,
  https://news.xbox.com/en-us/2026/12/02/making-easier-build-and-ship-games-xbox/, opened 1 January
  2027: concept approval gone, retail console as developer kit, tests with 10,000 players
- Xbox Accessibility Guideline 101,
  https://docs.xbox.com/build/game-principles/accessibility/xag-deep-dives/xag-101-text-display,
  opened 1 January 2027: 26 px and 18 px at 1080p, 200 % scaling
- Nintendo developer FAQ, https://developer.nintendo.com/faq, opened 1 January 2027: individuals,
  home office, free registration, paid hardware, no mention of Switch 2
- Godot Foundation on console tools, 4 December 2026,
  https://godotengine.org/article/godot-foundation-receives-donation-of-console-porting-technology-from-w4-games,
  opened 1 January 2027: PS5 and Xbox Series in 2027, licensed developers only, no Switch yet
- MonoGame: preparing for consoles,
  https://docs.monogame.net/articles/getting_started/preparing_for_consoles.html, opened 1 January
  2027: native build, trim analyzer, no reflection, background saving
- Porting diary by a solo developer, August 2022, in Russian, https://dtf.ru/indie/1297213, opened
  1 January 2027: refusals for too many Xbox Live calls, missing 480p, the word gamepad
- Starting values marked (start), the sheets, the lesson table and the test tables: own judgment,
  no outside source

## Roblox, smaller engines, Fortnite, Minecraft, VR

- Roblox Creator docs, Studio MCP server, https://create.roblox.com/docs/studio/mcp.md, CC BY 4.0,
  read 2027-01-01: tool names, playtest subagent, access to every place, save_place never publishes
- Roblox Creator docs, read 2027-01-02, CC BY 4.0: Studio testing modes,
  https://create.roblox.com/docs/studio/testing-modes.md (Server & Clients, up to eight), Device
  Simulator, https://create.roblox.com/docs/studio/device-simulator.md (beta, touch input), and the
  classes StudioTestService (`ExecuteMultiplayerTestAsync`, `AddPlayers`, `LeaveTest`), GuiButton (`Modal`), RunService (`IsStudio`), Player
  (`CameraMode`)
- Roblox Creator docs, Update games, https://create.roblox.com/docs/projects/update-games.md, CC BY
  4.0, read 2027-01-01: running servers keep the old version, Restart Servers, delay of 1 to 60
  minutes, ServerRestartScheduled
- Roblox Creator docs, Configs, https://create.roblox.com/docs/production/configs.md, CC BY 4.0,
  read 2027-01-01: 15 seconds to 1 minute, snapshots and Refresh, Publish As overwrites configs
- Roblox Creator docs, Experiments, https://create.roblox.com/docs/production/experiments.md, CC BY
  4.0, read 2027-01-01: about 1,000 daily users, 14 to 60 days, GetConfigForPlayerAsync, enrollment
  at GetValue
- Roblox Creator docs, Funnel events,
  https://create.roblox.com/docs/production/analytics/funnel-events.md, CC BY 4.0, read 2027-01-01:
  LogOnboardingFunnelStepEvent, published games and server only, skipped steps
- Roblox Creator docs, Discovery, https://create.roblox.com/docs/discovery.md, CC BY 4.0, read
  2027-01-01: bounce windows of 60 and 180 seconds, ad players not counted in ranking
- OpenGameEval (Roblox), https://arxiv.org/abs/2610.02563, 2026, abstract read 2027-01-01: 51.7 %,
  39.4 %, +13.4 points for inspecting the needed objects
- Rose's Harvest funnel post, https://devforum.roblox.com/t/5000007, November 2026, facts only,
  read 2027-01-01: 1,854 players, 18 %, 15 %, 62 %
- Ren'Py command line, https://www.renpy.org/doc/html/cli.html, linked not copied, read 2027-01-01:
  commands, --error-code, --all-problems, rmpersistent, --savedir
- Ren'Py automated testing, https://www.renpy.org/doc/html/testcases.html, linked not copied, read
  2027-01-01: exit status, skipped tests, assert label, screenshots
- Ren'Py releases, https://api.github.com/repos/renpy/renpy/releases, read 2027-01-01: 8.6.2 of 27
  November 2026
- Defold manual for Bob, https://defold.com/manuals/bob/, linked not copied, read 2027-01-01:
  OpenJDK 25, commands, headless variant, no documented exit codes
- Defold stable version, https://d.defold.com/stable/info.json, read 2027-01-01: 1.14.2
- Defold index for language models, https://defold.com/llms.txt, read 2027-01-01: address of the
  manuals index
- Void Scrappers post-mortem, https://www.defold.com/2022/11/24/Void-Scrappers-post-mortem/, 24
  November 2022, read 2027-01-01: one manager, batches, go.animate, garbage collection
- GameMaker, Get, https://gamemaker.io/en/get, read 2027-01-01: $99.99 Professional, Enterprise for
  consoles, GMRT needs Professional for commercial use
- GameMaker blog, lessons from finishing a game,
  https://gamemaker.io/en/blog/lessons-learned-from-finishing-a-game, 15 January 2023, read
  2027-01-01: async saving, no engine update in mid-project
- MonoGame README, https://github.com/MonoGame/MonoGame, Ms-PL, read 2027-01-01: platforms
  including Switch 2
- MonoGame 3.8.6 release, https://monogame.net/blog/2026-10-26-3.8.6-release-2026/, 26 October
  2026, read 2027-01-01: Content Builder, storage preview, Switch 2
- MonoGame, Preparing for consoles,
  https://docs.monogame.net/articles/getting_started/preparing_for_consoles.html, read 2027-01-01:
  no reflection, no code generated at run time, PublishAot
- L&Ouml;VE releases, https://api.github.com/repos/love2d/love/releases, read 2027-01-01: 11.5 of 3
  December 2023
- Inven Global interview on Slotbound,
  https://www.invenglobal.com/articles/29038/slotbound-sold-200000-copies-made-solo-by-first-time-developer,
  24 November 2026, maker's own figures, read 2027-01-01: L&Ouml;VE, over 200,000 copies in a week,
  tests, screen capture, faults after release
- Epic, Engagement payout,
  https://dev.epicgames.com/documentation/en-us/fortnite/engagement-payout-in-fortnite-creative,
  linked not copied, read 2027-01-01: age 18, 40 %, outfit rule, no EU link attribution
- Epic, Player outfit disclosure,
  https://dev.epicgames.com/documentation/fortnite/player-outfit-disclosure-for-engagement-payouts-in-fortnite,
  read 2027-01-01: 2 December 2026, 31 March 2027, early end of the grace period
- Epic, In-island transactions overview,
  https://dev.epicgames.com/documentation/fortnite/in-island-transactions-overview-in-fortnite,
  read 2027-01-01: 100 % until 31 January 2027, then 50 % or about 37 %, prices, 20 days
- Epic, In-island transactions restrictions,
  https://dev.epicgames.com/documentation/fortnite/in-island-transactions-restrictions-in-fortnite,
  read 2027-01-01: EU list and the two function names
- Epic, Persistable data,
  https://dev.epicgames.com/documentation/en-us/uefn/using-persistable-data-in-verse, read
  2027-01-01: structs fixed, classes may gain fields, 256 KB, four maps, rollback, failed load
- Epic, Memory management,
  https://dev.epicgames.com/documentation/fortnite/memory-management-in-unreal-editor-for-fortnite,
  read 2027-01-01: 300 MiB, renewed by a cook, not by Live Edit
- Epic, UEFN MCP, https://dev.epicgames.com/documentation/fortnite/uefn-mcp, read 2027-01-01:
  setup, coordinates, editor hangs
- Epic, predicts,
  https://dev.epicgames.com/documentation/fortnite/execute-clientside-verse-with-predicts-in-fortnite,
  read 2027-01-01: dictate, field types, off with Enable Physics (Beta)
- Epic, Project analytics,
  https://dev.epicgames.com/documentation/fortnite/project-analytics-for-fortnite-games, read
  2027-01-01: meaning of 2, 5 and 10 minutes
- Epic, How Discover works,
  https://dev.epicgames.com/documentation/fortnite/how-discover-works-in-fortnite, read 2027-01-01:
  test period of up to two weeks
- uefn-knowledge by GorosukeSan, https://github.com/GorosukeSan/uefn-knowledge, MIT,
  McpWriteVerification.md read 2027-01-01 (checked there on UEFN 43.12), the rest from notes of
  2026-12-30: lost editor writes, second read after 1.5 to 2 seconds, save practice; ideas only
- verse-skill by magnusenebakk-epic, https://github.com/magnusenebakk-epic/verse-skill, no license
  found, facts only, no text copied, from notes of 2026-12-30: Verse failure and effect traps,
  version tag after a push
- Book of Verse, https://verselang.github.io/book/, CC0, from notes of 2026-12-30: race, rush and
  spawn; can be ahead of UEFN
- Minecraft EULA, https://www.minecraft.net/en-us/eula, linked, seen only as a search excerpt on
  2027-01-01: own mods allowed, no selling, plugins count as mods
- Mojang version manifest, https://launchermeta.mojang.com/mc/game/version_manifest_v2.json, read
  2027-01-01: 26.4.1 of 17 December 2026 and the releases of 2026
- ZAP-Hosting guide on the Minecraft EULA,
  https://zap-hosting.com/en/help/articles/minecraft-eula-selling-ranks-and-items, November 2026,
  secondary source, from notes: 'Minecraft' not the main part of a name
- Modrinth, Disclosure and usage of AI,
  https://support.modrinth.com/en/articles/16551575-disclosure-and-usage-of-ai, in force 13 August
  2026, read 2027-01-01: listing, label and picture rules
- Modrinth, Rewards, https://modrinth.com/legal/cmp-info, read 2027-01-01: 75 % to creators
- Fabric, automated testing, https://docs.fabricmc.net/develop/automatic-testing, CC BY-NC-SA 4.0,
  facts only, read 2027-01-01 (26.4.1): build runs unit and server tests, runClientGameTest
- Fabric for Minecraft 26.1, https://fabricmc.net/2026/03/14/261.html, 14 March 2026, read
  2027-01-01: Java 25, plugin id, end of Yarn, recompilation
- Fabric, porting, https://docs.fabricmc.net/develop/porting/, CC BY-NC-SA 4.0, facts only, read
  2027-01-01: build files before code
- NeoForge game tests, https://docs.neoforged.net/docs/misc/gametest, read 2027-01-01 (26.1):
  runGameTestServer, meaning of the exit code
- NeoForge sides and getting started, https://docs.neoforged.net/docs/concepts/sides and
  https://docs.neoforged.net/docs/gettingstarted/, read 2027-01-01 (26.1): dedicated server test,
  static fields, eula.txt
- NeoForge migration primers, https://github.com/neoforged/.github/tree/main/primers, newer texts
  CC BY 4.0, folder list read 2027-01-01: primers up to 26.4.1
- McJty tutorials, https://www.mcjty.eu/docs/1.21.1_26.2, MIT repository, from notes of 2026-12-30:
  block entities, one method for changes, generated data, optional mods
- fabric-skills, https://github.com/vvs1off/fabric-skills, MIT, from notes of 2026-12-30: order
  before mixins, defaultRequire, packet checks; ideas only
- universal-modder field notes, https://github.com/rehan-remade/universal-modder, MIT, from notes
  of 2026-12-30: stale reports, fresh world, invulnerable test player, rules without Minecraft
  imports; ideas only
- Microsoft, Cooperative add-ons,
  https://learn.microsoft.com/en-us/minecraft/creator/documents/practices/guidelinesforbuildingcooperativeaddons,
  22 July 2025, CC BY 4.0, read 2027-01-01: 25 MB, 3,500 files, 10,000 permutations, namespace,
  existing worlds
- Microsoft, Improving performance and resource usage,
  https://learn.microsoft.com/en-us/minecraft/creator/documents/practices/improvingperformanceandresourceusage,
  22 July 2025, CC BY 4.0, from notes of 2026-12-30: 2,500 files
- fractureiser meeting record, https://github.com/fractureiser-investigation/fractureiser, June
  2023, from notes of 2026-12-30: malware through mod files and stolen tokens
- Meta, VRC.Quest.Performance.1,
  https://developers.meta.com/horizon/resources/vrc-quest-performance-1/, linked not copied, read
  2027-01-01: 60 fps, 72 Hz and up, SpaceWarp
- Meta, Unity performance, https://developers.meta.com/horizon/documentation/unity/unity-perf/,
  updated 30 October 2024, read 2027-01-01: draw call and triangle ranges
- Meta agentic-tools, https://github.com/meta-quest/agentic-tools, Apache-2.0, read 2027-01-01: 56
  skills; comfort guide: camera, 90 and 72 Hz, snap turn, vignette, breaks; own words
- Meta, Locomotion comfort,
  https://developers.meta.com/horizon/design/locomotion-comfort-usability/, read 2027-01-01: sound
  for orientation after a teleport, soft collisions, constant speed
- Meta XR Operator with the simulator,
  https://developers.meta.com/horizon/documentation/unity/meta-xr-operator/xr-simulator/, read
  2027-01-01: abilities, experimental state, limits
- Meta, Simulator automated testing,
  https://developers.meta.com/horizon/documentation/native/xrsim-native-automated-testing/, read
  2027-01-01: a replay gives no verdict, session_capture stays active
- Steamworks, Steam Frame compatibility,
  https://partner.steamgames.com/doc/steamhardware/steamframe/compat, read 2027-01-01: 72 fps at
  1728x1728
- UploadVR on the earlier Steam Frame criteria,
  https://www.uploadvr.com/valve-reveals-the-specific-criteria-for-the-steam-frame-verified-label/,
  17 March 2026, read 2027-01-01: the earlier 90 fps
- Rogers, Ryder, Palmisano, locomotion study, https://www.mdpi.com/2076-3417/16/17/8472, 25 August
  2026, read 2027-01-01: 45 people, 64 % and 58 %, less nausea with teleport, nine withdrew
- Road to VR on Cubism,
  https://roadtovr.com/cubism-solo-indie-developer-lessons-thomas-van-bouwel/, 18 November 2020,
  from notes of 2026-12-30: the family test found the controls too hard
- Owlchemy Labs on hand tracking,
  https://owlchemylabs.com/blog/how-to-hands-a-developer-deep-dive-on-hand-tracking-in-vacation-simulator,
  2020, from notes of 2026-12-30: grab as a value, near misses, sound instead of vibration, lost
  tracking
- Own judgment, labeled or to be labeled as such: stage exits for Roblox, five people before a VR
  release, NeoForge or Fabric by size of the mod, planning with one saved-data map
- Minecraft usage guidelines, https://www.minecraft.net/en-us/usage-guidelines, and EULA,
  https://www.minecraft.net/en-us/eula: who owns a mod, and that it may not be sold

## Genres: cards, swarms, numbers, building

- Slay the Spire Wiki, Cards, https://slaythespire.wiki.gg/wiki/Cards, opened 2027-01-01, license
  not checked: reward odds and rising rare chance (deckbuilder)
- Game Developer, How Slay the Spire's devs use data to balance their roguelike deck-builder,
  https://gamedeveloper.com/design/how-i-slay-the-spire-i-s-devs-use-data-to-balance-their-roguelike-deck-builder,
  2018-02-27 per the research notes: pick rate, winning decks, the copy card that led to endless
  damage (deckbuilder)
- Balatro Wiki, Blinds and Antes, https://balatrowiki.org/w/Blinds_and_Antes, opened 2027-01-01,
  license not checked: base score per ante (deckbuilder)
- Vampire Survivors Wiki, Level up, https://vampire.survivors.wiki/w/Level_up, opened 2027-01-01,
  license not checked: experience per level (survivor-roguelite)
- Brotato Wiki, Waves, https://brotato.wiki.spellsandguns.com/Waves, opened 2027-01-01, license not
  checked: number and length of waves (survivor-roguelite)
- Brotato Wiki, Enemies, https://brotato.wiki.spellsandguns.com/Enemies, opened 2027-01-01, license
  not checked: cap of 100 enemies (survivor-roguelite)
- Brotato Wiki, Shop, https://brotato.wiki.spellsandguns.com/Shop, opened 2027-01-01, license not
  checked: price formula (survivor-roguelite)
- Anthony Pecorella, The Math of Idle Games, Part I,
  https://www.gamedeveloper.com/design/the-math-of-idle-games-part-i, opened 2027-01-01: price
  formula, factor 1.07, doubling at 25 and 50 (idle)
- Anthony Pecorella, The Math of Idle Games, Part III,
  https://www.gamedeveloper.com/design/the-math-of-idle-games-part-iii, opened 2027-01-01: reset
  formulas, two-hour limit in Egg, Inc. (idle)
- Anthony Pecorella, Quest for Progress, GDC Europe 2016,
  https://www.slideshare.net/slideshow/quest-for-progress-gdc-europe-2016/65405507: reset at +50 to
  +200 %, opinion on the two-hour limit (idle)
- Cookie Clicker Wiki, Building, https://cookieclicker.wiki.gg/wiki/Building, opened 2027-01-01,
  license not checked: factor 1.15, prices and output behind the payback times, which are own
  arithmetic (idle)
- Factorio Wiki, Science pack, https://wiki.factorio.com/Science_pack, opened 2027-01-01, license
  not checked: raw cost per tier, sums are own arithmetic (management-factory)
- Factorio Wiki, Enemies, https://wiki.factorio.com/Enemies, opened 2027-01-01, license not
  checked: evolution formula, the 7 % and 22 % are own arithmetic (management-factory)
- OpenRCT2 forum, How to calculate park rating,
  https://forums.openrct2.org/topic/2798-guide-how-to-calculate-park-rating, guide for version
  0.1.2, 2018: costs of litter and lost guests (management-factory)
- GameDiscoverCo, How shapez 2 surged to 250k copies,
  https://newsletter.gamediscover.co/p/how-shapez-2-surged-to-250k-copies, 2024 per the research
  notes: 25 test rounds, over 400 people (management-factory)
- Game Developer, Optimizing Tower Defense for Focus and Thinking,
  https://gamedeveloper.com/design/optimizing-tower-defense-for-focus-and-thinking---defender-s-quest,
  2014-09-23 per the research notes: speeds, wave preview, no scrolling, no enemy with one answer
  (tower-defense)
- Game Developer, Kingdom Rush: The Wonderful Campaign Level Design,
  https://www.gamedeveloper.com/design/kingdom-rush---the-wonderful-campaign-level-design, opened
  2027-01-01: new idea per level (tower-defense)
- Game Developer, Into the Breach dev on UI design,
  https://gamedeveloper.com/design/-i-into-the-breach-i-dev-on-ui-design-sacrifice-cool-ideas-for-the-sake-of-clarity-every-time-,
  2018-03-05 per the research notes: dropped weapons, animations instead of text (strategy-light)
- Game Developer, Mastering minimalism and layering complexity with Thronefall,
  https://gamedeveloper.com/design/mastering-minimalism-and-layering-complexity-with-strategy-game-thronefall,
  2023-07-13 per the research notes: fixed building places (strategy-light)
- Wayward Strategy, Anti-Snowball Design,
  https://waywardstrategy.com/2020/07/06/anti-snowball-design/, 2020-07-06: brakes against the
  snowball (strategy-light)
- Game Developer, Patrick's Parabox, https://gamedeveloper.com/design/patrick-s-parabox-,
  2023-01-18 per the research notes: easiest version that still shows the idea, cutting in batches
  (puzzle)
- Radek Pelánek, paper on Sudoku difficulty, https://arxiv.org/abs/1403.7373, 2014, abstract only:
  models of human solving predict difficulty best (puzzle)

## Genres: action and stories

- What the hell happened in 2025, How To Market A Game, 27 January 2026,
  https://howtomarketagame.com/2026/01/27/what-the-hell-happened-in-2025/ - linked, not copied.
  Hits (at least 1,000 Steam reviews) and releases: 2D platformer 3 of 1,658, 3D platformer 8 of
  1,390, metroidvania 3 of 269, souls-like 3 of 340, horror 39 of 1,208, open-world survival craft
  15 of 72. The page's own percentage for 3D platformers does not fit its counts, so only counts
  are used.
- Celeste, Player.cs, official repository,
  https://raw.githubusercontent.com/NoelFB/Celeste/master/Source/Player/Player.cs - license not
  checked; values only, no code taken. Run, gravity, jump, dash, late-jump and corner values. The
  jump height of about 3.5 tiles is calculated from them.
- Celeste & Forgiveness, Maddy Thorson, undated,
  https://www.maddymakesgames.com/articles/celeste_and_forgiveness/index.html - linked, not copied.
  320x180 screen, tile size, halved gravity at the jump peak while jump is held, the idea of
  forgiveness.
- Godot script template basic_movement.gd for CharacterBody3D,
  https://raw.githubusercontent.com/godotengine/godot/master/modules/gdscript/editor/script_templates/CharacterBody3D/basic_movement.gd
  - Godot is MIT. Speed 5.0 and jump 4.5; height and air time are calculated.
- How a Neon White level is made, Game Informer, 25 November 2022,
  https://gameinformer.com/feature/2022/11/25/how-a-neon-white-level-is-made - linked, not copied.
  Over 100 levels shipped, about twice as many thrown away, one level with more than 50 versions.
- Variants in game templates, Epic documentation,
  https://dev.epicgames.com/documentation/unreal-engine/variants-in-game-templates - linked, not
  copied. Contents of the Combat, Platforming, Survival Horror and Arena Shooter variants.
- How the Hollow Knight devs mapped out their metroidvania, Game Developer, 4 August 2017 (date
  from notes),
  https://gamedeveloper.com/design/how-the-i-hollow-knight-i-devs-mapped-out-their-metroidvania- -
  linked, not copied. The partly random map was dropped for a planned one.
- How long is Silksong, PCGamesN, 16 September 2025 (date from notes),
  https://www.pcgamesn.com/hollow-knight-silksong/how-long-length - linked, not copied. 40 to 45
  hours.
- Anatomy of an enemy attack in Dark Souls 3, Jerry Zhang, 31 May 2022,
  https://www.gamedeveloper.com/game-platforms/anatomy-of-an-enemy-attack-in-dark-souls-3 - linked,
  not copied. 0.34 s for warning plus strike, 2 to 4 active frames, 0.433 s of roll protection. One
  player's analysis, not official data.
- Invincibility Frames, Elden Ring Wiki, https://eldenring.wiki.gg/wiki/Invincibility_Frames -
  community wiki, license not checked. 14 and 13 protected frames at 30 per second. According to
  the notes, another wiki differs by one frame.
- The Perfect Organism: the AI of Alien: Isolation, Tommy Thompson, 31 October 2017,
  https://www.gamedeveloper.com/design/the-perfect-organism-the-ai-of-alien-isolation - linked, not
  copied. Director and monster as two layers, menace value, unlocking without player deaths.
- Cyber Demons: the AI of DOOM (2016), Tommy Thompson, 6 August 2018,
  https://www.gamedeveloper.com/design/cyber-demons-the-ai-of-doom-2016- - linked, not copied.
  Limited attack tokens per attack type and difficulty, taking over tokens, lower accuracy against
  a fast player.
- AI in Left 4 Dead, Valve slides, 2009 (author Booth and year from notes),
  https://www.slideshare.net/slideshow/ai-left-4-dead/19893053 - linked, not copied. Peak held 3 to
  5 s, calm of 30 to 45 s.
- hl2_player.cpp, copy of Valve's SDK code,
  https://swarm.workshop.perforce.com/files/guest/knut_wikstrom/ValveSDKCodedlls/hl2_dll/hl2_player.cpp
  - Valve SDK terms, values only, no code taken. 150, 190 and 320 units; sprint 8 s, refill 8 s
  after 0.5 s.
- Dusk (video game), Wikipedia, https://en.wikipedia.org/wiki/Dusk_(video_game) - CC BY-SA. Made
  with Unity.
- Buckshot Roulette, Wikipedia, https://en.wikipedia.org/wiki/Buckshot_Roulette - CC BY-SA. Made
  with Godot.
- Peak (video game), Wikipedia, https://en.wikipedia.org/wiki/Peak_(video_game) - CC BY-SA. Jam in
  February 2025, release 16 June 2025, Unity, map change every 24 hours, over 10 million copies by
  mid-August 2025.
- R.E.P.O. article, Photon blog, 15 April 2025, https://blog.photonengine.com/?p=6228 - linked, not
  copied. Smooth physics for clients was a long struggle; made in Unity.
- Physics, Unity Netcode for GameObjects 2.4 manual,
  https://docs.unity3d.com/Packages/com.unity.netcode.gameobjects@2.4/manual/advanced-topics/physics.html
  - Unity terms, own words. Copies without authority are kinematic and clients get no collision
  events between them.
- Valheim, Wikipedia, https://en.wikipedia.org/wiki/Valheim - CC BY-SA. Five people, early access
  February 2021, version 1.0 on 9 September 2026.
- Length and coding efficiency, Choice of Games, July 2017,
  https://www.choiceofgames.com/2017/07/length-and-coding-efficiency/ - linked, not copied. Read
  share of 0.2 to 0.4, and 0.6 as a warning sign.
- Testing ChoiceScript games automatically, Choice of Games,
  https://www.choiceofgames.com/make-your-own-games/testing-choicescript-games-automatically -
  linked, not copied. Two kinds of automatic walkers, 10,000 runs or more, fixed seed, and what
  each misses.
- Standard Patterns in Choice-Based Games, Sam Kabo Ashwell, 26 January 2015, archived copy
  https://gwern.net/doc/www/heterogenoustasks.wordpress.com/927e47e1d10dd1b25586b7dc48eaa3a5a4ab5cdd.html
  - linked, not copied. Time cave, gauntlet, branch and bottleneck.
- Ren'Py documentation, read 1 January 2027:
  https://www.renpy.org/doc/html/save_load_rollback.html,
  https://www.renpy.org/doc/html/python.html, https://www.renpy.org/doc/html/config.html,
  https://www.renpy.org/doc/html/changelog.html - engine mostly MIT, documentation license not
  stated. What is saved, default and define, statements added before a saved place,
  auto_choice_delay, screen reader mode since 8.6.0.
- Notes, not opened again: 200 words a minute as reading speed comes from a forum post and is a
  starting value to measure.

## Genres: racing, jobs, role-playing, party

- The Pure Advantage: Advanced Racing Game AI, Eduardo Jimenez, 3 February 2009,
  https://gamedeveloper.com/design/the-pure-advantage-advanced-racing-game-ai, see the site,
  linked, not copied. racing: skill 0.4 to 0.6, group targets, 150 m cap, 80 and 20 % of the race,
  why steering by leaderboard place failed. Opened
- Implementing Racing Games, Game Developer, 12 August 2016,
  https://www.gamedeveloper.com/design/implementing-racing-games-an-intro-to-different-approaches-and-their-game-design-trade-offs,
  see the site, linked, not copied. racing: steering 10 to 2 degrees. Opened
- Godot class reference, VehicleBody3D,
  https://docs.godotengine.org/en/stable/classes/class_vehiclebody3d.html, CC BY 3.0. racing: known
  issues, no gears, not meant for realistic vehicles. Opened
- Variants in game templates, Epic,
  https://dev.epicgames.com/documentation/unreal-engine/variants-in-game-templates, Epic terms,
  linked, not copied. racing and action-rpg: off-road, time-trial and top-down templates. Opened
- PowerWash Simulator, Wikipedia, https://en.wikipedia.org/wiki/PowerWash_Simulator, CC BY-SA 4.0,
  facts only. job-simulator: 38 career jobs, four nozzles, highlight button, progress bars. Opened;
  Unity from notes
- Game Informer, 22 December 2026, https://gameinformer.com/feature/2026/12/22/rise-grind, see the
  site, linked, not copied. job-simulator: no time limits by design. From notes, not opened again
- Halls of Torment, Wikipedia, https://en.wikipedia.org/wiki/Halls_of_Torment, CC BY-SA 4.0, facts
  only. action-rpg: Godot, 30-minute runs, 11 characters, one million sales in October 2024. Opened
- A Short Hike, Wikipedia, https://en.wikipedia.org/wiki/A_Short_Hike, CC BY-SA 4.0, facts only.
  open-area: December 2018, April and July 2019, who did what, Unity. Opened
- Crafting a tiny open world, PlayStation Blog, 5 August 2021,
  https://blog.playstation.com/2021/08/05/crafting-a-tiny-open-world-a-look-behind-the-scenes-at-the-creation-of-a-short-hike/,
  see the site, linked, not copied. open-area: activities off the path, players taking the opposite
  of the obvious route. Opened
- Steam genres, steamrankings.com, https://steamrankings.com/genres/, estimates, February 2023 to
  November 2025, see the site, linked, not copied. fighting: 255 games, 5.1 %, median 650 dollars.
  Opened
- GGPO documentation, https://github.com/pond3r/ggpo/blob/master/doc/README.md, MIT. fighting: same
  inputs must give the same state, save, load and replay, no sound or picture while replaying, a
  test mode for it. Ideas only. Opened
- Godot manual, physics introduction,
  https://docs.godotengine.org/en/stable/tutorials/physics/physics_introduction.html, CC BY 3.0.
  fighting: physics is not deterministic. Opened
- Anatomy of an enemy attack in Dark Souls 3, Game Developer, 31 May 2022,
  https://www.gamedeveloper.com/game-platforms/anatomy-of-an-enemy-attack-in-dark-souls-3, see the
  site, linked, not copied. fighting: about 240 ms to see, decide and act, 60 to 100 ms input
  delay; 18 to 21 steps calculated from it. Opened
- Overall difficulty, osu! wiki, https://osu.ppy.sh/wiki/en/Beatmap/Overall_difficulty, check the
  license of the wiki; facts only. rhythm: hit windows at 0, 5 and 10. Opened
- Godot manual, sync the gameplay with audio and music,
  https://docs.godotengine.org/en/stable/tutorials/audio/sync_with_audio.html, CC BY 3.0. rhythm:
  both clocks, jitter and drift. Opened
- MDN, AudioContext.outputLatency,
  https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/outputLatency, CC BY-SA 2.5, facts
  only. rhythm: an estimate, in current browsers since March 2025. Opened
- Unity scripting reference, AudioSettings.dspTime,
  https://docs.unity.com/en-us/engine/6000.0/script-reference/unityengine/audiosettings/dsptime,
  Unity terms, linked, not copied. rhythm: the audio clock. Opened; it does not mention
  PlayScheduled or blocks
- MDN, Screen Wake Lock API, https://developer.mozilla.org/en-US/docs/Web/API/Screen_Wake_Lock_API,
  CC BY-SA 2.5, facts only. party-trivia: HTTPS, visible page, ask again on return, since March
  2025. Opened
- Open Trivia DB, https://opentdb.com/api_config.php, CC BY-SA 4.0. party-trivia: the license of
  the questions. Opened
- Roblox text filtering, https://create.roblox.com/docs/ui/text-filtering, CC BY 4.0 for the prose.
  party-trivia: filtering is the developer's duty. Opened
- Calculated here: 1 - C(480,20)/C(500,20) = 57 %; 1.15^20 = 16, 1.3^20 = 190; 1.5^6 = 11.4;
  sqrt(10 x 50) m/s = 80 km/h; 300 km/h in a 60th of a second = 1.4 m; noise 1.96 x sqrt(0.25/n):
  22 points at 20, 3 at 1,000, 2 at 2,000; about 19 off 125 per answer place at 500 questions,
  limit set to 25 because four places are tested
- The market figures in the fighting file cover only games priced from $4.99

## Genres: deception, cities, strategy, sandbox

- Steam genre rankings, https://steamrankings.com/genres/, read 1 January 2027, license not
  checked, cited: share over $100,000, median and number of games for city builder, vehicle
  simulation, sandbox, card battler (tag), 4X and grand strategy, point and click (tag); indie
  games from $4.99, February 2023 to November 2025
- What the hell happened in 2025, How To Market A Game,
  https://howtomarketagame.com/2026/01/27/what-the-hell-happened-in-2025/, 27 January 2026: 2 of
  397 city builders reached 1,000 reviews
- Dawnfolk sells 10,000 copies, Gamepressure,
  https://www.gamepressure.com/newsroom/minecraft-meets-civilization-dawnfolk-sells-10000-copies/z579b3,
  18 February 2025: one developer, 10,000 copies in five days
- Roblox age checks required to chat,
  https://about.roblox.com/newsroom/2026/01/roblox-age-checks-required-to-chat, 7 January 2026: age
  check, and chat with the own and neighboring age groups
- Age check to chat roadmap, Roblox DevForum,
  https://devforum.roblox.com/t/march-26-2026-an-update-on-our-age-check-to-chat-fast-follow-roadmap/4539685,
  26 March 2026: TextChatService:GetChatGroupsAsync
- Important TextChatService updates, Roblox DevForum,
  https://devforum.roblox.com/t/important-textchatservice-updates-how-to-test-and-what%E2%80%99s-next/4948433,
  21 October 2026: custom presets no longer shown, steps in February and May 2027
- Quick Words, Roblox Creator Hub, https://create.roblox.com/docs/chat/quick-words.md, read 1
  January 2027: four categories, 3 to 12 phrases each, review, reasons for refusal
- Content maturity, Roblox Creator Hub,
  https://create.roblox.com/docs/production/promotion/content-maturity, read 1 January 2027: age
  limits for social hangouts, free-form creation from 16
- WheelCollider.ConfigureVehicleSubsteps, Unity documentation,
  https://docs.unity.com/en-us/engine/current/script-reference/unityengine/wheelcollider/configurevehiclesubsteps,
  read 1 January 2027, linked, not copied: smaller physics steps, set once per vehicle on any wheel
- User-generated content policy, Google Play,
  https://support.google.com/googleplay/android-developer/answer/9876937, read 1 January 2027:
  terms, reporting, blocking, moderation
- Workshop implementation, Steamworks,
  https://partner.steamgames.com/doc/features/workshop/implementation, read 1 January 2027: items
  stay hidden until the author accepts the Workshop agreement
- Understanding target size (minimum), W3C,
  https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html: 24 by 24 CSS pixels, WCAG
  2.2, 2.5.8, level AA
- A Building Full of Cats, Raijin, https://raijin.gg/app/1969080/A_Building_Full_of_Cats, read 1
  January 2027: estimate of about 78,000 copies, released 7 July 2022
- Teppen closing down, Pocket Gamer, https://www.pocketgamer.com/teppen/closing-down/, 23 December
  2025: servers closed 30 March 2026
- Shadowverse to end service, Gematsu,
  https://www.gematsu.com/2026/03/shadowverse-to-end-service-on-june-30, 24 March 2026: end on 30
  June 2026 after ten years
- Dreadmyst, Mein-MMO,
  https://mein-mmo.de/en/ (search there for the title), 16 January 2026:
  peak of 7,904 players, one developer, one server, failed sign-up, crashes with lost progress
- Dreadmyst delisted again, AllKeyShop,
  https://www.allkeyshop.com/blog/en-us/dreadmyst-delisted-on-steam-again-after-dev-steps-away-from-development-news-n/,
  25 February 2026: the developer stepped away under two months after launch
- Erenshor, Steam store page, https://store.steampowered.com/app/2382520/Erenshor/, read 1 January
  2027: release 14 April 2025, simulated players run by state machines and decision trees, about 18
  months of Early Access planned, 1.0 announced for 2027
- Indie dev behind single-player MMO, GamesRadar,
  https://www.gamesradar.com/games/mmo/indie-dev-behind-single-player-mmo-that-sold-30-000-in-its-first-month-quit-his-job-to-make-the-game-because-he-would-have-forever-regretted-not-trying-otherwise,
  date not visible: about 30,000 copies in the first month
- Erenshor is a simulated MMO built by a single person, PC Gamer,
  https://www.pcgamer.com/games/rpg/erenshor-is-a-simulated-mmo-built-for-singleplayer-by-a-single-person,
  seen only as a search result: one developer
- Own calculation: village win odds with random votes; (6/7)^10 = 21 %; 10 materials make 55 pairs
  and 20 make 210, each with itself included; 8 decks make 28 pairs; error 1.96 x sqrt(0.25/n)
- Roblox, Quick Words, https://create.roblox.com/docs/chat/quick-words
- Roblox, content maturity, https://create.roblox.com/docs/production/promotion/content-maturity
- Gematsu, Shadowverse ends service,
  https://www.gematsu.com/2026/03/shadowverse-to-end-service-on-june-30

## Calculated here

- Margins: 1.96 × √(0.25 ÷ n), rounded; × √2 for the difference of two
  separate sets of runs. Three over n is the usual rule for no failure in n runs,
  at 95 % confidence.
- Bad luck at 5 %: 0.95^20 = 36 %, 0.95^60 = 5 %.
- 18 levels × 5 h × 1.5 ÷ 0.6 = 225 h, and 8 levels = 100 h.

## Deliberate differences

- The factor 1.5, the 40 % for everything around the content, 25 % over plan, clean-up every ten
  days, sound limits, the bands for imprecise hands and "three failed repairs" are judgment, to be
  replaced by the project's own numbers.
- Steam's cloud page names no way to solve a conflict. Showing both saves is this skill's choice.
- No source shows that any of this makes a game sell. The studies measure finished requirements and
  found faults, not fun.
