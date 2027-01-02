--!strict
-- Counts what stands in a place and not in its scripts: loose parts, collisions, shadows,
-- particles, lights, characters, streaming, and scripts hidden where models have none. It
-- changes nothing.
--
-- Start:  in Studio, with the game stopped: the whole file through the MCP server's `execute_luau`
--         in the Edit data model, or pasted into the command bar. On a file, without Studio:
--         lune run audit-file.luau <place or model>
-- Needs:  nothing else. Prints one line per check and ends with a count; there is no verdict.
--
-- LOOK means "more than the starting value". These values are judgment, not limits by Roblox: they
-- show where to look first. What cannot be read is NOT RUN, never ok.

type Check = { limit: number, what: string, count: number, unread: number, examples: { string } }

local EXAMPLES = 3
local SMALL = 1 -- studs on the longest side

local order: { string } = {}
local checks: { [string]: Check } = {}

local function check(name: string, limit: number, what: string)
    table.insert(order, name)
    checks[name] = { limit = limit, what = what, count = 0, unread = 0, examples = {} }
end

check("script-in-odd-place", 0, "scripts inside welds, decals, sounds or values; read each one")
check("loads-foreign-code", 0, "scripts with require(<number>), loadstring or getfenv")
check("streaming-off", 0, "every device loads the whole map")
check("loose-parts", 200, "unanchored parts outside characters; anchor what never moves")
check("precise-collisions", 50, "meshes with PreciseConvexDecomposition; Box is the cheapest")
check("small-shadows", 300, "parts under 1 stud that cast a shadow")
check("shadow-lights", 20, "lights with Shadows on")
check("busy-particles", 0, "emitters with a Rate above 100")
check("characters", 30, "Humanoids that stand in the map")
check("touch-parts", 2000, "anchored parts with CanTouch on; turn it off for decoration")
check("doubled-meshes", 0, "mesh names with more than one asset id; equal ids are drawn together")
check("sent-at-once", 5000, "objects in ReplicatedStorage, sent to everyone who joins")

local function found(name: string, instance: Instance)
    local entry = checks[name]
    entry.count += 1
    if #entry.examples < EXAMPLES then
        table.insert(entry.examples, instance:GetFullName())
    end
end

--- Reads a property; if that is not possible here, the check counts it as unread.
local function read(name: string, instance: Instance, property: string): any
    local ok, value = pcall(function()
        return (instance :: any)[property]
    end)
    if ok and value ~= nil then
        return value
    end
    checks[name].unread += 1
    return nil
end

local function isAny(instance: Instance?, classes: { string }): boolean
    for _, class in classes do
        if instance and instance:IsA(class) then
            return true
        end
    end
    return false
end

local ODD_PARENTS = {
    "JointInstance",
    "Constraint",
    "WeldConstraint",
    "Decal",
    "DataModelMesh",
    "Attachment",
    "Light",
    "Sound",
    "ValueBase",
    "ParticleEmitter",
}

local function lookAtScript(instance: Instance)
    if isAny(instance.Parent, ODD_PARENTS) then
        found("script-in-odd-place", instance)
    end
    local source = read("loads-foreign-code", instance, "Source")
    if source == nil then
        return
    end
    local code = string.gsub(source, "%-%-[^\n]*", "")
    for _, pattern in { "require%s*%(%s*%d%d%d%d%d", "loadstring%s*%(", "getfenv%s*%(" } do
        if string.find(code, pattern) then
            found("loads-foreign-code", instance)
            return
        end
    end
end

local function inCharacter(instance: Instance): boolean
    local model = instance:FindFirstAncestorWhichIsA("Model")
    return model ~= nil and model:FindFirstChildWhichIsA("Humanoid") ~= nil
end

local function lookAtPart(instance: Instance)
    local anchored = read("loose-parts", instance, "Anchored")
    if anchored == false and not inCharacter(instance) then
        found("loose-parts", instance)
    end
    if anchored and read("touch-parts", instance, "CanTouch") then
        found("touch-parts", instance)
    end
    local size = read("small-shadows", instance, "Size")
    local small = size and math.max(size.X, size.Y, size.Z) < SMALL
    if small and read("small-shadows", instance, "CastShadow") then
        found("small-shadows", instance)
    end
end

local meshIds: { [string]: { [string]: boolean } } = {}

local function lookAtMesh(instance: Instance)
    local fidelity = read("precise-collisions", instance, "CollisionFidelity")
    if fidelity and string.find(tostring(fidelity), "PreciseConvexDecomposition") then
        found("precise-collisions", instance)
    end
    local id = read("doubled-meshes", instance, "MeshId")
    if not id or id == "" then
        return
    end
    local known = meshIds[instance.Name]
    if not known then
        meshIds[instance.Name] = { [id] = true }
    elseif not known[id] then
        known[id] = true
        found("doubled-meshes", instance)
    end
end

local function lookAtMap(instance: Instance)
    if instance:IsA("BasePart") then
        lookAtPart(instance)
    end
    if instance:IsA("MeshPart") then
        lookAtMesh(instance)
    elseif instance:IsA("Humanoid") then
        found("characters", instance)
    elseif instance:IsA("Light") and read("shadow-lights", instance, "Shadows") then
        found("shadow-lights", instance)
    elseif
        instance:IsA("ParticleEmitter")
        and (read("busy-particles", instance, "Rate") or 0) > 100
    then
        found("busy-particles", instance)
    end
end

local SERVICES = {
    "Workspace",
    "ReplicatedStorage",
    "ReplicatedFirst",
    "ServerStorage",
    "ServerScriptService",
    "StarterGui",
    "StarterPack",
    "StarterPlayer",
    "Lighting",
    "SoundService",
}

local total = 0
for _, service in SERVICES do
    for _, instance in game:GetService(service):GetDescendants() do
        total += 1
        if instance:IsA("LuaSourceContainer") then
            lookAtScript(instance)
        elseif service == "Workspace" then
            lookAtMap(instance)
        end
    end
end

local map = game:GetService("Workspace")
if read("streaming-off", map, "StreamingEnabled") == false then
    found("streaming-off", map)
end
checks["sent-at-once"].count = #game:GetService("ReplicatedStorage"):GetDescendants()

local looks, fine, open = 0, 0, 0
for _, name in order do
    local entry = checks[name]
    local state = "ok"
    if entry.count > entry.limit then
        state = "LOOK"
        looks += 1
    elseif entry.unread > 0 then
        state = "NOT RUN"
        open += 1
    else
        fine += 1
    end
    local unread = if entry.unread > 0 then ` {entry.unread} could not be read.` else ""
    print(`{state}  {name}  {entry.count} (starting value {entry.limit}): {entry.what}.{unread}`)
    if state == "LOOK" and #entry.examples > 0 then
        print("    " .. table.concat(entry.examples, "\n    "))
    end
end
print(
    `{total} objects. {looks} to look at, {fine} within the starting value, {open} not run.`
        .. " Starting values are judgment; the frame rate on a real phone decides."
)
