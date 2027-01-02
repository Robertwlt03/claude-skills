--!strict
-- Builds a level in named chunks and can run again at any time: unchanged chunks stay, changed
-- ones are swapped. A chunk a person moved, renamed, deleted or edited is left as it is, as far as
-- the edit is in WATCHED below.
--
-- Start:  require it in Studio's edit mode, from the command bar, a plugin or an agent's
--         execute_luau, and call Build.run{...} (references/roblox.md has the call).
-- Needs:  nothing but the engine. Writes one Folder under `Parent`; everything in it carries the
--         attribute GrayboxChunk. Undo takes back a whole run where the caller has plugin rights.

export type Chunk = { Name: string, Make: (chunk: Instance) -> () }
export type Line = { Chunk: string, Status: string, Text: string }
export type Options = {
	Name: string,
	Parent: Instance?,
	Chunks: { Chunk },
	Rebuild: { [string]: boolean }?, -- chunks to build again although a person deleted them
	DryRun: boolean?,
}

local Build = {}

-- Read from everything in a chunk that has the property. An edit to anything else is not seen.
-- stylua: ignore
local WATCHED = {
	"Color", "Material", "MaterialVariant", "Transparency", "Reflectance", "Shape", "CastShadow",
	"Anchored", "CanCollide", "CanTouch", "CanQuery", "CollisionGroup", "Massless", "Locked",
	"CustomPhysicalProperties", "CollisionFidelity", "MeshId", "TextureID", "TextureId", "Texture",
	"Face", "Color3", "Scale", "Offset", "Brightness", "Range", "Angle", "Shadows", "Enabled",
	"Source", "Text", "Value", "SoundId", "Volume", "Duration", "Neutral", "TeamColor",
	"ModelStreamingMode", "LevelOfDetail",
}

local function round(value: number): number
	return math.round(value * 1000) + 0 -- turns -0 into 0
end

local function sorted(list: { string }): { string }
	table.sort(list)
	return list
end

local function describe(item: Instance, top: Instance): string
	local line = { item.ClassName, item.Name, `tags {table.concat(sorted(item:GetTags()), " ")}` }
	if item ~= top then
		table.insert(line, `in {(item.Parent :: Instance).Name}`)
	end
	local attributes = {}
	for name, value in item:GetAttributes() do
		if name ~= "GrayboxPrint" then
			table.insert(attributes, `{name}={value}`)
		end
	end
	table.insert(line, table.concat(sorted(attributes), " "))
	for _, property in WATCHED do
		local has, value = pcall(function()
			return (item :: any)[property]
		end)
		if has then
			table.insert(line, `{property}={value}`)
		end
	end
	local placed, frame = pcall(function()
		return (item :: any).CFrame
	end)
	if placed then -- parts and attachments
		for _, value in { frame:GetComponents() } do
			table.insert(line, `{round(value)}`)
		end
	end
	if item:IsA("BasePart") then
		local part: any = item
		table.insert(line, `{round(part.Size.X)} {round(part.Size.Y)} {round(part.Size.Z)}`)
	end
	return table.concat(line, " ")
end

-- A short text that changes when something in the chunk is moved, resized, renamed, added, lost
-- or edited in one of the WATCHED properties, its tags or its attributes.
function Build.fingerprint(chunk: Instance): string
	local lines = { describe(chunk, chunk) }
	for _, item in chunk:GetDescendants() do
		table.insert(lines, describe(item, chunk))
	end
	table.sort(lines)
	local text = table.concat(lines, "\n")
	local hash = 5381
	for index = 1, #text do
		hash = (hash * 33 + string.byte(text, index)) % 4294967296
	end
	return `{#lines}-{hash}`
end

local function findRoot(options: Options, parent: Instance): Instance?
	local found = parent:FindFirstChild(options.Name)
	if found and found:GetAttribute("GrayboxBuild") ~= options.Name then
		error(`{found:GetFullName()} was not made by this script. Choose another Name.`)
	end
	return found
end

local function findChunk(root: Instance, name: string): Instance?
	for _, child in root:GetChildren() do
		if child:GetAttribute("GrayboxChunk") == name then
			return child
		end
	end
	return nil
end

-- Why an existing or missing chunk must be left alone, or nil when it may be built.
local function handsOff(root: Instance, old: Instance?, name: string, options: Options): string?
	if old then
		local same = old:GetAttribute("GrayboxPrint") == Build.fingerprint(old)
		return if same then nil else "edited by hand; to get a fresh one, delete it and Rebuild it"
	end
	local rebuild = options.Rebuild or {}
	if root:GetAttribute(`Made_{name}`) and not rebuild[name] then
		return "deleted by hand; name it under Rebuild to get it back"
	end
	return nil
