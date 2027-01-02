# Godot 4

Contents: size and safe area, focus and gamepad, text and languages, the dump.

Names checked against the class reference (4.8 and its development branch) in December 2026. I had
no Godot here: the code comes **from the documentation, not yet run on Windows** or anywhere else.
Read `config/features` in `project.godot` first; another version may differ.

## Size and safe area

- **The trap in every measurement:** with stretch mode `canvas_items`, `size` and
  `get_global_rect()` are in the units of the base size, not in drawn pixels. A label of 14 in a
  base of 1920 x 1080 still says 14 on a phone and is drawn at about 5. Multiply by
  `get_viewport_transform()`, as the dump below does.
- New projects start with stretch mode `disabled`: on a 4K monitor everything is tiny. For a game:
  `canvas_items` with aspect `expand`, and anchors on every corner.
- `DisplayServer.get_display_safe_area()` is made for Android, iOS and macOS, in pixels of the
  physical screen; elsewhere you get the usable part of the screen. Convert it before you use it as
  margins of a `MarginContainer`.
- Containers place their children. A position set by hand inside one is overwritten.

## Focus and gamepad

- A plain `Control` has `focus_mode` none, and labels are not reached. Call `grab_focus()` when a
  window opens, with `call_deferred` inside `_ready`. Nothing has focus on its own.
- The engine looks for the nearest neighbor. Set `focus_neighbor_…` only where it picks the wrong
  one; `find_valid_focus_neighbor(side)` tells which one it picks.
- While a dialog is open, set `focus_behavior_recursive` to disabled on the tree behind it, or the
  pad walks out of the window.
- New 4.8 projects ignore the gamepad while the window has no focus
  (`input_devices/joypads/ignore_joypad_on_unfocused_application`). An automatic test in the
  background then sees a dead pad.
- `ui_cancel` calls `close_top()`, then `set_input_as_handled()`. Port `Windows.luau` with its
  tests.
- `action_mode` of a button is release; set press for fighting buttons.
- A style box named `focus` in the theme makes the focus visible. Give it a border, for all buttons
  at once.

## Text and languages

- One `Theme` for the project, with type variations, instead of colors on single nodes.
- Labels and buttons translate themselves. Set `auto_translate_mode` to disabled for players' names.
- `clip_text` and the overrun behaviors hide that a text is too long. Leave them off while testing.
- Pseudolocalization: `internationalization/pseudolocalization/use_pseudolocalization`, read only at
  the start. `expansion_ratio` is a share of the length; the documentation's 0.3 is too little for
  buttons, so use 1.0 for those. At run time: `TranslationServer.pseudolocalization_enabled`.
  Switch it, and the test language, off again before a release.

## The dump

