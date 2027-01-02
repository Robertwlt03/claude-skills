# Godot

Contents: one owner for the game's speed, jump, camera shake, flash, notes, recording.

Written against the class reference of 4.8, **not yet run**. Read the project's version first. Put
the numbers into the project's tuning resource if it has one.

## Hit stop: one owner for the game's speed

Freezing one node or its `AnimationPlayer` is the smaller choice and often enough. When the whole
game stops for a moment, one autoload owns `Engine.time_scale`, so nobody has to remember an old
value: two hits at once, a pause and a slow motion cannot leave a wrong speed behind.

```gdscript
# game_speed.gd, an autoload named GameSpeed. Nothing else sets Engine.time_scale.
extends Node

const FROZEN := 0.05 # the class reference advises to stay above 0
const MAX_CHAIN := 0.25 # overlapping hits never freeze longer than this
const REST := 0.1 # the game runs at least this long before the next freeze

var base := 1.0 # a slow motion sets this, not Engine.time_scale
var hit_stop_enabled := true
var clock := 0.0 # real seconds, without the time spent in the pause menu
var _start := -INF
var _end := -INF
var _last := 0


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	process_priority = -100
	_last = Time.get_ticks_usec()
	get_tree().scene_changed.connect(release) # this signal exists since 4.5


func hit(seconds: float) -> void:
	if not hit_stop_enabled:
		return
	if clock >= _end:
		if clock < _end + REST:
			return
		_start = clock
	_end = minf(_start + MAX_CHAIN, maxf(_end, clock + seconds))
	_apply()


func release() -> void:
	_end = -INF
	_apply()


func _process(_delta: float) -> void:
	var now := Time.get_ticks_usec()
	if not get_tree().paused:
		clock += (now - _last) / 1_000_000.0
	_last = now
	_apply()


func _apply() -> void:
	if get_tree().paused:
		Engine.time_scale = 1.0 # the menu moves at its normal speed
	else:
		Engine.time_scale = base * FROZEN if clock < _end else base
```

- The clock counts real time. A `SceneTreeTimer` would be slowed by the freeze it should end,
  unless its fourth argument `ignore_time_scale` is `true`, and it runs on in the pause by default.
- `Engine.time_scale` does not slow sound, so the hit's sound plays at normal speed.

## Jump: the press survives the freeze

During the freeze physics ticks become rare. So the press is stored where the event arrives, and
the windows count in `delta`, which the freeze slows too.

```gdscript
# In the player, a CharacterBody2D. GRAVITY and JUMP_SPEED stay what they were.
const COYOTE := 0.1
const BUFFER := 0.1
const CUT := 0.5 # letting go while rising keeps this much of the upward speed

var _ground_left := 0.0
var _press_left := 0.0
var _may_cut := false


func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed("jump"): # key repeat does not count unless asked for
		_press_left = BUFFER
	elif event.is_action_released("jump") and _may_cut and velocity.y < 0.0:
		velocity.y *= CUT
		_may_cut = false


func _physics_process(delta: float) -> void:
	velocity.y += GRAVITY * delta
	if is_on_floor():
		_ground_left = COYOTE
	if _press_left > 0.0 and _ground_left > 0.0:
		velocity.y = -JUMP_SPEED
		_press_left = 0.0 # both are used up, or one press jumps twice
		_ground_left = 0.0
		_may_cut = true
	_press_left -= delta
	_ground_left -= delta
	move_and_slide()
```

If a player lets go before a buffered jump starts, the jump is a high one. Where that matters, ask
`Input.is_action_pressed("jump")` at the take-off and cut at once.

## Camera shake

```gdscript
# shake_camera.gd on the Camera2D
extends Camera2D

const MAX_OFFSET := Vector2(6, 4) # pixels
const MAX_ROLL := 0.02 # radians
const DECAY := 1.0
const SPEED := 12.0

var may_move := true # false for the shake switch, reduced motion and a headset
var _trauma := 0.0
var _time := 0.0
var _noise := FastNoiseLite.new()


func _ready() -> void:
	ignore_rotation = false # true by default: the roll would do nothing
	_noise.frequency = 1.0 # the default 0.01 is made for terrain


func add_trauma(amount: float) -> void:
	_trauma = minf(1.0, _trauma + amount)


func _process(delta: float) -> void:
	var real := delta / Engine.time_scale # the shake goes on during the freeze
	_trauma = maxf(0.0, _trauma - DECAY * real)
	_time += SPEED * real
	var shake := _trauma * _trauma if may_move else 0.0
	offset = MAX_OFFSET * shake * Vector2(_wobble(0.5), _wobble(37.3))
	rotation = MAX_ROLL * shake * _wobble(91.7)


func _wobble(channel: float) -> float:
	return _noise.get_noise_2d(_time, channel)
```

`offset` is set, never added to, so it returns to zero. If the game uses `offset` itself, add the
two in one place.

## Flash

Every flash asks one function first: it returns `true` when `GameSpeed.clock` is at least 0.34 s
past the last flash and then stores the new time. Hits within 0.03 s may light up together. Tween
`modulate` or a shader value back to its fixed normal value, and `kill()` the last tween first.

## Notes

- Tweens with `create_tween()`; they end with their node.
- Reduced motion: `DisplayServer.accessibility_should_reduce_animation()`, since 4.5. It returns
  1, 0 or **-1 for unknown**, and -1 counts as true in an `if`, so compare with `== 1`. It
  covers Windows and macOS, and Android since 4.8, but not Linux or the web: the game needs its
  own switch too.
- Rumble: `Input.start_joy_vibration(device, weak, strong, seconds)`. Without the last value it
  runs for about 65 seconds.
- VR: `get_viewport().use_xr` blocks camera effects.

## Recording for the checker

An autoload for the test; `proof.md` explains the fields. Remove it afterwards.

```gdscript
# feel_trace.gd, an autoload named FeelTrace
extends Node

var _frame := {}


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	process_priority = 100
	print("FEEL ", JSON.stringify({"feel": 1, "reducedMotion": false}))


func note(key: String, what: String) -> void: # note("press", "jump"), note("fx", "hit")
	_frame.get_or_add(key, []).append(what)


func _process(_delta: float) -> void:
	_frame.merge({
		"t": Time.get_ticks_usec() / 1_000_000.0,
		"speed": Engine.time_scale,
		"paused": get_tree().paused,
		# and shake, scale, fov and flash, read from the nodes that show them
	})
	print("FEEL ", JSON.stringify(_frame))
	_frame = {}
```
