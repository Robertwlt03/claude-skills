# Unity: old habit, current way

State: 1 January 2027, Unity 6.7 LTS (released 9 December 2026), newest patch found 6000.7.1f1 of 17
December 2026. Unity 7 is a beta: do not ship on it. Read the project's version first; a row counts
only from the version it names. Use the manual under `6000.7`; search results often
lead to 7000.0. Add `.md` to a manual address for plain text.

## The one that breaks games: the second Play

New projects no longer reload the domain when Play starts. Static fields, static events and fields
Unity does not serialize keep their values. An upgraded project keeps its old setting, so look:
Project Settings, Editor, When entering Play Mode. In code, `EditorSettings.enterPlayModeOptions`
counts only while `enterPlayModeOptionsEnabled` is true. Write code that works with both.

```csharp
using Unity.Scripting.LifecycleManagement;

public static partial class Score          // partial, and every type around it too
{
    [AutoStaticsCleanup] public static event System.Action Changed;
    [AutoStaticsCleanup] private static int points;
    [NoAutoStaticsCleanup] private static int nextId;   // must stay unique
}
```

- Without `partial` you get error UAL0012. UAL0010 and UAL0013 are warnings that name unmarked
  static values; `unity-check.mjs` counts them as failures. They appear only while domain reload is
  off, and only in a run that compiles the file.
- A `readonly` collection is emptied, not replaced. A static constructor does not run again.
- The simplest cure is no static value, as in the starter.
- This covers Play in the editor only. Loading a scene resets no static value, also in the finished
  game: the restart needs its own code.

## Engine

| Old habit | Now | Since |
|---|---|---|
| `Input.GetKey` | Input System, a core package whose version follows the editor | 6.7 |
| `Input.location`, `.compass`, `.deviceOrientation` | sensors of the Input System | 6.7 |
| `CinemachineVirtualCamera` | `CinemachineCamera` in `Unity.Cinemachine` | package 3 |
| `FindObjectOfType` | `FindAnyObjectByType`, better a reference set in code | 2023.1 |
| Built-in Render Pipeline | URP; supported through 6.7 LTS, no removal date yet | 6.5 deprecated |
| Enlighten realtime light | Surface Cache GI in URP | 6.7 deprecated |
| baked occlusion culling | GPU occlusion culling; the old window is hidden in new projects | 6.7 |
| rely on static batching | off in new URP projects, kept in upgraded ones | 6.7 |
| two lists for a dictionary | `Dictionary` is serialized and shown in the Inspector | 6.7 |
| add `com.unity.localization` | built in; package only for Addressables and table files | 6.7 |
| `NavMeshQuery` | `NavWorld` in `Unity.AI.Navigation.LowLevel` | 6.7 |
| Netcode for GameObjects 1 or 2 | version 3; time types moved to another namespace | 6.7 |
| Steamworks.NET by reflex | Unity's own `com.unity.steamworks-api` exists, for every plan | 6.0 |

## Tools

| Old habit | Now |
|---|---|
| `Unity.exe -batchmode -runTests` by hand | `unity test`, with the report and log paths you name |
| `Unity.exe -build` by hand | `unity build --target` or `--profile`, with `--output` |
| Hub with `-- --headless` | Unity CLI |
| MCP server inside the editor | deprecated; direct `unity command` calls, or `unity mcp` |
| `unity command editor_status` | `unity command editor status`; flat names will go |
| `30s` as a time limit | whole seconds as digits; anything else is a usage error |

`unity test` exits 8 when tests failed: do not repeat it. Exit 6 means no verdict, for example a
compile error, a missing license or its time limit. `unity command` exits 14 at the time limit; the
work may still be running, so look before you start it again. Exit 17 is a busy editor, 18 a dialog
a person has to answer.

## Write now so that Unity 7 works later

Unity 7 moves from Mono to CoreCLR, which has no domain reload at all.

- No `BinaryFormatter`, no saved `GetHashCode()` values.
- No dependence on the moment a static constructor runs.
- No random sequence that must stay the same from `System.Random` or `UnityEngine.Random`: a saved
  seed needs a generator of your own, as in the starter.
- No exact comparison of floating-point results across runtimes.
- URP in the 7.0 beta changes light brightness by a factor of Pi: plan a look at every scene.

## Policy files that look like noise

- `ProjectSettings/PackageManager.policy` appears when 6.7 opens a project for the first time.
  Commit it. By default it allows packages from Unity, the Asset Store and your own organization
  only. A refused package is a decision for the person, not something to work around.
- Projects linked to Unity Cloud collect diagnostic data by default, also if that was switched off
  before the upgrade. The switch now sits in each build profile. Ask the person and mention it in
  the privacy text.

## Decide alone or ask first

| Alone, with one line of reason | Ask first |
|---|---|
| folders, assemblies, class names, pooling, tests | format of the save file once players have one |
| names of actions, first key bindings | editor, package or render pipeline version |
| UI Toolkit for menus in a new project | network model, and whether there is co-op at all |
| values in tuning files for a test | Addressables, ECS, a dependency framework |

ECS is not a default: consider it only after a measured GameObject version with pooling and jobs has
missed its target. UI Toolkit still lacks a custom navigation order, so test its menus early with a
gamepad.
