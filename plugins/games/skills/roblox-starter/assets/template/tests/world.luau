--!nocheck
-- A small Roblox outside Roblox: a clock that runs as fast as the test wants, one data store that
-- can fail, and as many servers on it as a test starts. The game's own files run in it unchanged.
--
-- The store behaves as each test says: "ok", "fail" (nothing stored), "lost" (stored, but the
-- answer never arrives) or "again" (the callback runs twice, as Roblox does after a conflict).
local fs = require("@lune/fs")
local luau = require("@lune/luau")
local roblox = require("@lune/roblox")

local ANSWER_SECONDS = 0.3
local FOLDERS = {
	["@game/ReplicatedStorage/Shared/"] = "src/shared/",
	["@game/ServerScriptService/Server/"] = "src/server/",
}

local function copy(value)
	if type(value) ~= "table" then
		return value
	end
	local result = {}
	for key, inner in value do
		result[key] = copy(inner)
	end
	return result
end

local function signal(world)
	local handlers = {}
	local made = {}
	function made.Connect(_, handler)
		table.insert(handlers, handler)
		return {
			Disconnect = function()
				table.remove(handlers, table.find(handlers, handler) or #handlers + 1)
			end,
		}
	end
	function made.fire(...)
		for _, handler in table.clone(handlers) do
			world.spawn(handler, ...)
		end
	end
	return made
end

-- The clock

local function addClock(world)
	local waiting, count = {}, 0
	world.now = 0

	local function resume(thread, ...)
		local ok, problem = coroutine.resume(thread, ...)
		if not ok then
			error(problem, 0)
		end
	end

	local function wakeAt(seconds, thread)
		count += 1
		table.insert(waiting, { at = world.now + seconds, order = count, thread = thread })
		table.sort(waiting, function(a, b)
			return if a.at == b.at then a.order < b.order else a.at < b.at
		end)
	end

	function world.spawn(run, ...)
		resume(coroutine.create(run), ...)
	end
	function world.wait(seconds)
		wakeAt(seconds or 0, coroutine.running())
		coroutine.yield()
		return seconds
	end
	function world.delay(seconds, run)
		wakeAt(seconds, coroutine.create(run))
	end
	-- Lets `seconds` pass.
	function world.pass(seconds)
		local goal = world.now + seconds
		while waiting[1] and waiting[1].at <= goal do
			local next = table.remove(waiting, 1)
			world.now = math.max(world.now, next.at)
			resume(next.thread)
		end
		world.now = goal
	end
	-- Every server stops at once, as in a crash: nothing that waits goes on.
	function world.crash()
		table.clear(waiting)
	end
end

-- The data store

local function addStore(world)
	world.disk = {}
	world.store = function()
		return "ok"
	end

	local function infoOf(record)
		if not record then
			return nil
		end
		return {
			GetMetadata = function()
				return copy(record.metadata)
			end,
		}
	end

	local function transform(update, key)
		local record = world.disk[key]
		local result
		local thread = coroutine.create(function()
			result = table.pack(update(copy(record and record.value), infoOf(record)))
		end)
		local ok, problem = coroutine.resume(thread)
		assert(ok, problem)
		assert(coroutine.status(thread) == "dead", "an UpdateAsync callback must not yield")
		return result
	end

	local store = {}
	function store.UpdateAsync(_, key, update)
		local behavior = world.store()
		world.wait(ANSWER_SECONDS)
		if behavior == "fail" then
			error("503: the data store is down", 0)
		end
		if behavior == "again" then
			transform(update, key)
		end
		local result = transform(update, key)
		if result[1] ~= nil then
			world.disk[key] =
				{ value = copy(result[1]), userIds = result[2], metadata = copy(result[3] or {}) }
		end
		if behavior == "lost" then
			error("504: no answer", 0)
		end
		return result[1]
	end
	world.dataStore = store
end

-- One server

local function pathOf(name, folder)
	if string.sub(name, 1, 2) == "./" then
		return `{folder}{string.sub(name, 3)}.luau`
	end
	for prefix, target in FOLDERS do
		if string.sub(name, 1, #prefix) == prefix then
			return `{target}{string.sub(name, #prefix + 1)}.luau`
		end
	end
	error(`the test world does not know {name}`, 0)
end

-- Loads the game's files as they are, each once, with `require` following Roblox's own paths.
local function loader(environment)
	local cache = {}

	local function load(path)
		if cache[path] == nil then
			local folder = string.match(path, "^(.*/)")
			local own = table.clone(environment)
			own.require = function(name)
				return load(pathOf(name, folder))
			end
			cache[path] = luau.load(fs.readFile(path), { debugName = path, environment = own })()
		end
		return cache[path]
	end
	return load
end

local function playersService(world)
	local list = {}
	local service = { PlayerAdded = signal(world), PlayerRemoving = signal(world) }
	function service.GetPlayers()
		return table.clone(list)
	end
	function service.GetPlayerByUserId(_, id)
		for _, player in list do
			if player.UserId == id then
				return player
			end
		end
		return nil
	end
	function service.join(id)
		local presence = signal(world)
		local player = { UserId = id, Name = `Player{id}`, Parent = service, Presence = "Loading" }
		player.attributes = {}
		function player.SetAttribute(_, name, value)
			player.attributes[name] = value
		end
		function player.GetPropertyChangedSignal()
			return presence
		end
		function player.becomePresent()
			player.Presence = "Connected"
			presence.fire()
		end
		table.insert(list, player)
		service.PlayerAdded.fire(player)
		return player
	end
	function service.leave(player)
		table.remove(list, table.find(list, player))
		player.Parent = nil
		service.PlayerRemoving.fire(player)
	end
	return service
end

local function remoteEvent(world)
	local remote = { OnServerEvent = signal(world), OnClientEvent = signal(world), sent = {} }
	function remote.FireClient(_, _player, ...)
		table.insert(remote.sent, { ... })
	end
	function remote.FireServer(_, ...)
		table.insert(remote.sent, { ... })
	end
	return remote
end

-- Instances are Lune's own, which know Roblox's classes and properties. Remotes must also send.
local function instanceMaker(world)
	return {
		new = function(class)
			return if class == "RemoteEvent" then remoteEvent(world) else roblox.Instance.new(class)
		end,
	}
end

local function always(value)
	return function()
		return value
	end
end

local OWN_ENUMS = {
	ReceiptType = { DeveloperProduct = "DeveloperProduct" },
	ReceiptDecision = { Processed = "Processed", NotProcessedYet = "NotProcessedYet" },
	PlayerPresence = { Connected = "Connected", Loading = "Loading" },
}

local function servicesOf(world, server)
	local services = {
		Players = server.players,
		AnalyticsService = {},
		DataStoreService = { GetDataStore = always(world.dataStore) },
		GuiService = { ReducedMotionEnabled = false },
		HttpService = {},
		MarketplaceService = {},
		ReplicatedStorage = roblox.Instance.new("Folder"),
		ServerStorage = roblox.Instance.new("Folder"),
		RunService = { IsServer = always(true), IsStudio = always(false) },
		SoundService = roblox.Instance.new("Folder"),
	}
	function services.AnalyticsService.LogOnboardingFunnelStepEvent(_, player, number, name)
		table.insert(world.steps, `{player.UserId} {number} {name}`)
	end
	function services.HttpService.GenerateGUID()
		world.ids += 1
		return `session-{world.ids}`
	end
	function services.MarketplaceService.BindReceiptHandler(_, _, handler)
		server.receipt = handler
	end
	return services
end

local function environmentOf(world, server)
	local game = {}
	function game.GetService(_, name)
		return assert(server.services[name], `the test world has no {name}`)
	end
	function game.BindToClose(_, callback)
		server.close = callback
	end
	local clock = {}
	function clock.clock()
		return world.now
	end
	function clock.time()
		return 1_800_000_000 + math.floor(world.now)
	end
	local enums = setmetatable({}, {
		__index = function(_, name)
			return OWN_ENUMS[name] or roblox.Enum[name]
		end,
	})
	return {
		game = game,
		math = setmetatable({ random = always(0.5) }, { __index = math }), -- the same run every time
		os = clock,
		task = { wait = world.wait, spawn = world.spawn, delay = world.delay },
		warn = function() end,
		print = function(line)
			table.insert(world.printed, line)
		end,
		Instance = instanceMaker(world),
		Enum = enums,
		Color3 = roblox.Color3,
		NumberRange = roblox.NumberRange,
		UDim = roblox.UDim,
		UDim2 = roblox.UDim2,
		Vector2 = roblox.Vector2,
	}
end

local World = {}

function World.new()
	local world = { steps = {}, printed = {}, ids = 0 }
	addClock(world)
	addStore(world)

	-- A new server on the same data store. `load` gives one of the game's modules.
	function world.server()
		local server = { players = playersService(world) }
		server.services = servicesOf(world, server)
		server.load = loader(environmentOf(world, server))
		return server
	end
	return world
end

return World
