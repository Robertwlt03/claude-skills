extends Node

const DURATION := 0.08


func play() -> void:
	var before := Engine.time_scale
	Engine.time_scale = 0.05
	await get_tree().create_timer(DURATION).timeout
	Engine.time_scale = before
