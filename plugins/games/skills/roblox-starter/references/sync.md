# Syncing with Studio

Read it before the first `rojo serve`, and whenever a change does not show in Studio. Checked 1
January 2027.

## Build mark: is Studio running this code?

A playtest on an old copy looks like a bug that no edit can fix. So every check writes a new mark
into `build/BuildMark.txt`: a fingerprint of `src/` and the time. Rojo brings it into
`ServerStorage`, and the server prints it first: `BUILD 3f2a9c1e07b4 2027-01-01T21:14:03.123Z`.

1. Run the check, or only `node tools/build-mark.mjs`, with `rojo serve` connected.
2. Start a playtest and copy that line from the console.
3. `node tools/build-mark.mjs --seen "<the line>"`. FAIL says whether Studio is behind, or `src/`
   has changed since. Do not look for a bug in the code before this passes.

Seen working: two builds differ, and `rojo serve` 7.7.1 hands on the new mark at once. The round
trip through a playtest in Studio has not been run yet. The mark proves that the sync works, not
that nobody edited another script in Studio.

## Sync traps

| What you see | Why | What to do |
|---|---|---|
| Every object exists twice | Connect was clicked twice: two sessions (reported, issue 1046) | Click once and wait. Close the place without saving, open it again, connect once |
| An object exists once as a script and once as a folder | A file was deleted or moved while the plugin was not connected (reported, 1009) | Delete the old one in Studio, and connect before moving files |
| A new file never arrives | `rojo serve` 7.7.0 on Windows missed new files (reported, 1300). Tried with 7.7.1 on a Mac: an optional path that was missing at the start stays missing | Restart `rojo serve`, then connect again. Run the check once before the first `rojo serve` of a fresh clone |
| Nothing arrives after `rojo serve` was restarted | The plugin may still hold the old session (not tried here) | Disconnect and connect in the plugin, then compare the build mark |
| Rojo refuses the place, or disconnects after "Publish As" | The place's id is not in `servePlaceIds`; from 7.8.1 on it also disconnects when the id changes. Before 7.8.1 it kept writing into the new place | Check which place is open. Add an id only when it is the development place |
| `require` finds the folder, not the module | `Shop.luau` and a folder `Shop/` side by side become two children named Shop. It builds without a word (tried) | Move the module into the folder as `init.luau`. The check finds it |
| A script runs twice | `Init.server.luau` with a capital on a Mac (reported, 906; tried) | `init` in small letters. The check finds it |
| A property is missing in the game | In `.model.json` and `.meta.json` a wrong property stops the build, but a wrong class does not, and in `.rbxmx` neither does (tried) | Prefer `.model.json`; look at a new model once in Studio |
| A model lost its `PrimaryPart` | Live sync left it out, a full build had it (reported for 7.7.1, 1292). In `.model.json` it needs the attribute `Rojo_Target_PrimaryPart` | Check it in the running game, and set it there when in doubt |
| A mesh is missing | Rojo cannot sync MeshParts | Keep them in the place, as Roblox recommends |

"Reported" means a report in Rojo's issue list that was not repeated here; "tried" means seen with
Rojo 7.7.1. 7.8.1 has not been tried.
