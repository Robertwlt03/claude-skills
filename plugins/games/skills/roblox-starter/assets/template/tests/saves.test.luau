--!nocheck
-- Saving against a store that fails, answers late and is used by two servers at once.

local function start(world)
	local server = world.server()
	server.data = server.load("src/server/PlayerData.luau")
	server.data.start()
	return server
end

local function always(behavior)
	return function()
		return behavior
	end
end

local function downUntil(world, moment)
	world.store = function()
		return if world.now < moment then "fail" else "ok"
	end
end

local function joinWith(world, server, id, coins)
	local player = server.players.join(id)
	world.pass(2)
	server.data.get(player).coins = coins
	return player
end

local function expect(got, wanted, what)
	assert(got == wanted, `{what} is {got}, expected {wanted}`)
end

local function expectState(player, wanted)
	expect(player.attributes.DataState, wanted, "the state of the data")
end

local function expectSaved(world, id, coins)
	expect(world.disk[`User_{id}`].value.coins, coins, `the saved number of coins of player {id}`)
end

local cases = {}

local function case(name, run)
	table.insert(cases, { name, run })
end

case("saves on leave, gives the lock back, names the player for deletion", function(world)
	local server = start(world)
	server.players.leave(joinWith(world, server, 1, 50))
	world.pass(2)
	expectSaved(world, 1, 50)
	expect(world.disk.User_1.metadata.lock, nil, "the lock")
	expect(world.disk.User_1.userIds[1], 1, "the user id of the record")
end)

case("saves every minute without waiting for the player to leave", function(world)
	local server = start(world)
	joinWith(world, server, 1, 50)
	world.pass(62)
	expectSaved(world, 1, 50)
end)

case("a player who leaves while loading loses nothing", function(world)
	world.disk.User_1 = { value = { version = 1, coins = 50 }, metadata = {} }
	local server = start(world)
	server.players.leave(server.players.join(1))
	world.pass(20)
	expectSaved(world, 1, 50)
	expect(world.disk.User_1.metadata.lock, nil, "the lock")
end)

case("a second server waits for a late last save", function(world)
	local first, second = start(world), start(world)
	local player = joinWith(world, first, 1, 70)
	downUntil(world, 20)
	first.players.leave(player)
	world.pass(12)
	-- The store answers again, while the first server still waits for its next attempt.
	world.store = always("ok")
	local again = second.players.join(1)
	world.pass(0.5)
	expectState(again, "waiting")
	world.pass(30)
	expectState(again, "loaded")
	expect(second.data.get(again).coins, 70, "the number of coins on the second server")
end)

case("a quick rejoin on the same server waits as well", function(world)
	local server = start(world)
	local player = joinWith(world, server, 1, 90)
	downUntil(world, 15)
	server.players.leave(player)
	world.pass(2)
	local again = server.players.join(1)
	world.pass(60)
	expectState(again, "loaded")
	expect(server.data.get(again).coins, 90, "the number of coins")
end)

case("a shutdown saves everyone, although the store is down for 20 seconds", function(world)
	local server = start(world)
	local early = joinWith(world, server, 1, 1)
	joinWith(world, server, 2, 2)
	downUntil(world, world.now + 20)
	server.players.leave(early)
	world.pass(0.5)
	local closed = false
	world.spawn(function()
		server.close()
		closed = true
		world.crash() -- Roblox ends the server as soon as the callback returns
	end)
	world.pass(29) -- Roblox allows 30
	assert(closed, "the shutdown took too long")
	expectSaved(world, 1, 1)
	expectSaved(world, 2, 2)
end)

case("a load whose answer is lost gives the lock back and saves no defaults", function(world)
	world.disk.User_1 = { value = { version = 1, coins = 50 }, metadata = {} }
	local server = start(world)
	world.store = always("lost")
	local player = server.players.join(1)
	world.pass(40)
	expectState(player, "failed")
	world.store = always("ok")
	server.data.get(player).coins = 999
	world.pass(20)
	server.players.leave(player)
	local other = start(world)
	local again = other.players.join(1)
	world.pass(2)
	expectState(again, "loaded")
	expect(other.data.get(again).coins, 50, "the number of coins")
end)

case("data from a newer version stays untouched", function(world)
	world.disk.User_1 = { value = { version = 99, coins = 5 }, metadata = {} }
	local server = start(world)
	local player = joinWith(world, server, 1, 7)
	expectState(player, "failed")
	server.players.leave(player)
	world.pass(60)
	expectSaved(world, 1, 5)
	expect(world.disk.User_1.value.version, 99, "the saved version")
end)

case("after a crash the lock runs out by itself", function(world)
	joinWith(world, start(world), 1, 50)
	world.crash()
	local server = start(world)
	server.data.times.lock = 20 -- every waiting time can be set, see `times` in PlayerData
	local player = server.players.join(1)
	world.pass(10)
	expectState(player, "waiting")
	world.pass(20)
	expectState(player, "loaded")
end)

case("a server that lost its lock no longer writes", function(world)
	local server = start(world)
	local player = joinWith(world, server, 1, 50)
	local other = { lock = "other", lockedAt = 0 }
	world.disk.User_1 = { value = { version = 1, coins = 80 }, metadata = other }
	local answer
	world.spawn(function()
		answer = server.data.save(player)
	end)
	world.pass(2)
	expect(answer, false, "the answer of save")
	expectSaved(world, 1, 80)
	expectState(player, "ended")
end)

case("a callback that Roblox runs twice changes nothing", function(world)
	world.store = always("again")
	local server = start(world)
	server.players.leave(joinWith(world, server, 1, 50))
	world.pass(2)
	expectSaved(world, 1, 50)
end)

case("fields added later are filled in, and known ones stay", function(world)
	local old = { version = 1, coins = 5, settings = { shake = false } }
	world.disk.User_1 = { value = old, metadata = {} }
	local server = start(world)
	local data = server.data.get(joinWith(world, server, 1, 5))
	expect(data.settings.shake, false, "a setting of the player")
	expect(data.settings.textSize, 1, "a setting that is new")
	expect(#data.receipts, 0, "the number of receipts")
end)

return cases
