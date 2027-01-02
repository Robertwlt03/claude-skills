class_name Rules
extends RefCounted
## The rules: no node, no clock, no input. The seed is the only source of chance.

enum Phase { READY, PLAY, WON, LOST }

# Every number that decides how the game plays. Lengths in field units, speeds in units per second.
const FIELD: Vector2 = Vector2(320.0, 180.0)
const PLAYER_SPEED: float = 90.0
const PLAYER_RADIUS: float = 6.0
const SHADOW_SPEED: float = 45.0
const SHADOW_SPEED_PER_LIGHT: float = 3.0
const SHADOW_RADIUS: float = 9.0
const LIGHT_COUNT: int = 6
const LIGHT_RADIUS: float = 4.0
const EDGE: float = 16.0

var phase: Phase = Phase.READY
var seconds: float = 0.0
var player: Vector2 = FIELD / 2.0
var shadow: Vector2 = Vector2(EDGE, EDGE)
var lights: Array[Vector2] = []


func _init(seed_number: int) -> void:
	var chance: RandomNumberGenerator = RandomNumberGenerator.new()
	chance.seed = seed_number
	while lights.size() < LIGHT_COUNT:
		var x: float = chance.randf_range(EDGE, FIELD.x - EDGE)
		var y: float = chance.randf_range(EDGE, FIELD.y - EDGE)
		lights.append(Vector2(x, y))


func is_over() -> bool:
	return phase == Phase.WON or phase == Phase.LOST


## Advances the run. [param way] is the direction the player holds, at most 1 long.
func step(way: Vector2, delta: float) -> void:
	if phase == Phase.READY and way != Vector2.ZERO:
		phase = Phase.PLAY
	if phase != Phase.PLAY:
		return
	seconds += delta
	player = moved(player, way, delta)
	_collect()
	var taken: int = LIGHT_COUNT - lights.size()
	var speed: float = SHADOW_SPEED + SHADOW_SPEED_PER_LIGHT * taken
	shadow = shadow.move_toward(player, speed * delta)
	if shadow.distance_to(player) < SHADOW_RADIUS + PLAYER_RADIUS:
		phase = Phase.LOST
	elif lights.is_empty():
		phase = Phase.WON


## Where the player stands after [param delta] seconds: diagonals are not faster, walls hold.
static func moved(from: Vector2, way: Vector2, delta: float) -> Vector2:
	var margin: Vector2 = Vector2.ONE * PLAYER_RADIUS
	var to: Vector2 = from + way.limit_length() * PLAYER_SPEED * delta
	return to.clamp(margin, FIELD - margin)


func _collect() -> void:
	for index: int in range(lights.size() - 1, -1, -1):
		if lights[index].distance_to(player) < LIGHT_RADIUS + PLAYER_RADIUS:
			lights.remove_at(index)
