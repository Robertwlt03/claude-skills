--!strict
local Values = require(game.ReplicatedStorage.Shared.Values)

local Dock = { home = 0 }

function Dock.arrive(): boolean
	Dock.home += 1
	return Dock.home >= Values.BoatsToWin
end

return Dock
