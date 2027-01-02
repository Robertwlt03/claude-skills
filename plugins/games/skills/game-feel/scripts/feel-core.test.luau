--!nocheck
-- Checks FeelCore.luau with the cases of the JavaScript version, then runs the Roblox modules of
-- references/roblox.md and cutscenes-roblox.md with stand-ins for the services. Nothing here proves
-- the look in Studio.
--
-- Start:  lune run feel-core.test.luau   (from this folder; exit 1 when a test fails)
-- Needs:  Lune 0.11 or later. Reads the files beside it and the two references, writes nothing.

local fs = require("@lune/fs")
local luau = require("@lune/luau")
local process = require("@lune/process")
local roblox = require("@lune/roblox")
local serde = require("@lune/serde")

local failed, count = 0, 0
local function test(name, good, got)
    count += 1
    if not good then
        failed += 1
    end
    print(`{if good then "ok  " else "FAIL"} {name}{if good then "" else ` (got {got})`}`)
end

local function pascal(name)
    return string.upper(string.sub(name, 1, 1)) .. string.sub(name, 2)
end

-- The shared cases use the names of the JavaScript version: options and answers with capitals here.
local function renamed(value)
    if type(value) ~= "table" then
        return value
    end
    local result = {}
    for key, inner in value do
        result[if type(key) == "string" then pascal(key) else key] = renamed(inner)
    end
    return result
end

local function near(got, want)
    if type(want) == "table" then
        for key, inner in want do
            if type(got) ~= "table" or not near(got[key], inner) then
                return false
            end
        end
        return true
    elseif type(want) == "number" then
        return type(got) == "number" and math.abs(got - want) < 1e-6
    end
    return got == want
end

local Core = luau.load(fs.readFile("FeelCore.luau"), { debugName = "FeelCore" })()
local cases = serde.decode("json", fs.readFile("feel-cases.json"))

-- A scene that writes down what its cleanup did; "broken" and "again" are steps that misbehave.
local function loggedScene(options)
    local log = {}
    options.Finish = function(reason)
        table.insert(log, `finish:{reason}`)
    end
    local scene = Core.Scene(options)
    local function breaks()
        error("broken")
    end
    return {
        End = scene.End,
        Change = function(name)
            scene.Undo(function()
                if name == "broken" then
                    breaks()
                elseif name == "again" then
                    scene.End("finished")
                end
                table.insert(log, name)
            end)
        end,
        Log = function()
            return table.concat(log, " ")
        end,
        Step = function(now, time)
            return scene.Step(now, time, function() end)
        end,
        StepBroken = function(now, time)
            return scene.Step(now, time, breaks)
        end,
        Problems = function()
            return #scene.Errors
        end,
    }
end

