# {{GAME}}

<One sentence: what the game is and for whom.>

## Before writing Luau

- Read https://create.roblox.com/docs/best-practices.json and use what it marks stable.
- Never use an API listed in https://create.roblox.com/docs/reference/engine/deprecated.md.
- Look up anything unsure with https://create.roblox.com/docs/api/search?q=<words> or a docs
  page with `.md` appended.

## Commands

- Tools: `rokit install`, packages: `wally install`
- Live sync: `rojo serve` (Studio: Rojo plugin, click Connect once and wait)
- All checks: `node tools/check-game.mjs --minimum 34`. NOT RUN is not a pass: say what is missing.
  Raise the number with every test you add, here and in `.github/workflows/ci.yml`.
- Is Studio running this code? Start a playtest, copy its `BUILD ...` line, then
  `node tools/build-mark.mjs --seen "<line>"`

## Rules

- `--!strict` in every file; the server decides, remotes are checked (see src/shared/Remotes).
- Rules of the game go into modules in `src/shared` that call no engine service, so `tests/` can run
  them without Studio. Every new rule gets a test that was seen failing once.
- Player data only through src/server/PlayerData; never `SetAsync` for it.
- Before an edit, list every object and script the change touches, and read those scripts first.
- Before "done", test each condition of the task on its own, with a second player where it matters.
- Git owns `src/`. Never edit those scripts in Studio, also not through MCP: the next sync wipes it.
- Studio MCP: read and playtest freely. Ask first before anything that leaves this machine or
  costs something: `open_cloud_invoke`, `upload_image`, `generate_*`, `submit_feedback`.
  Never publish, and never touch the live game's data stores.

## Keep, even if it looks unused or doubled

What looks redundant here has a reason. Ask before removing or "simplifying" any of it, and add a
line whenever something like it is built.

| What | Why | Proof |
|---|---|---|
| Lock in src/server/PlayerData | two servers would overwrite each other's saves | tests/saves |
| Receipt ids in the player's data | a purchase would be granted twice | tests/purchases |
| Checks at the top of remote handlers | clients can send anything | tests/rules |
| BuildMark | shows when Studio runs an old copy | `tools/build-mark.mjs --seen` |
| Names of data stores, keys and onboarding steps | renaming loses saves, breaks the numbers | |
