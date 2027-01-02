# Unreal: build, test, play, look

Written for Unreal 5.8.4 and 5.9.0 (10 December 2026); differences are marked. The commands come
from the documentation and are **not yet run on Windows**. Read the installed version first, in
`<engine>\Engine\Build\Build.version`. Newer than 5.9 means: read its release notes, then work on.
Before you use a function you are not sure of, search its name in the installed `Engine\Source`.

## One script, one action at a time

```powershell
$check = "<skill>/scripts/unreal-check.mjs"
node $check scan    D:\Games\Ember                  # forbidden patterns, no engine needed
node $check build   D:\Games\Ember                  # editor target
node $check build   D:\Games\Ember --target game    # finds editor code in the game
node $check test    D:\Games\Ember
node $check package D:\Games\Ember --config Development
node $check smoke   D:\Games\Ember --seconds 90 --args "-EmberPlaysAlone" `
  --expect "EMBER RESULT won"
```

Each call prints at most 20 lines; logs lie in `Saved\Checks\<action>`. The engine comes from
`--engine`, then `UE_ROOT`, then the launcher's list. Search a log,
never load it whole.

Keep the project in a short path with plain English letters; Chinese ones broke one team's build.

## What success really means

| What you saw | What can be true | What shows it |
|---|---|---|
| It compiles | The game rule is still wrong | A test in a running game |
| Tests ended with code 0 | A misspelled filter ran none | The report and the number of tests |
| Packaging ended with code 1 | Only an editor plugin failed | `BUILD SUCCESSFUL` and the program |
| A good picture in the editor | Gray in the package | `missing usage flag` in its log |
| `save_assets` said true | Nothing written, as during play | File time, then load it again |
| It runs smoothly | The driver remembers the last run | `-clearPSODriverCache`; `smoke` sets it |
| Live Coding worked | New properties are not in yet | Full build, editor closed |
| The self-player won | The hint pointed elsewhere | Real input, a picture per screen |

In one benchmark 24 of 1,210 solutions failed to build; 821 built and then failed the test.

Close the editor before every build after a header change; it holds the DLL (`LNK1104`). Ask the
person to close it. Never end a program you did not start.

## Tests

- **Rules** in plain C++ without Unreal headers, as in the starter. They compile in seconds with
  any compiler and run again as an automation test.
- **Saves** through real bytes: `SaveGameToMemory`, then `LoadGameFromMemory`.
- **Input**, one test per control: state before, input, state after.
- **Packaged game**: starts, plays itself to an end, restarts, starts a second time.

Play to a loss, restart, and compare every value with a fresh start. `RunTest` with
`-ResumeRunTest` and the same report folder goes on after a crash and marks that test failed.
`scan` allows a line that carries `unreal-check: allow <reason>`. Known log lines go into a file
for `--accept`, each with its reason; never accept a line you cannot explain.

Before the first PASS on a computer counts, go through `first-run.md`: a passing, a failing and a
misspelled test.

## Play by input

- Console: `Input.+key Gamepad_Left2D X=0.7 Y=0.5`, later `Input.-key Gamepad_Left2D`. This goes
  through the key mapping.
- Code: `InjectInputForAction` on the Enhanced Input subsystem. It starts at the action, so a
  wrong key stays hidden. The starter's `-EmberPlaysAlone` works this way.
- Give every game: a seed on the command line, one log line per ending, a command for each state
  that matters. Leave them out of Shipping with `#if !UE_BUILD_SHIPPING`.

## Pictures

`-NullRHI` draws nothing. To try first, the least certain command here:

```powershell
& "$UE\Engine\Binaries\Win64\UnrealEditor-Cmd.exe" D:\Games\Ember\Ember.uproject -game `
  -RenderOffscreen -ResX=1280 -ResY=720 -ForceRes -unattended
```

Take the shot with `HighResShot 1280x720` from the game's own code after loading and shaders are
done. It only sets a mark for the next frame, so two calls in one frame may leave one file. Look
at every picture: a run can save all of them and show an internal name or a cut-off button. A
person approves the first reference picture.

## Files, scripts or editor tools

1. **Text first:** C++, `.ini`, CSV. It can be read, compared and searched.
2. **Python for anything done twice:** import, tables, placing objects. `-run=pythonscript
   "-script=<file>"` is fast but loads no level by itself; `-ExecutePythonScript=<file>` starts the
   full editor.
3. **The editor's MCP server** to look, and for single edits. It is Experimental. In 5.8 a property
   list of one character cost over 75,000 tokens and a viewport picture came back as text; ask for
   named properties and save pictures to disk. Nobody confirmed that 5.9 fixes each point. In 5.9
   it is on by default and needs the All Toolsets plugin for its tools. If port 8000 is still
   taken after a restart, the editor runs without the server.

After an edit through the editor: compile, save outside play, read the value back. Move or rename
assets only through editor functions; `git mv` breaks references. Only one session touches
`Content` at a time, because its files cannot be merged.

Name the technique and check that one. Asked for a city made with PCG, an agent placed the meshes
by hand and admitted it only when asked.

## Order of work

1. Copy `starter/unreal`, follow its README, run scan, build, test.
2. Package in the first week and every week after.
3. One change, then scan, build, test. After a visible change, a picture.
4. Tick off the requirement list from positions, sizes and references read back from the level.
