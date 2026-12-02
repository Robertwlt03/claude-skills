# Player data

Follow Roblox's data store best practice: one key per player, loaded once into a session table,
written with `UpdateAsync`, saved on leave, on shutdown and on a staggered autosave. If loading
fails, the player plays on defaults that are never saved, so a temporary outage cannot wipe real
progress.

## Rules

- Key `User_<UserId>`, and return the player's user id as the second value of every
  `UpdateAsync` callback, so Roblox can delete the data automatically when a player asks to be
  forgotten.
- `UpdateAsync` for every write; its callback must not yield. Retry a failed call a few times
  with growing waits plus a little randomness, one request at a time per key, and check
  `DataStoreService:GetRequestBudgetForRequestType` before bursts.
- A `version` field in the data and a `migrate` function that upgrades old data step by step.
- Data a player can trade or give to another player needs a session lock, so two servers never
  hold the same profile: use ProfileStore (`MadStudioRoblox/ProfileStore`, Apache-2.0), which
  does this, instead of writing a lock by hand.
- Data a player must never lose because of a bug (purchases): record the receipt id in the data
  in the same `UpdateAsync` that grants the item, and check it before granting again.

## Module (`src/server/PlayerData.luau`)

```lua
--!strict
local DataStoreService = game:GetService("DataStoreService")
local Players = game:GetService("Players")

local store = DataStoreService:GetDataStore("PlayerData")

export type Data = {
	version: number,
	coins: number,
	settings: { volume: number, shake: boolean, flashes: boolean, hitStop: boolean },
}

local VERSION = 1
local AUTOSAVE_SECONDS = 120

local function defaults(): Data
	return {
		version = VERSION,
		coins = 0,
		settings = { volume = 0.8, shake = true, flashes = true, hitStop = true },
	}
end

-- Upgrades data saved by an older version, one step at a time.
local function migrate(data: any): Data
	if type(data) ~= "table" then
		return defaults()
	end
	-- if data.version == 1 then ... data.version = 2 end
	return data :: Data
end

local sessions: { [Player]: { data: Data, loaded: boolean } } = {}

local function withRetries<T>(attempt: () -> T): (boolean, T?)
	for try = 1, 4 do
		local ok, result = pcall(attempt)
		if ok then
			return true, result
		end
		warn(`data store: {result}`)
		task.wait(2 ^ try + math.random())
	end
	return false, nil
end

local PlayerData = {}

function PlayerData.load(player: Player)
	local key = `User_{player.UserId}`
	local ok, stored = withRetries(function()
		return store:GetAsync(key)
	end)
	-- On failure the player keeps defaults, and loaded = false keeps them from ever being saved.
	sessions[player] = { data = if ok then migrate(stored or defaults()) else defaults(), loaded = ok }
end

function PlayerData.get(player: Player): Data?
	local session = sessions[player]
	return session and session.data
end

function PlayerData.save(player: Player)
	local session = sessions[player]
	if not session or not session.loaded then
		return
	end
	local key = `User_{player.UserId}`
	withRetries(function()
		return store:UpdateAsync(key, function()
			return session.data, { player.UserId }
		end)
	end)
end

function PlayerData.start()
	Players.PlayerAdded:Connect(PlayerData.load)
	for _, player in Players:GetPlayers() do
		task.spawn(PlayerData.load, player)
	end
	Players.PlayerRemoving:Connect(function(player)
		PlayerData.save(player)
		sessions[player] = nil
	end)
	game:BindToClose(function()
		-- Roblox waits up to 30 seconds for this callback: save everyone in parallel, then wait.
		local pending = 0
		for player in sessions do
			pending += 1
			task.spawn(function()
				PlayerData.save(player)
				pending -= 1
			end)
		end
		local started = os.clock()
		while pending > 0 and os.clock() - started < 25 do
			task.wait(0.5)
		end
	end)
	task.spawn(function()
		while true do
			task.wait(AUTOSAVE_SECONDS)
			for player in sessions do
				PlayerData.save(player)
				task.wait(1) -- spread the writes
			end
		end
	end)
end

return PlayerData
```

This is the plain version for games without trading. The callback of `UpdateAsync` overwrites
the stored value with the session's; when trading or several servers can write the same profile,
switch to ProfileStore.
