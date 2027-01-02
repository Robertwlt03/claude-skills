# Saves and purchases

Read this when progress, items or purchases are lost, doubled or wrong, and before touching any
save code. Facts were read in Roblox's documentation on 2026-12-30; ⟳ marks what changes often.

Contents: read this first · the four ways to lose data · session lock · purchases · duplicated
items · finding the cause for one player · limits

## Read this first

- Never test against live saves. Turn off "Enable Studio Access to API Services" or use a test game.
- Before you change save code: name what happens to players whose data was saved by the old code.
  Keep key and format, or add a version field and a step that fills missing fields.
- Go through the life of one player: join → load → play → autosave → leave → join elsewhere. At each
  arrow ask what happens if the call takes ten seconds, fails, or never returns.

## The four ways to lose data

| What happened | How it looks in the code | Smallest fix |
|---|---|---|
| **A failed load was taken as "new player"** | `pcall` around `GetAsync`, then `data or default` without looking at the success value; or `if ok and data then … else default`, which looks careful and mixes both cases | Keep "failed" and "empty" apart. After a failure: retry, then tell the player, and never save this session. Block purchases too |
| **Two sessions held the same player** | No lock; the leave save is late (a wait, retries, a big job before it) | Save at once on leaving, and a session lock (below) |
| **An old value overwrote a new one** | `SetAsync`, or `UpdateAsync` whose callback ignores the stored value | `UpdateAsync` that checks who holds the lock |
| **The last minutes were never saved** | No `BindToClose`, or it saves one player after another | Save all players at the same time and wait for them; there are 30 seconds in total |

`scan.mjs` runs through the code as if the load had failed and follows the value, also through
helpers, `xpcall` and retries. `CANNOT TELL` names a load where it lost the trail: read from there
what the player gets, and whether the next save writes it. It looks at `GetAsync` only, so read a
load through `UpdateAsync` yourself.

More traps that are easy to miss:

- `PlayerRemoving` can come while the load is still running. Then nothing is saved, and the load
  finishes later and leaves an old copy in memory that the autosave writes again and again. After
  every load, check `player.Parent` before storing the result.
- A default table copied with `table.clone` shares its inner tables: all players then have the same
  inventory. Build a new table per player in a function.
- A table from the client that is saved as it came can hold anything: too much for the key, values
  that cannot be stored, fields the game trusts later. Build a new table from the known fields, each
  checked, and save that one.
- NaN or an Instance inside the data can make the save fail from then on. Check
  numbers before they get into the profile.
- A store that is only named `ProfileStore` is no session lock. Look for the module behind it.
- Keys that are neither a list nor text (mixed tables, gaps) come back changed.
- `GetAsync` can return a value that is some seconds old. For a second look, use
  `DataStoreGetOptions` with `UseCache = false`.
- `SetAsync` is fine for a new key or a value that does not depend on the old one, such as a
  leaderboard entry. For profiles it is not.
- A failed call may still have been written. Every retry has to be harmless when it happens twice.

## Session lock

The lock says which session may write. It belongs into the same key as the data, so taking it and
loading are one step. Every game with progress worth keeping needs one, not only games with trading:
quick rejoins and teleports between places are enough to lose data.

Look for an established module first (ProfileStore is the usual one, Apache-2.0; its last release is
from 2025, so read the open issues). If the project keeps its own module, this is the smallest
version. `store` is the data store, `newProfile` returns a fresh table, and `lockId` belongs to one
session: `HttpService:GenerateGUID(false)`, made new on every join. The job id is not enough. On a
quick rejoin to the same server, the new session would load before the last save of the old one
arrives, and that save would then take its lock away.

```lua
local LOCK_SECONDS = 300 -- longer than the autosave interval plus its retries

-- Loads and takes the lock in one step. False: the call failed or another session has the lock.
local function claim(key: string, userId: number, lockId: string): (boolean, any)
	local data: any = nil
	local ok = pcall(function()
		store:UpdateAsync(key, function(saved: any)
			data = nil -- the callback can run more than once
			local profile = saved or newProfile()
			local lock = profile.lock
			if lock and lock.id ~= lockId and os.time() - lock.at < LOCK_SECONDS then
				return nil -- writes nothing
			end
			profile.lock = { id = lockId, at = os.time() }
			data = profile
			return profile, { userId }
		end)
	end)
	return ok and data ~= nil, data
end

-- Saves only while this session holds the lock. `leaving` gives it back.
local function save(
	key: string,
	userId: number,
	lockId: string,
	data: any,
	leaving: boolean
): boolean
	local held = false
	local ok = pcall(function()
		store:UpdateAsync(key, function(saved: any)
			held = saved ~= nil and saved.lock ~= nil and saved.lock.id == lockId
			if not held then
				return nil
			end
			local copy: any = table.clone(data)
			copy.lock = if leaving then nil else { id = lockId, at = os.time() }
			return copy, { userId }
		end)
	end)
	return ok and held
end
```

