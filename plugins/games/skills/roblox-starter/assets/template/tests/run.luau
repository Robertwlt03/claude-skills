--!nocheck
-- Runs every tests/*.test.luau. Each returns a list of { name, function(world) }; the function
-- gets a fresh world (world.luau) and fails by raising an error.
--
-- Start:  lune run tests/run        from the project folder, without Studio and without a key
-- Needs:  Lune 0.11 or later. Writes nothing. Ends with 1 when a test fails or none was found.
local fs = require("@lune/fs")
local process = require("@lune/process")

local World = require("./world")

local passed, total = 0, 0

local function run(file, name, test)
	total += 1
	local ok, problem = pcall(test, World.new())
	if ok then
		passed += 1
		print(`ok    {file}: {name}`)
	else
		local message = string.gsub(tostring(problem), "%s*\n.*", "")
		print(`FAIL  {file}: {name}: {message}`)
	end
end

local files = fs.readDir("tests")
table.sort(files)
for _, file in files do
	local name = string.match(file, "^(.+%.test)%.luau$")
	for _, case in if name then require(`./{name}`) else {} do
		run(name, case[1], case[2])
	end
end

print(`TESTS DONE {passed}/{total}`)
process.exit(if total > 0 and passed == total then 0 else 1)
