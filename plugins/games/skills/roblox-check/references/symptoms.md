# Symptoms

Read this when the user describes what goes wrong. The table names the usual causes, most likely
first, and the one measurement that decides between them. Facts are from 2026-12-30, those on
bodies that fall, the held mouse and silent sounds from 2027-01-02.

Contents: how to work · saves and purchases · joining and rounds · world, combat, movement · screen,
camera, sound · speed · only in the live game · dates that break old code · forbidden fixes

## How to work

1. Write down: what is expected, what happens, who sees it (one player, everyone, only the server),
   since when, how often. Ask only for what the code cannot tell.
2. Fix the **first** error in the log. The ten after it are usually its consequences.
3. Take the most likely cause and look for the code that would produce it. Name the lines and the
   order of events that leads to the symptom, with times.
4. Then measure. A cause that explains only half of the symptom is not the cause.
5. Works in Studio but not live? List what Studio does not have: latency, other players, hours of
   uptime, streaming at a distance, real purchases, another owner of the assets.

## Saves and purchases

| Symptom | Most likely causes | What decides |
|---|---|---|
| Progress is a few minutes old after a quick rejoin | Leave save comes late (wait, retries); no session lock; callback ignores the stored value | Log time and job id at the end of the leave save and at the start of the load: does the load come first? |
| Everything is gone, back to defaults | Failed load taken as "new player"; key or store name changed | Is the success value of the load used before the profile is created? Which value do the older versions of the key have? |
| Lost only when the server closes or after an update | No `BindToClose`, or it saves one after another | Close the server with two players on it, compare the versions |
| Money right in the save, wrong on the screen | Display listens too late, or counts on its own | Print the value on the server and the attribute on the client at the same time |
| A bought product never arrives | A second `ProcessReceipt` replaced the first; the product id is unknown; the handler stops with an error | Search for all assignments; log every receipt with its product id |
| A bug is fixed, yet players still report it | Old servers still run; only saved, not published; another place of the game | `game.PlaceVersion` of the server in the report |
| A product arrives twice | `PurchaseId` is not saved together with the item | Is it in the same table, before the save? |
| Items doubled after a trade | Wait between check and change; only one of two saves arrived; no lock | Order of the lines in the trade; job ids in both players' versions |

## Joining and rounds

| Symptom | Most likely causes | What decides |
|---|---|---|
| The first player gets nothing, later ones do | `PlayerAdded` is connected after they joined | Is there a loop over `GetPlayers()` after the connection? |
| Late joiners see a wrong state | State was sent as an event | Read the state as attribute or value on joining |
| "Infinite yield possible" | Wrong name; created later; not streamed in; the server script stopped before | Does the object exist on the **server** at that moment? |
| The round starts while a player still loads or sees an ad | It starts at `PlayerAdded` | `Player.Presence` at the start: is it `Connected`? |
| The round restarts or ends by itself | A request works in every phase | Log remote, player and phase for each round change |
| Works alone, fails with two players | One shared variable instead of one per player | Local server test with two clients |

## World, combat, movement

| Symptom | Most likely causes | What decides |
|---|---|---|
| Enemies jerk when a player comes near | The physics changes its owner | `GetNetworkOwner()` over time; `SetNetworkOwner(nil)` on the root part |
| Shots never hit | Direction has length 1 instead of the range; the ray starts inside the shooter | Print the length of the direction; exclude the character |
| A zone misses players who stand still | `Touched` needs movement | Query with `GetPartsInPart` a few times per second |
| Damage counts several times | `Touched` fires per body part | One entry per character and swing |
| Things fall through the floor or fly away | Not anchored; wrong collision group; overlapping when they appear | Look at one part in the running game, on the server |
| A character falls apart on death | Joints break by default: `BreakJointsOnDeath` is true | Print `Humanoid.BreakJointsOnDeath` on the server while it lives. Fix for players with the new R15 joints: `StarterPlayer.CharacterBreakJointsOnDeath = false`; for NPCs and R6 the property on the Humanoid |
| An NPC is flung away after it was anchored, carried or welded | The server lost the physics: letting go of an anchored body puts the owner back to automatic (documented), welding too by one author's report | `GetNetworkOwner()` on its root before and right after: does it change from nil to a player? Then `SetNetworkOwner(nil)` after each release |
| A get-up after a knock-down jumps, but only for other players | Joint poses are not sent over the network, and only the player's own client blends from the lying pose | Two clients side by side: smooth on the fallen player's, a jump on the other. Does the blend run in a script for every character, or only for `LocalPlayer`? |
| Character stands in the air or falls after a teleport | The target is not streamed in | `RequestStreamAroundAsync` before the teleport |

