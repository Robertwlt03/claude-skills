--!strict
-- The small parts of game feel that are easy to get wrong, without an engine: hit stop with a
-- limit, screen shake, the flash gate, jump help, mercy time, movement and camera formulas, and the
-- parts of a cutscene: path, easing, cut list, late start and one cleanup for every way out.
--
-- Start:  not started alone; copy it to ReplicatedStorage/FeelCore and require it on the client.
-- Needs:  nothing. Reads and writes nothing. feel-core.mjs is the same code for browser games.
--
-- `now` is a clock in seconds that you pass in. Two clocks matter:
--   real clock   stands still only while the game is paused: Freeze, FlashGate
--   game clock   also stands still during hit stop: Jump, Mercy. A press made during the freeze
--                then still counts after it. Where only animations freeze, one clock is enough.
-- A scene has a third clock: seconds since its start, the same for camera, sound and subtitles.

local TINY = 1e-6 -- a clock built from added frames is off by a hair

export type Freeze = {
    Active: (now: number) -> boolean,
    Hit: (now: number, seconds: number) -> boolean,
    Release: () -> (),
}
export type Trauma = { Add: (amount: number) -> (), Step: (dt: number) -> number }
export type FlashGate = { Allow: (now: number) -> boolean }
export type JumpAnswer = "jump" | "expired" | "none"
export type Jump = {
    Jumped: (now: number) -> (),
    Press: (now: number) -> (),
    Update: (now: number, grounded: boolean) -> JumpAnswer,
}
export type Mercy = { Active: (now: number) -> boolean, Hit: (now: number) -> boolean }
export type FreezeOptions = { Max: number?, Rest: number? }
export type TraumaOptions = { Decay: number? }
export type FlashGateOptions = { Gap: number?, Same: number? }
export type JumpOptions = { Coyote: number?, Buffer: number?, Settle: number? }
export type MercyOptions = { Seconds: number? }
export type Rates = { Start: number, Stop: number, Turn: number }
export type Gravity = { Gravity: number, FallFactor: number?, MaxFall: number? }
export type Point = { number }
export type PathOptions = { Points: { Point }, Pieces: number? }
export type Path = { Length: number, At: (share: number) -> Point }
export type Shot = { Name: string, Seconds: number }
export type CutsOptions = { Shots: { Shot }, Still: boolean? }
export type Picture = { Name: string, Share: number, Cut: boolean }
export type Cuts = { Seconds: number, At: (time: number) -> Picture }
export type Join = { Wait: number, Time: number, Play: boolean }
export type SceneOptions = { Seconds: number, Spare: number?, Finish: (reason: string) -> () }
export type Scene = {
    Errors: { string },
    Reason: () -> string,
    Undo: (task: () -> ()) -> (),
    End: (why: string) -> boolean,
    Step: (now: number, time: number, draw: (time: number) -> ()) -> boolean,
}

local FeelCore = {}

-- Hit stop. Overlapping hits make it longer, but never longer than `Max` in one go. Hit returns
-- whether the hit froze anything; right after a freeze the game runs for `Rest`.
function FeelCore.Freeze(options: FreezeOptions?): Freeze
    local given: FreezeOptions = options or {}
    local max, rest = given.Max or 0.25, given.Rest or 0.1
    local start, stop = -math.huge, -math.huge
    local function active(now: number): boolean
        return now < stop - TINY
    end
    return {
        Active = active,
        Hit = function(now, seconds)
            if not active(now) then
                if now < stop + rest - TINY then
                    return false
                end
                start = now
            end
            stop = math.min(start + max, math.max(stop, now + seconds))
            return true
        end,
        Release = function()
            stop = -math.huge
        end,
    }
end

