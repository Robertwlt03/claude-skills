# Remotes

Every argument a client sends can be forged, sent a thousand times a second, or be the wrong
type, `NaN` or a huge number. So remotes are defined in one shared module, the client only asks,
and the server checks each request before it does anything.

## Rules

- One `Remotes` module in `src/shared` creates or finds every remote; nothing else calls
  `Instance.new("RemoteEvent")`.
- The client sends intent ("swing", "buy item 12"), never results ("I hit for 50", "add 100
  coins"). The server works out the result from its own state.
- On the server, each handler checks, in this order: the player's rate, the type of every
  argument (`typeof`), numbers being finite and in range (`x == x` rules out `NaN`), ids existing
  in the server's own tables, and whether the action is possible now (distance, cooldown, money).
- `UnreliableRemoteEvent` only for cosmetic, frequent messages that may be dropped (an effect
  others see); it carries at most 900 bytes.
- Never `RemoteFunction:InvokeClient`: a client can stall the server's thread forever. A client
  asking the server with a `RemoteFunction` is fine.
- Logic and data that clients must not see stay in `ServerScriptService` and `ServerStorage`,
  never in `ReplicatedStorage`.

## Shared module (`src/shared/Remotes.luau`)

```lua
--!strict
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local folder: Folder
if RunService:IsServer() then
	folder = Instance.new("Folder")
	folder.Name = "Remotes"
	folder.Parent = ReplicatedStorage
else
	folder = ReplicatedStorage:WaitForChild("Remotes") :: Folder
end

local function event(name: string): RemoteEvent
	if RunService:IsServer() then
		local remote = Instance.new("RemoteEvent")
		remote.Name = name
		remote.Parent = folder
		return remote
	end
	return folder:WaitForChild(name) :: RemoteEvent
end

return {
	Swing = event("Swing"),
	BuyItem = event("BuyItem"),
	SaveSettings = event("SaveSettings"),
}
```

## Rate limit (`src/shared/RateLimit.luau`, pure, so it can be tested)

```lua
--!strict
-- A token bucket per key: `capacity` requests at once, refilled at `perSecond`.
export type Limiter = { allow: (self: Limiter, key: any, now: number) -> boolean }

local RateLimit = {}

function RateLimit.new(capacity: number, perSecond: number): Limiter
	local buckets: { [any]: { left: number, at: number } } = {}
	local limiter = {}
	function limiter.allow(_self: Limiter, key: any, now: number): boolean
		local bucket = buckets[key] or { left = capacity, at = now }
		bucket.left = math.min(capacity, bucket.left + (now - bucket.at) * perSecond)
		bucket.at = now
		buckets[key] = bucket
		if bucket.left < 1 then
			return false
		end
		bucket.left -= 1
		return true
	end
	return limiter :: Limiter
end

return RateLimit
```

Clear a player's bucket when they leave, or key the buckets weakly (`setmetatable(buckets,
{ __mode = "k" })`).

## A handler

```lua
local buyLimit = RateLimit.new(3, 2)

Remotes.BuyItem.OnServerEvent:Connect(function(player: Player, itemId: unknown)
	if not buyLimit:allow(player, os.clock()) then
		return
	end
	if typeof(itemId) ~= "number" or itemId ~= itemId or itemId % 1 ~= 0 then
		return
	end
	local item = Shop.items[itemId] -- the server's own table decides what exists and its price
	local data = PlayerData.get(player)
	if not item or not data or data.coins < item.price then
		return
	end
	data.coins -= item.price
	-- grant the item from server state
end)
```

Real money goes through `MarketplaceService.ProcessReceipt` on the server, never through a
remote, and the receipt id is stored with the purchase so a retry cannot grant it twice.
