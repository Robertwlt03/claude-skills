--!nocheck
-- Purchases: granted once, and reported as granted only when that is stored.

local PRODUCT = 1

local function start(world)
	local server = world.server()
	server.data = server.load("src/server/PlayerData.luau")
	server.data.start()
	local purchases = server.load("src/server/Purchases.luau")
	purchases.grants[PRODUCT] = function(data)
		data.coins += 1000
	end
	purchases.start()
	return server
end

local function behave(world, behavior)
	world.store = function()
		return behavior
	end
end

-- Calls the handler as Roblox does, lets `seconds` pass and returns the decision so far.
local function buy(world, server, seconds, product)
	local decision
	world.spawn(function()
		local receipt = { PlayerId = 1, ProductId = product or PRODUCT, PurchaseId = "a" }
		decision = server.receipt(receipt)
	end)
	world.pass(seconds)
	return decision
end

local function expect(got, wanted, what)
	assert(got == wanted, `{what} is {got}, expected {wanted}`)
end

local function expectStored(world, coins)
	expect(world.disk.User_1.value.coins, coins, "the stored number of coins")
end

local cases = {}

local function case(name, run)
	table.insert(cases, { name, run })
end

case("a purchase is reported only once it is stored", function(world)
	local server = start(world)
	server.players.join(1)
	world.pass(2)
	expect(buy(world, server, 0.1), nil, "the decision before the save")
	expect(buy(world, server, 2), "Processed", "the decision")
	expectStored(world, 1000)
end)

case("a purchase during loading waits for the data", function(world)
	local server = start(world)
	server.players.join(1)
	expect(buy(world, server, 3), "Processed", "the decision")
	expectStored(world, 1000)
end)

case("the same receipt twice grants once", function(world)
	local server = start(world)
	server.players.join(1)
	world.pass(2)
	expect(buy(world, server, 2), "Processed", "the first decision")
	expect(buy(world, server, 2), "Processed", "the second decision")
	expectStored(world, 1000)
end)

case("a failed save is not reported as processed and not granted twice", function(world)
	local server = start(world)
	server.players.join(1)
	world.pass(2)
	behave(world, "fail")
	expect(buy(world, server, 100), "NotProcessedYet", "the decision while the store is down")
	behave(world, "ok")
	expect(buy(world, server, 40), "Processed", "the decision afterwards")
	expectStored(world, 1000)
end)

case("a receipt that comes back on another server grants once", function(world)
	local first = start(world)
	local player = first.players.join(1)
	world.pass(2)
	buy(world, first, 0)
	first.players.leave(player)
	world.pass(5)
	local second = start(world)
	second.players.join(1)
	world.pass(2)
	expect(buy(world, second, 2), "Processed", "the decision")
	expectStored(world, 1000)
end)

case("a crash before the save grants on the next server", function(world)
	local crashed = start(world)
	crashed.players.join(1)
	world.pass(2)
	buy(world, crashed, 0)
	world.crash()
	local server = start(world)
	server.data.times.lock = 20
	server.players.join(1)
	world.pass(30)
	expect(buy(world, server, 2), "Processed", "the decision")
	expectStored(world, 1000)
end)

case("nothing is granted on data that will never be saved", function(world)
	behave(world, "fail")
	local server = start(world)
	local player = server.players.join(1)
	world.pass(40)
	expect(player.attributes.DataState, "failed", "the state of the data")
	expect(buy(world, server, 60), "NotProcessedYet", "the decision")
	expect(server.data.get(player).coins, 0, "the number of coins")
end)

case("an unknown product and an absent player are not processed", function(world)
	local server = start(world)
	expect(buy(world, server, 1), "NotProcessedYet", "the decision without a player")
	server.players.join(1)
	world.pass(2)
	expect(buy(world, server, 1, 2), "NotProcessedYet", "the decision for an unknown product")
end)

return cases
