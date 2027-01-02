extends Node2D

const BULLET_TIME := 0.4

var score := 0


func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed("ui_cancel"):
		get_tree().paused = not get_tree().paused
	if event.is_action_pressed("ui_focus_next"):
		Engine.time_scale = BULLET_TIME
	elif event.is_action_released("ui_focus_next"):
		Engine.time_scale = 1.0


func on_enemy_hit(enemy: Node2D, damage: int) -> void:
	enemy.health -= damage
	score += damage
	HitStop.play()