```gdscript
# ui_dump.gd: for debug builds only. Add it as an autoload "UiDump", open a screen, then call
# UiDump.write("pause menu", "tv") with "phone", "pc" or "tv". Writes user://ui-<state>.json.
extends Node

func write(state: String, view: String) -> void:
	# Points on a phone, pixels elsewhere.
	var unit := DisplayServer.screen_get_scale() if view == "phone" else 1.0
	var items: Array[Dictionary] = []
	_walk(get_tree().root, 0, unit, items)
	var ids := items.map(func(item: Dictionary) -> int: return item.id)
	for item in items:
		if item.has("next"):
			item.next = item.next.filter(func(id: int) -> bool: return id in ids)
	var size := Vector2(get_window().size) / unit
	var screen := {"name": "%s %dx%d" % [state, size.x, size.y], "w": size.x, "h": size.y,
		"touch": view == "phone", "view": view}
	var focus := get_viewport().gui_get_focus_owner()
	if focus and _id(focus) in ids:
		screen.focus = _id(focus)
	else:
		for item in items:
			item.erase("next")
		if view != "phone":
			screen.focus = null # the check turns this into a finding
			push_error("Nothing has focus: a gamepad is stranded here.")
	var file := FileAccess.open("user://ui-%s.json" % state.validate_filename(), FileAccess.WRITE)
	file.store_string(JSON.stringify({"screen": screen, "items": items}))
	print(ProjectSettings.globalize_path(file.get_path()))

func _id(node: Node) -> int:
	return node.get_instance_id() % 1000000007 # JSON keeps only 53 bits of a number

func _walk(node: Node, parent: int, unit: float, items: Array[Dictionary]) -> void:
	var control := node as Control
	if control and control.is_visible_in_tree():
		var item := _describe(control, unit)
		if not item.is_empty():
			if parent != 0:
				item.parent = parent
			items.append(item)
			parent = item.id
	for child in node.get_children():
		_walk(child, parent, unit, items)

func _describe(control: Control, unit: float) -> Dictionary:
	var drawn := control.get_viewport_transform()
	var rect := drawn * control.get_global_rect()
	if rect.size.x <= 0.0 or rect.size.y <= 0.0:
		return {}
	var item := {"id": _id(control), "name": str(control.name), "x": rect.position.x / unit,
		"y": rect.position.y / unit, "w": rect.size.x / unit, "h": rect.size.y / unit}
	var reached := control.get_focus_mode_with_override() == Control.FOCUS_ALL
	var button := control as BaseButton
	if button or reached:
		item.button = true
		item.focusable = reached
		item.disabled = button != null and button.disabled
		var words := str(control.get("text")) if "text" in control else ""
		item.named = button == null or words + control.tooltip_text != ""
		if reached:
			item.next = []
			for side: Side in [SIDE_LEFT, SIDE_TOP, SIDE_RIGHT, SIDE_BOTTOM]:
				var to := control.find_valid_focus_neighbor(side)
				if to:
					item.next.append(_id(to))
	if (control is Label or control is Button) and control.text.strip_edges() != "":
		var scale := drawn.get_scale().y * control.get_global_transform().get_scale().y
		item.text = control.atr(control.text) # as shown, not the key of the translation
		item.textSize = control.get_theme_font_size("font_size") * scale / unit
		item.color = _color(control.get_theme_color("font_color"))
		item.backs = _backs(control)
		item.cut = _is_cut(control, item.text)
	elif not item.has("button"):
		if not (control is Panel or control is PanelContainer):
			return {}
		item.panel = true
		item.picture = not control.get_theme_stylebox("panel") is StyleBoxFlat
	return item

func _is_cut(control: Control, words: String) -> bool:
	if control is Label and control.get_visible_line_count() < control.get_line_count():
		return true
	var hides: bool = control.clip_text \
		or control.text_overrun_behavior != TextServer.OVERRUN_NO_TRIMMING
	if not hides or control.autowrap_mode != TextServer.AUTOWRAP_OFF:
		return false # the node grows with its text
	var font := control.get_theme_font("font")
	var wide := font.get_multiline_string_size(words, HORIZONTAL_ALIGNMENT_LEFT, -1,
		control.get_theme_font_size("font_size")).x
	var edge := control.get_theme_stylebox("normal").get_minimum_size().x
	return wide > control.size.x - edge + 1.0

func _color(c: Color) -> Dictionary:
	return {"r": c.r8, "g": c.g8, "b": c.b8, "a": clampf(c.a, 0.0, 1.0)}

func _backs(control: Control) -> Array[Dictionary]:
	var found: Array[Dictionary] = []
	var at: Node = control
	while at is Control:
		var kind := "normal" if at is Button else "panel"
		if at is Button or at is Panel or at is PanelContainer:
			var box: StyleBox = at.get_theme_stylebox(kind)
			if box is StyleBoxFlat:
				if box.draw_center:
					found.append(_color(box.bg_color))
			elif not box is StyleBoxEmpty:
				found.append({"picture": true})
		at = at.get_parent()
	return found
```

Not seen by it: `z_index` and `CanvasLayer` order (the list follows the tree, so what covers what
is a guess there), `modulate`, `TextureRect`, rich text, the icon in a button that takes room from
its text, rows scrolled out of a list (they look cut), a plate that is a sibling of its text, and
the safe area and thumb zones, which you add to `screen` by hand.
