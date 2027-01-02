--!nocheck
-- The client's parts as far as they run without Studio: what is built, and what settings do.
-- How it looks, and whether keys and touch arrive, only a playtest shows.

local function expect(got, wanted, what)
	assert(got == wanted, `{what} is {got}, expected {wanted}`)
end

local function buttonFor(menu, key, step)
	for _, entry in menu.buttons do
		if entry.key == key and entry.step == step then
			return entry
		end
	end
	error(`the menu has no button for {key}`)
end

local cases = {}

local function case(name, run)
	table.insert(cases, { name, run })
end

case("the menu starts closed and has a row for every setting", function(world)
	local client = world.server()
	local menu = client.load("src/client/SettingsMenu.luau").build()
	for key in client.load("src/shared/Settings.luau").defaults() do
		assert(menu.values[key], `no row for {key}`)
	end
	expect(menu.panel.Visible, false, "whether the menu is open")
end)

case("the buttons change a value, and the menu shows it", function(world)
	local client = world.server()
	local SettingsMenu = client.load("src/client/SettingsMenu.luau")
	local preferences = client.load("src/client/Preferences.luau")
	local menu = SettingsMenu.build()
	preferences.onChange(function(settings)
		SettingsMenu.show(menu, settings)
	end)
	local function press(button)
		preferences.set(button.key, SettingsMenu.pressed(button, preferences.get()))
	end
	for _ = 1, 3 do
		press(buttonFor(menu, "volumeMaster", 0.1))
	end
	expect(menu.values.volumeMaster.Text, "100 %", "the volume shown")
	press(buttonFor(menu, "shake", nil))
	expect(menu.values.shake.Text, "Off", "the switch shown")
end)

case("Reduce Motion stops shaking, whatever the switch says", function(world)
	local client = world.server()
	local preferences = client.load("src/client/Preferences.luau")
	expect(preferences.canShake(), true, "shaking at first")
	client.services.GuiService.ReducedMotionEnabled = true
	expect(preferences.canShake(), false, "shaking under Reduce Motion")
end)

case("many changes in a row become one message", function(world)
	local client = world.server()
	local preferences = client.load("src/client/Preferences.luau")
	local remote = client.load("src/shared/Remotes.luau").Settings
	preferences.set("volumeMusic", 0.5)
	preferences.set("volumeMusic", 0.4)
	world.pass(2)
	expect(#remote.sent, 1, "the number of messages")
	expect(remote.sent[1][1].volumeMusic, 0.4, "the value that was sent")
end)

case("saved settings that arrive late do not undo a change", function(world)
	local client = world.server()
	local preferences = client.load("src/client/Preferences.luau")
	local remote = client.load("src/shared/Remotes.luau").Settings
	preferences.start()
	remote.OnClientEvent.fire({ volumeMusic = 0.3 })
	expect(preferences.get().volumeMusic, 0.3, "the saved music volume")
	preferences.set("volumeMusic", 0.5)
	remote.OnClientEvent.fire({ volumeMusic = 0.2 })
	expect(preferences.get().volumeMusic, 0.5, "the music volume after a change")
end)

case("music and effects both run through the main volume", function(world)
	local mixer = world.server().load("src/client/Mixer.luau")
	mixer.start()
	mixer.apply({ volumeMaster = 0.5, volumeMusic = 0.25, volumeEffects = 1 })
	expect(mixer.master.Volume, 0.5, "the main volume")
	expect(mixer.music.Volume, 0.25, "the music volume")
	local into = {}
	for _, wire in mixer.master:GetChildren() do
		into[wire.SourceInstance.Name] = true
	end
	assert(into.Music and into.Effects, "music or effects do not reach the main fader")
end)

return cases
