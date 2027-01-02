--!strict
-- Walks a route with real key presses during a playtest and says whether the goal was reached.
-- It holds W and taps Space like a player, so walls, ledges and gaps count exactly as they do in
-- the game. It never sets a position.
--
-- Start:  in a playtest, on the client: Walker.walk(goalPosition) or Walker.follow(Walker.body(),
--         route) for a route with jumps. Walker.measure(Walker.body(), direction) runs and jumps
--         on a level floor and prints how high and far it got (references/roblox.md has the calls).
-- Needs:  the default controls (W and Space). For testing only: remove it before you publish.

export type Stop = { Position: Vector3, Jump: boolean? } -- Jump: press Space to get here
export type Body = {
	Feet: () -> Vector3,
	Grounded: () -> boolean,
	Face: (direction: Vector3) -> (),
	Press: (key: string, down: boolean) -> (),
	Clock: () -> number,
	Wait: () -> (),
	Done: (() -> ())?, -- called once at the end, whatever the result
}
export type Options = {
	Arrive: number?, -- how close counts as there, in studs
	Delay: number?, -- seconds between wanting to jump and pressing the key
	Stall: number?, -- seconds without getting closer before it counts as stuck
	Fall: number?, -- studs below the lowest stop before it counts as fallen
	Limit: number?, -- seconds for the whole route
}
export type Result = { Reached: boolean, Text: string, Seconds: number, Stop: number }

export type Jump = { Height: number, Distance: number, Speed: number }

local Walker = {}

local function flat(vector: Vector3): Vector3
	return Vector3.new(vector.X, 0, vector.Z)
end

-- There when close, or when the body has run past the stop on its way.
local function arrived(feet: Vector3, stop: Vector3, from: Vector3, reach: number): boolean
	local way, rest = flat(stop - from), flat(stop - feet)
	local near = rest.Magnitude <= reach or (way:Dot(rest) <= 0 and rest.Magnitude <= 3 * reach)
	return near and math.abs(stop.Y - feet.Y) <= 2
end

function Walker.follow(body: Body, route: { Stop }, options: Options?): Result
	local set: any = options or {}
	local reach, delay, stall = set.Arrive or 1.5, set.Delay or 0.1, set.Stall or 2
	local limit, start = set.Limit or 180, body.Clock()
	local lowest = math.huge
	for _, stop in route do
		lowest = math.min(lowest, stop.Position.Y)
	end

	local index = 1
	local from: Vector3? = nil
	local best, bestAt = math.huge, start
	local jumpAt: number? = if route[1] and route[1].Jump then start + delay else nil
	local spaceDown = false

	local function finish(reached: boolean, text: string): Result
		pcall(body.Press, "Space", false)
		pcall(body.Press, "W", false)
		if body.Done then
			pcall(body.Done)
		end
		return { Reached = reached, Text = text, Seconds = body.Clock() - start, Stop = index }
	end

	local function tick(): Result?
		local feet, now = body.Feet(), body.Clock()
		if not from then
			from = feet
			body.Press("W", true)
		end
		local stop = route[index]
		local rest = flat(stop.Position - feet)
		if feet.Y < lowest - (set.Fall or 15) then
			return finish(false, `fell on the way to stop {index}`)
		end
		if body.Grounded() and arrived(feet, stop.Position, from or feet, reach) then
			if index == #route then
				return finish(true, `reached the goal, {#route} stops`)
			end
			index += 1
			from, best, bestAt = stop.Position, math.huge, now
			jumpAt = if route[index].Jump then now + delay else nil
			return nil
		end
		if rest.Magnitude < best - 0.5 then
			best, bestAt = rest.Magnitude, now
		elseif now - bestAt > stall then
			local where = `{math.round(feet.X)}, {math.round(feet.Y)}, {math.round(feet.Z)}`
			return finish(false, `stuck at {where}, {math.round(rest.Magnitude)} studs before stop {index}`)
		end
		if now - start > limit then
			return finish(false, `not done after {limit} s, at stop {index}`)
		end
		if rest.Magnitude > 0.1 then
			body.Face(rest.Unit)
		end
		if spaceDown then
			spaceDown = false
			body.Press("Space", false)
		elseif jumpAt and now >= jumpAt and body.Grounded() then
			jumpAt = nil
			spaceDown = true
			body.Press("Space", true)
		end
		return nil
	end

	if #route == 0 then
		return finish(false, "the route has no stops")
	end
	while true do
		local good, result = pcall(tick)
		if not good then
			return finish(false, `the walker broke: {result}`)
		elseif result then
			return result :: Result
		end
		body.Wait()
	end
end

