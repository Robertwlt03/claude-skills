--!strict
-- What a player can set, and the one place that decides whether a value from a client is allowed.
export type Settings = {
	volumeMaster: number,
	volumeMusic: number,
	volumeEffects: number,
	shake: boolean,
	flashes: boolean,
	hitStop: boolean,
	reducedMotion: boolean,
	textSize: number,
}

-- Every number has a lowest and a highest value.
local RANGES: { [string]: NumberRange } = {
	volumeMaster = NumberRange.new(0, 1),
	volumeMusic = NumberRange.new(0, 1),
	volumeEffects = NumberRange.new(0, 1),
	textSize = NumberRange.new(1, 2),
}

local Settings = { RANGES = RANGES }

function Settings.defaults(): Settings
	return {
		volumeMaster = 0.8,
		volumeMusic = 0.8,
		volumeEffects = 0.8,
		shake = true,
		flashes = true,
		hitStop = true,
		reducedMotion = false,
		textSize = 1,
	}
end

-- One value a client wants: the wanted one when it is allowed, else the current one.
local function allowed(key: string, wanted: unknown, current: unknown): unknown
	if type(wanted) ~= type(current) then
		return current
	end
	local range = RANGES[key]
	if range and type(wanted) == "number" then
		-- NaN is not equal to itself, and math.clamp lets it through.
		return if wanted == wanted then math.clamp(wanted, range.Min, range.Max) else current
	end
	return wanted
end

-- A new table with known keys only. What is missing or wrong keeps its current value.
function Settings.clean(wanted: unknown, current: Settings): Settings
	local result = table.clone(current) :: any
	if type(wanted) == "table" then
		for key, value in result do
			result[key] = allowed(key, (wanted :: any)[key], value)
		end
	end
	return result
end

return Settings
