--!strict
-- Decides which window is open. Windows wait in line instead of covering each other, one call
-- closes the top one, focus goes back to where it was, and a purchase never comes by surprise.
-- It touches no instance: you hand in what opening, closing and focusing mean.
--
-- Start:  local windows = Windows.new({ open = ..., close = ..., getFocus = ..., setFocus = ... })
-- Needs:  nothing. Call windows:update() about once a second for windows that wait.
--
-- A hook may wait, throw, open and close windows: the lists are always settled before one runs.

local Windows = {}
Windows.__index = Windows

-- player:   the player pressed something. Opens now, or next when a window is open.
-- popup:    the game wants to show something. Waits for a calm moment, and is dropped when stale.
-- purchase: anything that can end in a payment. Only right after the player's own press, only
--           outside a fight, and it never waits, because a late one is a surprise.
export type Kind = "player" | "popup" | "purchase"
export type Options = {
	kind: Kind?,
	pressed: boolean?, -- purchase: true only inside the handler of the player's press
	over: string?, -- the open window this dialog belongs to; it lies on top of that one only
	maxWait: number?, -- popup: seconds until it is dropped, 20 if left out
	data: any,
}
type Entry = {
	name: string,
	kind: Kind,
	over: string?,
	data: any,
	expires: number,
	focus: any,
}
export type Hooks = {
	open: (name: string, data: any) -> (),
	close: (name: string) -> (),
	getFocus: () -> any,
	setFocus: (any) -> (),
	clock: (() -> number)?,
}

type State = {
	hooks: Hooks,
	clock: () -> number,
	stack: { Entry },
	queue: { Entry },
	busy: { [string]: boolean },
	quietUntil: number,
}
export type Manager = typeof(setmetatable({} :: State, Windows))

function Windows.new(hooks: Hooks): Manager
	return setmetatable(
		{
			hooks = hooks,
			clock = hooks.clock or os.clock,
			stack = {},
			queue = {},
			busy = {},
			quietUntil = 0,
		} :: State,
		Windows
	)
end

function Windows.top(self: Manager): string?
	local entry = self.stack[#self.stack]
	return if entry then entry.name else nil
end

local function indexOf(list: { Entry }, name: string): number?
	for index, entry in list do
		if entry.name == name then
			return index
		end
	end
	return nil
end

-- Runs a hook and gives back what it returned, or nil and the problem.
local function run(name: string, hook: (...any) -> ...any, ...: any): (any, string?)
	local ok, result = pcall(hook, ...)
	if ok then
		return result, nil
	end
	local problem = `the {name} hook failed: {result}`
	warn(problem)
	return nil, problem
end

-- Takes everything from `index` up off the stack, and only then runs the hooks, so that a window
-- opened by a hook is not mistaken for one of those that close.
local function dropFrom(self: Manager, index: number)
	local gone: { Entry } = {}
	while #self.stack >= index do
		table.insert(gone, table.remove(self.stack) :: Entry)
	end
	-- Focus first: the close hook may open the next window, which then remembers this focus.
	run("setFocus", self.hooks.setFocus, gone[#gone].focus)
	for _, entry in gone do
		run("close", self.hooks.close, entry.name)
	end
end

local function show(self: Manager, entry: Entry): (string, string?)
	entry.focus = run("getFocus", self.hooks.getFocus)
	table.insert(self.stack, entry)
	local _, problem = run("open", self.hooks.open, entry.name, entry.data)
	local index = table.find(self.stack, entry)
	if not index then
		return "refused", problem or "it was closed while it opened"
	elseif not problem then
		return "open", nil
	end
	dropFrom(self, index)
	self:update()
	return "refused", problem
end

local function calm(self: Manager): boolean
	return next(self.busy) == nil and self.clock() >= self.quietUntil
end

-- Opens the first waiting window that may come now. The player's own come before the game's.
function Windows.update(self: Manager)
	local now = self.clock()
	for index = #self.queue, 1, -1 do
		if self.queue[index].expires < now then
			table.remove(self.queue, index)
		end
	end
	local top = self:top()
	local pick: number? = nil
	for index, entry in self.queue do
		local fits = entry.over == top
		if fits and entry.kind == "player" then
			pick = index
			break
		elseif fits and not pick and calm(self) then
			pick = index
		end
	end
	if pick then
		show(self, table.remove(self.queue, pick) :: Entry)
	end
end

-- Puts an entry in line. One of the same name gives up its place to it, and a request of the
-- player is never turned back into one of the game's.
local function wait(self: Manager, entry: Entry)
	local index = indexOf(self.queue, entry.name)
	local before = if index then self.queue[index] else nil
	if not index or not before then
		table.insert(self.queue, entry)
	elseif before.kind == entry.kind then
		entry.expires = before.expires -- asking again does not keep a stale one alive
		self.queue[index] = entry
	elseif entry.kind == "player" then
		table.remove(self.queue, index)
		table.insert(self.queue, entry)
	end
end

-- Returns "open", "waiting" or "refused", and for a refusal the reason. A failed or closed open
-- hook is a refusal too. A window that is open already stays as it is, with its old data.
function Windows.open(self: Manager, name: string, options: Options?): (string, string?)
	local want: Options = options or { data = nil }
	local kind: Kind = want.kind or "player"
	if indexOf(self.stack, name) then
		return "open", nil
	end

	local fits = self:top() == want.over -- without `over` that means: nothing is open
	local maxWait = if kind == "popup" then want.maxWait or 20 else math.huge
	local entry: Entry = {
		name = name,
		kind = kind,
		over = want.over,
		data = want.data,
		expires = self.clock() + maxWait,
		focus = nil,
	}

	if kind == "purchase" then
		if not want.pressed then
			return "refused", "the player did not press for it"
		elseif next(self.busy) then
			return "refused", "a fight, a cutscene or the tutorial is running"
		elseif not fits then
			return "refused", "another window is open"
		end
	elseif want.over and not fits then
		return "refused", "the window it belongs to is not on top"
	elseif not fits or (kind == "popup" and not calm(self)) then
		wait(self, entry)
		return "waiting", nil
	end
	local waiting = indexOf(self.queue, name)
	if waiting then
		table.remove(self.queue, waiting)
	end
	return show(self, entry)
end

-- Closes a window and every dialog on top of it. False when it was not open. A waiting one is
-- taken out of the line.
function Windows.close(self: Manager, name: string): boolean
	local waiting = indexOf(self.queue, name)
	if waiting then
		table.remove(self.queue, waiting)
	end
	local index = indexOf(self.stack, name)
	if not index then
		return false
	end
	dropFrom(self, index)
	self:update()
	return true
end

-- For Escape, B and the back button. True when it closed something, so the caller can keep the
-- key from also reaching the game.
function Windows.closeTop(self: Manager): boolean
	local top = self:top()
	return if top then self:close(top) else false
end

-- setBusy("fight", true) holds popups back and takes an open purchase away. When it ends, popups
-- wait another `quiet` seconds, for example 8 after a death.
function Windows.setBusy(self: Manager, reason: string, on: boolean, quiet: number?)
	if on then
		self.busy[reason] = true
		for _, entry in table.clone(self.stack) do
			if entry.kind == "purchase" then
				self:close(entry.name)
			end
		end
	elseif self.busy[reason] then -- saying "no fight" again and again does not prolong the quiet
		self.busy[reason] = nil
		self.quietUntil = math.max(self.quietUntil, self.clock() + (quiet or 0))
		self:update()
	end
end

return Windows