-- Shake strength: events add, time takes away, the result is squared so that it fades softly.
-- Call Step once a frame with the seconds since the last one; it returns the shake from 0 to 1.
function FeelCore.Trauma(options: TraumaOptions?): Trauma
    local given: TraumaOptions = options or {}
    local decay = given.Decay or 1
    local trauma = 0
    return {
        Add = function(amount)
            trauma = math.min(1, trauma + amount)
        end,
        Step = function(dt)
            trauma = math.max(0, trauma - decay * dt)
            return trauma * trauma
        end,
    }
end

-- One gate for the whole screen: at most three flashes in any second. True starts a flash; hits
-- within `Same` seconds light up together as one flash.
function FeelCore.FlashGate(options: FlashGateOptions?): FlashGate
    local given: FlashGateOptions = options or {}
    local gap, same = given.Gap or 0.34, given.Same or 0.03
    local last = -math.huge
    return {
        Allow = function(now)
            if now - last <= same + TINY then
                return true
            elseif now - last < gap - TINY then
                return false
            end
            last = now
            return true
        end,
    }
end

-- Coyote time and jump buffer in one, so that one press can never jump twice.
-- Jumped: call it when other code made the character jump. Press: on the press only, never while
-- the button is held. Update: once a frame; "expired" means the press came to nothing.
function FeelCore.Jump(options: JumpOptions?): Jump
    local given: JumpOptions = options or {}
    local coyote, buffer = given.Coyote or 0.1, given.Buffer or 0.1
    local settle = given.Settle or 0.1
    local groundAt, pressAt = -math.huge, -math.huge
    local jumpAt = -math.huge -- above -math.huge until the feet have left the ground

    local function jumped(now: number)
        groundAt, pressAt, jumpAt = -math.huge, -math.huge, now
    end
    -- The ground check often still says yes for some frames after the take-off. It counts again
    -- once the feet were in the air, or after `Settle`, when something held the character down.
    local function feel(now: number, grounded: boolean)
        if not grounded or now - jumpAt > settle then
            jumpAt = -math.huge
        end
        if grounded and jumpAt == -math.huge then
            groundAt = now
        end
    end
    return {
        Jumped = jumped,
        Press = function(now)
            pressAt = now
        end,
        Update = function(now, grounded): JumpAnswer
            feel(now, grounded)
            if pressAt == -math.huge then
                return "none"
            elseif now - pressAt > buffer + TINY then
                pressAt = -math.huge
                return "expired"
            elseif pressAt - groundAt > coyote + TINY then -- below 0: landed after the press
                return "none"
            end
            jumped(now)
            return "jump"
        end,
    }
end

-- Mercy time: after one hit, further hits do nothing for a while. Hit returns whether it counts.
function FeelCore.Mercy(options: MercyOptions?): Mercy
    local given: MercyOptions = options or {}
    local seconds = given.Seconds or 1
    local last = -math.huge
    local function active(now: number): boolean
        return now - last < seconds - TINY
    end
    return {
        Active = active,
        Hit = function(now)
            if active(now) then
                return false
            end
            last = now
            return true
        end,
    }
end

-- Moves a value toward a target by at most `change`, and never past it.
function FeelCore.Approach(value: number, target: number, change: number): number
    if value < target then
        return math.min(value + change, target)
    end
    return math.max(value - change, target)
end

-- The speed after one frame. `wish` is the speed the stick asks for, with its sign.
function FeelCore.Accelerate(speed: number, wish: number, rates: Rates, dt: number): number
    local rate = rates.Start
    if speed * wish < 0 then
        rate = rates.Turn
    elseif math.abs(wish) < math.abs(speed) then
        rate = rates.Stop
    end
    return FeelCore.Approach(speed, wish, rate * dt)
end

-- Gravity and take-off speed for a jump of this height that takes this long to its top.
function FeelCore.JumpNumbers(height: number, seconds: number): { Gravity: number, Speed: number }
    return { Gravity = 2 * height / (seconds * seconds), Speed = 2 * height / seconds }
end

