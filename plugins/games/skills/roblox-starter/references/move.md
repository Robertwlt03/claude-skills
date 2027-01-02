# Moving an existing place to files

The game works today. The move changes where the code lives and nothing else: no renamed remotes, no
new save module, no current APIs in the same step. Those come later, one at a time.

## Before the first command

- Never work on the live place. The user saves a copy as a file (File, Save to File As) and, for
  Studio, publishes a copy as a **separate game**: a second place in the same game would share its
  live data stores.
- Git with a clean state and a branch of its own. `rojo syncback` can delete and rewrite files. Put
  the lines of `assets/template/.gitignore` in place first, or `git add -A` commits the saved place.
- Write down what must survive: every data store name, scope and key format, product and pass ids,
  remote names, tags and attributes. Count the scripts per service, through Studio MCP or by
  asking the user.
- **Keep the existing data store and its keys.** A new module that reads `User_<id>` from
  `PlayerData` while the old game wrote somewhere else starts every player at zero. If the old code
  saves badly, say so and propose the change as its own task, with a test on copied data.

`scripts/new-game.mjs` is for new games and refuses a folder that holds files. Here, copy single
files from `assets/template/` by hand, and only those the project does not have: the tool settings,
`tests/run.luau` and `tests/world.luau`, and `check-game.mjs` and `build-mark.mjs` into `tools/`.

## Only the code

By default only scripts move to files; maps, models, terrain and UI stay in the place (`stack.md`,
"Partially managed"). Scripts inside models stay where they are, too. List them for the user.

Map one service at a time in a project file of its own, `syncback.project.json`. Everything inside
that service comes along, so start with one that holds only scripts:

```json
{
  "name": "MyGame",
  "tree": {
    "$className": "DataModel",
    "ServerScriptService": {
      "$className": "ServerScriptService",
      "$path": "src/server"
    }
  },
  "syncbackRules": {
    "ignoreProperties": { "Instance": ["SerializedOverrides", "ExplorerIconContent"] }
  }
}
```

Two things stop syncback with an error (tried with Rojo 7.7.1): the folder behind `$path` does not
exist yet, so create it empty first; or the project names an instance the place does not have, such
as a folder `Server`. Keep the place's own structure, or its `require` paths break, and give
`default.project.json` the same mapping afterwards.

Look first, then write:

```text
rojo syncback syncback.project.json --input snapshots/place.rbxl --dry-run --list
rojo syncback syncback.project.json --input snapshots/place.rbxl --non-interactive
git add -A
git diff --cached --stat
```

`--non-interactive` skips Rojo's question, so use it only after the dry run. Read that whole list.
Files nobody expected mean that the mapping is too wide: stop and narrow it. Staging first matters,
because `git diff` alone does not show new files.

## Traps (Roblox's guide, observed with Rojo 7.7.1; 7.8.1 was not tried)

- **Two children with the same name**: the whole parent becomes one binary `.rbxm`, and its folder,
  with every script in it, is deleted. Rename duplicates in the copy first.
- **Terrain** is lost when it is inside the mapping. Keep it out.
- **An old snapshot** overwrites newer files without a word. Note the commit it belongs to.
- **Properties of instances named in the project file** land in the syncback project, not in
  `default.project.json`. Copy them over, or the build lacks them.
- **Unknown properties** create a `.meta.json` beside every script. Add them to `ignoreProperties`.
- Connecting `rojo serve` to a place deletes what the project does not know, unless
  `"$ignoreUnknownInstances": true` stands on that service or folder (`stack.md`).

## Afterwards

1. Build with the normal project and open the result in Studio, or connect Rojo to the copy.
2. Compare the script count per service with the one from the start. Every difference has a name.
3. Syncback once more from a fresh save as a dry run: an empty list means a clean round trip.
4. Play the copy: join, earn something, make a test purchase in Studio, leave, rejoin.
5. Commit the move alone. Only then list what is deprecated or unsafe, the worst first, and let the
   user choose what is changed next.

Report the scripts that stayed in models, what could not be compared, and that the live game has
not been touched.
