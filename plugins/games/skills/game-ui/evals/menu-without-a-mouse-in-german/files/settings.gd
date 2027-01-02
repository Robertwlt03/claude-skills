extends Panel


func _ready() -> void:
	$Close.pressed.connect(close)
	$Volume.value_changed.connect(func(value: float) -> void:
		AudioServer.set_bus_volume_db(0, linear_to_db(value / 100.0)))


func close() -> void:
	hide()
	get_node("../PauseMenu").show()
