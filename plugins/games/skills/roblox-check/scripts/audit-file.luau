--!strict
-- Runs audit-place.luau on a saved place or model, also a binary one, without Studio.
--
-- Start:  lune run audit-file.luau <file.rbxl, .rbxlx, .rbxm or .rbxmx>
-- Needs:  Lune 0.10 or later. Reads the two files, writes nothing.
-- Exit:   0 counted, 2 the file could not be read
--
-- Lune cannot read every property; such checks say NOT RUN here, so run audit-place.luau in Studio
-- for them. A value the file leaves out is counted with the default that Lune knows.

local fs = require("@lune/fs")
local luau = require("@lune/luau")
local process = require("@lune/process")
local roblox = require("@lune/roblox")

local function open(path: string): any
    local content = fs.readFile(path)
    if string.find(path, "%.rbxlx?$") then
        return roblox.deserializePlace(content)
    end
    local place = roblox.Instance.new("DataModel")
    for _, instance in roblox.deserializeModel(content) do
        instance.Parent = place:GetService("Workspace")
    end
    return place
end

local path = process.args[1]
local ok, place = pcall(open, path or "")
if not ok then
    print(
        `NOT RUN  cannot read {path or "a file, none was named"}: {string.match(
            tostring(place),
            "^[^\n]*"
        )}`
    )
    process.exit(2)
end

local folder = string.match(debug.info(1, "s"), "^(.*)[/\\]") or "."
local source = fs.readFile(folder .. "/audit-place.luau")
luau.load(source, { debugName = "audit-place", environment = { game = place, print = print } })()
