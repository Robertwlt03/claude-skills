# Sources

This skill is written in its own words. Claude does not load this file; it records where the
ideas come from, for anyone who wants to read further. All sources were read in December 2026; the
rows for Unreal, the camera arms, Steve Lee, Andrew Yoder, Alex K and the encounter page were opened on January 1,
2027, and those for replication focus and the trigger zone on January 2.

| Source | License | What this skill draws on |
|---|---|---|
| [Roblox Creator documentation](https://create.roblox.com/docs): StarterPlayer, Humanoid, Workspace, WorldRoot, Pathfinding, UserInputService, VirtualInput, ChangeHistoryService, SpawnLocation, instance streaming, performance, Studio MCP server | CC BY 4.0 for the prose, MIT for the code samples | Movement defaults and the two jump modes, path statuses and limits, simulated input, undo recordings, streaming settings, the example of a draw call budget |
| [Greybox your environment](https://create.roblox.com/docs/tutorials/curriculums/environmental-art/greybox-your-environment) | same | Doors, hallways and walls of at least 10 studs, the grid of 5 |
| [Godot class reference and script templates](https://github.com/godotengine/godot/tree/master/doc/classes) | CC BY 3.0 for the documentation, MIT for the engine | Template speed and jump, gravity, capsule, floor angle, navigation defaults, unreachable targets, map synchronization |
| [Godot command line](https://docs.godotengine.org/en/stable/tutorials/editor/command_line_tutorial.html) | CC BY 3.0 | `--script` with a SceneTree, arguments after `--`, `--quit-after` in frames |
| [Unity manual and scripting reference](https://docs.unity3d.com/6000.0/Documentation/Manual/class-CharacterController.html) | Unity terms, linked, not copied | Height and step offset of the CharacterController |
| Unity scripting reference: [NavMesh.CalculatePath](https://docs.unity.com/en-us/engine/6000.0/script-reference/unityengine/ai/navmesh/calculatepath), [SaveAsPrefabAsset](https://docs.unity.com/en-us/engine/6000.0/script-reference/unityeditor/prefabutility/saveasprefabasset) | same | Partial paths that return true; saving over a prefab |
| Unreal Python API 5.8: [EditorActorSubsystem](https://dev.epicgames.com/documentation/en-us/unreal-engine/python-api/class/EditorActorSubsystem), [CharacterMovementComponent](https://dev.epicgames.com/documentation/en-us/unreal-engine/python-api/class/CharacterMovementComponent), [PhysicsSettings](https://dev.epicgames.com/documentation/en-us/unreal-engine/python-api/class/PhysicsSettings), [NavigationSystemV1](https://dev.epicgames.com/documentation/en-us/unreal-engine/python-api/class/NavigationSystemV1), [NavigationPath](https://dev.epicgames.com/documentation/en-us/unreal-engine/python-api/class/NavigationPath), [Enhanced Input](https://dev.epicgames.com/documentation/en-us/unreal-engine/python-api/class/EnhancedInputLocalPlayerSubsystem) | Epic terms, linked, not copied | Names and signatures; the movement page names no default values |
| [Scripting the Unreal editor with Python](https://dev.epicgames.com/documentation/unreal-engine/scripting-the-unreal-editor-using-python), 5.9 | same | The commandlet loads no level; undo transactions |
| [Third Person Follow](https://docs.unity3d.com/Packages/com.unity.cinemachine@3.1/manual/CinemachineThirdPersonFollow.html), Cinemachine 3.1; [SpringArmComponent](https://dev.epicgames.com/documentation/en-us/unreal-engine/python-api/class/SpringArmComponent), Unreal; [SpringArm3D](https://github.com/godotengine/godot/blob/master/doc/classes/SpringArm3D.xml), Godot | Unity and Epic terms, linked, not copied; Godot CC BY 3.0 | Which values describe a camera arm and its collision |
| Roblox: [DevCameraOcclusionMode](https://create.roblox.com/docs/reference/engine/enums/DevCameraOcclusionMode), [StarterPlayer](https://create.roblox.com/docs/reference/engine/classes/StarterPlayer), [Terrain](https://create.roblox.com/docs/parts/terrain) | CC BY 4.0 | Zoom or transparent walls, zoom limits, terrain cells of 4 studs |
| [SyphoDev roblox-map](https://github.com/SyphoDev-yt/roblox-ai-skills), [gamedev-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills), [scenario-unity-world-building](https://github.com/scenario-labs/skills) | Own license without resale; not checked; MIT | Only the ideas, known from a written comparison: measure the jump in play, look for places that should be out of reach, draw the plan, test the camera at doors. No code or wording was read or used for it |
| Steve Lee, [How I design levels in text first, and why](https://www.youtube.com/watch?v=0FSssDWEFLc) | Linked, not copied; known from notes on the transcript | The plan in words with its five headings, obstacle before solution |
| Steve Lee, [8 common problems with level layouts](https://80.lv/articles/8-common-problems-with-level-layouts-explained-by-dishinored-2-level-designer), May 18, 2023 | Linked, not copied | Start small and enlarge; flat, mirrored, open and empty layouts |
| Andrew Yoder, [The door problem of combat design](https://andrewyoderdesign.blog/2019/08/04/the-door-problem-of-combat-design/), August 4, 2019 | No license named, linked, not copied | Fights from the doorway and what helps |
| Alex K, [In Pursuit of Better Levels](https://docs.google.com/document/d/1fAlf2MwEFTwePwzbP3try1H0aYa9kpVBHPBkyIq-caY/mobilebasic) | No license named, linked, not copied | Three to six places in view |
| [The Level Design Book: metrics](https://book.leveldesignbook.com/process/blockout/metrics) | See its site, linked, not copied | Door and hallway sizes for Unity and Unreal |
| [The Level Design Book: encounter](https://book.leveldesignbook.com/process/combat/encounter) | CC BY-NC-SA 4.0, linked, not copied | Number of enemy kinds in one fight |
| Roblox: [Player](https://create.roblox.com/docs/reference/engine/classes/Player), [streaming](https://create.roblox.com/docs/workspace/streaming) | CC BY 4.0 | `AddReplicationFocus`, called on the server, what each one costs, loading around the character |
| A cutscene package and a game project's working notes by other Roblox developers, known from notes; neither has a public page to link | None stated, ideas only | A trigger zone with a wider leaving distance, checked four times a second; letting exposure settle |
| Vault notes, see below | CC BY 4.0 | Order of work, reach and landmark arithmetic, genre mistakes, starting values, traps |

Parts adapted from the notes "Level Design for Roblox", "World Composition and Set Dressing - Designed, Not Scattered", "Collision and Physics Geometry", "House Construction Method - Modular Kit Workflow", "Art Budgets - Triangles Draw Calls Memory", "Level of Detail and Model Streaming", "Terrain Tools and Terrain API", "Obby and Platforming Level Design", "Level Design Principles - Flow Sightlines and Landmarks", "Combat Arena and Encounter Layout", "Kill Planes, Map Boundaries and Out-of-Bounds Recovery", "Lobby and Hub Design", "Objective Mode Maps - Capture the Flag, King of the Hill and Control Points", "Spawn Points Safe Zones and Respawn Flow", "Instanced Interiors - Pooled House and Room Copies for Many Players", "Teaching Through Level Design", "Dungeon and Room Generation", "Seeds Determinism and Reproducible Worlds", "Tower Defense Waves and Placement End to End", "Horror Monster Chase AI End to End", "Tycoon Plots and Droppers End to End" of the fwjelaa vault, © 2026 fwjelaa (FWJ STUDIOS), https://www.youtube.com/@fwjelaa, used under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/), provided without warranty. Changes: shortened, reworded, checked against the official documentation. Not reviewed or endorsed by fwjelaa.

## Deliberate differences

- The jump is calculated from the project's own values, with both Roblox jump modes. The often
  quoted 7.2 studs hold only when jump power is switched off.
- Doors and corridors are 8 to 10 studs where players meet, as Roblox's own course advises. The
  notes' 3.6 to 4 studs are kept only as a warning: the default path agent is 4 wide.
- The plan is checked as data before anything is built, for any engine, and the built level is
  measured again: a plan that is right can still be built wrong.
- The building script keeps what people changed or deleted by hand and says so, instead of
  clearing the folder and starting over.
- The code in `scripts/` was written for this skill from the engine documentation. The method behind
  some checks (walking a route with a bot, invisible ramps under stairs, comparing collisions
  before and after decorating) comes from the notes. My research notes also held short summaries
  of an unlicensed level building pack by the vault's author. Two passages that were too close to
  it, a sight rule and the wall, ramp and stairs code, were replaced by my own calculation and a
  new construction. Advice I knew only from that pack was removed.
- The 15 seconds to the nearest place, the 10 % of ground that may see no landmark, the 5 m grid and
  the 50 drop tests are my own starting values, not measured.
- The height a Godot capsule slides over (0.15 m at a radius of 0.5) is geometry: radius × (1 −
  cos of the floor angle). It was not tried in the engine. An earlier text said a CharacterBody3D
  climbs no edge at all, which is wrong for a capsule.
- The measured jump stretches the calculated arc. That the shape stays is my assumption; only height
  and length on the level are really measured.
- The widest jump with extra jumps comes from my own calculation: the time in the air is longest when
  every jump falls equally deep. A test compares it with a thousand timings.
- The way of the body past walls is my own calculation: the exact arc, straight seen from above. A
  test compares it with hundreds of flights stepped through time. It was not compared with an engine.
- Half a body as the narrowest passage, half a body and one step as luck at an edge, 60 % of the camera's
  distance, 4 and 1 as peak and rest, three jumps per measurement: my own starting values, not measured.
- That Unreal's `is_partial()` can answer wrongly comes from forum reports on versions 4.11 to 4.22,
  seen only as search excerpts. So both checks are asked for, whatever the version.
- The builders in `scripts/engines/` were written for this skill from the documentation and have not
  run in an engine. `test_graybox_level.py` runs the Python one against a small stand-in for
  the `unreal` module, which proves its logic but not the names of the Unreal API.
- Numbers that come from one project are called starting values. I did not measure the numbers from
  the notes again. Where an official source stands behind a number, the text says so.
