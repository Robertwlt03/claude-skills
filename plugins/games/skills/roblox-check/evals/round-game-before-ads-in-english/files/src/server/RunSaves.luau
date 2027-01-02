--!strict
-- One save per run, shared by the whole group: the wave they reached and the crystals in the base.
local DataStoreService = game:GetService("DataStoreService")

local runs = DataStoreService:GetDataStore("Runs_v1")
local RunSaves = {}

local currentId: string? = nil
local current = { wave = 1, crystals = 0 }

function RunSaves.load(runId: string)
	local ok, saved = pcall(function()
		return runs:GetAsync(runId)
	end)
	if not ok then
		warn("run could not be loaded, this server will not save", saved)
		return
	end
	currentId = runId
	current = saved or current
end

function RunSaves.reachedWave(wave: number, crystals: number)
	current.wave = wave
	current.crystals = crystals
	local runId = currentId
	if not runId then
		return
	end
	local ok, problem = pcall(function()
		runs:UpdateAsync(runId, function()
			return current
		end)
	end)
	if not ok then
		warn("run could not be saved", problem)
	end
end

return RunSaves
