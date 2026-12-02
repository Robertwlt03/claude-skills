---
name: roblox-starter
description: Sets up a new Roblox game as a file-based project an AI agent can build on with the current Roblox stack instead of outdated patterns. It first reads Roblox's own guidance for code agents (best practices, deprecated APIs), then creates a Rojo project with pinned tools (Rokit, Rojo, Wally, selene, StyLua, luau-lsp, Jest Roblox), strict Luau, player data saved safely with UpdateAsync, remotes checked on the server with rate limits, input through the Input Action System, a settings menu with sound, shake and flash switches that honors accessibility settings, ConfigService tuning, CI, a project CLAUDE.md and the link to Studio's MCP server. Use it whenever someone starts a Roblox game or moves an old one to files and current APIs, such as "set up a new Roblox game", "start a tower defense game in Roblox" or "move my place to Rojo", even when the user does not name the skill. Not for the feel of existing actions, and not for publishing.
---

# Roblox starter

Roblox changes fast, and a model's memory of it is a year or two behind: it reaches for
ContextActionService, `Sound`, `SetAsync` and a hand-rolled chat when Roblox has replaced them. This
skill starts every project from Roblox's own current guidance, sets up the tools that let an
agent read, check and test the code, and lays the foundations a modern game needs, so the first
feature is built on ground that will still hold next year.

## Ground rules

- **Current guidance before memory.** Before writing Luau, fetch
  `https://create.roblox.com/docs/best-practices.json` and
  `https://create.roblox.com/docs/reference/engine/deprecated.md`. Use what the list marks stable,
  never an API on the deprecated list, and look an API up whenever you are not sure it is
  current: `https://create.roblox.com/docs/api/search?q=…`, or any docs page with `.md` appended.
  `references/stack.md` names the state of December 2026; where the live sources differ, they win.
- **Pin what you install.** Look up the latest release of every tool and package (its GitHub
  releases) and pin that exact version; never an archived tool (Aftman, TestEZ, the standalone
  Studio MCP server).
- **The server decides.** Game state, rewards, damage and purchases are decided on the server;
  the client asks through remotes the server checks. Effects and input feel live on the client.
- **What exists wins.** In an existing place, bring it into files with `rojo syncback` and keep
  its structure and names; change APIs only where they are deprecated or the user asks.
- **Nothing is published.** No place publish, no Open Cloud write and no API key in a file. Keys
  go into GitHub secrets or the user's own environment, set up by the user.

## Steps

1. **Read the current guidance** (ground rules) and note the date and the versions you will pin.
2. **Settle the game's basics** from the request, asking at most one round of up to three
   questions only when the answer changes the setup: Is it competitive or physics-heavy (then
   Server Authority, `references/features.md`)? Can players trade or move items between each
   other (then session locking for data, `references/data.md`)? Everything else gets a default
   you name.
3. **Create the project** following `references/stack.md`: toolchain, Rojo layout, Luau settings,
   lint and format settings, packages, `.gitignore`.
4. **Lay the foundations** in `src/`:
   - player data, as `references/data.md` describes;
   - remotes in one module, each checked on the server, as `references/remotes.md` describes;
   - input through the Input Action System, audio through the Audio API, UI with UI Styling and
     flex layout inside the safe area, chat through TextChatService, tuning values through
     ConfigService with local defaults, analytics events for the core funnel;
   - a settings menu: volume, and switches for camera shake, flashes and hit stop, saved with the
     player's data; it honors `GuiService.ReducedMotionEnabled`, `PreferredTextSize` and
     `PreferredTransparency`.
   `references/features.md` lists what replaces what.
5. **Add tests and CI**: Jest Roblox specs for the logic that runs without the engine (data
   defaults and migration, the rate limiter, validation), and a GitHub Actions workflow that
   checks formatting, lint and types on every pull request, plus the cloud test run once the user
   adds the key (`references/ci.md`).
6. **Connect the agent**: write the project's `CLAUDE.md` (`references/ci.md` has its contents)
   and tell the user how to turn on Studio's built-in MCP server and connect Claude Code.
7. **Check it**: run the toolchain install, `rojo build`, StyLua, selene and `luau-lsp analyze`
   where the tools are available; with Studio connected through MCP, build and start a playtest
   and read the console. Say plainly what could not be run.
8. **Report** in the user's language, in the shape below.

## Report

```text
<status line: project created at <path>, what ran and what could not>

| Part | Set up | Where |
|---|---|---|
| Toolchain | Rokit with Rojo 7.7.1, Wally, selene, StyLua, luau-lsp, Lune | rokit.toml |

Decided for you: <the defaults you chose, such as no Server Authority, and why>
Your steps: <turn on Studio MCP, add the GitHub secret, fill in the maturity questionnaire>
```

## Example

❌ A `ServerScriptService` script that calls `SetAsync` on every coin, a `RemoteEvent` that adds
whatever amount the client sends, `ContextActionService` for input, `Sound` objects, Aftman and
TestEZ, and no word about the maturity questionnaire.

✅ A Rojo project with pinned tools, `--!strict` everywhere, player data loaded once and saved
with `UpdateAsync` under `User_<id>` on leave, on shutdown and every few minutes, a coin remote
that checks type, range and rate on the server, input through `InputAction`s, a settings menu
that turns shake off when Reduce Motion is on, a workflow that lints and type-checks every pull
request, and a `CLAUDE.md` that tells the next session to read `best-practices.json` first.