-- One frame of rising or falling: returns { height, upward speed }. Same arc at any frame rate.
function FeelCore.Fall(height: number, speed: number, with: Gravity, dt: number): { number }
    local pull = if speed > 0 then with.Gravity else with.Gravity * (with.FallFactor or 1)
    local next = math.max(speed - pull * dt, -(with.MaxFall or math.huge))
    return { height + (speed + next) / 2 * dt, next }
end

-- Follows a target; after `halfLife` seconds half of the way is left, at any frame rate.
function FeelCore.Smooth(value: number, target: number, halfLife: number, dt: number): number
    return target + (value - target) * 2 ^ (-dt / halfLife)
end

-- Round stick dead zone: 0 inside `inner`, 1 from `outer` on, and even in between.
function FeelCore.DeadZone(x: number, y: number, inner: number?, outer: number?): { number }
    local from, to = inner or 0.2, outer or 0.95
    local length = math.sqrt(x * x + y * y)
    if length <= from then
        return { 0, 0 }
    end
    local scale = math.min(1, (length - from) / (to - from)) / length
    return { x * scale, y * scale }
end

-- The camera stands still while the target is within `half` of it, then follows at the edge.
function FeelCore.CameraWindow(camera: number, target: number, half: number): number
    return math.min(target + half, math.max(target - half, camera))
end

local function distance(a: Point, b: Point): number
    local sum = 0
    for axis, value in a do
        sum += (value - b[axis]) ^ 2
    end
    return math.sqrt(sum)
end

-- Starts and ends at rest; in the middle 1.5 times the mean speed. Share and answer: 0 to 1.
function FeelCore.Ease(share: number): number
    local s = math.clamp(share, 0, 1)
    return s * s * (3 - 2 * s)
end

-- `a` at the time `from`, `b` at the time `to`: the point at the time `u`.
local function mix(a: Point, b: Point, from: number, to: number, u: number): Point
    local result = {}
    for axis, value in a do
        result[axis] = value + (b[axis] - value) * (u - from) / (to - from)
    end
    return result
end

-- A smooth curve between points i + 1 and i + 2. `knots` holds the times of the points, spaced by
-- the root of each distance, which keeps uneven points from making loops.
local function between(points: { Point }, knots: { number }, i: number, u: number): Point
    local ka, kb, kc, kd = knots[i], knots[i + 1], knots[i + 2], knots[i + 3]
    local ab = mix(points[i], points[i + 1], ka, kb, u)
    local bc = mix(points[i + 1], points[i + 2], kb, kc, u)
    local cd = mix(points[i + 2], points[i + 3], kc, kd, u)
    return mix(mix(ab, bc, ka, kc, u), mix(bc, cd, kb, kd, u), kb, kc, u)
end

