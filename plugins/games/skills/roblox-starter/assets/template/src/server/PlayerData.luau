--!strict
local DataStoreService = game:GetService("DataStoreService")
local HttpService = game:GetService("HttpService")
local Players = game:GetService("Players")

local Settings = require("@game/ReplicatedStorage/Shared/Settings")

local store = DataStoreService:GetDataStore("PlayerData")

export type Data = {
	version: number,
	coins: number,
	receipts: { string },
	settings: Settings.Settings,
}

type Session = {
	player: Player,
	key: string,
	lockId: string, -- marks the lock as this session's own
	data: Data,
	state: "loading" | "loaded" | "failed" | "ended",
	leaving: boolean,
	writing: boolean,
}

local VERSION = 1

-- Seconds. A test may change them before `start`; the game leaves them alone.
local times = {
	autosave = 60,
	retry = 25,
	-- After a crash nobody releases the lock, so it expires this long after the last save. The last
	-- save of a player who left is retried for as long. Shorter means less waiting after a crash,
	-- longer means that the data stores can be down for longer without losing progress.
	lock = 300,
	lockCheck = 5,
}

local function defaults(): Data
	return {
		version = VERSION,
		coins = 0,
		receipts = {},
		settings = Settings.defaults(),
	}
end

local function fillMissing(data: any, from: any)
	for key, value in from do
		if data[key] == nil then
			data[key] = value
		elseif type(value) == "table" and type(data[key]) == "table" then
			fillMissing(data[key], value)
		end
	end
end

-- Upgrades data saved by an older version, one step at a time.
local function migrate(stored: any): Data
	local data = if type(stored) == "table" then stored else {}
	-- if data.version == 1 then ... data.version = 2 end
	fillMissing(data, defaults())
	return data
end

local sessions: { [Player]: Session } = {}

-- What an UpdateAsync callback returns: value, user ids, metadata. Nil as value: no write.
type Update = (any, DataStoreKeyInfo?) -> (any, { number }?, { [string]: any }?)

-- Calls `attempt` until it works or `seconds` are over.
local function retry(seconds: number, attempt: () -> ...any): boolean
	local started = os.clock()
	local pause = 1
	while true do
		local ok, problem = pcall(attempt)
		if ok then
			return true
		end
		warn(`data store: {problem}`)
		local wait = pause + math.random()
		if os.clock() - started + wait > seconds then
			return false
		end
		task.wait(wait)
		pause = math.min(pause * 2, 5)
	end
end

local function lockOf(info: DataStoreKeyInfo?): (string?, number)
	local metadata = (if info then info:GetMetadata() else {}) :: any
	return metadata.lock, metadata.lockedAt or 0
end

local function newLock(session: Session): { [string]: any }
	return { lock = session.lockId, lockedAt = os.time() }
end

-- Writes the session's data and renews the lock, or releases it when the player is leaving.
-- True only when everything in the data at the time of the call is stored.
local function write(session: Session): boolean
	while session.writing do
		task.wait(0.1)
	end
	if session.state ~= "loaded" then
		return false
	end
	session.writing = true
	local ours, released = true, false
	local reached = retry(if session.leaving then times.lock else times.retry, function()
		local update: Update = function(_, info)
			ours = lockOf(info) == session.lockId
			if not ours then
				return nil -- another session owns the data now: change nothing
			end
			released = session.leaving
			local metadata = if released then {} else newLock(session)
			return session.data, { session.player.UserId }, metadata
		end
		store:UpdateAsync(session.key, update)
	end)
	if reached and not ours then
		warn(`{session.key}: the lock is gone, this session no longer saves`)
	end
	if reached and (released or not ours) then
		session.state = "ended"
		session.player:SetAttribute("DataState", "ended")
	end
	session.writing = false
	return reached and ours
end

-- Takes the lock and reads the data in one step. Waits while another session still holds it.
-- After a rollback the data can come from a newer version than this code: then it stays untouched.
local function open(session: Session): boolean
	while not session.leaving do
		local locked, newer = false, false
		local reached = retry(times.retry, function()
			local update: Update = function(stored, info)
				local owner, since = lockOf(info)
				locked = owner ~= nil and owner ~= session.lockId and os.time() - since < times.lock
				newer = type(stored) == "table" and (stored.version or 0) > VERSION
				if locked or newer then
					return nil
				end
				session.data = migrate(stored)
				return session.data, { session.player.UserId }, newLock(session)
			end
			store:UpdateAsync(session.key, update)
		end)
		if not reached or (newer and not locked) then
			return false
		elseif not locked then
			return true
		end
		session.player:SetAttribute("DataState", "waiting")
		task.wait(times.lockCheck)
	end
	return false
end

-- A load can fail although it took the lock, when only the answer got lost. Give the lock back, or
-- the player waits for it when they come back.
local function unlock(session: Session)
	retry(times.lock, function()
		local update: Update = function(stored, info)
			if lockOf(info) ~= session.lockId then
				return nil
			end
			return stored, { session.player.UserId }, {}
		end
		store:UpdateAsync(session.key, update)
	end)
end

-- Last save of a session. While it still loads, `load` ends it instead.
local function close(session: Session)
	session.leaving = true
	if session.state ~= "loading" then
		write(session)
		sessions[session.player] = nil
	end
end

-- Runs per player, so the saves of a server are spread as its players joined.
local function autosave(session: Session)
	task.wait(times.autosave)
	while session.state == "loaded" and not session.leaving do
		write(session)
		task.wait(times.autosave)
	end
end

local PlayerData = { times = times }

function PlayerData.load(player: Player)
	local session: Session = {
		player = player,
		key = `User_{player.UserId}`,
		lockId = HttpService:GenerateGUID(false),
		data = defaults(),
		state = "loading",
		leaving = false,
		writing = false,
	}
	sessions[player] = session
	player:SetAttribute("DataState", "loading")
	if open(session) then
		session.state = "loaded"
		task.spawn(autosave, session)
	else
		-- The player plays on defaults, and only a loaded session is ever saved.
		session.data = defaults()
		session.state = "failed"
		task.spawn(unlock, session)
	end
	player:SetAttribute("DataState", session.state)
	if session.leaving then
		close(session)
	end
end

-- Nil while the data loads; defaults that are never saved when loading failed.
function PlayerData.get(player: Player): Data?
	local session = sessions[player]
	return if session and session.state ~= "loading" then session.data else nil
end

-- Waits for the load. True when the data is the player's own and will be saved.
function PlayerData.waitForLoad(player: Player): boolean
	local session = sessions[player]
	while player.Parent and (not session or session.state == "loading") do
		task.wait(0.1)
		session = sessions[player]
	end
	return session ~= nil and session.state == "loaded"
end

-- True only when the data is stored.
function PlayerData.save(player: Player): boolean
	local session = sessions[player]
	return session ~= nil and write(session)
end

function PlayerData.start()
	Players.PlayerAdded:Connect(PlayerData.load)
	for _, player in Players:GetPlayers() do
		task.spawn(PlayerData.load, player)
	end
	Players.PlayerRemoving:Connect(function(player)
		local session = sessions[player]
		if session then
			close(session)
		end
	end)
	game:BindToClose(function()
		-- Roblox waits up to 30 seconds for this callback: save everyone in parallel, then wait.
		for _, session in table.clone(sessions) do
			task.spawn(close, session)
		end
		while next(sessions) do
			task.wait(0.1)
		end
	end)
end

return PlayerData
