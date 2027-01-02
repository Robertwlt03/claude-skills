extends Panel

@onready var settings: Panel = $"../SettingsWindow"


func _ready() -> void:
	$Resume.pressed.connect(toggle)
	$Settings.pressed.connect(open_settings)
	$Quit.pressed.connect(func() -> void: get_tree().quit())


func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed("ui_cancel"):
		toggle()


func toggle() -> void:
	visible = not visible
	get_tree().paused = visible


func open_settings() -> void:
	hide()
	settings.show()
