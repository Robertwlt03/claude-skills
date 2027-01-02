# The stack (checked 1 January 2027)

Check each version against the tool's latest GitHub release before pinning it.

## Tools

| Tool | Job | State |
|---|---|---|
| Rokit (`rojo-rbx/rokit`) | Installs and pins the other tools from `rokit.toml` | Use it; Aftman is archived, Foreman is for Roblox's own use |
| Rojo (`rojo-rbx/rojo`) | Syncs files into Studio, builds places, `rojo syncback` for existing places | 7.7.1; newest 7.8.1 |
| Wally (`UpliftGames/wally`) | Packages | 0.3.2 stable; pesde is an alternative |
| selene (`Kampfkarren/selene`) | Lint, with the Roblox standard library | 0.33.0 |
| StyLua (`JohnnyMorganz/StyLua`) | Formatting | 2.6.0; newest 2.7.0 |
| luau-lsp (`JohnnyMorganz/luau-lsp`) | Editor support and `luau-lsp analyze` for type checks in CI | 1.70.1; newest 1.71.0 |
| Lune (`lune-org/lune`) | Runs the tests of `tests/` outside Roblox; scripts such as data migrations | 0.11.2 |
| Jest Roblox (`roblox/jest`, `roblox/jest-globals` on Wally) | Only for tests that need the engine (`ci.md`); TestEZ is archived | 3.21.0 |

`assets/template/rokit.toml` pins these versions, apart from Jest: the ones this template was tried
with, not always the newest. To move to a newer one, change the number there, run the check, and
only then build on it. Rojo 7.8.1 is worth it once the game has a live place (`sync.md`).

Install the tools with `rokit install`, packages with `wally install`. Rokit itself, from its
README, not yet run on Windows: in PowerShell
`Invoke-RestMethod https://raw.githubusercontent.com/rojo-rbx/rokit/main/scripts/install.ps1 |
Invoke-Expression`; on macOS and Linux the same address with `install.sh`, piped into `bash`. Ask
the user before you run either one.

## Layout

```text
default.project.json   Rojo, what ships: src/server → ServerScriptService.Server, src/client →
                       StarterPlayerScripts.Client, src/shared → ReplicatedStorage.Shared,
                       src/inputs → ReplicatedStorage.Inputs,
                       Packages → ReplicatedStorage.Packages
src/server/            Main.server.luau and server modules (data, purchases, onboarding, settings)
src/client/            Main.client.luau and client modules (settings menu, sound, effects)
src/shared/            Remotes, settings, and the game's rules as modules without engine services
src/inputs/            one InputContext per .model.json, with its actions and keys
tests/                 run.luau, world.luau and *.test.luau; never part of the place
tools/                 check-game.mjs and build-mark.mjs, copied from this skill's scripts/
build/                 the place, the build mark and the check's log; not in Git
CLAUDE.md              agent context (see ci.md)
rokit.toml  wally.toml  selene.toml  stylua.toml  .luaurc  .gitignore  .gitattributes
.github/workflows/ci.yml
```

- Commit `wally.lock`, so every machine gets the same packages.
- Map packages as `"Packages": { "$path": { "optional": "Packages" } }`. With a plain `$path`,
  `rojo build` stops with an error as long as the folder does not exist, such as in a fresh clone or
  a project without packages.
- Partially managed, which Roblox recommends for most teams that use Git: code lives in Git; maps,
  models and UI built in Studio stay in the place, and the agent reaches them through Studio MCP.
- Two keys protect that place. `"$ignoreUnknownInstances": true` on every service or folder that
  also holds Studio content, or the next sync deletes it; the template has it on all five services
  it maps. `"servePlaceIds": [<dev place id>]` once the place has an id, so nobody syncs into the
  live game by mistake.
- Test and live are two games, not two places of one game: places of one game share their data
  stores.

## Luau

- Every file starts with `--!strict`.
- The new type solver: set the Workspace property `UseNewLuauTypeSolver` to `Enabled` in Studio
  (strict scripts stay on the old solver otherwise). `luau-lsp analyze` uses it by default from
  1.71.0; older versions need `--flag:LuauSolverV2=true`, which `check-game.mjs`
  sets. The editor has its own setting, `luau-lsp.fflags.enableNewSolver`.
- Require by string follows the **data model, not the folders on disk**. In the same folder
  `require("./Module")`, a child `require("@self/Child")`, and across services
  `require("@game/ReplicatedStorage/Shared/Remotes")`. A path such as `../shared/Remotes` from
  `src/server` looks right on disk and fails in the game.
- `require` does not wait. On the client, wait for replicated instances first
  (`ReplicatedStorage:WaitForChild("Shared")`).
- No aliases in `.luaurc`: Roblox does not read that file, so an alias that passes in the editor
  fails in the game. Aliases work since 7 December 2026 through a ModuleScript named `.config` (on
  disk `.config.luau`) that returns `{ luau = { aliases = { Shared = "./Shared" } } }` and counts
  for everything below its parent. `@game/…` needs none of this and is the default here.
- `.luaurc` holds only `{ "languageMode": "strict" }`, for the tools.
- `selene.toml`: `std = "roblox"`. `stylua.toml`: `column_width = 100`, `syntax = "Luau"`; the
  modules of the template are formatted with exactly that.

When a change does not show in Studio, read `sync.md`.

## Studio MCP

Studio has its own MCP server since 2026; the standalone `studio-rust-mcp-server` is archived.
The user turns it on in Studio's Assistant (Manage MCP Servers, "Enable Studio as MCP server"),
and connects Claude Code by quick connect in the Assistant settings, or by adding the stdio
server: on macOS `/Applications/RobloxStudio.app/Contents/MacOS/StudioMCP`, on Windows
`cmd.exe /c %LOCALAPPDATA%\Roblox\mcp.bat` (from the documentation, not yet run on Windows).
Its tools read scripts and the data model, run Luau in edit, server or client context, start and
stop playtests, press keys and move the character, read the console and capture the screen. Every
call names its Studio window by `studio_id` from `list_roblox_studios`.

What it can do beyond that, and what the user should know before connecting:

- It can open and change **any place the user can open**, not only the current one.
- `save_place` saves a version and never publishes, but `open_cloud_invoke` can publish, change
  products and prices, and ban players, as far as the user allows it per game. A game starts at the
  level "Balanced". Recommend "Safe" (Assistant, Settings, MCP Permissions) until a task needs more.
- With data store access on, `execute_luau` in Studio writes to the **live** data stores of the
  open game. Another reason for a separate test game.
- `submit_feedback` sends Roblox a report without asking first. The project's `CLAUDE.md` forbids it
  unless the user agrees.
