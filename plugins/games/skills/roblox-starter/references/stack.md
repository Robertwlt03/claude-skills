# The stack (state of December 2026)

Check each version against the tool's latest GitHub release before pinning it.

## Tools

| Tool | Job | State |
|---|---|---|
| Rokit (`rojo-rbx/rokit`) | Installs and pins the other tools from `rokit.toml` | Use it; Aftman is archived, Foreman is for Roblox's own use |
| Rojo (`rojo-rbx/rojo`) | Syncs files into Studio, builds places, `rojo syncback` for existing places | 7.7.1 |
| Wally (`UpliftGames/wally`) | Packages | 0.3.2 stable; pesde is an alternative |
| selene (`Kampfkarren/selene`) | Lint, with the Roblox standard library | 0.33.0 |
| StyLua (`JohnnyMorganz/StyLua`) | Formatting | 2.6.0 |
| luau-lsp (`JohnnyMorganz/luau-lsp`) | Editor support and `luau-lsp analyze` for type checks in CI | 1.70.1 |
| Lune (`lune-org/lune`) | Scripts outside Roblox (build steps, data migrations) | 0.11.2 |
| Jest Roblox (`roblox/jest`, `roblox/jest-globals` on Wally) | Tests; TestEZ is archived | 3.20.0 |

`rokit.toml`:

```toml
[tools]
rojo = "rojo-rbx/rojo@7.7.1"
wally = "UpliftGames/wally@0.3.2"
selene = "Kampfkarren/selene@0.33.0"
stylua = "JohnnyMorganz/StyLua@2.6.0"
luau-lsp = "JohnnyMorganz/luau-lsp@1.70.1"
lune = "lune-org/lune@0.11.2"
```

Install the tools with `rokit install`, packages with `wally install`.

## Layout

```text
default.project.json   Rojo, what ships: src/server → ServerScriptService, src/client →
                       StarterPlayer.StarterPlayerScripts, src/shared → ReplicatedStorage.Shared,
                       Packages → ReplicatedStorage.Packages; no tests, no DevPackages
test.project.json      the same plus DevPackages and the test runner, for tests and CI only
src/server/            Main.server.luau and server modules (data, remote handlers)
src/client/            Main.client.luau and client modules (input, settings UI, effects)
src/shared/            Remotes, types, config defaults, pure logic with its __tests__/
CLAUDE.md              agent context (see ci.md)
rokit.toml  wally.toml  selene.toml  stylua.toml  .luaurc  .gitignore
.github/workflows/ci.yml
```

- `.gitignore`: `Packages/`, `DevPackages/`, `sourcemap.json`, `*.rbxl`, `*.rbxlx`, `*.rbxm`.
  Commit `wally.lock`, so every machine gets the same packages.
- Partially managed: code lives in Git; maps, models and UI built in Studio stay in the place,
  and the agent reaches them through Studio MCP.

## Luau

- Every file starts with `--!strict`.
- The new type solver: set the Workspace property `UseNewLuauTypeSolver` to `Enabled` in Studio
  (strict scripts stay on the old solver otherwise), and turn on luau-lsp's
  `luau-lsp.fflags.enableNewSolver` so the editor and CI agree.
- Require by string: `require("./Module")`, `require("../Shared/Remotes")`,
  `require("@self/Child")`, and aliases from `.luaurc`. On the client, wait for replicated
  instances before requiring them by path (`ReplicatedStorage:WaitForChild("Shared")`).
- `.luaurc`: `{ "languageMode": "strict", "aliases": { "Shared": "src/shared" } }`, adjusted to
  the layout.
- `selene.toml`: `std = "roblox"`. `stylua.toml`: tabs or spaces as the project prefers, column
  width 120, `syntax = "Luau"`.

## Studio MCP

Studio has its own MCP server since 2026; the standalone `studio-rust-mcp-server` is archived.
The user turns it on in Studio's Assistant (Manage MCP Servers, "Enable Studio as MCP server"),
and connects Claude Code by quick connect in the Assistant settings, or by adding the stdio
server Studio names there (on macOS `/Applications/RobloxStudio.app/Contents/MacOS/StudioMCP`).
Its tools read scripts and the data model, run Luau in edit, server or client context, start and
stop playtests, read the console and capture the screen; `save_place` saves but never publishes.
