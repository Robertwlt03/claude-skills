--!nocheck
-- Tests EffectPlan and EffectPlayer outside Studio, with Lune's own Instances and a small stand-in
-- for the running game. Every check has a case that passes and one that would fail.
--
-- Start:  lune run effects.test.luau   (from this folder; exit 1 when a test fails)
-- Needs:  Lune 0.11 or later. Reads the modules beside it and ../examples, writes nothing.

local fs = require("@lune/fs")
local luau = require("@lune/luau")
local process = require("@lune/process")
local roblox = require("@lune/roblox")
local serde = require("@lune/serde")

local CFrame, Instance, Vector3 = roblox.CFrame, roblox.Instance, roblox.Vector3
local failed = 0

local function test(name, good, got)
	if not good then
		failed += 1
	end
	print(`{if good then "ok  " else "FAIL"} {name}{if good then "" else ` (got {got})`}`)
end

-- A clock and a list of waiting jobs in place of os.clock and task.
local now = 0
local waiting = {}
local function jobs()
	local count = 0
	for _ in waiting do
		count += 1
	end
	return count
end
local function pass(seconds)
	local goal = now + seconds
	while true do
		local first
		for key, job in waiting do
			if job.at <= goal and (not first or job.at < waiting[first].at) then
				first = key
			end
		end
		if not first then
			break
		end
		local job = waiting[first]
		waiting[first] = nil
		now = job.at
		job.run()
	end
	now = goal
end

local emitted = {}
roblox.implementMethod("ParticleEmitter", "Emit", function(emitter, count)
	table.insert(emitted, { name = emitter.Name, count = count, at = now })
end)

local terrain = Instance.new("Folder")
local gui = { ReducedMotionEnabled = false }
local preloaded = 0
local modules = {}
local env = {
	CFrame = CFrame,
	Color3 = roblox.Color3,
	ColorSequence = roblox.ColorSequence,
	ColorSequenceKeypoint = roblox.ColorSequenceKeypoint,
	Enum = roblox.Enum,
	Instance = Instance,
	NumberRange = roblox.NumberRange,
	NumberSequence = roblox.NumberSequence,
	NumberSequenceKeypoint = roblox.NumberSequenceKeypoint,
	Vector2 = roblox.Vector2,
	Vector3 = Vector3,
	script = { Parent = { EffectPlan = "EffectPlan" } },
	require = function(name)
		return modules[name]
	end,
	os = {
		clock = function()
			return now
		end,
	},
	task = {
		delay = function(seconds, run)
			local key = {}
			waiting[key] = { at = now + seconds, run = run }
			return key
		end,
		cancel = function(key)
			waiting[key] = nil
		end,
	},
	workspace = { Terrain = terrain, CurrentCamera = { CFrame = CFrame.new() } },
	game = {
		GetService = function(_, name)
			return if name == "GuiService"
				then gui
				else {
					PreloadAsync = function(_, list)
						preloaded += #list
					end,
				}
		end,
	},
}
local function load(name)
	return luau.load(fs.readFile(`{name}.luau`), { debugName = name, environment = env })()
end
local function read(path)
	return serde.decode("json", fs.readFile(path))
end

local Plan = load("EffectPlan")
modules.EffectPlan = Plan
local Player = load("EffectPlayer")

-- EffectPlan, by the cases the browser's core is tested with too

local cases = read("effect-cases.json")
for index, case in cases.plays do
	local played = Plan.layers({ layers = cases.layers }, case.options)
	local names = {}
	for _, one in played do
		table.insert(names, `{one.layer.name} {one.count}`)
	end
	local got = table.concat(names, ", ")
	test(`layers of case {index}`, got == table.concat(case.played, ", "), got)
	local last = Plan.endOf(played)
	test(`end of case {index}`, math.abs(last - case["end"]) < 1e-9, last)
end
local gate = Plan.flashGate()
for index, time in cases.gate.times do
	local allowed = gate(time)
	test(`flash at {time}`, allowed == cases.gate.allowed[index], allowed)
end

test("right on the screen is a quarter turn clockwise", Plan.turnTo(1, 0) == 90, Plan.turnTo(1, 0))
test("up on the screen is no turn", Plan.turnTo(0, 1) == 0, Plan.turnTo(0, 1))
test("a blow straight at the camera has no turn", Plan.turnTo(0.01, -0.01) == 0, "a turn")
local forward, up = Plan.aim({ direction = "back", lift = 90 })
test("lift turns the way upward", math.abs(forward) < 1e-9 and up == 1, `{forward} {up}`)

-- EffectPlayer

local effects = {}
for _, name in { "hit", "slash", "explosion", "pickup", "dust" } do
	effects[name] = read(`../examples/{name}.json`)
end
local ids = {}
for _, name in { "dot", "ring", "streak", "spark", "slash", "smoke" } do
	ids[name] = `rbxassetid://{name}`
end

local function countOf(name)
	local sum = 0
	for _, one in emitted do
		if one.name == name then
			sum += one.count
		end
	end
	return sum
end
local function fresh()
	emitted, waiting = {}, {}
	gui.ReducedMotionEnabled = false
	return Player.new(ids)
end

local player = fresh()
for name, effect in effects do
	local played = player:play(effect, CFrame.new(1, 2, 3))
	test(`{name} plays with real property types`, played, played)
