--!strict
-- Three volume controls as faders of the Audio API. Every sound goes into one of the two inputs:
-- wire an AudioPlayer (or an AudioListener) to `Mixer.music` or `Mixer.effects`.
local SoundService = game:GetService("SoundService")

local Settings = require("@game/ReplicatedStorage/Shared/Settings")

local function fader(name: string): AudioFader
	local made = Instance.new("AudioFader")
	made.Name = name
	made.Parent = SoundService
	return made
end

local function connect(source: Instance, target: Instance)
	local wire = Instance.new("Wire")
	wire.SourceInstance = source
	wire.TargetInstance = target
	wire.Parent = target
end

local Mixer = {
	master = fader("Master"),
	music = fader("Music"),
	effects = fader("Effects"),
}

function Mixer.start()
	local output = Instance.new("AudioDeviceOutput")
	output.Parent = SoundService
	connect(Mixer.music, Mixer.master)
	connect(Mixer.effects, Mixer.master)
	connect(Mixer.master, output)
end

function Mixer.apply(settings: Settings.Settings)
	Mixer.master.Volume = settings.volumeMaster
	Mixer.music.Volume = settings.volumeMusic
	Mixer.effects.Volume = settings.volumeEffects
end

return Mixer
