# Tests, CI and the project's CLAUDE.md

## Tests

Jest Roblox (`roblox/jest` and `roblox/jest-globals` as Wally dev dependencies) runs `*.spec.luau`
files in `__tests__` folders next to the code they test. Test the logic that does not need the
engine first: data defaults and migration, the rate limiter, validation helpers, game rules. A
small runner script (for example `tests/RunTests.server.luau`) calls Jest's `runCLI` on the test
roots and errors when a test fails. It and `DevPackages` are mapped only in `test.project.json`,
so they never ship in the published place.

## Workflow (`.github/workflows/ci.yml`)

On every pull request and push to the main branch:

1. Check out the code. Pin every action to a commit, not a tag.
2. Install Rokit with its install script from the Rokit repository (`scripts/install.sh`), then
   run `rokit install --no-trust-check` and `wally install`.
3. `stylua --check src`, then `selene src`.
4. `rojo sourcemap default.project.json --output sourcemap.json`, download Roblox's type
   definitions as the luau-lsp README names them, then `luau-lsp analyze` with the sourcemap and
   the definitions on `src`.
5. `rojo build default.project.json --output game.rbxl` (proves the shipped place builds), and
   `rojo build test.project.json --output test.rbxl`.
6. Tests in the cloud, only when the secret `ROBLOX_API_KEY` exists: upload `test.rbxl` to a test
   place and run the test runner through the Open Cloud Luau Execution API (task scope
   `universe.place.luau-execution-session:write`, plus `universe.places:write` for the upload),
   as Roblox's `place-ci-cd-demo` repository shows. Use a `concurrency` group: the API allows 5
   new tasks a minute and 10 open tasks a place. The universe and place ids are repository
   variables.

Deploying to the live place is a separate, manual workflow the user adds when they want it.

## The project's CLAUDE.md

Write it in the project root, in English, short:

```markdown
# <Game name>

<One sentence: what the game is and for whom.>

## Before writing Luau

- Read https://create.roblox.com/docs/best-practices.json and use what it marks stable.
- Never use an API listed in https://create.roblox.com/docs/reference/engine/deprecated.md.
- Look up anything unsure with https://create.roblox.com/docs/api/search?q=<words> or a docs
  page with `.md` appended.

## Commands

- Tools: `rokit install`, packages: `wally install`
- Live sync: `rojo serve` (Studio: Rojo plugin, connect)
- Checks: `stylua --check src`, `selene src`, `luau-lsp analyze` (see the CI workflow)
- Build: `rojo build -o game.rbxl`

## Rules

- `--!strict` in every file; the server decides, remotes are checked (see src/shared/Remotes).
- Player data only through src/server/PlayerData; never `SetAsync`.
- Studio MCP: read and playtest freely; never publish.
```
