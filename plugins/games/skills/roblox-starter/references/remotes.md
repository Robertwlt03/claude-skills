# Remotes

Every argument a client sends can be forged, sent a thousand times a second, or be the wrong
type, `NaN` or a huge number. So remotes are defined in one shared module, the client only asks,
and the server checks each request before it does anything.

## Rules

- One `Remotes` module in `src/shared` creates or finds every remote; nothing else calls
  `Instance.new("RemoteEvent")`.
- The client sends intent ("swing", "buy item 12"), never results ("I hit for 50", "add 100
  coins"). The server works out the result from its own state.
- On the server, each handler checks, in this order: the player's rate, the type of every argument
  (`typeof`), numbers being finite and in range (`NaN` slips through a check such as `if amount >
  100 then return end`), ids existing in the server's own tables, and whether the action is
  possible now (distance, cooldown, money, and the phase of the round: "play again" in the middle
  of a round is a request at the wrong time).
- `UnreliableRemoteEvent` only for cosmetic, frequent messages that may be dropped (an effect
  others see); it carries at most 1,000 bytes, larger ones are dropped.
- Never `RemoteFunction:InvokeClient`: a client can stall the server's thread forever. A client
  asking the server with a `RemoteFunction` is fine.
- Logic and data that clients must not see stay in `ServerScriptService` and `ServerStorage`,
  never in `ReplicatedStorage`.

## What the template has

- `src/shared/Remotes.luau` creates each remote on the server and finds it on the client. A new one
  is a line in the table it returns.
- `src/shared/RateLimit.luau` is a bucket per player: `RateLimit.new(capacity, perSecond)` allows a
  burst and refills over time. It calls no service, so it is tested without the engine.
- `src/server/SettingsSync.luau` is a whole handler to copy from: rate first, then the data, then
  `Settings.clean`, which takes known fields with the right type and range only.

Call `forget` for the player in `PlayerRemoving`, or the table grows as long as the server runs.

For a number that may have decimals, `x == x and math.abs(x) ~= math.huge` tests that it is finite.
Luau has `math.isfinite` for it, but selene 0.33.0 does not know that function and reports an error.

## A handler

```lua
--!strict
local Players = game:GetService("Players")

local PlayerData = require("./PlayerData")
local RateLimit = require("@game/ReplicatedStorage/Shared/RateLimit")
local Remotes = require("@game/ReplicatedStorage/Shared/Remotes")

local buyLimit = RateLimit.new(3, 2)
Players.PlayerRemoving:Connect(function(player)
	buyLimit:forget(player)
end)

Remotes.BuyItem.OnServerEvent:Connect(function(player: Player, itemId: unknown)
	if not buyLimit:allow(player, os.clock()) then
		return
	end
	if typeof(itemId) ~= "number" or itemId % 1 ~= 0 then
		return -- also NaN and infinity: their remainder is NaN
	end
	local item = Shop.items[itemId] -- your own server table: what exists and what it costs
	local data = PlayerData.get(player)
	if not item or not data or data.coins < item.price then
		return
	end
	data.coins -= item.price
	-- grant the item from server state
end)
```

Real money goes through a receipt handler on the server, never through a
remote; `data.md` has the handler.
