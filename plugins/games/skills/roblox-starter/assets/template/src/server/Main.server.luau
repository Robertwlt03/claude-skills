--!strict
local ServerStorage = game:GetService("ServerStorage")

local Onboarding = require("./Onboarding")
local PlayerData = require("./PlayerData")
local Purchases = require("./Purchases")
local SettingsSync = require("./SettingsSync")

-- Compare this line with `node tools/build-mark.mjs --seen "<line>"`: an old mark means that
-- Studio runs old code.
local mark = ServerStorage:FindFirstChild("BuildMark")
print(`BUILD {if mark and mark:IsA("StringValue") then mark.Value else "without a mark"}`)

PlayerData.start() -- first: the others wait for its data
Purchases.start()
Onboarding.start()
SettingsSync.start()

print("SERVER READY")
