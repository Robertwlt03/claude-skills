extends CharacterBody2D

const SPEED = 180.0
const JUMP_VELOCITY = -380.0
const SIZE = Vector2(16, 24)


func _ready() -> void:
	var shape := CollisionShape2D.new()
	shape.shape = RectangleShape2D.new()
	shape.shape.size = SIZE
	add_child(shape)
	var camera := Camera2D.new()
	add_child(camera)


func _physics_process(delta: float) -> void:
	if not is_on_floor():
		velocity += get_gravity() * delta
	if Input.is_action_just_pressed("ui_accept") and is_on_floor():
		velocity.y = JUMP_VELOCITY
	velocity.x = Input.get_axis("ui_left", "ui_right") * SPEED
	move_and_slide()


func _draw() -> void:
	draw_rect(Rect2(-SIZE / 2, SIZE), Color.WHITE)