-- A camera path through points such as { x, y, z }. Equal shares are equal lengths of the way.
function FeelCore.Path(options: PathOptions): Path
    local pieces = options.Pieces or 50
    local stops: { Point } = {}
    for i, point in options.Points do
        if i == 1 or distance(point, options.Points[i - 1]) > TINY then
            table.insert(stops, point)
        end
    end
    local stretches = #stops - 1
    if stretches < 1 then
        return {
            Length = 0,
            At = function()
                return table.clone(stops[1])
            end,
        }
    end
    -- One more point beyond each end, mirrored, so that the curve has a direction there.
    local all = table.clone(stops)
    table.insert(all, 1, mix(stops[1], stops[2], 0, 1, -1))
    table.insert(all, mix(stops[stretches + 1], stops[stretches], 0, 1, -1))
    local knots = { 0 }
    for i = 2, #all do
        knots[i] = knots[i - 1] + math.sqrt(distance(all[i - 1], all[i]))
    end
    -- `way` counts stretches between stops: 1.5 is the middle of the second one.
    local function curve(way: number): Point
        local i = math.min(math.floor(way), stretches - 1)
        local u = knots[i + 2] + (knots[i + 3] - knots[i + 2]) * (way - i)
        return between(all, knots, i + 1, u)
    end
    local places, lengths = { curve(0) }, { 0 }
    for i = 1, stretches * pieces do
        places[i + 1] = curve(i / pieces)
        lengths[i + 1] = lengths[i] + distance(places[i], places[i + 1])
    end
    local length = lengths[#lengths]
    return {
        Length = length,
        At = function(share)
            local want = math.clamp(share, 0, 1) * length
            local low, high = 1, #lengths
            while high - low > 1 do
                local middle = (low + high) // 2
                if lengths[middle] <= want then
                    low = middle
                else
                    high = middle
                end
            end
            return mix(places[low], places[high], lengths[low], lengths[high], want)
        end,
    }
end

-- The list of shots. At gives the shot at this time, how far it is (0 to 1), and whether the
-- picture cuts to it now. With `Still`, each shot shows only its last picture.
function FeelCore.Cuts(options: CutsOptions): Cuts
    local shots = options.Shots
    local seconds = 0
    for _, shot in shots do
        seconds += shot.Seconds
    end
    local shown = ""
    return {
        Seconds = seconds,
        At = function(time)
            local from, index = 0, 1
            while index < #shots and time >= from + shots[index].Seconds - TINY do
                from += shots[index].Seconds
                index += 1
            end
            local shot = shots[index]
            local cut = shot.Name ~= shown
            shown = shot.Name
            local share = math.clamp((time - from) / shot.Seconds, 0, 1)
            return { Name = shot.Name, Share = if options.Still then 1 else share, Cut = cut }
        end,
    }
end

-- Where someone enters a scene that starts for all at `start`; Play false: show its end only.
function FeelCore.JoinScene(now: number, start: number, seconds: number, least: number?): Join
    local time = math.max(0, now - start)
    local enough = seconds - time >= (least or 1.5)
    return { Wait = math.max(0, start - now), Time = time, Play = time <= TINY or enough }
end

-- Every way a scene can end.
FeelCore.Reasons =
    { "finished", "skipped", "died", "left", "failed", "replaced", "timeout", "late" }

-- One scene with one cleanup, whatever ends it. `Finish(reason)` sets the state of the game.
-- Undo: say how to take a change back, before making it; after the end it runs at once.
-- End: true for the first call only. Step: once a frame, `now` from the real clock, `time` from
-- the scene's; true while it runs. Errors: a step that failed did not stop the others.
function FeelCore.Scene(options: SceneOptions): Scene
    local seconds, spare = options.Seconds, options.Spare or 5
    local undos: { () -> () } = {}
    local errors: { string } = {}
    local reason = ""
    local began: number? = nil

    local function attempt(task: (...any) -> ...any, ...: any): boolean
        local good, problem = pcall(task, ...)
        if not good then
            table.insert(errors, tostring(problem))
        end
        return good
    end
    local function finish(why: string): boolean
        if reason ~= "" then
            return false
        end
        local known = table.find(FeelCore.Reasons, why) ~= nil
        if not known then
            table.insert(errors, `unknown reason "{why}"`)
        end
        reason = if known then why else "failed" -- first: a step that ends again changes nothing
        while #undos > 0 do
            attempt(table.remove(undos) :: () -> ())
        end
        attempt(options.Finish, reason)
        return true
    end
    return {
        Errors = errors,
        Reason = function()
            return reason
        end,
        Undo = function(task)
            if reason == "" then
                table.insert(undos, task)
            else
                attempt(task)
            end
        end,
        End = finish,
        Step = function(now, time, draw)
            if reason ~= "" then
                return false
            end
            local first = began or now
            began = first
            if time >= seconds - TINY then
                finish("finished")
            elseif now - first > seconds + spare then
                finish("timeout")
            elseif not attempt(draw, time) then
                finish("failed")
            end
            return reason == ""
        end,
    }
end

return FeelCore
