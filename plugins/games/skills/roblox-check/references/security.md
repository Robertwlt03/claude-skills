# Security

Read this when a remote, a prompt, a free model or anything a player could cheat with is in
question. Facts were read in Roblox's documentation on 2026-12-30; rows marked ⟳ change often, so
look them up again.

Contents: what a client controls · how to read a handler · the list of ways in · holes and smallest
fixes · free models · server authority · detection and penalties · how to prove a hole

## What a client controls

Everything on the player's device is theirs: every LocalScript and every module that replicates can
be read, also disabled ones. The client can call any remote at any time, with any arguments, in any
order. It also controls:

- **Its own character and every unanchored part it owns.** Positions can be anywhere, also NaN.
  `Touched` can be triggered from any distance and also be suppressed.
- **Prompts and detectors.** For a `ProximityPrompt`, only `Triggered` has a distance check on the
  server; `Enabled` and `HoldDuration` prove nothing. A `ClickDetector` has no server check at
  all. If the prompt sits on an unanchored part, its network owner can move it.
- **`PromptProductPurchaseFinished`.** It can be faked. Only the receipt counts.
- **Which place it joins.** Unless Access Control for Places is set to "Secure within universe
  only", players can teleport into any place of the game, test rooms and admin places included.
  Kicking them there is too late for secrets: the place has already been sent to them. ⟳
- **What it brings along when joining**: see `rounds-and-places.md`.

`ServerScriptService` and `ServerStorage` do not replicate. Everything in `ReplicatedStorage`,
`ReplicatedFirst`, `StarterGui`, `StarterPlayer` and `Workspace` does.

## How to read a handler

Take every `OnServerEvent`, `OnServerInvoke`, and every function given to the project's own router.
For each argument, ask these questions in this order; the first "no" is the finding:

1. **Rate**: is there a limit per player before costly work? The engine lets a client send about
   500 requests a second, shared by all remotes of one type. ⟳
2. **Type**: is it checked with `typeof`? A table can imitate an Instance, so an Instance needs
   `typeof(x) == "Instance"`, its class, and `x:IsDescendantOf(theRightFolder)`.
3. **Finite and in range**: NaN passes every comparison, because all of them are false.
   `if n < 1 then return end` lets NaN through; `if not (n >= 1 and n <= 50) then return end`
   stops it. `math.isfinite(n)` rejects NaN and infinity. Whole numbers: `n % 1 == 0`.
4. **Known**: is an id looked up in a table on the server, and does the price come from there?
5. **Possible now**: does the player own it, stand close enough, have the money, is the cooldown
   over, and is this the phase in which it is allowed (`rounds-and-places.md`)?
6. **No wait between check and change**: a `task.wait`, a data store call or a filter call between
   "has enough money" and "take the money" lets a second request through the same check. Take
   first, then wait; give it back if the rest fails.

Strings also need a length limit and `utf8.len`; tables a limit on entries and depth. A handler
that stops with an error halfway can leave a half-finished state behind: check everything first,
then change.

## The list of ways in

`scan.mjs <project> --remotes` prints one block for each remote, prompt, click and touch:

```text
DailyReward  src/server/Daily.server.luau:12
  limit: maybe   asks: none
  changes: profile.Coins += 250; profile.LastDaily = os.time()
```

- **asks: none** beside a change of money, items or rights is the first thing to read. Here the
  time is written down and never asked.
- `asks` shows the questions before the last change, not whether they are the right ones. `<`
  instead of `<=`, or a check of the wrong player, looks fine in the list.
- `arguments: n type only` means NaN and negative numbers get through.
- `changes` follows a call one step. What lies deeper, read yourself.
- **Cannot tell** means: read it there. The list says so for a handler or a helper whose code is not
  in the files, for `handlers[action](player)` with an unknown table, and for a function around the
  handler. If the table is in the files, the row names what it can run. "none" means that the code
  was read and the list saw no change in it.
- `limit: maybe` only means that a word such as "last" or "cooldown" stands there.
- A question the list cannot follow counts as a question, so such a row is not proven safe.

Ask of each row: who may do this, when, how often, and what does it cost them? If the code has no
line for an answer, that is the finding.

## Holes and smallest fixes

