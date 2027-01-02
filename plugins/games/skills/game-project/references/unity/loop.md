# Unity: build, test, play, look

Written on 1 January 2027 for Unity 6000.7 and Unity CLI 1.4. No Unity ran where this was written:
every `unity` command here is from the documentation, not yet run on Windows. Run `unity <command>
--help` once before you rely on a flag. An unknown newer version means "look it up", never "refuse".

## Before the first change

1. Read `ProjectSettings/ProjectVersion.txt` and `Packages/manifest.json`. The project decides the
   version, not you. Never raise an editor or package version to get rid of an error.
2. Commit, or ask the person to. Writing prefab assets, moving or deleting assets and changing
   import settings cannot be undone with Unity's Undo.
3. Work through Unity's own command line tool only. Unity's terms of 16 November 2026 name it as the
   approved way for agents; other MCP servers that drive the editor are not named. Do not read
   engine source, and do not read files bought in the Asset Store: its terms forbid using them as
   input to AI programs. Keep them in `Assets/ThirdParty/` and ask the person for the names you
   need.
4. Use either the open editor or a batch run. Two processes cannot hold one project.

A new project: `unity projects create MyGame --no-cloud`, then copy in `starter/unity/` as its
README says. Without `--no-cloud` the command also creates a Unity Cloud project.

## Where things belong

- Rules in plain C# in an assembly with `noEngineReferences: true`. They then test in Edit Mode
  without a scene.
- Tuning values in ScriptableObjects, never the state of a round: changes made in Play Mode stay in
  the file.
- Events connected in C#, not in the Inspector. Such a connection is invisible to a text search.
- No `Resources.Load("name")`. A search for references cannot see it.

## The batch check

```text
node "<skill>/scripts/unity-check.mjs" <project> --minimum <tests you expect>
```

It runs Edit Mode and Play Mode tests and reads reports and logs. Exit codes: 0 pass, 1 fail, 2 not
run. `--mode edit` is the quick run between steps. `--allow "<text>"` accepts one error a test
provokes on purpose. If the editor has the project open, it says so; then use the live commands.

## The live loop

```powershell
$env:UNITY_CLI_DEPRECATIONS = "error"
unity wait ready --project-path .
unity command script recompile --wait
unity command test run --mode all --async-tests true --wait --timeout 1200
unity command editor.playmode start
unity command runtime simulate_key --key D --action down
unity command capture game_view --output-path Logs/a.png
unity command runtime simulate_key --key D --action up
unity command console get --level error --tail 100
unity command editor.playmode stop
```

- A key arrives in the next frame. `press` holds it for one input update only, so use `down` and
  `up` for walking.
- Screen positions for `runtime simulate_pointer` count from the bottom left, picture positions from
  the top left. Its `Hits` list shows what lies under the point; only the first entry gets the
  click.
- `simulate_key` does not type into UI Toolkit panels. Only navigation keys reach them.
- The engine's state decides, a picture only supports. Before and after every control, read one
  value with an own command, `[CliCommand(group: "game")]` on a static editor method.

## Scenes: build, then read back

Use the commands (`scene`, `gameobject`, `component`, `prefab`) or an editor script, never
hand-written scene YAML. Never create or delete a `.meta` file alone; an asset moves together with
its file. In a test with 77 tasks, scene building was the agents' weakest part (44 % solved);
things left out were a common fault. Afterwards:

1. `unity command scene get_hierarchy` and `component get_properties`: compare positions, sizes and
   references as numbers with the request. A reference that is empty is a fault.
2. `unity vcs diff Assets/Scenes/Level.unity` names what changed by object. Anything you did not
   intend goes back.
3. `unity projects verify` for missing or orphaned `.meta` files and duplicate IDs. It does not
   find empty references; step 1 does.
4. Tick off every line of the request.

## Looks fine, is not

| Looks fine | The truth | Counter-check |
|---|---|---|
| `build status` exits 0 | it only reports; the build may have failed | read `result`, `failed` |
| `build run` or an async test run returns at once | it has only started | `--wait` |
| tests passed | skipped ones do not fail a run | `--minimum`, and no skipped test |
| fewer tests, still green | `-runSynchronously` drops tests over several frames | never use it |
| the editor closes, no report | `-quit` ended it during the tests | leave `-quit` out |
| click was sent | nothing was under it: a warning only | read `Hits` |
| picture shows it | old frame, editor in the background | `frameCount` in `editor status` rises |
| first Play works | static values survive into the second | Play twice, compare all values |
| works in the editor | stripping removed code that only reflection uses | test the release build |

Prove each important check once: plant a fault, see it fail, take it out. Before the first PASS on a
computer counts: `first-run.md`.

## Play it through

With real key presses, on a fresh start: win, lose on purpose, restart, compare every value with a
new start. Then press Play a second time. Test with `Time.captureDeltaTime` at 1/30, 1/60, 1/144 and
1/240, and with a key held while the scene changes. Input pressed "this frame" belongs in `Update`;
in `FixedUpdate` quick taps get lost.

An editor without focus swallows keys in tests. The starter's `RealInputTests` shows the two Input
System settings that prevent it, and how they are put back.
