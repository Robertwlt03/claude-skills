# Checks, tests, CI and the project's CLAUDE.md

## One command

`node tools/check-game.mjs --minimum 34` in the project runs everything a disk can show:

| Step | Finds |
|---|---|
| build | a place that does not build; it also writes a new build mark |
| tree | a `require` that finds nothing in the game, two children with one name, `Init` with a capital: all three build without a word |
| format, lint | StyLua and selene over `src` and `tests` |
| types | `luau-lsp analyze` with Roblox's definitions |
| tests | `lune run tests/run`; fewer than `--minimum` is a failure, and so is none |

`PASS`, `FAIL` and `NOT RUN` end with 0, 1 and 2. A missing tool, or one that does not start, is NOT
RUN: never report it as passed. The log and `check-result.json` lie in `build/`.

`luau-lsp analyze` does not fetch Roblox's definitions. Ask the user, then save
`https://luau-lsp.pages.dev/type-definitions/globalTypes.None.d.luau` as `globalTypes.d.luau` in the
project. Git leaves it out, and it ages: when the check does not know a new property that the docs
have, fetch it again before doubting the code.

## Tests

- **Without Studio (`tests/`)**: the rules of the game, saving, purchases and validation. Keep such
  code in modules that get what they need as arguments. A test file `tests/<name>.test.luau` returns
  a list of `{ "what must hold", function(world) ... end }`; `saves.test.luau` shows how to start
  servers and let time pass. `world.luau` is missing a service? Add the few calls you need.
- **In the engine**: only what needs physics, real instances or replication. Use Jest Roblox
  (`roblox/jest` and `roblox/jest-globals` as Wally dev dependencies) with a second project file,
  `test.project.json`, which adds `DevPackages` and a runner that calls `runCLI` and errors when
  fewer tests ran than expected. Neither may be in `default.project.json`, or it ships.

## Workflow (`.github/workflows/ci.yml`)

The template's workflow installs Rokit from its release with a checked checksum, then the pinned
tools, fetches the definitions and runs the one command on every pull request. It has not run on
GitHub yet: look at its first run, and say so in the report. Add `wally install` with the first
package.

Tests in the cloud are the user's choice, and only when the secret `ROBLOX_API_KEY` exists: save a
build of `test.project.json` as a new version of a place in a **separate test game** with `rojo
upload --skip-publish`, and run the test runner through the Open Cloud Luau Execution API. The key
needs `universe-places:write` and `universe.place.luau-execution-session:write`, for the test game
only, and never `universe:publish`. Without `--skip-publish`, `rojo upload` publishes. Roblox's
`place-ci-cd-demo` repository shows the calls (archived, last changed in 2024, so check each one
against the current docs). Use a `concurrency` group: the API allows 5 new tasks a minute and 10
running tasks a place, each at most 5 minutes. The universe and place ids are repository variables.

Say in the report which jobs never ran. Deploying to the live place is a separate, manual workflow
the user adds when they want it.

## Prove that the checks can fail

A green check that cannot turn red is worth nothing. Where the tools run, plant one fault at a
time, see the check fail, and take it out again: a badly indented line for StyLua, an unused
variable for selene, `local x: number = "a"` for the type check, a wrong expected value for the
tests.

## The project's CLAUDE.md

The generator writes it from `assets/template/CLAUDE.template.md`: what to read before writing Luau,
the commands, the rules, and a table of what looks unused or doubled but must stay. Fill in the
sentence about the game.

The table is the part a later session cannot work out from the code, so fill it with what this
project really has. A row without a proof is the next test to write.
