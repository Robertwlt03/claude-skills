--!strict
local Values = require(game.ReplicatedStorage.Shared.Values)

local Lantern = { fuel = Values.LanternFuel }

function Lantern.burn(seconds: number): boolean
	Lantern.fuel = math.max(0, Lantern.fuel - seconds)
	return Lantern.fuel > 0
end

return Lantern
