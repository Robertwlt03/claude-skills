# Sources

This skill is written in its own words. Claude does not load this file; it records where the
ideas come from, for anyone who wants to read further. All sources were read in December 2026.

| Source | License | What this skill draws on |
|---|---|---|
| [Roblox Creator Documentation](https://github.com/Roblox/creator-docs): its guidance for code agents (`llms.txt`, `best-practices.json`, the list of deprecated APIs), the coding-harness guide, Studio MCP, file-based workflows, Rojo, data store best practices, security tactics, accessibility, Server Authority, the Input Action System, the Audio API, ConfigService, analytics, experience guidelines | CC BY 4.0 (text), MIT (code) | Reading the live guidance before writing Luau, the stack and its versions, every API named, the data and security rules, the compliance steps |
| [place-ci-cd-demo](https://github.com/Roblox/place-ci-cd-demo) by Roblox | MIT | The CI steps: lint, format, build a place, run tests through Open Cloud Luau Execution |
| [Rojo](https://github.com/rojo-rbx/rojo), [Rokit](https://github.com/rojo-rbx/rokit), [Wally](https://github.com/UpliftGames/wally), [selene](https://github.com/Kampfkarren/selene), [StyLua](https://github.com/JohnnyMorganz/StyLua), [luau-lsp](https://github.com/JohnnyMorganz/luau-lsp), [Lune](https://github.com/lune-org/lune), [Jest Roblox](https://github.com/Roblox/jest-roblox) | MPL-2.0, MIT | Their setup and commands |
| [ProfileStore](https://github.com/MadStudioRoblox/ProfileStore) by MadStudio | Apache-2.0 | Session locking for data that can be traded |
| [roblox-brain](https://github.com/TabooHarmony/roblox-brain), [roblox-dev-skill](https://github.com/MSayib/roblox-dev-skill), [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) (its Roblox skills) | MIT, MIT, Apache-2.0 | How other agent skills split the topics (data, security, input, tooling, publishing checklist) and keep their facts dated |

## Deliberate differences

- The skill names a dated stack but tells Claude to read Roblox's live guidance and the tools'
  latest releases first, so it does not go stale with the next Roblox update.
- Rojo instead of Studio's own Script Sync, which Roblox suggests for solo developers: Script Sync
  is still in beta, can lose tags and attributes on scripts, and does not build places for tests
  in CI.
- One setup skill instead of many topic skills: the topics live in its references.
