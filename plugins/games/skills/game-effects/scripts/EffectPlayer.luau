--!strict
-- Plays effect descriptions on the client: emitters are made once, used again, and never more than
-- a fixed number. No connections and no loops; everything that waits is stopped by destroy().
--
-- In a LocalScript, once for the whole game:
--   local effects = EffectPlayer.new({ spark = "rbxassetid://1", streak = "rbxassetid://2" })
--   effects:preload({ Hit })                        -- while the game loads; it waits
--   effects:play(Hit, CFrame.lookAlong(point, blowDirection))
-- `Hit` is the description: Rojo turns hit.json into a module that returns the table.
-- effects.low = true on weak devices, effects.flashes = false from the settings menu.
--
-- The logic was tested with stand-ins for the engine, never seen in Studio.

local ContentProvider = game:GetService("ContentProvider")
local GuiService = game:GetService("GuiService")
local EffectPlan = require(script.Parent.EffectPlan)

local MOST = 8 -- copies of one effect at a time; a starting value
local STILL = 0.01 -- studs a second: a flat picture needs a direction, not a speed
local LAYER_GAP = 0.1 -- studs between two layers, so the later one lies on top
local LAYOUTS = {
	[2] = Enum.ParticleFlipbookLayout.Grid2x2,
	[4] = Enum.ParticleFlipbookLayout.Grid4x4,
	[8] = Enum.ParticleFlipbookLayout.Grid8x8,
}
local ORIENTATIONS = {
	velocity = Enum.ParticleOrientation.VelocityParallel,
	flat = Enum.ParticleOrientation.VelocityPerpendicular,
}

type Rig = { attachments: { Attachment }, emitters: { ParticleEmitter }, calm: boolean }
type Pool = { free: { Rig }, all: { Rig } }

local EffectPlayer = {}
EffectPlayer.__index = EffectPlayer

export type EffectPlayer = typeof(setmetatable(
	{} :: {
		textures: { [string]: string },
		low: boolean,
		flashes: boolean,
		mayFlash: (now: number) -> boolean,
		pools: { [EffectPlan.Effect]: Pool },
		waiting: { [thread]: boolean },
	},
	EffectPlayer
))

local function numbers(keys: EffectPlan.Keys, change: (number) -> number): NumberSequence
	local points = {}
	for _, key in keys do
		table.insert(points, NumberSequenceKeypoint.new(key[1], change(key[2])))
	end
	return NumberSequence.new(points)
end

local function colors(layer: EffectPlan.Layer, palette: { [string]: string }): ColorSequence
	local points = {}
	for _, key in EffectPlan.colorKeys(layer) do
		table.insert(points, ColorSequenceKeypoint.new(key[1], Color3.fromHex(palette[key[2]])))
	end
	return ColorSequence.new(points)
end

local function range(pair: { number }?): NumberRange
	return if pair then NumberRange.new(pair[1], pair[2]) else NumberRange.new(0)
end

local function speed(layer: EffectPlan.Layer, calm: boolean): NumberRange
	if layer.align == "flat" then
		return NumberRange.new(STILL)
	end
	local pair = layer.speed or { 0, 0 }
	local part = if calm then EffectPlan.CalmTravel else 1
	return NumberRange.new(pair[1] * part, pair[2] * part)
end

local function makeEmitter(
	effect: EffectPlan.Effect,
	index: number,
	textures: { [string]: string }
): ParticleEmitter
	local layer = effect.layers[index]
	local emitter = Instance.new("ParticleEmitter")
	emitter.Name = layer.name
	emitter.Enabled = false
	emitter.Texture = assert(textures[layer.texture], `no id for the texture {layer.texture}`)
	emitter.Size = numbers(layer.size, function(size)
		return size
	end)
	emitter.Transparency = numbers(layer.alpha, function(alpha)
		return 1 - alpha
	end)
	emitter.Color = colors(layer, effect.palette)
	emitter.Lifetime = range(layer.life)
	emitter.Speed = speed(layer, false)
	emitter.SpreadAngle = Vector2.new(layer.spread or 0, layer.spread or 0)
	emitter.Drag = layer.drag or 0
	emitter.Acceleration = Vector3.new(0, -(layer.gravity or 0), 0)
	emitter.Rotation = range(layer.turn)
	emitter.RotSpeed = range(layer.spin)
	emitter.EmissionDirection = Enum.NormalId.Top
	emitter.LightEmission = if layer.blend == "add" then 1 else 0
	-- Set every time: Studio's menu and Instance.new start with different values.
	emitter.LightInfluence = if layer.lit then 1 else 0
	emitter.ZOffset = index * LAYER_GAP
	local orientation = ORIENTATIONS[layer.align or "camera"]
	if orientation then
		emitter.Orientation = orientation
	end
	local layout = LAYOUTS[layer.grid or EffectPlan.Grids[layer.texture] or 1]
	if layout then
		emitter.FlipbookLayout = layout
		emitter.FlipbookMode = Enum.ParticleFlipbookMode.OneShot
	end
	return emitter