end

local function make(chunk: Chunk): (Instance?, string)
	local model: any = Instance.new("Model")
	model.Name = chunk.Name
	local good, problem = pcall(function()
		chunk.Make(model)
	end)
	if not good then
		model:Destroy()
		return nil, tostring(problem)
	end
	model:SetAttribute("GrayboxChunk", chunk.Name)
	model:SetAttribute("GrayboxPrint", Build.fingerprint(model))
	return model, `{#model:GetDescendants()} pieces`
end

local function step(root: Instance, chunk: Chunk, options: Options): Line
	local function line(status: string, text: string): Line
		return { Chunk = chunk.Name, Status = status, Text = text }
	end
	local old = findChunk(root, chunk.Name)
	local reason = handsOff(root, old, chunk.Name, options)
	if reason then
		return line("kept", reason)
	end
	local model, text = make(chunk)
	if not model then
		return line("failed", text)
	end
	if old and old:GetAttribute("GrayboxPrint") == model:GetAttribute("GrayboxPrint") then
		model:Destroy()
		return line("unchanged", text)
	end
	model.Parent = root
	root:SetAttribute(`Made_{chunk.Name}`, true)
	if old then
		old:Destroy()
	end
	return line(if old then "replaced" else "built", text)
end

local function validate(options: Options)
	local seen: { [string]: boolean } = {}
	for _, chunk in options.Chunks do
		if not string.match(chunk.Name, "^[%w_]+$") or seen[chunk.Name] then
			error(`chunk name "{chunk.Name}" must be unique and hold only letters, digits and _`)
		end
		seen[chunk.Name] = true
	end
	local rebuild: { [string]: boolean } = options.Rebuild or {}
	for name in rebuild do
		if not seen[name] then
			error(`Rebuild names "{name}", but no chunk is called that`)
		end
	end
end

local function leftovers(root: Instance, chunks: { Chunk }): { Line }
	local lines: { Line } = {}
	for _, child in root:GetChildren() do
		local name = child:GetAttribute("GrayboxChunk")
		local planned = false
		for _, chunk in chunks do
			planned = planned or chunk.Name == name
		end
		if name and not planned then
			local text = "no longer in the plan; delete it yourself if you do not need it"
			table.insert(lines, { Chunk = tostring(name), Status = "kept", Text = text })
		end
	end
	return lines
end

-- A dry run works on a copy of the root, so it reports exactly what a real run would do.
local function openRoot(options: Options, parent: Instance): Instance
	local root = findRoot(options, parent)
	if root then
		return if options.DryRun then root:Clone() else root
	end
	local folder = Instance.new("Folder")
	folder.Name = options.Name
	folder:SetAttribute("GrayboxBuild", options.Name)
	if not options.DryRun then
		folder.Parent = parent
	end
	return folder
end

local function build(options: Options, parent: Instance): { Line }
	local root = openRoot(options, parent)
	local lines = leftovers(root, options.Chunks)
	for _, chunk in options.Chunks do
		table.insert(lines, step(root, chunk, options))
		task.wait() -- lets Studio breathe between chunks
	end
	if options.DryRun then
		root:Destroy()
	end
	return lines
end

function Build.run(options: Options): { Line }
	validate(options)
	local parent = options.Parent or workspace
	findRoot(options, parent) -- stops here when the name belongs to someone else
	local history = game:GetService("ChangeHistoryService")
	local hasUndo, recording = pcall(function()
		return if options.DryRun then nil else history:TryBeginRecording(`Graybox {options.Name}`)
	end)
	local undo: any = if hasUndo then recording else nil
	local good, result = pcall(build, options, parent)
	if undo then -- a recording left open would block every later one
		local operation = Enum.FinishRecordingOperation
		history:FinishRecording(undo, if good then operation.Commit else operation.Cancel)
	end
	if not good then
		error(result)
	end
	local lines = result :: { Line }
	if not undo and not options.DryRun then
		local text = "no undo step: the caller has no plugin rights"
		table.insert(lines, { Chunk = "-", Status = "note", Text = text })
	end
	for _, line in lines do
		print(`{line.Status}  {line.Chunk}: {line.Text}`)
	end
	return lines
end

return Build
