--!strict
local Values = require(game.ReplicatedStorage.Shared.Values)

local Tide = {}

function Tide.start(onEnd: () -> ())
	return task.delay(Values.TideSeconds, onEnd)
end

return Tide