end

function EffectPlayer.new(textures: { [string]: string }): EffectPlayer
	return setmetatable({
		textures = textures,
		low = false,
		flashes = true,
		mayFlash = EffectPlan.flashGate(),
		pools = {},
		waiting = {},
	}, EffectPlayer)
end

function EffectPlayer._later(self: EffectPlayer, seconds: number, run: () -> ())
	if seconds <= 0 then
		run()
		return
	end
	local thread: thread
	thread = task.delay(seconds, function()
		self.waiting[thread] = nil
		run()
	end)
	self.waiting[thread] = true
end

function EffectPlayer._take(self: EffectPlayer, effect: EffectPlan.Effect): Rig?
	local pool = self.pools[effect]
	if not pool then
		pool = { free = {}, all = {} }
		self.pools[effect] = pool
	end
	local rig = table.remove(pool.free)
	if rig or #pool.all >= MOST then
		return rig
	end
	local made: Rig = { attachments = {}, emitters = {}, calm = false }
	for index, layer in effect.layers do
		local emitter = makeEmitter(effect, index, self.textures)
		local attachment = Instance.new("Attachment")
		attachment.Name = `{effect.name}.{layer.name}`
		emitter.Parent = attachment
		made.attachments[index] = attachment
		made.emitters[index] = emitter
	end
	-- Only now, so that a layer with a fault leaves nothing behind in the game.
	for _, attachment in made.attachments do
		attachment.Parent = workspace.Terrain -- it stands at the origin, so CFrame is the place
	end
	table.insert(pool.all, made)
	return made
end

-- Makes one copy of each effect and waits until the pictures are there. Without this the first
-- hit of a game shows nothing.
function EffectPlayer.preload(self: EffectPlayer, effects: { EffectPlan.Effect })
	local emitters: { Instance } = {}
	for _, effect in effects do
		local rig = self:_take(effect)
		if rig then
			table.insert(self.pools[effect].free, rig)
			for _, emitter in rig.emitters do
				table.insert(emitters, emitter)
			end
		end
	end
	ContentProvider:PreloadAsync(emitters)
end

-- `place` looks along the blow. False when too many copies are running; the game goes on.
function EffectPlayer.play(self: EffectPlayer, effect: EffectPlan.Effect, place: CFrame): boolean
	local rig = self:_take(effect)
	if not rig then
		return false
	end
	local calm = GuiService.ReducedMotionEnabled
	local played = EffectPlan.layers(effect, { low = self.low, calm = calm, flash = self.flashes })
	local camera = workspace.CurrentCamera
	local turn = EffectPlan.turnTo(
		place.LookVector:Dot(camera.CFrame.RightVector),
		place.LookVector:Dot(camera.CFrame.UpVector)
	)
	if rig.calm ~= calm then -- changing a property costs time, so only when it is another one
		rig.calm = calm
		for index, layer in effect.layers do
			rig.emitters[index].Speed = speed(layer, calm)
		end
	end
	for _, one in played do
		local layer, emitter = one.layer, rig.emitters[one.index]
		local forward, up = EffectPlan.aim(layer)
		rig.attachments[one.index].CFrame = CFrame.fromMatrix(
			place.Position,
			place.RightVector,
			place.LookVector * forward + place.UpVector * up
		)
		if layer.align == "forward" then
			emitter.Rotation = NumberRange.new(turn)
		end
		self:_later(layer.at or 0, function()
			-- The gate is asked when the flash is due: a later flash would slip past it.
			if layer.flash and not (self.flashes and self.mayFlash(os.clock())) then
				return
			end
			local over = layer.over or 0
			if over <= 0 then
				emitter:Emit(one.count)
				return
			end
			emitter.Rate = one.count / over
			emitter.Enabled = true
			self:_later(over, function()
				emitter.Enabled = false
			end)
		end)
	end
	self:_later(EffectPlan.endOf(played) + 0.1, function()
		table.insert(self.pools[effect].free, rig)
	end)
	return true
end

function EffectPlayer.destroy(self: EffectPlayer)
	for thread in self.waiting do
		task.cancel(thread)
	end
	self.waiting = {}
	for _, pool in self.pools do
		for _, rig in pool.all do
			for _, attachment in rig.attachments do
				attachment:Destroy()
			end
		end
	end
	self.pools = {}
end

return EffectPlayer
