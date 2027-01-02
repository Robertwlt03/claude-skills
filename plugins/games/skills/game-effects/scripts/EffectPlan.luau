--!strict
-- What EffectPlayer needs to know about a description, without touching the engine, so that it can
-- be tested outside Studio. The same rules as effect-core.mjs; effect-cases.json tests both.

export type Keys = { { number } }
export type Layer = {
	name: string,
	texture: string,
	count: number,
	low: number,
	life: { number },
	size: Keys,
	alpha: Keys,
	color: any, -- a name from the palette, or keys of names
	blend: string,
	grid: number?,
	at: number?,
	over: number?,
	lit: boolean?,
	flash: boolean?,
	direction: string?,
	lift: number?,
	spread: number?,
	speed: { number }?,
	drag: number?,
	gravity: number?,
	align: string?,
	turn: { number }?,
	spin: { number }?,
}
export type Effect = { name: string, palette: { [string]: string }, layers: { Layer } }
export type Options = { low: boolean?, calm: boolean?, flash: boolean? }
export type Played = { layer: Layer, index: number, count: number }

local EffectPlan = {
	FlashGap = 0.35, -- seconds between two flashes, so never more than three a second
	SameMoment = 0.03,
	CalmTravel = 0.5, -- with reduced motion, particles fly half as far
	Grids = { slash = 4, smoke = 4 } :: { [string]: number },
}

-- The layers that are played: fewer on weak devices, no flash with reduced motion or when
-- the player switched it off.
function EffectPlan.layers(effect: Effect, options: Options): { Played }
	local played: { Played } = {}
	for index, layer in effect.layers do
		local count = if options.low then layer.low else layer.count
		local held = layer.flash and (options.calm or options.flash == false)
		if count > 0 and not held then
			table.insert(played, { layer = layer, index = index, count = count })
		end
	end
	return played
end

-- Seconds until the last particle is gone.
function EffectPlan.endOf(played: { Played }): number
	local last = 0
	for _, one in played do
		local layer = one.layer
		last = math.max(last, (layer.at or 0) + (layer.over or 0) + layer.life[2])
	end
	return last
end

-- How far a layer flies forward and upward, as parts of one.
function EffectPlan.aim(layer: Layer): (number, number)
	if (layer.direction or "up") == "up" then
		return 0, 1
	end
	local raised = math.rad(layer.lift or 0)
	local way = if layer.direction == "back" then -1 else 1
	return way * math.cos(raised), math.sin(raised)
end

-- Degrees clockwise that turn a picture pointing up into a direction on the screen. Straight at
-- the camera or away from it there is no such direction; the picture then stays upright.
function EffectPlan.turnTo(right: number, up: number): number
	if math.sqrt(right * right + up * up) < 0.05 then
		return 0
	end
	return math.deg(math.atan2(right, up))
end

function EffectPlan.colorKeys(layer: Layer): { { any } }
	if type(layer.color) == "string" then
		return { { 0, layer.color }, { 1, layer.color } }
	end
	return layer.color
end

-- Lets one flash through and holds back the next. One gate for the whole screen.
function EffectPlan.flashGate(): (now: number) -> boolean
	local last = -math.huge
	return function(now: number): boolean
		local since = now - last
		if since >= 0 and since < EffectPlan.SameMoment then
			return true
		end
		if since >= 0 and since < EffectPlan.FlashGap then
			return false
		end
		last = now
		return true
	end
end

return EffectPlan
