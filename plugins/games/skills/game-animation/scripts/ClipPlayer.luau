--!strict
-- Plays the clips of one character: every clip is loaded once, hit windows always close, and
-- nothing is left behind.
--
-- For the player's own character this runs on that player's client and the engine shows it to
-- everyone. For an NPC it runs on the server. Example:
--   local moves = ClipPlayer.new(animator, {
--       Cut = { id = "rbxassetid://1", priority = Enum.AnimationPriority.Action },
--       Run = { id = "rbxassetid://2", priority = Enum.AnimationPriority.Movement,
--               looped = true, groundSpeed = 16 },
--   })
--   moves:window("Cut", "HitStart", "HitEnd", openHitbox, closeHitbox)
--   moves:play("Cut")
--   moves:matchSpeed("Run", currentSpeed) -- so that the feet do not slide
-- Somebody has to clear up when the character goes. In a LocalScript in StarterCharacterScripts,
-- which starts anew with every character:
--   humanoid.Died:Once(function() moves:destroy() end)       -- before the death animation
--   script.Destroying:Once(function() moves:destroy() end)   -- respawned without dying
-- The hitbox is for show and for asking the server; the server decides what was hit.

export type Clip = {
	id: string,
	priority: Enum.AnimationPriority?,
	looped: boolean?,
	speed: number?,
	fade: number?, -- seconds in; 0.1 is the engine's own value
	fadeOut: number?,
	groundSpeed: number?, -- studs a second the clip was made for, on a body of size 1
}

local ClipPlayer = {}
ClipPlayer.__index = ClipPlayer

export type ClipPlayer = typeof(setmetatable(
	{} :: {
		clips: { [string]: Clip },
		tracks: { [string]: AnimationTrack },
		speeds: { [string]: number }, -- what `matchSpeed` found last
		connections: { RBXScriptConnection },
		closers: { () -> () },
	},
	ClipPlayer
))

function ClipPlayer.new(animator: Animator, clips: { [string]: Clip }): ClipPlayer
	local tracks: { [string]: AnimationTrack } = {}
	for name, clip in clips do
		local animation = Instance.new("Animation")
		animation.AnimationId = clip.id
		local track = animator:LoadAnimation(animation)
		animation:Destroy()
		track.Name = name
		-- Both are set here, so a forgotten switch in the editor cannot break the clip.
		track.Priority = clip.priority or Enum.AnimationPriority.Action
		track.Looped = clip.looped == true
		tracks[name] = track
	end
	local self = { clips = clips, tracks = tracks, speeds = {}, connections = {}, closers = {} }
	return setmetatable(self, ClipPlayer)
end

function ClipPlayer.track(self: ClipPlayer, name: string): AnimationTrack
	return assert(self.tracks[name], `no clip named {name}`)
end

-- Starts a clip from its beginning. A loop that already runs goes on and only takes over a new
-- speed, so this can be called every frame without the legs starting over. Without a speed, a
-- running loop keeps the one it has, and a clip that starts takes `matchSpeed`'s or its own.
function ClipPlayer.play(self: ClipPlayer, name: string, speed: number?): AnimationTrack
	local track, clip = self:track(name), self.clips[name]
	if track.IsPlaying and track.Looped then
		if speed then
			track:AdjustSpeed(speed)
		end
		return track
	end
	if track.IsPlaying then
		track:Stop(0)
	end
	track:Play(clip.fade or 0.1, 1, speed or self.speeds[name] or clip.speed or 1)
	return track
end

function ClipPlayer.stop(self: ClipPlayer, name: string, fade: number?)
	local track = self:track(name)
	if track.IsPlaying then
		track:Stop(fade or self.clips[name].fadeOut or 0.15)
	end
end

function ClipPlayer.onMarker(self: ClipPlayer, name: string, marker: string, run: () -> ())
	local signal = self:track(name):GetMarkerReachedSignal(marker)
	table.insert(self.connections, signal:Connect(run))
end

-- Calls `open` at the first marker and `close` at the second, once each. A clip that is cut off
-- in between never reaches the second marker, so its stop closes the window too.
function ClipPlayer.window(
	self: ClipPlayer,
	name: string,
	first: string,
	last: string,
	open: () -> (),
	close: () -> ()
)
	local track = self:track(name)
	local isOpen = false
	local function shut()
		if isOpen then
			isOpen = false
			close()
		end
	end
	self:onMarker(name, first, function()
		-- A clip that fades out still runs over its markers.
		if track.IsPlaying and not isOpen then
			isOpen = true
			open()
		end
	end)
	self:onMarker(name, last, shut)
	table.insert(self.connections, track.Stopped:Connect(shut))
	table.insert(self.closers, shut)
end

-- Legs run as fast as the ground goes by. Do not clamp this: a clamp is a slide. Far from the
-- speed a clip was made for, change to another clip instead (walk, run, sprint). Called before
-- `play`, it sets the speed the clip will start with. `size` is the scale of the model
-- (`Model:GetScale()`): legs twice as long take steps twice as long at the same rate.
function ClipPlayer.matchSpeed(
	self: ClipPlayer,
	name: string,
	studsPerSecond: number,
	size: number?
)
	local made = assert(self.clips[name].groundSpeed, `{name} has no groundSpeed`)
	self.speeds[name] = studsPerSecond / (made * (size or 1))
	self:track(name):AdjustSpeed(self.speeds[name])
end

function ClipPlayer.destroy(self: ClipPlayer)
	for _, connection in self.connections do
		connection:Disconnect()
	end
	for _, track in self.tracks do
		track:Stop(0)
		track:Destroy()
	end
	local closers = self.closers
	self.connections, self.closers, self.tracks = {}, {}, {}
	-- Windows are closed by hand, because the connections are gone, and last, because this is
	-- the game's own code: when it fails, everything else is already free.
	for _, shut in closers do
		xpcall(shut, function(problem)
			warn(`closing a window failed: {problem}`)
		end)
	end
end

return ClipPlayer