| Hole | What a player gains | Smallest fix |
|---|---|---|
| Client sends price or reward | Buys for 0, or for a negative price | Send only the id, read the price on the server |
| Client sends an amount, no lower limit | Negative amounts turn a cost into income | `not (n >= 1 and n <= MAX) or n % 1 ~= 0` → return |
| Selling without owning | Money for things that were never there | Take the item from the saved inventory first, pay for what was taken |
| A remote gives a pass, item or level | Everyone has it | Ask on the server: `UserOwnsGamePassAsync`, the price, the finished quest |
| Daily, hourly or playtime reward without a time | The reward as fast as the remote can be fired | `os.time() - profile.LastDaily < 86400` → return, then write the time, then pay |
| The client's clock decides what is due | The daily reward at any time, an event that never ends | `os.time()` on the server, before and after; the client's clock only for display |
| The client says "done", "member" or "10 of 10" | The reward without the work | Count and ask on the server; the client only says which reward it wants |
| Claim or code without a mark | The same reward again and again | Save "claimed" for this id in the same step that pays |
| The client sends both sides of a trade | Takes whatever it names | The server holds the offer; both accept it; check both inventories again, then move both in one step without a wait |
| The offer can change after the other side said yes | The other side pays the agreed price for an emptied offer | Every change takes back both confirmations |
| Touch, prompt or click pays each time | Money by walking on the spot; `Touched` fires for every body part | Mark it as used before paying, per player or for the object |
| Right by `Name` or `DisplayName` | Display names are not unique, user names can change | `UserId`, or the role in the group |
| "I hit X" without a check | Hits everyone on the map | Distance and line of sight on the server, cooldown per weapon, damage from the server table |
| Client sends a position | Builds or teleports anywhere | Compare with the character's position on the server; send a slot, not a position |
| Target is any Instance | Destroys or changes foreign objects | Class and folder check |
| Relay to everyone without check | Spam on every screen | Check, filter text, rate limit, then `FireAllClients` |
| `InvokeClient` | The server thread waits forever, or fails when the player leaves | `FireClient`, and an answer through its own checked remote |
| Admin command checked on the client | Everyone is admin | Check the user id or group role on the server, per call |
| Secret in a shared module | The key is public | Replace the key, then store it in Creator Hub secrets and read it with `HttpService:GetSecret` on the server |

A leaked key stays leaked: moving it is not enough, it has to be replaced.

Distance checks need slack for latency: the player's speed times about 0.3 seconds on top of the
reach is a starting value, not a measured one. Log what would be refused for some days first.

## Free models and packages

Signs of a backdoor, strongest first:

- `require(<number>)`: loads a module its owner can change at any time, without a new version of
  the game. If the number is built from text or arithmetic, treat it as hostile.
- `loadstring`, `getfenv`, `setfenv`, text put together with `string.char`, reversed or escaped
  strings, hundreds of spaces before a statement.
- Scripts in places where models have none: inside a mesh, a decal, a weld, with names such as
  "Weld" or "AntiLag".
- `HttpService` to a host nobody knows; `MarketplaceService` or `TeleportService` inside a tree.

Fix: delete the script, or replace the model. If the model is needed, put a copy of the module into
the project and read it. Then search the whole game for the same id: these scripts copy themselves.
Roblox can also sandbox a model (`Workspace.SandboxedInstance` set to Experimental, then `Sandboxed`
and `Capabilities` on the model); still beta, so a help and not the fix. ⟳

## Server authority

`Workspace.AuthorityMode = Server` lets the server simulate movement while the client only
predicts it. That removes speed, flight and teleport cheats as a class. It is listed as stable since
July 2026, while the page about network ownership still says beta. ⟳

It is a rebuild, not a switch. Setting it changes five more `Workspace` properties, among them
`StreamingEnabled`, `SignalBehavior` (Deferred) and `PlayerScriptsUseInputActionSystem`. Scripts
that rely on the old behavior break, and the core game logic has to move into functions bound with
`RunService:BindToSimulation`. Recommend it for new competitive games. For an existing game, name
it as an option and fix the remotes first: it does not check a single remote argument.

## Detection and penalties

- Prevention first. A check on the server that refuses the action needs no detection.
- Never punish because of a signal from the client, and never because of one signal. Lag, falling,
  vehicles, seats and teleports by your own code all look like cheating.
- Order: log only → quietly refuse → restrict → visible penalty. Look at the log before each step.
- Think in base rates: with 1 cheater in 1,000 players, a check that is wrong for 1 % of honest
  players hits ten honest ones for every cheater.
- Bans go through `Players:BanAsync` with a reason; a kick alone only means the player rejoins.

## Proving a hole without exploiting

Only in the user's own game, in Studio or a private test place, and never against live saves:

1. Say in one sentence what a player could send: "`amount` = -1000 adds coins".
2. Call the handler function on the server with a test player and that value, or read the lines and
   work out the result. Turn off Studio's access to API services first, so no real save changes.
3. After the fix, send a small set again: nil, 0, -1, 0.5, NaN, infinity, an empty and a very long
   string, a table, an instance from the wrong folder, the same call twice in one frame. Money and
   items must be the same as before each refused call.

Do not write tools that attack a running game, and do not explain how to get around a check. If the
game is not the user's, stop and say so.
