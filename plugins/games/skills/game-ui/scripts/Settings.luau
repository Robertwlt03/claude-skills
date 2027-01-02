--!strict
-- What a player can set, with one place that checks, tells and saves it: shake, flashes, the
-- short pause on a hit, reduced motion, text size and three volumes. A change counts at once, in
-- every part that listens.
-- settings.mjs is the same for a browser; settings-cases.json tests both.
--
-- Start:  require it on the client; references/roblox.md shows how it is connected:
--         local settings = Settings.new({ saved = data, reducedMotion = ..., save = send })
-- Needs:  nothing but Luau.

local Settings = {}
Settings.__index = Settings

export type Value = boolean | number
export type Values = { [string]: Value }
export type Listener = (values: Values) -> ()
export type Setup = {
	saved: unknown, -- what chosen() gave back last time; anything wrong in it is ignored
	reducedMotion: boolean?, -- the platform's own setting: the starting value
	save: ((chosen: Values) -> ())?,
}

Settings.DEFAULTS = {
	shake = true,
	flashes = true,
	hitStop = true,
	reducedMotion = false,
	textSize = 1,
	volumeMaster = 0.8, -- starting values
	volumeMusic = 0.8,
	volumeEffects = 0.8,
} :: Values

local RANGES: { [string]: { number } } = {
	textSize = { 0.8, 2 },
	volumeMaster = { 0, 1 },
	volumeMusic = { 0, 1 },
	volumeEffects = { 0, 1 },
}

-- The value as it may be used, or nil when it is no answer for this setting.
local function allowed(name: string, value: unknown): Value?
	if value == nil or type(value) ~= type(Settings.DEFAULTS[name]) or value ~= value then
		return nil
	end
	local range = RANGES[name]
	return if range then math.clamp(value :: number, range[1], range[2]) else value :: Value
end

-- Runs one function of the game, so that an error in it stops nothing else.
local function call(run: (values: Values) -> (), values: Values)
	local ok, problem: unknown = pcall(run :: (Values) -> ...unknown, values)
	if not ok then
		warn(`Settings: {problem}`)
	end
end

function Settings.new(setup: Setup)
	local chosen: Values = {}
	for name in Settings.DEFAULTS do
		local saved = if type(setup.saved) == "table" then (setup.saved :: any)[name] else nil
		chosen[name] = allowed(name, saved) :: any
	end
	local self = {
		picked = chosen,
		platform = { reducedMotion = setup.reducedMotion == true } :: Values,
		save = setup.save,
		listeners = {} :: { Listener },
	}
	return setmetatable(self, Settings)
end

export type Manager = typeof(Settings.new({ saved = nil }))

-- What counts now: the player's choice, else the platform's setting, else the default.
function Settings.get(self: Manager, name: string): Value
	for _, source in { self.picked, self.platform } do
		if source[name] ~= nil then
			return source[name]
		end
	end
	local default = Settings.DEFAULTS[name]
	assert(default ~= nil, `Settings has no "{name}"`)
	return default
end

function Settings.all(self: Manager): Values
	local values: Values = {}
	for name in Settings.DEFAULTS do
		values[name] = self:get(name)
	end
	return values
end

-- Only what the player chose, which is what gets saved: the rest keeps following the platform.
function Settings.chosen(self: Manager): Values
	return table.clone(self.picked)
end

local function tell(self: Manager)
	for _, listener in table.clone(self.listeners) do
		call(listener, self:all())
	end
end

-- Returns false when the name or the kind of value is wrong, and then nothing has changed.
function Settings.set(self: Manager, name: string, value: unknown): boolean
	local clean = allowed(name, value)
	if clean == nil then
		return false
	end
	self.picked[name] = clean
	tell(self)
	if self.save then
		call(self.save, self:chosen())
	end
	return true
end

function Settings.reset(self: Manager)
	self.picked = {}
	tell(self)
	if self.save then
		call(self.save, {})
	end
end

-- Calls `listener` now and after every change. Returns the function that ends it.
function Settings.onChange(self: Manager, listener: Listener): () -> ()
	table.insert(self.listeners, listener)
	call(listener, self:all())
	return function()
		local index = table.find(self.listeners, listener)
		if index then
			table.remove(self.listeners, index)
		end
	end
end

-- The player changed the platform's own setting while playing.
function Settings.followPlatform(self: Manager, reducedMotion: boolean)
	self.platform.reducedMotion = reducedMotion
	tell(self)
end

-- Shake is motion, so reduced motion wins over the switch.
function Settings.canShake(self: Manager): boolean
	return self:get("shake") == true and not self:get("reducedMotion")
end

-- How loud a sound plays: volume("Music") is the music's own volume times the master's.
function Settings.volume(self: Manager, kind: string): number
	return (self:get("volumeMaster") :: number) * (self:get(`volume{kind}`) :: number)
end

return Settings
