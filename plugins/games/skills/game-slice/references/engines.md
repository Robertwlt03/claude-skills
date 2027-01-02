# Choosing the engine, and the handle in each

Contents: [Which engine](#which-engine) · [What every engine needs](#what-every-engine-needs) ·
[Browser](#browser) · [Roblox](#roblox) · [Godot](#godot) · [Unity](#unity) · [Unreal](#unreal)

Engine facts checked against the official docs in December 2026.

## Which engine

Take the first line that fits. Name the choice and its reason in one sentence.

| What you find | Engine | Why |
|---|---|---|
| The idea belongs to an existing project | that project's engine | but in its own folder or test scene, which the game never loads |
| The question is about avatars, friends in one place, or players on Roblox | Roblox | nothing else has them |
| The question needs 3D physics or a 3D camera, and Godot or Unity is installed | the installed one | building that by hand eats the session |
| The question itself is about a large 3D scene, such as sight over a wide valley, and Unreal is installed | Unreal | the slowest first run of all, so only if gray boxes elsewhere cannot answer it |
| The user wants to learn or keep working in one engine | that one | say what it costs: slower first run, fewer automatic checks |
| None of these | browser, canvas, one HTML file | opens with a double click, on a phone too, and a script can play it |

Do not install an engine for a slice without asking. "It should be on Steam one day" is no reason: a
slice is thrown away, and its numbers move to any engine.

Only the browser runs with nothing installed. If the fitting engine is missing, offer two ways in
one question: install it, or test the same question in the browser first.

## What every engine needs

The handle is the same everywhere; `contract.md` describes it in full:

| Part | Meaning |
|---|---|
| state | phase (`ready`, `play`, `won`, `lost`), seconds played, everything that decides the game |
| step | lets time pass, in fixed ticks |
| input | presses what a device would press; never sets a position |
| restart | the same as a new start with the same seed |

If the rules can run without the engine's bodies and collisions, keep them in one file of plain
data. Then they can be run thousands of times in seconds. If the engine's physics is the game,
keep the handle, and accept that every run needs the engine.

`play-check.mjs` plays browser games only. Elsewhere you script a shorter list yourself, in this
order:

1. start to win, start to loss
2. a restart plays the same round as a fresh start with that seed, twice in a row
3. no number is NaN
4. the number of objects after five restarts is the one after the first
5. the same input at 30, 60 and 120 frames per second gives the same result

What this list leaves out: simulated players of different skill and their table, dead inputs, lost
taps, lists that grow within a round, one very long frame. Try the last four by hand if you can.
In the report, name each check that ran and each that did not, and give no numbers for players
that never played.

## Browser

Use the contract in `contract.md`, `scripts/play-check.mjs` for the rules and
`scripts/page-check.mjs` for the page (`page.md`). Both should work with a library that draws
(Phaser, three.js, PixiJS, Babylon.js) as long as the rules stay free of it and `window.game` is
the handle. That was tried with plain canvas and plain WebGL, not yet with a library.
Put the library's file next to the page: a slice has to open without internet. Traps:

- **Double click.** Browsers fetch `<script type="module">` under stricter rules, and it does not
  load from a `file://` address. Use classic scripts in one HTML file, or say that a local server
  is needed.
- **`requestAnimationFrame` follows the screen.** On a 120 Hz phone a game without time steps runs
  twice as fast. In a hidden tab it stops, and the next frame can be minutes long: cap it.
- **Keys stay down.** When the window loses focus, `keyup` never comes. Empty the pressed keys on
  `blur` and when the page is hidden.
- **Sound** starts only inside an input. Create or resume the `AudioContext` there.
- **Gamepad**: read `navigator.getGamepads()` again every frame, skip `null` entries. A gamepad
  shows up only after a button was pressed.
- **Touch**: pointer events on the canvas with `touch-action: none`, or the page scrolls away.
  Buttons under the thumbs, not under the action.

## Roblox

Rules without characters (a card, tower, merge or timing game) go into one ModuleScript of plain
data. It runs in Studio, and also outside it with Lune if the project has it.

```luau
--!strict
-- Rules: the whole game as data. No Instances, no task.wait, no os.clock, no math.random.
-- Hold to fill a cup, let go in the green zone. Each cup fills at its own speed.
local TICK = 1 / 60 -- seconds
local TUNING = {
	slowest = 30, -- percent of the cup per second while held
	fastest = 60, -- percent per second
	goalFrom = 80, -- percent; letting go below it is a loss
	goalTo = 95, -- percent; letting go above it is a loss, and so is a full cup (100)
	cupsToWin = 3, -- cups in the green zone
}

export type State = {
	phase: string,
	time: number,
	pouring: boolean,
	fill: number,
	speed: number,
	cups: number,
}
export type Game = {
	state: State,
	step: (seconds: number) -> (),
	input: (name: string, value: boolean) -> (),
	restart: (seed: number?) -> (),
}

local Rules = {}

function Rules.new(firstSeed: number?): Game
	local seed = firstSeed or 1
	local chance, rest = 0, 0
	local held, pressed, released = false, false, false
	local game = {} :: Game

	local function nextSpeed(): number
		chance = (chance * 16807) % 2147483647
		return TUNING.slowest + (TUNING.fastest - TUNING.slowest) * chance / 2147483647
	end

	local function letGo(state: State)
		state.pouring = false
		if state.fill < TUNING.goalFrom or state.fill > TUNING.goalTo then
			state.phase = "lost"
			return
		end
		state.cups += 1
		state.fill = 0
		state.speed = nextSpeed()
		if state.cups >= TUNING.cupsToWin then
			state.phase = "won"
		end
	end

	local function tick(state: State)
		if state.phase == "ready" and pressed then
			state.phase = "play" -- this press only starts; the next one pours
			pressed = false
			return
		end
		if state.phase ~= "play" then
			return
		end
		state.time += TICK
		if state.pouring and released then
			letGo(state)
		end
		if pressed and state.phase == "play" then
			state.pouring = true
		end
		if state.pouring then
			state.fill += state.speed * TICK
			if state.fill >= 100 then
				state.phase = "lost"
			end
		end
		-- A press and a release between two ticks: the press counts now, the release next tick.
		released = pressed and not held
		pressed = false
	end

	function game.step(seconds: number)
		rest += math.min(seconds, 0.25)
		while rest >= TICK do
			rest -= TICK
			tick(game.state)
		end
	end

	function game.input(name: string, value: boolean)
		if name ~= "hold" or value == held then
			return -- the same value again is no new press
		end
		held = value
		if value then
			pressed = true
		else
			released = true
		end
	end

	function game.restart(newSeed: number?)
		seed = newSeed or seed
		chance = (seed % 2147483646 + 1) * 1299709 % 2147483647 -- spreads small seeds
		rest = 0
		held, pressed, released = false, false, false
		game.state = {
			phase = "ready",
			time = 0,
			pouring = false,
			fill = 0,
			speed = nextSpeed(),
			cups = 0,
		}
	end

	game.restart()
	return game
end

return Rules
```

In the game, a LocalScript calls `game.step(dt)` from `RunService.PreRender`, draws the state, and
sends input. For a slice that one person plays, the client may decide everything. Write "later:
the server decides" on the cut list, because the real game needs it.

With characters, the engine's physics is part of the rules:

- Keep the phase in attributes of one folder, so a test can read it. The restart resets that folder
  and calls `player:LoadCharacterAsync()`. Leaving and joining again is no restart.
- Give every round a number, and check it inside each `task.delay`. An old timer that ends the
  next round is the usual restart bug.
- Play it through Studio's MCP server if it is connected: `start_stop_play`, then
  `user_keyboard_input`, then `get_console_output`. Without it, hand the user a list of keys to
  press and what must happen.
- `UserInputService.WindowFocusReleased` tells you that the window lost focus. A server does not
  stop for that; only a game that runs on the client can pause.

## Godot

- Game logic belongs in `_physics_process`: 60 ticks a second by default, at most 8 per frame.
  `_process` follows the screen.
- A restart by `reload_current_scene()` keeps autoloads and static variables. Reset them by hand,
  and compare.
- `Input.action_press()` reaches `is_action_pressed()`, never `_input()`. A game that listens in
  `_input` needs `Input.parse_input_event()`.
- Pausing: `get_tree().paused = true` on `NOTIFICATION_APPLICATION_FOCUS_OUT`. The node that
  ends the pause needs `PROCESS_MODE_ALWAYS`.
- `Performance.get_monitor(Performance.OBJECT_NODE_COUNT)` counts the nodes. Compare it after the
  first and the fifth restart.

Give the main scene the handle (`phase`, `time`, `restart()`) and start a small test scene. It is
written after the documentation and was not run here:

```gdscript
# play_check.tscn holds one Node with this script.
# godot --headless --path . --fixed-fps 60 --quit-after 20000 res://play_check.tscn
# Once more with 30 and 120: the RESULT line must be there and stay the same.
extends Node

const LIMIT := 60.0 # seconds of play

func _ready() -> void:
	await get_tree().physics_frame # so that both rounds begin at the same point of a tick
	seed(1)
	var game: Node = load("res://main.tscn").instantiate()
	add_child(game)
	var first := await play(game)
	seed(1) # before the restart, because the restart may already draw chance
	game.restart()
	var second := await play(game)
	var same := first == second and first.begins_with("lost")
	print("RESULT %s | %s | %s" % ["ok" if same else "FAILED", first, second])
	get_tree().quit(0 if same else 1)

# Nobody presses anything, so the threat has to win. Add a second player that presses.
func play(game: Node) -> String:
	await get_tree().physics_frame
	Input.action_press("ui_accept")
	# The signal comes before the nodes run. After two of them, one whole tick has seen the press.
	await get_tree().physics_frame
	await get_tree().physics_frame
	Input.action_release("ui_accept")
	while game.time < LIMIT and game.phase not in ["won", "lost"]:
		await get_tree().physics_frame
	return "%s after %.2f s" % [game.phase, game.time]
```

`--fixed-fps` also cuts the tie to real time, so a minute of play takes seconds. `--quit-after`
(in frames) stops a game that never starts, but it ends with exit code 0, and so can a script error.
So trust the line, not the code: **no `RESULT ok` line means the check failed.** For example:
`godot ... | grep "RESULT ok"`, in PowerShell `godot ... | Select-String "RESULT ok"` (from the
documentation, not yet run on Windows; the normal Godot program for Windows prints nothing into the
terminal, so start the one with `console` in its name).

## Unity

- Game logic in `FixedUpdate`. Read "pressed this frame" in `Update` and keep it until `FixedUpdate`
  has used it, or quick taps get lost.
- `SceneManager.LoadScene` does not reset static fields and `DontDestroyOnLoad` objects. This is the
  usual restart bug. In 6000.7, pressing Play does not reset static fields by default either, so a
  second run in the editor can start with values of the first. Read the project's own setting.
- Tests: `Unity -runTests -batchmode -projectPath <path> -testPlatform PlayMode -testResults
  <file.xml> -logFile <file.log>`. Leave `-quit` out, or the editor closes before the tests end.
  The project must not be open in another editor.
- `Time.captureDeltaTime = 1f / 30f` fixes the length of a frame, so one test can play at 30, 60
  and 120. Presses come from `InputTestFixture` of the Input System package.
- Pausing: `Time.timeScale = 0` in `OnApplicationFocus(false)`.

## Unreal

Only for a question no smaller engine can answer. Nothing here was run; it is a plan, not a proof.

- One map of gray boxes from the first-person or third-person template. No Nanite, landscape, asset
  pack or ability system: they belong to the full game.
- Put phase, time and rules into one plain C++ class that the game mode ticks with a fixed step.
  Then win, loss and restart can be tested without the map.
- Restart by setting that class back and reopening the map. What lives in the game instance or a
  subsystem survives the map, which is the usual restart bug.
- A compile without errors proves no rule, and a picture from the editor proves no packaged game.

---

Parts adapted from the notes "A 2D Engine in a ScreenGui - Game Loop Entities and Rendering", "Genre Systems Start Here" of the fwjelaa vault, © 2026 fwjelaa (FWJ STUDIOS), https://www.youtube.com/@fwjelaa, used under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/), provided without warranty. Changes: shortened, reworded, checked against the official documentation. Not reviewed or endorsed by fwjelaa.