## Screen, camera, sound

| Symptom | Most likely causes | What decides |
|---|---|---|
| A button does not react | An invisible object with `Active` lies on top | `PlayerGui:GetGuiObjectsAtPosition` at the click |
| A button does nothing while the camera is in first person; the pointer stays in the middle | First person holds the mouse | Zoom out, or set `Player.CameraMode` to Classic for the test: does the button work now? Then a visible button of that menu needs `Modal = true`, which frees the mouse until the menu closes |
| A window lies behind another | `ZIndex` against `DisplayOrder`, `ZIndexBehavior` | Both ScreenGuis' `DisplayOrder` |
| Black or empty picture | NaN in the camera, for example from a spring or `.Unit` of a zero vector | Print the camera's `CFrame` in the frame it happens |
| Phone players are told to press a key | Device guessed from `TouchEnabled` or `KeyboardEnabled` | Does the code ask `UserInputService.PreferredInput` and listen for its change? |
| Interface is gone after dying | `ResetOnSpawn`, or the script keeps the old object | Does the script find a new ScreenGui after the respawn? |
| Sound plays on or twice | Started again per respawn; the end is never called | Count playing sounds of that name |
| A sound is silent and the Output has a message about permission | The audio belongs to somebody else, or was never shared with this game | Is the ID in the message that of the sound, and who owns it? Put in a sound the game's owner uploaded: does it play? Then the owner has to grant this game the use of the first one; a new ID or a louder volume changes nothing |
| Animation does not play | Belongs to another owner; low priority; loaded on the Humanoid of the wrong rig | Load it with the owner of the game; look at `Animator:GetPlayingAnimationTracks()` |

## Speed

| Symptom | Most likely causes | What decides |
|---|---|---|
| Worse and worse over hours | Entries per player, connections per respawn | Count after 1, 5 and 10 respawns |
| Hangs for a moment, again and again | Everything at once: saving, creating, path calculation | MicroProfiler at the moment of the hang |
| Only phones crash | Memory: map without streaming, large textures | Memory on a real phone, Performance Dashboard |

`performance.md` goes on from here.

## Only in the live game

Measure in this order; each step is cheaper than the next and can end the search.

| Step | What decides |
|---|---|
| 1. Is it the old version? | `game.PlaceVersion` in the report or the log against Version History; see "Is the fix live?" in `publishing.md` |
| 2. Since which version? | Error report with the place picked: "First seen version". Nothing there: the code runs through and does the wrong thing |
| 3. Which players? | The error report's filters for platform and system; one server or many (`game.JobId`) |
| 4. Can two players show it? | Studio: Server & Clients with two clients, the order of events from the report |
| 5. What is still different? | Real saves of old players, several servers on one key, hours of uptime, latency, real purchases: log the one value that decides, publish, wait for the next case |

Logs without version, server id and time cannot be matched to a report. The error report counts up
to 500 different errors, so leave user ids out of error texts
([source](https://create.roblox.com/docs/production/analytics/error-report)).

## Dates that break old code

| From | What changes | What to search for |
|---|---|---|
| December 2026 | R15 avatars come with `AnimationConstraint` joints; from 18 February 2027 in every R15 game | `Motor6D`, `.C0`, `.C1`, names such as `RightShoulder` or `Waist` on player characters. R6 and own saved rigs are not affected |
| December 2026 | An ad can run before the game starts on phones | Rounds, timers and tutorials that begin at `PlayerAdded` |
| Since October 2026, Studio only | The orthographic camera for flat 2D views is a Studio beta: published games cannot use it yet | `ProjectionType`, `OrthographicSize` |
| December 2026, rolling out | Players come in through Chrome, without voice chat and video ads | Code that needs one of them, memory |
| May 2027, earlier with platform chat on | Chat text arrives empty in scripts | `Chatted`, `OnIncomingMessage` |

Deprecated names keep working for now, so they are never the first suspect. The full list is at
`https://create.roblox.com/docs/reference/engine/deprecated.md`, the current state of new features
at `https://create.roblox.com/docs/best-practices.json`.

## Forbidden fixes

- `task.wait(n)` so that something "is there by then". It works on the fast computer and breaks on
  the slow phone. Wait for the thing itself: an event, an attribute, `WaitForChild` with a limit.
- `if x then` around the line that stops with nil. The error is gone, the cause stays, and the save
  or the reward is now missing silently. Find out why it is nil.
- `pcall` without looking at the result.
- Several changes at once. One change, one measurement.