end
pass(5)
test("nothing waits after the last effect", jobs() == 0, jobs())
player:destroy()
test("destroy leaves no instance", #terrain:GetChildren() == 0, #terrain:GetChildren())

player = fresh()
player:preload({ effects.hit })
test("preload hands over the emitters", preloaded == 3, preloaded)
for _ = 1, 30 do
	player:play(effects.hit, CFrame.new())
	pass(1)
end
test("thirty hits share the copies", #terrain:GetChildren() == 3, #terrain:GetChildren())
test("every hit emits its star", countOf("star") == 30, countOf("star"))

local accepted = 0
for _ = 1, 20 do
	accepted += if player:play(effects.hit, CFrame.new()) then 1 else 0
end
test("twenty at once stop at eight", accepted == 8, accepted)
player:destroy()
test("destroy stops what waits", jobs() == 0, jobs())
test("destroy also removes copies in use", #terrain:GetChildren() == 0, #terrain:GetChildren())

player = fresh()
for _ = 1, 10 do
	player:play(effects.explosion, CFrame.new())
	pass(0.1)
end
test("ten explosions in a second flash three times", countOf("flash") <= 3, countOf("flash"))
test("and the first of them did flash", countOf("flash") >= 1, countOf("flash"))
player:destroy()

player = fresh()
local late = table.clone(effects.explosion)
late.layers = table.clone(late.layers)
for index, layer in late.layers do
	if layer.flash then
		late.layers[index] = table.clone(layer)
		late.layers[index].at = 0.3
	end
end
for index = 0, 29 do
	player:play(if index % 3 == 0 then late else effects.explosion, CFrame.new())
	pass(0.1)
end
local most = 0
for _, first in emitted do
	local near = 0
	for _, one in emitted do
		if one.name == "flash" and one.at >= first.at and one.at < first.at + 1 then
			near += 1
		end
	end
	most = math.max(most, near)
end
test("late flashes do not slip past the gate", most >= 2 and most <= 3, most)
player:destroy()

player = fresh()
player.flashes = false
player:play(effects.explosion, CFrame.new())
pass(3)
test("the switch turns flashes off", countOf("flash") == 0, countOf("flash"))
test("the fire stays without the flash", countOf("fire") == 8, countOf("fire"))
player:destroy()

player = fresh()
gui.ReducedMotionEnabled = true
player:play(effects.explosion, CFrame.new())
local fire = terrain:FindFirstChild("explosion.fire"):FindFirstChild("fire")
test("reduced motion halves the travel", fire.Speed.Max == 24, fire.Speed)
test("and has no flash", countOf("flash") == 0, countOf("flash"))
pass(3)
gui.ReducedMotionEnabled = false
player:play(effects.explosion, CFrame.new())
test("afterwards the speed is back", fire.Speed.Max == 48, fire.Speed)
player:destroy()

player = fresh()
player.low = true
player:play(effects.explosion, CFrame.new())
pass(3)
test("weak devices get fewer", countOf("smoke") == 3, countOf("smoke"))
player:destroy()

player = fresh()
player:play(effects.slash, CFrame.lookAt(Vector3.zero, Vector3.new(1, 0, 0)))
local blade = terrain:FindFirstChild("slash.blade"):FindFirstChild("blade")
test("a slash to the right turns by 90", math.abs(blade.Rotation.Min - 90) < 1e-3, blade.Rotation)
test("its sheet plays once", blade.FlipbookMode.Name == "OneShot", blade.FlipbookMode)
player:destroy()

player = fresh()
local explosion = effects.explosion
player:play(explosion, CFrame.lookAt(Vector3.zero, Vector3.new(1, 0, 0)))
local function emitterOf(name)
	return terrain:FindFirstChild(`explosion.{name}`):FindFirstChild(name)
end
local smoke, flash = emitterOf("smoke"), emitterOf("flash")
test(
	"added light is added, smoke is not",
	flash.LightEmission == 1 and smoke.LightEmission == 0,
	""
)
test("only smoke takes the light", smoke.LightInfluence == 1 and flash.LightInfluence == 0, "")
local clear = smoke.Transparency.Keypoints
test("a solid start is not transparent", math.abs(clear[1].Value - 0.1) < 1e-6, clear[1].Value)
test("and the end is", clear[#clear].Value == 1, clear[#clear].Value)
test("later layers lie on top", flash.ZOffset > smoke.ZOffset, flash.ZOffset)
test("gravity pulls down", emitterOf("debris").Acceleration.Y == -50, "")
player:destroy()

player = fresh()
player:play(effects.dust, CFrame.lookAt(Vector3.zero, Vector3.new(1, 0, 0)))
local way = terrain:FindFirstChild("dust.skirt").CFrame.UpVector
test("dust flies back from a step to the right", way.X < -0.99 and way.Y > 0, way)
player:destroy()

player = fresh()
local stream = table.clone(effects.dust)
stream.layers = { table.clone(effects.dust.layers[1]) }
stream.layers[1].over = 0.5
player:play(stream, CFrame.new())
local skirt = terrain:FindFirstChild("dust.skirt"):FindFirstChild("skirt")
test("a stream switches the emitter on", skirt.Enabled and skirt.Rate == 8, skirt.Rate)
pass(0.6)
test("and off again", not skirt.Enabled, skirt.Enabled)
player:destroy()

stream.layers[1].over = 0
player = fresh()
player:play(stream, CFrame.new())
test("over 0 is a burst", countOf(stream.layers[1].name) == stream.layers[1].count, "nothing")
player:destroy()

player = Player.new({ spark = "rbxassetid://1" }) -- the third layer of the hit has no picture
local worked, problem = pcall(player.play, player, effects.hit, CFrame.new())
test("a fault leaves nothing in the game", #terrain:GetChildren() == 0, #terrain:GetChildren())
test(
	"a missing picture is named",
	not worked and string.find(tostring(problem), "streak") ~= nil,
	problem
)

if failed > 0 then
	print(`{failed} failed`)
	process.exit(1)
end
print("all passed")
