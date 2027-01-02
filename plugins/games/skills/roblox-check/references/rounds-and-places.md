# Rounds and places

Read this when a game has rounds, lives or phases, when players move between places, or when code
uses the device trust level. Facts were read in Roblox's documentation on 2026-12-30; ⟳ marks what
changes often.

Contents: requests at the wrong time · data that arrives with a player · device trust

## Requests at the wrong time

A request can have perfect arguments, or none at all, and still be a hole, because the client
sends it when its button is hidden. An audit of a published game found "play again" working in the
middle of a run: one player could move the whole server. Hiding the button changes nothing.

Write a table with every remote, prompt and chat command on one side, and on the other the phases
(lobby, countdown, running, over) and the player's state (loading, alive, dead, spectating, in a
trade). Mark what is allowed. Every "no" that the server does not enforce is a finding. Look hardest
at these:

- play again, restart, skip, vote, start: what one player may decide for everyone
- respawn and revive during the fight; buying or swapping equipment in a round that forbids it
- "tutorial done", "level finished", "claim": does the **server** know that it happened?
- leaving, trading or resetting between the end of a round and its payout

Fix: the server holds the phase, and the handler asks it first: `if phase ~= "Over" then return
end`. Check again after every wait, because the phase can end meanwhile. Test both: refused in the
wrong phase, still working in the right one.

## Data that arrives with a player

`TeleportData` is carried by the player's device from one place to the next. Roblox vouches for
part of it: what `Player:GetJoinData()` returns on the server was sent by a Roblox server within the
last 48 hours, together with this player, from the named `SourcePlaceId` and `SourceGameId`. ⟳ The
same page still warns that the client transmits it, and sends currency to memory stores. Two holes
remain:

- **An old copy**: data from an earlier teleport can be presented again. "You have 500 coins" or
  "continue run 7" is then true a second time, or after the run was lost.
- **A foreign game**: if teleports from other games are let in, the sending server can be the
  attacker's own, with any content. Compare `SourceGameId` with `game.GameId`, and `SourcePlaceId`
  with the places that may send.

`GetLocalPlayerTeleportData` on the client has no guarantee at all. Neither has `LaunchData`: it
comes from a link that anyone can write. Use it only to choose between values the server knows.

| In the data | Right way |
|---|---|
| Coins, items, level | Do not send them. Load them from the data store in the new place |
| Run, party or match id | Send the id, keep members and state on the server side (memory store or data store), and check that this user id belongs to it before loading or saving |
| A reward or a continue | A random id with an entry on the server that is deleted in the same step that uses it |
| Mode, map, spawn point | Fine after a lookup in a table on the server |

Report this as "can be replayed or come from elsewhere", not as "can be freely invented": with
`GetJoinData` and a checked source, the second is not what Roblox documents.

## Device trust

Since 27 October 2026 the server can read `Player.DeviceTrustLevel`. Only Android, Chromebook and
Meta Quest are really checked; the browser always gives `None`; iPhone, Mac, Windows and consoles
give `Unknown`. ⟳ Findings in code that uses it:

- `Unknown` or the browser treated as cheating: that shuts out most honest players.
- `Pending` treated as trusted. Everyone starts with it, and it can stay for the whole session.
- Read on the client, or used instead of checking remotes. It rates a device, not a request.
