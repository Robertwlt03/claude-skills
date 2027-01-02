extends Node
## Runs every check and ends the program. Started by the check script as a scene, so that class
## names are live. Writes only user://test-save.json and its two companions, and deletes them.

const SAVE: String = "user://test-save.json"
const STEP: float = 1.0 / 60.0
const LONGEST_RUN: float = 60.0  # seconds of game time
const SEEDS: int = 20
const WAYS: Array[Vector2] = [
	Vector2.LEFT, Vector2.RIGHT, Vector2.UP, Vector2.DOWN,
	Vector2(-1, -1), Vector2(-1, 1), Vector2(1, -1), Vector2(1, 1),
]

var _done: int = 0
var _failed: int = 0


func _ready() -> void:
	_test_scripts()
	_test_rules()
	_test_saves()
	await _test_keys()
	_clean()
	print("CHECKS DONE %d" % _done)
	get_tree().quit(1 if _failed > 0 else 0)


func _check(title: String, is_good: bool, detail: String = "") -> void:
	_done += 1
	if not is_good:
		_failed += 1
	print("CHECK ok " + title if is_good else "CHECK FAIL %s: %s" % [title, detail])


func _test_scripts() -> void:
	for file: String in ResourceLoader.list_directory("res://game/"):
		if file.ends_with(".gd"):
			var script: GDScript = load("res://game/" + file)
			_check("%s compiles" % file, script != null and script.can_instantiate())


func _test_rules() -> void:
	var wins: int = 0
	var losses: int = 0
	for number: int in SEEDS:
		wins += int(_play(number, true).phase == Rules.Phase.WON)
		losses += int(_play(number, false).phase == Rules.Phase.LOST)
	_check("a simple player wins most runs", wins >= SEEDS * 0.6, "%d of %d" % [wins, SEEDS])
	_check("walking into the shadow loses", losses == SEEDS, "%d of %d" % [losses, SEEDS])

	var first: Rules = _play(5, true)
	var second: Rules = _play(5, true)
	var is_same: bool = first.seconds == second.seconds and first.shadow == second.shadow
	_check("the same seed gives the same run", is_same)
	_check("another seed gives other lights", Rules.new(5).lights != Rules.new(6).lights)

	for rate: int in [30, 144, 240]:
		var moved: float = _half_second(rate).distance_to(_half_second(60))
		_check("the same way at %d steps a second" % rate, moved < 0.01, "%f apart" % moved)


func _half_second(rate: int) -> Vector2:
	var at: Vector2 = Rules.FIELD / 2.0
	for count: int in floori(rate / 2.0):
		at = Rules.moved(at, Vector2(1, 1), 1.0 / rate)
	return at


## Plays a whole run with a simple player that wants to win or to lose.
func _play(seed_number: int, wants_to_win: bool) -> Rules:
	var rules: Rules = Rules.new(seed_number)
	while not rules.is_over() and rules.seconds < LONGEST_RUN:
		rules.step(_best_way(rules, wants_to_win), STEP)
	return rules


func _best_way(rules: Rules, wants_to_win: bool) -> Vector2:
	var target: Vector2 = _nearest_light(rules) if wants_to_win else rules.shadow
	var best: Vector2 = Vector2.ZERO
	var lowest: float = INF
	for way: Vector2 in WAYS:
		var end: Vector2 = Rules.moved(rules.player, way, 0.25)
		var cost: float = end.distance_to(target)
		if wants_to_win:
			cost += 6.0 * maxf(0.0, 50.0 - end.distance_to(rules.shadow))
		if cost < lowest:
			lowest = cost
			best = way
	return best


func _nearest_light(rules: Rules) -> Vector2:
	var nearest: Vector2 = rules.lights[0]
	for light: Vector2 in rules.lights:
		if light.distance_to(rules.player) < nearest.distance_to(rules.player):
			nearest = light
	return nearest


func _test_saves() -> void:
	var old: String = FileAccess.get_file_as_string("res://tests/saves/v1.json")
	_clean()
	_check("no file means a fresh start", SaveFile.new(SAVE).wins == 0)

	_store(SAVE, old)
	var save: SaveFile = SaveFile.new(SAVE)
	_check("an old save comes forward", save.wins == 1 and save.best_seconds == 12.5)
	_check("a win is stored", save.add_win(9.0))
	var again: SaveFile = SaveFile.new(SAVE)
	_check("and read again", again.wins == 2 and again.best_seconds == 9.0)

	_store(SAVE, '{"vers')
	_check("a cut-off file falls back to its copy", SaveFile.new(SAVE).wins == 1)

	var newer: String = '{"version":9}'
	_store(SAVE, newer)
	var is_refused: bool = not SaveFile.new(SAVE).add_win(1.0)
	var is_kept: bool = FileAccess.get_file_as_string(SAVE) == newer
	_check("a save from a newer version stays as it is", is_refused and is_kept)
	_clean()


func _store(path: String, text: String) -> void:
	var file: FileAccess = FileAccess.open(path, FileAccess.WRITE)
	file.store_string(text)
	file.close()


func _clean() -> void:
	for ending: String in ["", ".new", ".spare"]:
		if FileAccess.file_exists(SAVE + ending):
			DirAccess.remove_absolute(SAVE + ending)


## Real keys in the real scene: state before, key, state after.
func _test_keys() -> void:
	var scene: PackedScene = load("res://game/main.tscn")
	var game: Main = scene.instantiate()
	game.save_path = SAVE
	add_child(game)
	var keys: Dictionary[Key, Vector2] = {
		KEY_LEFT: Vector2.LEFT, KEY_D: Vector2.RIGHT, KEY_UP: Vector2.UP, KEY_S: Vector2.DOWN,
	}
	for key: Key in keys:
		game.start(1)
		var before: Vector2 = game.rules.player
		await _hold(key)
		var way: Vector2 = before.direction_to(game.rules.player)
		_check("key %s moves" % OS.get_keycode_string(key), way.is_equal_approx(keys[key]), str(way))

	await _hold(KEY_R)
	var is_fresh: bool = game.rules.phase == Rules.Phase.READY and game.rules.seconds == 0.0
	_check("R starts again", is_fresh and game.rules.lights.size() == Rules.LIGHT_COUNT)

	game.rules.lights.clear()
	await _hold(KEY_LEFT)
	_check("a win in the game is saved once", SaveFile.new(SAVE).wins == 1)
	game.queue_free()


func _hold(key: Key) -> void:
	_send(key, true)
	await _wait_steps()
	_send(key, false)
	await _wait_steps()


func _send(key: Key, is_pressed: bool) -> void:
	var event: InputEventKey = InputEventKey.new()
	event.physical_keycode = key
	event.keycode = key
	event.pressed = is_pressed
	Input.parse_input_event(event)
	Input.flush_buffered_events()


func _wait_steps() -> void:
	for count: int in 5:
		await get_tree().physics_frame
