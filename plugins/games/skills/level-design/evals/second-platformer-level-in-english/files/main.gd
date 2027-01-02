extends Node2D

@export var level := 1


func _ready() -> void:
	var path := "res://levels/level_%02d.json" % level
	var data: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(path))
	for box in data.platforms:
		add_platform(Rect2(box.x, box.y, box.w, box.h))
	$Player.position = Vector2(data.spawn.x, data.spawn.y)


# x and y are the top left corner of the platform, y points down.
func add_platform(rect: Rect2) -> void:
	var body := StaticBody2D.new()
	var shape := CollisionShape2D.new()
	shape.shape = RectangleShape2D.new()
	shape.shape.size = rect.size
	body.position = rect.get_center()
	body.add_child(shape)
	add_child(body)
