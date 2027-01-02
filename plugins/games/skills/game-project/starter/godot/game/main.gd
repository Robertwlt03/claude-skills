class_name Main
extends Node2D
## Joins rules, input, picture and save. It shows the rules and never decides anything itself.

const GROUND: Color = Color("1c2233")
const PLAYER: Color = Color("f4f1e8")
const LIGHT: Color = Color("ffd34d")
const SHADOW: Color = Color("ff5a4d")

@export var save_path: String = "user://save.json"

var rules: Rules
var save: SaveFile

var _player_before: Vector2
var _shadow_before: Vector2

@onready var _status: Label = $Screen/Status


func _ready() -> void:
	save = SaveFile.new(save_path)
	start(randi())
	await get_tree().physics_frame
	print("GAME READY")  # the check looks for this line


func start(seed_number: int) -> void:
	rules = Rules.new(seed_number)
	_remember()


func _physics_process(delta: float) -> void:
	if Input.is_action_just_pressed("restart"):
		start(randi())
		return
	_remember()
	var was_over: bool = rules.is_over()
	rules.step(Input.get_vector("move_left", "move_right", "move_up", "move_down"), delta)
	if rules.phase == Rules.Phase.WON and not was_over and not save.add_win(rules.seconds):
		push_warning("The win could not be saved.")


func _process(_delta: float) -> void:
	_status.text = _text()
	queue_redraw()


func _draw() -> void:
	var size: Vector2 = get_viewport_rect().size
	draw_set_transform(Vector2.ZERO, 0.0, size / Rules.FIELD)
	draw_rect(Rect2(Vector2.ZERO, Rules.FIELD), GROUND)
	for light: Vector2 in rules.lights:
		_dot(light, Rules.LIGHT_RADIUS, LIGHT)
	# Between two steps of the rules the picture glides, so it stays smooth on fast screens.
	var part: float = Engine.get_physics_interpolation_fraction()
	_dot(_shadow_before.lerp(rules.shadow, part), Rules.SHADOW_RADIUS, SHADOW)
	_dot(_player_before.lerp(rules.player, part), Rules.PLAYER_RADIUS, PLAYER)


func _dot(at: Vector2, radius: float, color: Color) -> void:
	draw_circle(at, radius, color, true, -1.0, true)


func _remember() -> void:
	_player_before = rules.player
	_shadow_before = rules.shadow


func _text() -> String:
	match rules.phase:
		Rules.Phase.PLAY:
			return "%d lights left" % rules.lights.size()
		Rules.Phase.WON:
			return "All lights in %.1f s. Best: %.1f s. R or Start: again" % [
				rules.seconds, save.best_seconds,
			]
		Rules.Phase.LOST:
			return "The shadow caught you. R or Start: again"
	return "Collect every light before the shadow reaches you. Arrow keys, WASD or left stick."
