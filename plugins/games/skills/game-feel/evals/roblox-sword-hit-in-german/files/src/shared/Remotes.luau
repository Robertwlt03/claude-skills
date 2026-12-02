-- Remote events shared by client and server.
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local function remote(name: string): RemoteEvent
	local existing = ReplicatedStorage:FindFirstChild(name)
	if existing then
		return existing :: RemoteEvent
	end
	local event = Instance.new("RemoteEvent")
	event.Name = name
	event.Parent = ReplicatedStorage
	return event
end

return {
	SwingRequest = remote("SwingRequest"),
	HitConfirmed = remote("HitConfirmed"),
}
