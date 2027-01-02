# Builds the gray boxes of a level file as a scene of its own and reads them back for reach.mjs.
# A scene a person has changed since is left alone.
#
# Start:  godot --headless --path <project> --script <this file> -- build <level.json> <scene.tscn>
#         godot --headless --path <project> --script <this file> -- read <scene.tscn> <built.json>
# Needs:  Godot 4, a level file with "engine": "godot". Writes only the file named last. Exit 0
#         when done, 1 when it stopped. Written from the documentation, not yet run in Godot.

extends SceneTree

const GRAY = Color(0.65, 0.65, 0.65)
const SAME = 0.01 # meters or degrees


func _initialize() -> void:
	var args := OS.get_cmdline_user_args()
	var problem := "usage: -- build <level.json> <scene.tscn> | -- read <scene.tscn> <built.json>"
	if args.size() == 3 and args[0] == "build":
		problem = build(args[1], args[2])
	elif args.size() == 3 and args[0] == "read":
		problem = read(args[1], args[2])
	if problem != "":
		printerr("graybox: " + problem)
	quit(0 if problem == "" else 1)


func build(plan_path: String, scene_path: String) -> String:
	var plan = JSON.parse_string(FileAccess.get_file_as_string(plan_path))
	if not plan is Dictionary or plan.get("engine") != "godot":
		return plan_path + " is not a level file for godot"
	if FileAccess.file_exists(scene_path):
		var old: Node = load(scene_path).instantiate()
		var made = JSON.parse_string(old.get_meta("graybox_made", "null"))
		var kept: bool = made == null or differs(made, measure(old))
		old.free()
		if kept:
			return scene_path + " was changed by hand or not made here; build into a new scene"

	var holder := Node3D.new()
	holder.name = "Graybox"
	for raw in plan.get("nodes", []):
		add_box(holder, raw, raw.id)
	var blocks: Array = plan.get("blocks", [])
	for i in blocks.size():
		add_box(holder, blocks[i], blocks[i].get("id", "block%d" % i))
	holder.set_meta("graybox_made", JSON.stringify(measure(holder)))

	var scene := PackedScene.new()
	var error := scene.pack(holder)
	if error == OK:
		error = ResourceSaver.save(scene, scene_path)
	print("built %d boxes" % holder.get_child_count())
	holder.free()
	return "" if error == OK else "could not save: " + error_string(error)


func add_box(holder: Node3D, raw: Dictionary, id: String) -> void:
	var size := Vector3(raw.size[0], raw.size[1], raw.size[2])
	var body := StaticBody3D.new()
	body.name = id.validate_node_name()
	body.set_meta("graybox_id", id)
	body.position = Vector3(raw.at[0], raw.at[1] - size.y / 2, raw.at[2])
	body.rotation_degrees.y = raw.get("yaw", 0.0)
	holder.add_child(body)
	body.owner = holder # a node without an owner is not saved

	var collider := CollisionShape3D.new()
	collider.name = "Collider"
	collider.shape = BoxShape3D.new()
	collider.shape.size = size
	var look := MeshInstance3D.new()
	look.name = "Look"
	look.mesh = BoxMesh.new()
	look.mesh.size = size
	look.mesh.material = StandardMaterial3D.new()
	look.mesh.material.albedo_color = GRAY
	for child in [collider, look]:
		body.add_child(child)
		child.owner = holder


# The collision shape counts, not the mesh: it is what the character stands on.
func measure(holder: Node) -> Dictionary:
	var boxes := []
	var unread := []
	for body in holder.get_children():
		var found := body.find_children("*", "CollisionShape3D", true, false)
		if not body is Node3D or found.size() != 1 or not found[0].shape is BoxShape3D:
			unread.append(String(body.name))
			continue
		var place := Transform3D.IDENTITY # by hand, because the scene is not in the tree
		var step: Node = found[0]
		while step != holder:
			if step is Node3D:
				place = step.transform * place
			step = step.get_parent()
		var size: Vector3 = found[0].shape.size * place.basis.get_scale().abs()
		var top := place.origin + Vector3.UP * size.y / 2
		boxes.append({
			"id": body.get_meta("graybox_id", String(body.name)),
			"at": [top.x, top.y, top.z],
			"size": [size.x, size.y, size.z],
			"yaw": rad_to_deg(place.basis.get_euler().y),
			"tilted": place.basis.y.normalized().dot(Vector3.UP) < 0.9999,
			"parts": body.find_children("*", "", true, false).size(), # a lamp hung on it by hand
		})
	return { "engine": "godot", "boxes": boxes, "unread": unread }


func differs(made: Dictionary, now: Dictionary) -> bool:
	if made.boxes.size() != now.boxes.size() or made.unread != now.unread:
		return true
	for i in now.boxes.size():
		var a: Dictionary = made.boxes[i]
		var b: Dictionary = now.boxes[i]
		if a.id != b.id or a.tilted != b.tilted or a.parts != b.parts:
			return true
		if absf(wrapf(a.yaw - b.yaw, -180.0, 180.0)) > SAME:
			return true
		for k in 3:
			if absf(a.at[k] - b.at[k]) > SAME or absf(a.size[k] - b.size[k]) > SAME:
				return true
	return false


func read(scene_path: String, out_path: String) -> String:
	if not ResourceLoader.exists(scene_path):
		return "no scene at " + scene_path
	var holder: Node = load(scene_path).instantiate()
	var built := measure(holder)
	holder.free()
	var file := FileAccess.open(out_path, FileAccess.WRITE)
	if file == null:
		return "cannot write " + out_path
	file.store_string(JSON.stringify(built, "  "))
	file.close()
	print("read %d boxes, %d not measured" % [built.boxes.size(), built.unread.size()])
	return ""
