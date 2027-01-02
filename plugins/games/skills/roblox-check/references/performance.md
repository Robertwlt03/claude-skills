# Performance

Read this when a game lags, stutters, loads slowly, crashes on phones or gets slower over hours.
Facts were read in Roblox's documentation on 2026-12-30; ⟳ marks what changes often.

Contents: measure first · which side is slow · phone budget · causes by side · memory leaks ·
network · counting the place itself

## Measure first

No change without a number before and after: same place, same device, same number of players. If
nobody can measure right now, name suspects as suspects and give the user the measurement to run.

| Question | Tool |
|---|---|
| Is the server slow? | Developer Console (F9) → Server Jobs → Heartbeat, steps per second; 60 is full speed |
| What does a frame spend its time on? | MicroProfiler (Ctrl+F6, on a Mac ⌘F6; in some pages Ctrl+Alt+F6) ⟳ |
| Which script? | Developer Console → Script Profiler, client and server separately |
| Does memory grow? | Developer Console → Memory; `Stats:GetMemoryUsageMbForTag` in code |
| Too much to draw? | Render stats, Shift+F2 on one page of the documentation, Ctrl+Shift+F2 (⌘⇧F2) on another: draw calls and triangles |
| Too much data? | Debug stats, Ctrl+Shift+F3 (⌘⇧F3); in Studio settings "Print Join Size Breakdown" |
| Live, on real devices? | Creator Hub → Performance Dashboard: client frame rate, memory, crash rate by device ⟳ |

Studio shows server and client on one strong computer. Its device emulation changes screen size and
input, not speed or memory. Only a real, cheap phone answers "does it run on a phone".

## Which side is slow

- **Everyone** feels delay, parts and enemies jerk, but the camera turns smoothly → server.
- **The picture itself** stutters, also when turning the camera → that player's device.
- **Only some players**, others see them jump → network.
- **Fine at first, bad after hours** → something grows: see memory leaks.
- **Only at joining** → everything in `ReplicatedStorage` is sent at once, or preloading waits for
  too much.

A frame has 16.7 ms at 60 frames a second. As starting values, not limits by Roblox: own client
scripts under 2 ms, own server scripts under 5 ms per frame.

## Phone budget

Roblox publishes no such limits. These are one experienced developer's numbers from August 2024,
meant for weak phones with 2 GB, and older than today's streaming. Use them to find the worst
spot, never as the reason for a finding: the reason is the frame rate or crash on a real phone.

| In view or per player | At most |
|---|---|
| Triangles in the scene | 500,000 |
| Draw calls in the scene | 500 |
| Draw calls for the interface | about 150 |
| Client memory | 1.3 GB |
| Data received | 50 KB/s; moving parts update less often from about 40 |

He counts 0.4 to 0.9 KB/s for each moving assembly, so about 40 to 60 of them fill the last row.
Coins and pets that only look alive belong on the client, with the server keeping a table.

- Memory has to be read on the device, not in Studio, which runs server and client together.
- From Roblox: look into it when more than 2 to 3 % of client sessions crash, or right after an
  update that raises the number. ⟳
- **In the browser**: a public beta for Chrome has been rolling out since 1 December 2026. ⟳ Roblox
  itself names more memory use than in the app, hitches in new areas, and no voice chat, video ads
  or vibration. Try the game once with "Play in browser" and report it as its own row.

## Causes on the server

| Look for | Instead |
|---|---|
| `GetDescendants`, spatial queries or path calculations per frame for each enemy | Keep a list and update it on events; spread the enemies over several frames |
| `TweenService` on the server for looks | Send one event, tween on each client: a server tween replicates every step |
| Many unanchored parts | Anchor what never moves; weld small parts into one assembly |
| Humanoids for crowds | Turn off unused states, animate on the client, or use `AnimationController` |
| Collisions of decoration | `CanCollide`, `CanTouch`, `CanQuery` off; `CollisionFidelity` Box for small meshes |
| Characters of players who left | `Workspace.PlayerCharacterDestroyBehavior` enabled, or destroy them yourself |

## Causes on the client

| Look for | Instead |
|---|---|
| The whole map loaded | Streaming on; `ModelStreamingBehavior` Improved, `StreamOutBehavior` Opportunistic, minimum 64 and target 1024 are Roblox's recommendations ⟳ |
| The same mesh uploaded several times | One asset id for all copies: only equal meshes and textures are drawn together |
| Transparent parts and particles over the whole screen | Fewer layers; this is what phones fail on first |
| Lights with shadows on everything | Shadows only where they are seen |
| A connection to `RenderStepped` per object | One connection that goes through a list, nearest objects first |
| GUI rebuilt on every change | Change the text or the one entry that changed |

Turning streaming on for an existing game is not a small fix: client scripts that reach directly
into the map (`workspace.Map.Door`) break, because the part may not be there yet. Search for these
first, count them, tell the user, and then decide.

## Memory leaks

Server memory is 6.25 GiB plus 100 MiB per player at the peak ⟳; stay under half of it. A leak is
not a high number, but low points that keep rising while the number of players stays the same. Take
at least three values, ten minutes apart, after the first warm-up.

Usual suspects in Luau:

1. A table with players as keys and no `[player] = nil` in `PlayerRemoving`.
2. A connection to something that lives longer (`RunService`, a remote, `workspace`), made again on
   every respawn, round or opened menu. Connections on the character itself end with
   `character:Destroy()`; those on services do not.
3. `task.spawn` with `while true` for each player or enemy and no way out.
4. Parts, sounds and effects that are set to `Parent = nil` but never destroyed.
5. Lists that only grow: logs, histories, finished rounds.

Decide with one count: how many connections, entries or instances of a kind exist after 1, 5 and 10
respawns? The right number does not change.

## Network

- Roblox documents no limit per player. The often repeated 50 KB/s is the observation from 2024 in
  the phone budget above. Moving parts usually take most of it, so keep your own remotes small.
- State belongs in attributes, which only send changes and also reach late joiners. Events are for
  moments.
- An `UnreliableRemoteEvent` is right for effects and positions that the next message replaces.
  Anything over 1,000 bytes is dropped. ⟳
- Send ids instead of names, only to those who are near, and never on every frame: 10 to 20 times
  a second with smoothing on the client is a starting value.

## Counting the place itself

Parts, meshes, lights and hidden scripts stand in the place, not in the script files.
`scripts/audit-place.luau` counts them and changes nothing:

- **Studio**: with the game stopped, run the whole file with `execute_luau` of Studio's MCP
  server in the Edit data model, or let the user paste it into the command bar.
- **Without Studio**, if [Lune](https://lune-org.github.io/docs) is already installed:
  `lune run scripts/audit-file.luau <file>` for `.rbxl`, `.rbxlx`, `.rbxm` and `.rbxmx`.

It prints `LOOK`, `ok` or `NOT RUN` for each check: scripts inside welds, decals or sounds, code
loaded by number, streaming off, loose parts, precise collisions, shadows of tiny parts, lights with
shadows, busy emitters, characters, `CanTouch`, meshes uploaded twice, and what is sent at joining.

The starting values (200 loose parts, 50 precise meshes, 20 lights with shadows and so on) are
judgment and not limits by Roblox. `LOOK` is a place to measure, and a finding only once the frame
rate, memory or a hidden script proves it. The list of causes behind it is Roblox's own:
[improve performance](https://create.roblox.com/docs/performance-optimization/improve). Triangles,
texture sizes and frame time are not counted. If neither way is open, say that the place was not
checked.
