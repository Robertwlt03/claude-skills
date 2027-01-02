# Sources

This skill is written in its own words and code. Claude does not load this file; it records where
the ideas come from, for anyone who wants to read further. All sources were read in December 2026;
the entries under "Dated facts" were opened again on 1 January 2027.

| Source | License | What this skill draws on |
|---|---|---|
| [Roblox Creator Documentation](https://github.com/Roblox/creator-docs): its guidance for code agents (`llms.txt`, `best-practices.json`, the list of deprecated APIs), the coding-harness guide, Studio MCP, file-based workflows, Rojo, data store best practices, the player data and purchasing guide (session locks, receipts), security tactics, accessibility, Server Authority, the Input Action System, the Audio API, ConfigService, analytics, experience guidelines | CC BY 4.0 (text), MIT (code) | Reading the live guidance before writing Luau, the stack and its versions, every API named, the data and security rules, the compliance steps |
| [place-ci-cd-demo](https://github.com/Roblox/place-ci-cd-demo) by Roblox (archived) | MIT | The CI steps: lint, format, build a place, run tests through Open Cloud Luau Execution |
| [Rojo](https://github.com/rojo-rbx/rojo), [Rokit](https://github.com/rojo-rbx/rokit), [Wally](https://github.com/UpliftGames/wally), [selene](https://github.com/Kampfkarren/selene), [StyLua](https://github.com/JohnnyMorganz/StyLua), [luau-lsp](https://github.com/JohnnyMorganz/luau-lsp), [Lune](https://github.com/lune-org/lune), [Jest Roblox](https://github.com/Roblox/jest-roblox) | MPL-2.0, MIT | Their setup and commands |
| [ProfileStore](https://github.com/MadStudioRoblox/ProfileStore) by MadStudio | Apache-2.0 | Session locking as an alternative to the skill's own module |
| [SyphoDev roblox-ai-skills](https://github.com/SyphoDev-yt/roblox-ai-skills), [gelo](https://github.com/G3LO1/gelo) | Own license (use and change, no selling, link back); MIT | Ideas only, no code: a project from a script, game rules tested in Lune, a mark per build, save and purchase modules tested against a fake store |
| [roblox-brain](https://github.com/TabooHarmony/roblox-brain), [roblox-dev-skill](https://github.com/MSayib/roblox-dev-skill), [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) (its Roblox skills) | MIT, MIT, Apache-2.0 | How other agent skills split the topics (data, security, input, tooling, publishing checklist) and keep their facts dated |

## Dated facts

| Fact | Source |
|---|---|
| Status of each feature, body joints on 18 February 2027, orthographic camera not in published games | [best-practices.json](https://create.roblox.com/docs/best-practices.json), updated 15 December 2026 |
| Newest tool versions: Rojo 7.8.1, Rokit 1.2.0, Wally 0.3.2, selene 0.33.0, StyLua 2.7.0, luau-lsp 1.71.0, Lune 0.11.2, Jest Roblox 3.21.0 | The GitHub releases of each project, Wally's index for Jest |
| `rojo upload` publishes unless `--skip-publish` is set, and which key permissions each needs | [Rojo 7.8.0 release](https://github.com/rojo-rbx/rojo/releases/tag/v7.8.0) |
| Require paths follow the data model | [Luau globals](https://create.roblox.com/docs/reference/engine/globals/LuaGlobals) |
| Aliases through a `.config` module, `.luaurc` not read | [Require-by-String Aliases Now Available](https://devforum.roblox.com/t/5022154), 7 December 2026 |
| Three ways to split files and place, test and live as separate games | [Compare file-based workflows](https://create.roblox.com/docs/projects/file-based-workflows), [Partially managed Rojo](https://create.roblox.com/docs/projects/rojo/partially-managed) |
| Player scripts on the Input Action System, rules for paid random items | [best-practices.json](https://create.roblox.com/docs/best-practices.json), updated 15 December 2026 |
| Syncback stops without the folder, or when the project names an instance the place lacks | Tried on 1 January 2027 with Rojo 7.7.1 and a small test place |
| What syncback deletes or loses, observed by Roblox with Rojo 7.7.1 | [Rojo Syncback](https://create.roblox.com/docs/projects/rojo/syncback) |
| What Studio's MCP server can do, the command on Windows | [Studio MCP](https://create.roblox.com/docs/studio/mcp) |
| `open_cloud_invoke`, permission levels, live data stores from Studio | [Open Cloud with the Studio MCP server](https://create.roblox.com/docs/studio/mcp-open-cloud) |
| Cloud test limits: 5 new tasks a minute, 10 running a place, 5 minutes each | [Luau Execution](https://create.roblox.com/docs/cloud/reference/features/luau-execution) |
| Funnel rules, the largest loss in Plant, analytics limits | [Funnel events](https://create.roblox.com/docs/production/analytics/funnel-events), [Event types](https://create.roblox.com/docs/production/analytics/event-types) |
| `Player.Presence`, its behavior without an answer from the device | [Player](https://create.roblox.com/docs/reference/engine/classes/Player) |
| Ads while loading: 15 December 2026 and 15 February 2027 | [Pre-roll announcement](https://devforum.roblox.com/t/5032249), 14 December 2026 |
| Web Play for creators on 29 October 2026, WebGPU on 19 November 2026 | [Creators Can Test Games on the Web](https://devforum.roblox.com/t/4964592), [Sharper Web Play Rendering](https://devforum.roblox.com/t/4996719) |
| 2D tools in Studio beta, release expected in early 2027 | [Be Part of What's Next for 2D](https://devforum.roblox.com/t/5022211), 7 December 2026 |
| 2D physics on a plane | [Use 2D physics](https://create.roblox.com/docs/physics/2d-physics) |
| Teleports in Studio since 5 November 2026 | [Test Teleports in Studio](https://devforum.roblox.com/t/4977640), [Teleport](https://create.roblox.com/docs/projects/teleport) |
| Branch and merge, offline solo play announced for 2027 | [RDC26: What We Announced](https://devforum.roblox.com/t/4865880), 11 September 2026 |
| Message text empty from May 2027 | [Platform-integrated chat](https://create.roblox.com/docs/chat/platform-integrated-chat) |
| One question instead of the full questionnaire, the audience "Playtest" | [A Simpler Path to Publish](https://devforum.roblox.com/t/4930524), updated 19 November 2026 |
| A/B tests: 14 to 60 days, little use below 1,000 daily players | [Experiments](https://create.roblox.com/docs/production/experiments) |
| Recommended streaming settings that are not the default | [Instance streaming](https://create.roblox.com/docs/workspace/streaming) |
| Look at every object before editing | [OpenGameEval](https://arxiv.org/abs/2610.02563), October 2026: runs that inspected all needed objects first passed more often, a link and not a proven cause |
| The list of what must not be removed | [How to Develop with AI the Right Way](https://devforum.roblox.com/t/4856246) by kalidrios, 7 September 2026; one developer's experience |
| ProfileStore's two open reports | [Issues 25 and 26](https://github.com/MadStudioRoblox/ProfileStore/issues), comments of 27 December 2026 |
| `UpdateAsync` may call its callback again, the callback must not yield | [GlobalDataStore](https://create.roblox.com/docs/reference/engine/classes/GlobalDataStore) |
| Actions, contexts and the button of a binding; faders and wires; the player's accessibility settings | [Input Action System](https://create.roblox.com/docs/input/input-action-system), [InputBinding](https://create.roblox.com/docs/reference/engine/classes/InputBinding), [AudioFader](https://create.roblox.com/docs/reference/engine/classes/AudioFader), [Wire](https://create.roblox.com/docs/reference/engine/classes/Wire), [GuiService](https://create.roblox.com/docs/reference/engine/classes/GuiService) |
| Rojo disconnects when the place changes to one that is not allowed, from 7.8.1 on | [Rojo changelog](https://github.com/rojo-rbx/rojo/blob/master/CHANGELOG.md), [issue 1308](https://github.com/rojo-rbx/rojo/issues/1308) |
| Reported sync traps, not repeated here | Rojo's issues [906](https://github.com/rojo-rbx/rojo/issues/906), [1009](https://github.com/rojo-rbx/rojo/issues/1009), [1046](https://github.com/rojo-rbx/rojo/issues/1046), [1292](https://github.com/rojo-rbx/rojo/issues/1292), [1300](https://github.com/rojo-rbx/rojo/issues/1300) |
| MeshParts cannot be synced | [Partially managed Rojo](https://create.roblox.com/docs/projects/rojo/partially-managed) |
| Wrong properties and classes in model files, two children with one name, `Init` with a capital, a missing optional path, the live build mark | Tried on 1 January 2027 with Rojo 7.7.1 on a Mac |
| Rokit's download and its checksum | [Rokit 1.2.0](https://github.com/rojo-rbx/rokit/releases/tag/v1.2.0) |

Six to ten onboarding steps, and the order in which they are named, are a judgment without a source.

## What was run

On 1 January 2027 on a Mac with Rojo 7.7.1, StyLua 2.6.0, selene 0.33.0, luau-lsp 1.70.1 and Lune
0.11.2, the versions `rokit.toml` pins: the template builds, and format, lint and its 34 tests pass.
The type check ran clean with both type solvers, but only against a small definitions file written
by hand from the documentation (`scripts/fixtures/`), not against Roblox's full one. Wally 0.3.2
reads the template's `wally.toml`; no package was installed. Not run: the newer versions, Windows,
the workflow on GitHub, and anything in Studio.

The limits of the settings, one message a second, and the size of the menu are judgments.

## Deliberate differences

- The funnel module logs from the server's own state. Roblox's sample lets the client send the step
  number and refuses only numbers that are too high.
- An own data module with a session lock instead of a library: Roblox ships only sample code, and
  ProfileStore had two open reports about a quick rejoin in December 2026. The lock follows
  the pattern of Roblox's guide.
- The skill names a dated stack but tells Claude to read Roblox's live guidance and the tools'
  latest releases first, so it does not go stale with the next Roblox update.
- Rojo instead of Studio's own Script Sync, which Roblox suggests for solo developers: Script Sync
  is still in beta, can lose tags and attributes on scripts, and does not build places for tests
  in CI.
- One setup skill instead of many topic skills: the topics live in its references.