local function runSteps(case)
    local make = if case.make == "scene" then loggedScene else Core[pascal(case.make)]
    local part = make(renamed(case.options))
    for _, step in case.steps do
        local want = renamed(step[#step])
        local got = part[pascal(step[1])](table.unpack(step, 2, #step - 1))
        if not near(if got == nil then "nothing" else got, want) then
            return false, `{step[1]} {step[2]}: {got}`
        end
    end
    return true
end
for _, case in cases.parts do
    test(case.name, runSteps(case))
end

for _, case in cases.formulas do
    local got = Core[pascal(case.call)](table.unpack(renamed(case.args)))
    test(`{case.call} {serde.encode("json", case.args)}`, near(got, renamed(case.want)), got)
end

-- Walks off a ledge or lands `frames` frames apart from the press; returns how often it jumped.
local function jumpsWith(part, seconds, rate, frames)
    local jump = Core.Jump({ [pascal(part)] = seconds })
    local from, now, jumps = 20, 0, 0
    local pressAt = if part == "coyote" then from + frames else from
    for frame = 0, from + frames + 20 do
        local grounded = frame >= from + frames
        if part == "coyote" then
            grounded = frame <= from
        end
        if frame == pressAt then
            jump.Press(now)
        end
        if jump.Update(now, grounded) == "jump" then
            jumps += 1
        end
        now += 1 / rate
    end
    return jumps
end
for _, window in cases.windows do
    for _, rate in cases.frameRates do
        local last = math.floor(window.seconds * rate + 1e-6)
        local inside = jumpsWith(window.part, window.seconds, rate, last)
        local outside = jumpsWith(window.part, window.seconds, rate, last + 1)
        local name = `{window.name} {window.seconds} s at {rate} frames a second`
        test(`{name}, just inside`, inside == 1, inside)
        test(`{name}, just outside`, outside == 0, outside)
    end
end

for _, rate in cases.frameRates do
    local followed = 0
    local numbers = Core.JumpNumbers(5, 0.5)
    local arc = { 0, numbers.Speed }
    for _ = 1, rate do
        followed = Core.Smooth(followed, 8, 0.1, 1 / rate)
        arc = Core.Fall(arc[1], arc[2], numbers, 1 / rate)
    end
    test(`smooth at {rate} frames a second`, near(followed, 8 - 8 / 1024), followed)
    test(`the jump lands after its time at {rate}`, near(arc[1], 0), arc[1])
end

do
    local path = Core.Path({ Points = { { 0, 0, 0 }, { 10, 0, 0 }, { 12, 0, 8 }, { 40, 5, 8 } } })
    local least, most, last = math.huge, 0, path.At(0)
    for i = 1, 400 do
        local here = path.At(i / 400)
        local step =
            math.sqrt((here[1] - last[1]) ^ 2 + (here[2] - last[2]) ^ 2 + (here[3] - last[3]) ^ 2)
        least, most, last = math.min(least, step), math.max(most, step), here
    end
    test("a curved path keeps its speed", most / least < 1.02, most / least)
end

-- The modules written out in roblox.md and cutscenes-roblox.md, by the path in their first line.
local blocks = {}
local written = fs.readFile("../references/roblox.md")
    .. fs.readFile("../references/cutscenes-roblox.md")
for block in string.gmatch(written, "```lua\n(.-)\n```") do
    local name = string.match(block, "^%-%- [^\n]-/?([%w]+)[%.%w]*\n")
    if name then
        blocks[name] = block
    end
end

-- A small stand-in for the running game. `world.now` is its clock.
local function makeWorld()
    local world = { now = 100, steps = {}, beats = {}, jumpAsked = {}, made = {}, lines = {} }
    world.warnings = {}
    local function signal(list)
        return {
            Connect = function(_, callback)
                table.insert(list, callback)
                return {
                    Disconnect = function()
                        table.remove(list, table.find(list, callback))
                    end,
                }
            end,
        }
    end
    world.camera = { CFrame = roblox.CFrame.new(), CameraType = "Custom", FieldOfView = 70 }
    world.deaths = {}
    world.services = {
        GuiService = { ReducedMotionEnabled = false },
        VRService = { VREnabled = false },
        HttpService = {
            JSONEncode = function(_, value)
                return serde.encode("json", value)
            end,
        },
        RunService = {
            BindToRenderStep = function(_, name, priority, callback)
                table.insert(world.steps, { name = name, at = priority, run = callback })
            end,
            UnbindFromRenderStep = function(_, name)
                for index = #world.steps, 1, -1 do
                    if world.steps[index].name == name then
                        table.remove(world.steps, index)
                    end
                end
            end,
            Heartbeat = signal(world.beats),
        },
        TweenService = {
            Create = function()
                local done = { Once = function() end }
                return { Completed = done, Play = function() end }
            end,
        },
        UserInputService = { JumpRequest = signal(world.jumpAsked) },
        ReplicatedStorage = { Feel = "Feel", FeelCore = "FeelCore" },
    }
    world.states = {}
    world.humanoid = { state = "Running", jumps = 0, StateChanged = signal(world.states) }
    world.humanoid.Died = signal(world.deaths)
    local character = {
        FindFirstChildOfClass = function()
            return world.humanoid
        end,
    }
    world.services.Players = { LocalPlayer = { Character = character } }
    function world.humanoid:GetState()
        return self.state
    end
    function world.humanoid:ChangeState(state)
        self.jumps += if state == "Jumping" then 1 else 0
        world.become(state)
    end
    function world.become(state)
        local old = world.humanoid.state
        world.humanoid.state = state
        for _, callback in world.states do
            callback(old, state)
        end
    end
    return world
end

local function loadInto(world)
    local loaded = { FeelCore = Core }
    local states = { "Running", "RunningNoPhysics", "Landed", "Jumping", "Freefall" }
    local enum = {
        RenderPriority = { Camera = { Value = 200 }, Last = { Value = 2000 } },
        HumanoidStateType = {},
        CameraType = { Scriptable = "Scriptable", Custom = "Custom" },
    }
    for _, state in states do
        enum.HumanoidStateType[state] = state
    end
    local env = {
        CFrame = roblox.CFrame,
        Color3 = roblox.Color3,
        Vector3 = roblox.Vector3,
        Enum = enum,
        Instance = {
            new = function(kind)
                local made = { ClassName = kind }
                table.insert(world.made, made)
                return made
            end,
        },
        TweenInfo = { new = function() end },
        game = {
            GetService = function(_, name)
                return world.services[name]
            end,
        },
        os = {
            clock = function()
                return world.now
            end,
        },
        print = function(text)
            table.insert(world.lines, text)
        end,
        warn = function(text)
            table.insert(world.warnings, text)
        end,
        script = {
            Parent = {
                Scene = "Scene",
                WaitForChild = function()
                    return world.humanoid
                end,
            },
        },
        workspace = {
            CurrentCamera = world.camera,
            GetServerTimeNow = function()
                return world.now + 5000
            end,
        },
    }
    local function load(name)
        if not loaded[name] then
            local source = blocks[name] or fs.readFile(`{name}.luau`)
            loaded[name] = luau.load(source, { debugName = name, environment = env })() or true
        end
        return loaded[name]
    end
    env.require = load
    return load
end

local function newGame()
    local world = makeWorld()
    return world, loadInto(world)
end

local function runFrames(world, seconds, each)
    for _ = 1, math.round(seconds * 60) do
        world.now += 1 / 60
        table.sort(world.steps, function(a, b)
            return a.at < b.at
        end)
        for _, step in table.clone(world.steps) do
            step.run(1 / 60)
        end
        for _, beat in world.beats do
            beat()
        end
        if each then
            each()
        end
    end
end

-- Shakes once at full strength: how many frames moved, and whether the camera came back.
local function shakeOnce(change)
    local world, load = newGame()
    change(load("Feel"), world)
    load("Shake").Add(1)
    local moved = 0
    runFrames(world, 2, function()
        if world.camera.CFrame ~= roblox.CFrame.new() then
            moved += 1
        end
    end)
    return moved, world.camera.CFrame == roblox.CFrame.new()
end
local moved, back = shakeOnce(function() end)
test("the shake moves the camera", moved > 30, moved)
test("and gives it back exactly", back)
local silent = {
    ["Reduce Motion"] = function(_, world)
        world.services.GuiService.ReducedMotionEnabled = true
    end,
    ["the game's own reducedMotion"] = function(Feel)
        Feel.Settings.reducedMotion = true
    end,
    ["a headset"] = function(_, world)
        world.services.VRService.VREnabled = true
    end,
    ["the shake switch"] = function(Feel)
        Feel.Settings.shake = false
    end,
}
for name, change in silent do
    moved = shakeOnce(change)
    test(`no shake with {name}`, moved == 0, moved)
end

local function flashesInTenHits(allowed)
    local world, load = newGame()
    load("Feel").Settings.flashes = allowed
    local flash = load("Flash")
    for _ = 1, 10 do
        flash({})
        world.now += 0.1
    end
    return #world.made
end
test("ten hits in a second flash three times", flashesInTenHits(true) == 3, flashesInTenHits(true))
test("no flash with the switch off", flashesInTenHits(false) == 0)

local function fighter()
    local track = { Speed = 1.5 }
    function track:AdjustSpeed(speed)
        self.Speed = speed
    end
    local animator = {
        GetPlayingAnimationTracks = function()
            return { track }
        end,
    }
    local humanoid = { Parent = true }
    function humanoid:FindFirstChildOfClass()
        return animator
    end
    return humanoid, track
end

-- Hits every `gap` seconds; returns the longest freeze in seconds and the speed at the end.
local function hitEvery(gap, hits, allowed)
    local world, load = newGame()
    load("Feel").Settings.hitStop = allowed
    local hitStop = load("HitStop")
    local humanoid, track = fighter()
    local still, longest = 0, 0
    local function watch()
        still = if track.Speed == 0 then still + 1 / 60 else 0
        longest = math.max(longest, still)
    end
    for _ = 1, hits do
        hitStop(0.08, humanoid, humanoid)
        runFrames(world, gap, watch)
    end
    runFrames(world, 0.5, watch)
    return longest, track.Speed
end
local longest, speed = hitEvery(0.05, 2, true)
test("two hits 50 ms apart freeze longer than one", longest > 0.1 and longest < 0.16, longest)
test("and the old speed comes back", speed == 1.5, speed)
longest, speed = hitEvery(0.05, 40, true)
test("a chain of hits ends at the limit", longest > 0.2 and longest < 0.27, longest)
test("and the old speed comes back after the chain", speed == 1.5, speed)
test("no hit stop with the switch off", hitEvery(0.05, 2, false) == 0)

-- Plays "state" changes and presses at their times; returns how often the script itself jumped.
local function jumpHelp(story)
    local world, load = newGame()
    load("JumpHelp")
    for _, line in story do
        runFrames(world, line[1])
        if line[2] == "press" then
            for _, callback in world.jumpAsked do
                callback()
            end
        else
            world.become(line[2])
        end
    end
    runFrames(world, 0.5)
    return world.humanoid.jumps
end
local function jumpsIn(name, want, story)
    local got = jumpHelp(story)
    test(name, got == want, got)
end
jumpsIn("coyote time in Roblox", 1, { { 0.2, "Freefall" }, { 0.05, "press" } })
jumpsIn("too late after the ledge", 0, { { 0.2, "Freefall" }, { 0.2, "press" } })
jumpsIn(
    "a press before landing",
    1,
    { { 0.2, "Jumping" }, { 0.1, "Freefall" }, { 0.5, "press" }, { 0.05, "Landed" } }
)
jumpsIn(
    "a press long before landing",
    0,
    { { 0.2, "Jumping" }, { 0.1, "Freefall" }, { 0.5, "press" }, { 0.3, "Landed" } }
)
jumpsIn(
    "no second jump right after the first",
    0,
    { { 0.2, "Jumping" }, { 0.02, "Freefall" }, { 0.02, "press" } }
)

-- Starts a scene of two shots, half a second ahead, and returns everything a test looks at.
local SHOTS = {
    {
        Name = "wide",
        Seconds = 2,
        Points = { { 0, 10, 40 }, { 0, 10, 20 } },
        LookAt = roblox.Vector3.new(0, 5, 0),
        Lens = 50,
    },
    {
        Name = "near",
        Seconds = 1,
        Points = { { 9, 6, 9 } },
        LookAt = roblox.Vector3.new(0, 5, 0),
        Lens = 30,
    },
}
local function startScene(change, start)
    local world, load = newGame()
    if change then
        change(load("Feel"), world)
    end
    world.load = load
    local ends = {}
    local function finish(reason)
        table.insert(ends, reason)
    end
    local play = load("Scene").Play
    local scene = play(SHOTS, world.now + 5000 + (start or 0.5), finish)
    return world, scene, ends, play
end
local function isHome(world)
    local camera = world.camera
    local same = camera.CFrame == roblox.CFrame.new()
    return same and camera.CameraType == "Custom" and camera.FieldOfView == 70 and #world.steps == 2
end
do
    local world, _, ends = startScene()
    runFrames(world, 0.4)
    test("before its start the scene leaves the camera alone", world.camera.CameraType == "Custom")
    runFrames(world, 1)
    local camera = world.camera
    test("then it takes the camera", camera.CameraType == "Scriptable" and camera.FieldOfView == 50)
    test("and carries Focus along", camera.Focus.Position == SHOTS[1].LookAt)
    runFrames(world, 2.2)
    test("the scene ends by itself", ends[1] == "finished" and #ends == 1, ends[1])
    local moving = camera.CFrame ~= roblox.CFrame.new()
    test(
        "the way back is a blend under the game's camera",
        moving and camera.CameraType == "Custom"
    )
    runFrames(world, 0.5)
    test("and leaves nothing behind", isHome(world) and #world.deaths == 0)
end
do
    local world, scene, ends, play = startScene()
    runFrames(world, 1)
    for _, callback in table.clone(world.deaths) do
        callback()
    end
    test("a death ends the scene at once, without a blend", isHome(world) and ends[1] == "died")
    test("a skip after that changes nothing", not scene.End("skipped") and #ends == 1)
    play(SHOTS, world.now + 5000, function() end)
    runFrames(world, 0.5)
    local second = play(SHOTS, world.now + 5000, function() end)
    runFrames(world, 0.5)
    second.End("skipped")
    runFrames(world, 0.1)
    play(SHOTS, world.now + 5000, function() end).End("died")
    runFrames(world, 0.5)
    test("scenes that replace each other, and a blend, leave nothing behind", isHome(world))
end
do
    -- Every frame of a whole scene: outside of its own cuts the camera never jumps.
    local world, _, ends = startScene()
    local last, lens = world.camera.CFrame, 70
    local jumps = {}
    runFrames(world, 4.5, function()
        local camera = world.camera
        if
            (camera.CFrame.Position - last.Position).Magnitude > 2.5
            or math.abs(camera.FieldOfView - lens) > 8
        then
            table.insert(jumps, math.abs(math.round((world.now - 100.5) * 10) / 10))
        end
        last, lens = camera.CFrame, camera.FieldOfView
    end)
    local cuts = table.concat(jumps, " ")
    test("the camera jumps at its two cuts only, not on the way back", cuts == "0 2", cuts)
    test("the whole scene ends at home", isHome(world) and ends[1] == "finished")
end
do
    -- A scene that starts during the way back of another one remembers the game's view.
    local world, scene, _, play = startScene()
    runFrames(world, 1)
    scene.End("skipped")
    runFrames(world, 0.1)
    local second = play(SHOTS, world.now + 5000, function() end)
    runFrames(world, 0.5)
    test("the second scene has the camera", world.camera.CameraType == "Scriptable")
    second.End("died")
    test("and gives back the game's view and lens", isHome(world))
end
do
    local world, scene = startScene()
    local seat = { Parent = {} }
    world.camera.CameraSubject, world.camera.Focus = seat, "focus"
    runFrames(world, 1)
    scene.End("skipped")
    local kept = world.camera.CameraSubject == seat and world.camera.Focus == "focus"
    test("what the camera followed before is kept", kept)
    world, scene = startScene()
    world.camera.CameraSubject = { Parent = nil }
    runFrames(world, 1)
    scene.End("skipped")
    test("a subject that is gone is replaced", world.camera.CameraSubject == world.humanoid)
end
do
    local world, _, ends, play = startScene()
    local bad = { { Name = "bad", Seconds = 1, Points = {}, Lens = 50 } }
    play(bad, world.now + 5000, function(reason)
        table.insert(ends, reason)
        error("end state")
    end)
    runFrames(world, 0.1)
    local failed = ends[2] == "failed"
    test("a broken shot still reaches the end state", failed and isHome(world), ends[2])
    test("and both errors are shown", #world.warnings == 2, #world.warnings)
end
do
    -- The recorder of cutscenes-roblox.md: what it writes for each way out.
    local function record(reason, change)
        local world, scene = startScene(change)
        local trace = world.load("FeelTrace").new({ without = { "flash", "lights" } })
        world.load("SceneTrace")(scene, trace, { Position = SHOTS[1].LookAt }, function()
            return { door = "open" }
        end)
        runFrames(world, 1)
        scene.End(reason)
        runFrames(world, 1)
        local cuts, ended, frames = 0, 0, {}
        for i = 2, #world.lines do
            local frame = serde.decode("json", string.sub(world.lines[i], 6))
            cuts += if frame.cut then 1 else 0
            ended += if frame.ended == reason then 1 else 0
            table.insert(frames, frame)
        end
        return cuts, ended, frames
    end
    local cuts, ended, frames = record("skipped")
    test("the recorder writes a skip with its blend", cuts == 1 and ended == 1, cuts)
    local last = frames[#frames]
    local whole = #last.cam == 3 and #last.look == 3 and last.lens == 70
    test("and every field the checker needs", whole)
    test("with the subject only during the scene", not last.subject and #frames[50].subject == 3)
    test("a death is a cut back", (record("died")) == 2)
    test("so is a skip with Reduce Motion", (record("skipped", silent["Reduce Motion"])) == 2)
end
do
    local world, _, ends = startScene(nil, -2)
    test("too late to join: only the end state", ends[1] == "late" and isHome(world), ends[1])
    world, _, ends = startScene(silent["a headset"])
    test("no scene in a headset", ends[1] == "skipped" and isHome(world), ends[1])
    local scene
    world, scene = startScene(silent["Reduce Motion"])
    runFrames(world, 0.6)
    local first = world.camera.CFrame
    runFrames(world, 1)
    test("with Reduce Motion the shot stands still", world.camera.CFrame == first)
    scene.End("skipped")
    test("and the way back is a cut", isHome(world))
end

do
    local world, load = newGame()
    local trace = load("FeelTrace").new({ reducedMotion = false })
    trace.Press("attack")
    trace.Frame(1, { speed = 1 })
    trace.Frame(2, { speed = 0 })
    local first = serde.decode("json", string.sub(world.lines[1], 6))
    local second = serde.decode("json", string.sub(world.lines[2], 6))
    local third = serde.decode("json", string.sub(world.lines[3], 6))
    test("the recorder writes its header", first.feel == 1 and first.reducedMotion == false)
    test("and the frame with its press", second.press[1] == "attack" and second.speed == 1)
    test("and starts the next frame empty", third.press == nil and third.t == 2)
end

print(if failed == 0 then `all {count} tests passed` else `{failed} of {count} tests failed`)
process.exit(if failed == 0 then 0 else 1)
