--!nocheck
-- The rules that run without the engine, the remote that takes the settings, and the first steps.

local Instance = require("@lune/roblox").Instance

local function expect(got, wanted, what)
	assert(got == wanted, `{what} is {got}, expected {wanted}`)
end

local function settingsOf(world)
	return world.server().load("src/shared/Settings.luau")
end

-- A server with one player whose data is loaded.
local function withSettings(world)
	local server = world.server()
	local data = server.load("src/server/PlayerData.luau")
	data.start()
	server.load("src/server/SettingsSync.luau").start()
	local remote = server.load("src/shared/Remotes.luau").Settings
	local player = server.players.join(1)
	world.pass(2)
	return remote, player, data
end

local cases = {}

local function case(name, run)
	table.insert(cases, { name, run })
end

case("the rate limit allows a burst, then refills", function(world)
	local limit = world.server().load("src/shared/RateLimit.luau").new(2, 1)
	expect(limit:allow("a", 0), true, "the first request")
	expect(limit:allow("a", 0), true, "the second request")
	expect(limit:allow("a", 0), false, "the third request")
	expect(limit:allow("b", 0), true, "the first request of someone else")
	expect(limit:allow("a", 1), true, "the request a second later")
	expect(limit:allow("a", 1), false, "the one right after it")
end)

case("settings out of range are limited", function(world)
	local Settings = settingsOf(world)
	local cleaned = Settings.clean({ volumeMaster = 9, textSize = -1 }, Settings.defaults())
	expect(cleaned.volumeMaster, 1, "the volume")
	expect(cleaned.textSize, 1, "the text size")
end)

case("settings that are not a number keep their value", function(world)
	local Settings = settingsOf(world)
	local wanted = { volumeMaster = 0 / 0, volumeMusic = "1" }
	local cleaned = Settings.clean(wanted, Settings.defaults())
	expect(cleaned.volumeMaster, 0.8, "the volume after NaN")
	expect(cleaned.volumeMusic, 0.8, "the music volume after a text")
end)

case("unknown settings are dropped, and no table still gives settings", function(world)
	local Settings = settingsOf(world)
	expect(Settings.clean({ coins = 5 }, Settings.defaults()).coins, nil, "a foreign field")
	expect(Settings.clean("x", Settings.defaults()).shake, true, "shake after a text")
end)

case("a player gets the saved settings, and a change is kept", function(world)
	local remote, player, data = withSettings(world)
	expect(#remote.sent, 1, "the number of messages to the client")
	expect(remote.sent[1][1].shake, true, "the setting that was sent")
	remote.OnServerEvent.fire(player, { shake = false })
	expect(data.get(player).settings.shake, false, "the setting on the server")
end)

case("too many messages in a row are ignored", function(world)
	local remote, player, data = withSettings(world)
	for _ = 1, 5 do
		remote.OnServerEvent.fire(player, { shake = false })
	end
	remote.OnServerEvent.fire(player, { shake = true })
	expect(data.get(player).settings.shake, false, "the setting after the sixth message")
end)

case("every onboarding step is logged once and in order", function(world)
	local server = world.server()
	local onboarding = server.load("src/server/Onboarding.luau")
	onboarding.start()
	local player = server.players.join(1)
	expect(table.concat(world.steps, ", "), "1 1 Joined", "the log before loading ended")
	player.becomePresent()
	onboarding.reached(player, "CanPlay")
	onboarding.reached(player, "no such step")
	expect(table.concat(world.steps, ", "), "1 1 Joined, 1 2 CanPlay", "the log")
end)

case("the server starts everything and prints its build mark first", function(world)
	local server = world.server()
	local mark = Instance.new("StringValue")
	mark.Name, mark.Value = "BuildMark", "abc 1"
	mark.Parent = server.services.ServerStorage
	server.load("src/server/Main.server.luau")
	server.players.join(1)
	world.pass(2)
	expect(table.concat(world.printed, ", "), "BUILD abc 1, SERVER READY", "the console")
	expect(table.concat(world.steps, ", "), "1 1 Joined", "the onboarding log")
	expect(#server.load("src/shared/Remotes.luau").Settings.sent, 1, "the settings sent")
	assert(server.receipt, "no handler for purchases")
end)

return cases