- While `claim` is false, try again every few seconds and tell the player that the last save is
  still on its way. After the lock time, tell them to rejoin, or let them play without saving.
- The autosave renews the lock, so it has to run clearly more often than `LOCK_SECONDS`.
- If `save` returns false because the lock is gone, this session must stop writing for good.
- Keep data and `lockId` together per join, not per user id: the old session still needs its own
  while the new one is already waiting.
- Old servers write without the lock. Shut them down when this version goes live.

## Purchases

- A developer product is granted only in the receipt handler. ⟳ New code uses
  `MarketplaceService:BindReceiptHandler(Enum.ReceiptType.DeveloperProduct, handler)` and returns
  `Enum.ReceiptDecision.Processed` or `NotProcessedYet`. The older `ProcessReceipt` still works, and
  is asked for whatever has no bound handler.
- `ProcessReceipt` can be set only once: the last assignment wins and the products of the others
  are never granted. With no handler at all, purchases are confirmed and cannot be recovered.
- Order: is the player's data loaded? → was this `PurchaseId` handled before? → change data and
  note the `PurchaseId` in the same table → save → only then answer "processed".
- A receipt can arrive twice and on two servers. The `PurchaseId` stored **with** the data is the
  only protection. Keep a limited list, for example the last 100; that number is a starting value.
- "Not processed" is asked again only at the next purchase or the next join, not on a timer.
- Game passes: ask `UserOwnsGamePassAsync` on join, in a `pcall`, and treat a failed call as
  "unknown", not as "no".

## Duplicated items

Four causes; find out which one before fixing:

1. **Two requests, one check**: a wait between "owns the item" and "remove the item".
2. **Half a save**: two keys (or two players) were changed and only one save arrived. Two keys can
   never be written in one step.
3. **Two servers**: no session lock.
4. **Provoked rollback**: the player trades, then makes their own save fail (for example with text
   or values that cannot be stored), and rejoins with the old state.

For trades: both players on the same server, the server keeps the offer, every change resets both
confirmations, items are named by a unique id and not by their position. Change both tables without
a wait, then save both at once. If one save fails, keep both players' data locked and retry; a
trade record under its own key that both profiles can be repaired from closes the rest of the gap.
Report without such a record: "a crash between the two saves can still double or lose items".

## Finding the cause for one player

1. Get the user id, the time and what exactly was lost: everything, or the last minutes?
2. Read the versions of the key (`ListVersionsAsync`, or Data Stores Manager). Read only.
   - A sudden drop to defaults → a failed load was saved.
   - A drop to an earlier value, written by another server → two servers, or a late save.
   - No version at the time of leaving → the save never arrived: look for `BindToClose` and errors.
   - All versions right → the data is fine and the display or a later spend is wrong.
3. If the versions do not show who wrote them, add job id and time to the data's metadata now, so
   the next report can be answered.
4. Restoring means writing to a live save. Show the user the version and wait for a clear yes.

## Limits ⟳

| Limit | Value |
|---|---|
| Value per key | 4,194,304 characters after encoding |
| Per key and minute | 25 MB read, 4 MB written |
| Whole game per minute | reads 300 + 40 per player online, writes 300 + 20 per player online |
| `UpdateAsync` | counts as a read and as a write |
| Waiting requests | 30 per queue; then errors 301 to 306 |
| Storage of the whole game | 500 MB + 1 MB per player who ever joined, newest versions only |

Autosave every 60 to 180 seconds, starting at a random offset per server. Saving on every coin runs
into these limits; saving only on leaving loses everything in a crash.

User data must be deletable on request: keys such as `User_123` and the user id as the second
return value of the `UpdateAsync` callback let Roblox find it; the key pattern has to be registered
in Creator Hub. ⟳
