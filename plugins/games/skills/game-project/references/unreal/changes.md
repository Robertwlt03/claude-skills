# Unreal: old habit to current one

State: 30 December 2026. Current is 5.9.0 (10 December 2026); no 5.9.1 was found. The last 5.8
patch found is 5.8.4 (20 October 2026). **Start on 5.8.4** until 5.9 has its first patch, unless
the person wants the new editor tools now. `EngineAssociation` in the `.uproject` decides.

## Changed by version

| Since | Old habit | Now |
|---|---|---|
| 5.9 | Visual Studio 2019, any 2022 | 2022 from 17.14 or 2026 from 18.0 |
| 5.9 | The newest MSVC compiler | 14.50; 14.51 is not supported |
| 5.9 | Python 3.11 in the editor | 3.13.17; ask `sys.version` |
| 5.9 | `ENGINE_MAJOR_VERSION` comparisons | `UE_VERSION_*` macros |
| 5.9 | `UE_LOG` in engine code | `UE_LOGF`; no source says that `UE_LOG` is deprecated |
| 5.9 | `TIsArray` and relatives | Deprecated |
| 5.9 | `r.Lumen.<part>.HardwareRayTracing` | Only `r.Lumen.HardwareRayTracing` |
| 5.9 | `SavePackage` stops the program on an error | It only warns; check the result |
| 5.9 | Editor delegates in module `UnrealEd` | Moved to `Engine` |
| 5.9 | Material graph classes in `UnrealEd` | Moved to `MaterialEditor` |
| 5.9 | "An agent cannot reach the editor" | MCP server on by default, still Experimental |
| 5.8 | Medium light quality is a weaker Lumen | It is Lumen Lite, Beta, for middling PCs |
| 5.7 | PCG and Substrate are experiments | Ready for production |
| 5.6 | Decals always stutter at first sight | Precaching covers decal components |
| 5.1 | Action and axis mappings in the settings | Enhanced Input actions and contexts |

Experimental in 5.9, so never in the shipped game: web export, the Unreal Animation Framework, Mass
characters, widgets inside the world. Experimental editor tools are fine, since the player never
gets them; give their plugins `"TargetAllowList": ["Editor"]`.

Advice written for 5.9 may name editor commands that 5.8 does not have. Check the version such a
text was written for before you take a command from it.

## Habits that compile and are still wrong

`scan` finds the ones marked with *.

- **`ConstructorHelpers`*** loads before the first frame and keeps the asset forever. Declare a
  `UPROPERTY` and set the asset in a Blueprint child or a data asset.
- **`"/Game/..."` in C++*** works in the editor, and the packaged game misses the asset, because
  the cook does not see text. Fine in a gray box, never in the real game. Soft references in
  `UPROPERTY` fields are seen.
- **`#ifdef WITH_EDITOR`*** is always true, since the macro is defined as 0 in the game. `#if`.
- **Object pointer without `UPROPERTY`***: the object can be collected while you use it. That
  holds for `TArray<AActor*>` too. What you do not own is a `TWeakObjectPtr`. Never put a `UObject`
  into a `TSharedPtr`.
- **Work in constructors***: they also run for the class default object, and a delegate bound
  there is saved into the asset.
- **`GetActorLabel()`*** does not exist in the packaged game. Use tags.
- **Cleanup in `Destroyed`**: streaming can begin and end play several times. `BeginPlay` pairs
  with `EndPlay`.
- **A quiet `if (!Pointer) return;`** hides the fault. Use `ensure` or log a reason; let the
  impossible case stop a development build.
- **A save version as class default**: Unreal leaves out values equal to the default, so an old
  file without the number takes on today's. Keep the default at 0 and set the number when writing.
- **Renamed class or property**: saved assets lose the value. Add a Core Redirect.
- **Widget bindings**: they ask every frame. Send events, and set the project's Property Binding
  Rule to an error.
- **Row pointers from a Data Table kept for later**: a reimport makes them invalid.
- **Structs and enums made in Blueprint**: make them in C++.

## Settings before code

In a 2022 study of open VR projects 379 of 428 speed findings lay in project settings and 49 in
C++. So read `Config` before you rewrite a function.

## Unreal 6

On 23 November 2026 the trade press reported Epic's change of plan: Unreal 6 will have neither
Blueprints nor the actor framework, already in Early Access. Gameplay there is written in Verse on
Scene Graph. Epic expects AI to help convert projects, and Unreal 5 goes on getting targeted
updates. Early Access was announced for late 2027; that date may move.

For a game of today this means: finish it on Unreal 5 and do not wait. Rules in plain C++ without
engine types are the part that is easiest to carry over (judgment).

## License points that reach the code

- Assets from Epic's samples and templates may only be used with Unreal. They cannot move to
  another engine or to the web.
- A Fab page can say "Allows usage with AI: No", and Epic's own Game Animation Sample does. Whether
  a coding agent may work in a project that holds such files had no answer on 30 December 2026. Keep
  them out.
- The engine license changed with 5.9. The page cannot be read by a script: ask the person to read
  the current text before the first sale, and quote nothing from memory.