-- A path that ends somewhere else is no path: checks the status and the last point.
function Walker.path(from: Vector3, goal: Vector3, agent: { [string]: any }?): ({ Stop }?, string)
	local path = game:GetService("PathfindingService"):CreatePath(agent)
	local good, problem = pcall(function()
		path:ComputeAsync(from, goal)
	end)
	if not good then
		return nil, `path request failed: {problem}`
	elseif path.Status ~= Enum.PathStatus.Success then
		return nil, `no full path: {path.Status.Name}`
	end
	local route: { Stop } = {}
	for _, point in path:GetWaypoints() do
		local jump = point.Action == Enum.PathWaypointAction.Jump
		table.insert(route, { Position = point.Position, Jump = jump })
	end
	local last = route[#route]
	local short = if last then (last.Position - goal).Magnitude else math.huge
	if short > 4 then
		return nil, `the path ends {math.round(short)} studs before the goal`
	end
	return route, `{#route} points`
end

-- The local player's character, driven through the keyboard. The camera is turned to where it
-- should go, because W means "away from the camera".
function Walker.body(): Body
	local player = game:GetService("Players").LocalPlayer
	local character = player.Character or player.CharacterAdded:Wait()
	local humanoid = character:WaitForChild("Humanoid")
	local root = character:WaitForChild("HumanoidRootPart")
	local input = game:GetService("UserInputService"):CreateVirtualInput()
	local camera = workspace.CurrentCamera
	local cameraBefore: any = nil
	-- R15 counts HipHeight from the ground, R6 from the top of the legs.
	local height = root.Size.Y / 2 + humanoid.HipHeight
	if humanoid.RigType == Enum.HumanoidRigType.R6 then
		height += character:WaitForChild("Left Leg").Size.Y
	end
	return {
		Feet = function()
			return root.Position - Vector3.new(0, height, 0)
		end,
		Grounded = function()
			return humanoid.FloorMaterial ~= Enum.Material.Air
		end,
		Face = function(direction)
			cameraBefore = cameraBefore or camera.CameraType
			camera.CameraType = Enum.CameraType.Scriptable
			local eye = root.Position - direction * 15 + Vector3.new(0, 8, 0)
			camera.CFrame = CFrame.lookAt(eye, root.Position)
		end,
		Press = function(key, down)
			input:SendKey(down, Enum.KeyCode[key], false)
		end,
		Clock = os.clock,
		Wait = function()
			game:GetService("RunService").Heartbeat:Wait()
		end,
		Done = function() -- gives the camera back to the player
			camera.CameraType = cameraBefore or camera.CameraType
			cameraBefore = nil
		end,
	}
end

-- Waits until `done` says so; false when that takes longer than `limit` seconds.
local function waitFor(body: Body, limit: number, done: () -> boolean): boolean
	local start = body.Clock()
	while not done() do
		if body.Clock() - start > limit then
			return false
		end
		body.Wait()
	end
	return true
end

-- One jump at full speed: runs `run` seconds, presses Space and watches the feet until they land.
local function jumpOnce(body: Body, direction: Vector3, run: number): (Jump?, string)
	body.Face(direction)
	body.Press("W", true)
	waitFor(body, run / 2, function()
		return false
	end)
	local from, ranFrom = body.Feet(), body.Clock() -- up to speed: now it counts
	waitFor(body, run / 2, function()
		return false
	end)
	local off = body.Feet()
	local speed = flat(off - from).Magnitude / (body.Clock() - ranFrom)
	if not body.Grounded() then
		return nil, "there is no floor under the run-up"
	end
	body.Press("Space", true)
	local left = waitFor(body, 1, function()
		if body.Grounded() then
			off = body.Feet()
		end
		return not body.Grounded()
	end)
	body.Press("Space", false)
	if not left then
		return nil, "Space did not lift it off the floor"
	end
	local height, last = 0, off
	local landed = waitFor(body, 10, function()
		local feet = body.Feet()
		height = math.max(height, feet.Y - off.Y)
		if feet.Y >= off.Y then
			last = feet -- the last place that is not below the take-off: never too far
		end
		return body.Grounded()
	end)
	if not landed then
		return nil, "it did not land within 10 s"
	elseif math.abs(body.Feet().Y - off.Y) > 0.1 then
		return nil, "it landed on another height: use a longer level floor"
	end
	return { Height = height, Distance = flat(last - off).Magnitude, Speed = speed }, "jumped"
end

-- Jumps `tries` times, there and back, and returns the shortest jump: what every try reached.
-- `direction` needs about 45 studs of level floor without anything above it.
function Walker.measure(body: Body, direction: Vector3, tries: number?): (Jump?, string)
	local worst: Jump = { Height = math.huge, Distance = math.huge, Speed = math.huge }
	local problem: string? = nil
	local way = flat(direction).Unit
	for try = 1, tries or 3 do
		local good, jump, text = pcall(jumpOnce, body, if try % 2 == 1 then way else -way, 1.5)
		problem = if not good then `the walker broke: {jump}` elseif not jump then text else nil
		if problem then
			break
		end
		worst.Height = math.min(worst.Height, (jump :: any).Height)
		worst.Distance = math.min(worst.Distance, (jump :: any).Distance)
		worst.Speed = math.min(worst.Speed, (jump :: any).Speed)
	end
	pcall(body.Press, "Space", false)
	pcall(body.Press, "W", false)
	if body.Done then
		pcall(body.Done)
	end
	if problem then
		print(`NOT MEASURED  {problem}`)
		return nil, problem
	end
	local text = `"jumpHeight": {string.format("%.2f", worst.Height)}, `
		.. `"jumpDistance": {string.format("%.2f", worst.Distance)}`
	print(`MEASURED  {text}; it ran {string.format("%.2f", worst.Speed)} studs per second`)
	return worst, text
end

function Walker.walk(goal: Vector3, options: Options?, agent: { [string]: any }?): Result
	local body = Walker.body()
	local route, text = Walker.path(body.Feet(), goal, agent)
	local result: Result = { Reached = false, Text = text, Seconds = 0, Stop = 0 }
	if route then
		result = Walker.follow(body, route, options)
	end
	local word = if result.Reached then "REACHED" else "FAILED"
	print(`{word}  {result.Text}, {math.round(result.Seconds)} s`)
	return result
end

return Walker
