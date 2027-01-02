# Player data

Follow Roblox's data store best practice: one key per player, loaded once into a session table,
written with `UpdateAsync`, saved on leave, on shutdown and on an autosave per player. The key is
locked while a server uses it. If loading fails, the player plays on defaults that are never
saved, so a temporary outage cannot wipe real progress.

## Rules

- Key `User_<UserId>`, and return the player's user id as the second value of every
  `UpdateAsync` callback. That alone deletes nothing when a player asks to be forgotten: the
  user also registers the template `User_{UserId}` in Creator Hub (Data stores manager, RTBF
  Deletion).
- **Every game with progress locks the key**, not only one with trading. A player who changes
  servers while the last save is still being retried loads old data on the new server, and one of
  the two states is lost. The lock belongs to the session, so a quick rejoin on the same server
  waits as well.
- `UpdateAsync` for every write; its callback must not yield. Retry with growing, capped waits
  plus a little randomness, one request at a time per key. On shutdown, wait for every last save,
  also those of players who left earlier.
- A `version` field in the data and a `migrate` function that upgrades old data step by step and
  fills in fields added later.
- **A purchase is part of the player's data.** Grant it in the loaded table, record its id there,
  save, and only then report it as granted. Never write it with an `UpdateAsync` of its own: the
  next save would overwrite it.
- Game code changes the table from `get` in one go, without yielding halfway, so a save never
  catches half a trade or half a purchase.

## The module (`assets/template/src/server/PlayerData.luau`)

Use the file as it is and change four places: the `Data` type, `defaults`, `migrate` and `VERSION`
when the shape of old data changes. The rest is the lock, the retries and the shutdown, and every
part of it has a test that fails without it. Waiting times stand in `PlayerData.times`.

| Call | Gives |
|---|---|
| `PlayerData.start()` | loads everyone who joins, saves on leave, on shutdown and every minute |
| `PlayerData.get(player)` | the data, or nil while it loads; change it directly, without yielding |
| `PlayerData.waitForLoad(player)` | true once the data is the player's own and will be saved |
| `PlayerData.save(player)` | true only when everything is stored; needed for purchases alone |

The player's attribute `DataState` tells the client what to show: `loading`, `waiting` (the last
server is still saving; after a crash this takes up to five minutes), `loaded`, `failed`, or
`ended`. On `failed` and `ended`, say plainly that progress is not saved any more.

`Main.server.luau` starts `PlayerData` first, because the other modules wait for its data.

A game that saved without a lock before keeps its data. Shut down all its old servers when this
version goes live: an old server writes without the lock and removes it.

Data stores need a published place and, in Studio, "Enable Studio Access to API Services". Use a
separate test place for that, never the live game's data.

## Purchases (`assets/template/src/server/Purchases.luau`)

Add one line per product to `grants`: a function that changes only the data and does not yield. The
handler waits for the data, grants once per receipt id, saves, and reports `Processed` only after
the save worked. A game that sells nothing keeps the module; without products it does nothing.

`BindReceiptHandler` replaces the older `MarketplaceService.ProcessReceipt` callback; a game that
has that callback can move its body here.

## Trading

Both players' data must be `loaded` on this server. Check both sides, change both tables without
yielding in between, then save both. Two keys cannot be written as one step: if the server crashes
between the two saves, an item can exist twice or not at all. Say so when the items are worth
real money.

## ProfileStore instead of this module

ProfileStore (`MadStudioRoblox/ProfileStore`, Apache-2.0) also locks sessions, can ask the other
server to let go, and is used by many games. In December 2026 its last change was from July 2025,
and two reports about a quick rejoin were open without an answer from its authors (issues 25 and
26, both reproduced by another user): look at them before you choose it. Use it when the project
already has it or the user wants it.

## Check it

`tests/` holds a small Roblox outside Roblox (`world.luau`): a data store that fails, loses answers
or runs a callback twice, two servers on it, and a clock that makes minutes pass at once. So these
cases run with `lune run tests/run`, without Studio and without a key:

- Saves: a player leaves while loading; a late last save and a second server; a quick rejoin; a
  shutdown during 20 seconds of outage; a load that took the lock although its answer got lost;
  data from a newer version; a crash; a lost lock; fields added later.
- Purchases: reported only once stored; bought while loading; the same receipt twice, also on
  another server; a failed save; a crash before the save; data that will never be saved.

Every field and every product you add gets its own case there. Write a `migrate` step together with
a case that starts from real old data.

Then break the module once on purpose, for example with `locked = false`, and see the case with the
second server fail. A fake store that lets everything pass proves nothing. And the fake store is not
Roblox: request limits, real delays and the 4 MB limit of a key show only in a published test game.
